import path from 'path';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('supabase.com')
    ? { rejectUnauthorized: false }
    : undefined,
  max: 2,
});

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || 'v21.0';
const AD_ACCOUNT_ID = process.env.META_AD_ACCOUNT_ID_VASTUSHIKHAR_VASTU || 'act_1562212263863701';
const ACCESS_TOKEN =
  process.env.META_SYSTEM_USER_ACCESS_TOKEN || process.env.META_ACCESS_TOKEN_VASTUSHIKHAR_VASTU;

const META_INSIGHT_FIELDS = [
  'account_id', 'account_name', 'account_currency',
  'campaign_id', 'campaign_name', 'objective', 'buying_type',
  'adset_id', 'adset_name', 'optimization_goal',
  'ad_id', 'ad_name',
  'date_start', 'date_stop',
  'spend', 'impressions', 'reach', 'frequency',
  'clicks', 'unique_clicks', 'ctr', 'unique_ctr', 'cpc', 'cpm', 'cpp', 'cost_per_unique_click',
  'inline_link_clicks', 'inline_link_click_ctr', 'cost_per_inline_link_click',
  'inline_post_engagement', 'cost_per_inline_post_engagement', 'social_spend',
  'outbound_clicks', 'outbound_clicks_ctr', 'cost_per_outbound_click',
  'actions', 'unique_actions', 'action_values', 'cost_per_action_type', 'cost_per_unique_action_type',
  'conversions', 'conversion_values', 'cost_per_conversion',
  'purchase_roas', 'website_purchase_roas', 'website_ctr',
  'video_play_actions', 'video_p25_watched_actions', 'video_p50_watched_actions',
  'video_p75_watched_actions', 'video_p95_watched_actions', 'video_p100_watched_actions',
  'video_thruplay_watched_actions', 'video_30_sec_watched_actions', 'video_avg_time_watched_actions',
  'quality_ranking', 'engagement_rate_ranking', 'conversion_rate_ranking',
].join(',');

async function fetchJsonWithRetry(url: string, attempt = 1): Promise<any> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
    const body: any = await res.json();
    if (!res.ok || body.error) {
      const code = body?.error?.code;
      if ((code === 1 || code === 2 || code === 17 || res.status >= 500 || res.status === 429) && attempt <= 5) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        return fetchJsonWithRetry(url, attempt + 1);
      }
      throw new Error(`Meta Graph API error: ${JSON.stringify(body.error || body)}`);
    }
    return body;
  } catch (err: any) {
    if (attempt <= 4 && (err?.name === 'TimeoutError' || err?.name === 'AbortError' || err?.code === 'UND_ERR_CONNECT_TIMEOUT')) {
      await new Promise((r) => setTimeout(r, 1500 * attempt));
      return fetchJsonWithRetry(url, attempt + 1);
    }
    throw err;
  }
}

async function ensureTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS vastushikhar_vastu_meta_november_raw_insights (
      LIKE meta_november_raw_insights INCLUDING DEFAULTS INCLUDING CONSTRAINTS
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_vsv_meta_nov_row
      ON vastushikhar_vastu_meta_november_raw_insights (ad_account_id, ad_id, date_start, date_stop);
    CREATE INDEX IF NOT EXISTS idx_vsv_meta_nov_date_start
      ON vastushikhar_vastu_meta_november_raw_insights (date_start);
    CREATE INDEX IF NOT EXISTS idx_vsv_meta_nov_campaign_id
      ON vastushikhar_vastu_meta_november_raw_insights (campaign_id);
    CREATE INDEX IF NOT EXISTS idx_vsv_meta_nov_ad_id
      ON vastushikhar_vastu_meta_november_raw_insights (ad_id);
  `);
}

async function run() {
  if (!ACCESS_TOKEN) {
    throw new Error('META_SYSTEM_USER_ACCESS_TOKEN missing in server/.env');
  }

  await ensureTable();

  const accInfo = await fetchJsonWithRetry(
    `https://graph.facebook.com/${GRAPH_VERSION}/${AD_ACCOUNT_ID}?fields=id,name,timezone_name,currency&access_token=${ACCESS_TOKEN}`
  );
  console.log('Meta Account:', accInfo.name, `(${accInfo.id}, tz=${accInfo.timezone_name}, cur=${accInfo.currency})`);

  // Fetch Nov 2026 ad-level insights in 5-day slices to prevent Meta Graph API timeouts
  const slices = [
    ['2026-11-01', '2026-11-05'],
    ['2026-11-06', '2026-11-10'],
    ['2026-11-11', '2026-11-15'],
    ['2026-11-16', '2026-11-20'],
    ['2026-11-21', '2026-11-25'],
    ['2026-11-26', '2026-11-30'],
  ];

  const novRows: any[] = [];
  for (const [since, until] of slices) {
    let url: string | null =
      `https://graph.facebook.com/${GRAPH_VERSION}/${AD_ACCOUNT_ID}/insights?level=ad` +
      `&time_range=${encodeURIComponent(JSON.stringify({ since, until }))}` +
      `&time_increment=1&fields=${encodeURIComponent(META_INSIGHT_FIELDS)}&limit=100&access_token=${ACCESS_TOKEN}`;
    let sliceCount = 0;
    while (url) {
      const body = await fetchJsonWithRetry(url);
      for (const row of body.data || []) {
        if (row.date_start >= '2026-11-01' && row.date_start <= '2026-11-30') {
          novRows.push(row);
          sliceCount++;
        }
      }
      url = body.paging?.next || null;
    }
    console.log(`Fetched Meta slice ${since}..${until}: ${sliceCount} rows (total=${novRows.length})`);
  }

  // Fetch effective_status & creative metadata only for active Nov ad_ids in batches of 50
  const adMetadataMap = new Map<string, { effective_status: string; creative_id: string | null; creative_name: string | null; thumbnail_url: string | null }>();
  const uniqueAdIds = Array.from(new Set(novRows.map((r) => r.ad_id).filter(Boolean)));
  for (let i = 0; i < uniqueAdIds.length; i += 50) {
    const batchIds = uniqueAdIds.slice(i, i + 50);
    try {
      const metaBatch = await fetchJsonWithRetry(
        `https://graph.facebook.com/${GRAPH_VERSION}/?ids=${encodeURIComponent(batchIds.join(','))}&fields=id,effective_status,creative{id,name,thumbnail_url}&access_token=${ACCESS_TOKEN}`
      );
      for (const adId of batchIds) {
        const ad = metaBatch[adId];
        if (ad) {
          adMetadataMap.set(adId, {
            effective_status: ad.effective_status || 'UNKNOWN',
            creative_id: ad.creative?.id || null,
            creative_name: ad.creative?.name || null,
            thumbnail_url: ad.creative?.thumbnail_url || null,
          });
        }
      }
    } catch {
      // Non-fatal metadata enrichment
    }
  }

  if (novRows.length > 0) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const CHUNK = 25;
      for (let i = 0; i < novRows.length; i += CHUNK) {
        const slice = novRows.slice(i, i + CHUNK);
        const valuesSql: string[] = [];
        const params: any[] = [];
        let idx = 1;
        for (const row of slice) {
          const adMeta = adMetadataMap.get(row.ad_id) || {
            effective_status: 'UNKNOWN',
            creative_id: null,
            creative_name: null,
            thumbnail_url: null,
          };
          const rowVals = [
            row.account_id ? `act_${String(row.account_id).replace(/^act_/, '')}` : AD_ACCOUNT_ID,
            row.account_name || accInfo.name || null,
            row.account_currency || accInfo.currency || 'INR',
            row.campaign_id,
            row.campaign_name,
            row.objective || null,
            row.buying_type || null,
            row.adset_id,
            row.adset_name,
            row.optimization_goal || null,
            row.ad_id,
            row.ad_name,
            adMeta.effective_status,
            adMeta.creative_id,
            adMeta.creative_name,
            adMeta.thumbnail_url,
            row.date_start,
            row.date_stop,
            row.spend ? Number(row.spend) : 0,
            row.impressions ? Number(row.impressions) : 0,
            row.reach ? Number(row.reach) : 0,
            row.frequency ? Number(row.frequency) : 0,
            row.clicks ? Number(row.clicks) : 0,
            row.unique_clicks ? Number(row.unique_clicks) : 0,
            row.ctr ? Number(row.ctr) : 0,
            row.unique_ctr ? Number(row.unique_ctr) : 0,
            row.cpc ? Number(row.cpc) : 0,
            row.cpm ? Number(row.cpm) : 0,
            row.cpp ? Number(row.cpp) : 0,
            row.cost_per_unique_click ? Number(row.cost_per_unique_click) : 0,
            row.inline_link_clicks ? Number(row.inline_link_clicks) : 0,
            row.inline_link_click_ctr ? Number(row.inline_link_click_ctr) : 0,
            row.cost_per_inline_link_click ? Number(row.cost_per_inline_link_click) : 0,
            row.inline_post_engagement ? Number(row.inline_post_engagement) : 0,
            row.cost_per_inline_post_engagement ? Number(row.cost_per_inline_post_engagement) : 0,
            row.social_spend ? Number(row.social_spend) : 0,
            row.outbound_clicks ? JSON.stringify(row.outbound_clicks) : null,
            row.outbound_clicks_ctr ? JSON.stringify(row.outbound_clicks_ctr) : null,
            row.cost_per_outbound_click ? JSON.stringify(row.cost_per_outbound_click) : null,
            row.actions ? JSON.stringify(row.actions) : null,
            row.unique_actions ? JSON.stringify(row.unique_actions) : null,
            row.action_values ? JSON.stringify(row.action_values) : null,
            row.cost_per_action_type ? JSON.stringify(row.cost_per_action_type) : null,
            row.cost_per_unique_action_type ? JSON.stringify(row.cost_per_unique_action_type) : null,
            row.conversions ? JSON.stringify(row.conversions) : null,
            row.conversion_values ? JSON.stringify(row.conversion_values) : null,
            row.cost_per_conversion ? JSON.stringify(row.cost_per_conversion) : null,
            row.purchase_roas ? JSON.stringify(row.purchase_roas) : null,
            row.website_purchase_roas ? JSON.stringify(row.website_purchase_roas) : null,
            row.website_ctr ? JSON.stringify(row.website_ctr) : null,
            row.video_play_actions ? JSON.stringify(row.video_play_actions) : null,
            row.video_p25_watched_actions ? JSON.stringify(row.video_p25_watched_actions) : null,
            row.video_p50_watched_actions ? JSON.stringify(row.video_p50_watched_actions) : null,
            row.video_p75_watched_actions ? JSON.stringify(row.video_p75_watched_actions) : null,
            row.video_p95_watched_actions ? JSON.stringify(row.video_p95_watched_actions) : null,
            row.video_p100_watched_actions ? JSON.stringify(row.video_p100_watched_actions) : null,
            row.video_thruplay_watched_actions ? JSON.stringify(row.video_thruplay_watched_actions) : null,
            row.video_30_sec_watched_actions ? JSON.stringify(row.video_30_sec_watched_actions) : null,
            row.video_avg_time_watched_actions ? JSON.stringify(row.video_avg_time_watched_actions) : null,
            row.quality_ranking || null,
            row.engagement_rate_ranking || null,
            row.conversion_rate_ranking || null,
            JSON.stringify(row),
          ];
          const placeholders: string[] = [];
          for (const v of rowVals) {
            params.push(v);
            placeholders.push(`$${idx++}`);
          }
          valuesSql.push(`(${placeholders.join(',')})`);
        }
        await client.query(
          `
          INSERT INTO vastushikhar_vastu_meta_november_raw_insights (
            ad_account_id, account_name, account_currency,
            campaign_id, campaign_name, objective, buying_type,
            adset_id, adset_name, optimization_goal,
            ad_id, ad_name, effective_status, creative_id, creative_name, thumbnail_url,
            date_start, date_stop, spend, impressions, reach, frequency,
            clicks, unique_clicks, ctr, unique_ctr, cpc, cpm, cpp, cost_per_unique_click,
            inline_link_clicks, inline_link_click_ctr, cost_per_inline_link_click,
            inline_post_engagement, cost_per_inline_post_engagement, social_spend,
            outbound_clicks, outbound_clicks_ctr, cost_per_outbound_click,
            actions, unique_actions, action_values, cost_per_action_type, cost_per_unique_action_type,
            conversions, conversion_values, cost_per_conversion,
            purchase_roas, website_purchase_roas, website_ctr,
            video_play_actions, video_p25_watched_actions, video_p50_watched_actions,
            video_p75_watched_actions, video_p95_watched_actions, video_p100_watched_actions,
            video_thruplay_watched_actions, video_30_sec_watched_actions, video_avg_time_watched_actions,
            quality_ranking, engagement_rate_ranking, conversion_rate_ranking, raw_payload
          ) VALUES ${valuesSql.join(',')}
          ON CONFLICT (ad_account_id, ad_id, date_start, date_stop) DO UPDATE SET
            spend = EXCLUDED.spend,
            impressions = EXCLUDED.impressions,
            reach = EXCLUDED.reach,
            clicks = EXCLUDED.clicks,
            actions = EXCLUDED.actions,
            action_values = EXCLUDED.action_values,
            purchase_roas = EXCLUDED.purchase_roas,
            thumbnail_url = COALESCE(EXCLUDED.thumbnail_url, vastushikhar_vastu_meta_november_raw_insights.thumbnail_url),
            raw_payload = EXCLUDED.raw_payload,
            fetched_at = NOW()
          `,
          params
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  const summary = await pool.query(`
    SELECT
      COUNT(*)::int AS total_rows,
      COUNT(DISTINCT campaign_id)::int AS campaigns,
      COUNT(DISTINCT ad_id)::int AS ads,
      MIN(date_start)::text AS min_dt,
      MAX(date_stop)::text AS max_dt,
      COALESCE(SUM(spend), 0)::numeric(12,2) AS total_spend,
      COALESCE(SUM(impressions), 0)::bigint AS total_impressions,
      COALESCE(SUM(clicks), 0)::bigint AS total_clicks
    FROM vastushikhar_vastu_meta_november_raw_insights
  `);
  console.log('VSV_META_NOV_SUMMARY:', JSON.stringify({ fetched: novRows.length, ...summary.rows[0] }));
  await pool.end();
}

run()
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('VastuShikhar Vastu Meta fetch failed:', err);
    await pool.end();
    process.exit(1);
  });
