import path from 'path';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('supabase.com')
    ? { rejectUnauthorized: false }
    : undefined,
});

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || 'v21.0';
const AD_ACCOUNT_ID = process.env.META_AD_ACCOUNT_ID || 'act_845822215217013';
const ACCESS_TOKEN = process.env.META_SYSTEM_USER_ACCESS_TOKEN;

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
  const res = await fetch(url);
  const body: any = await res.json();
  if (!res.ok || body.error) {
    const code = body?.error?.code;
    if ((code === 1 || code === 2 || code === 17 || res.status >= 500 || res.status === 429) && attempt <= 5) {
      const waitMs = 1500 * attempt;
      await new Promise((r) => setTimeout(r, waitMs));
      return fetchJsonWithRetry(url, attempt + 1);
    }
    throw new Error(`Meta Graph API error: ${JSON.stringify(body.error || body)}`);
  }
  return body;
}

async function ensurePreNovemberMetaTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS meta_pre_november_raw_insights (
      LIKE meta_november_raw_insights INCLUDING DEFAULTS INCLUDING CONSTRAINTS
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_meta_pre_nov_row ON meta_pre_november_raw_insights (ad_account_id, ad_id, date_start, date_stop);
    CREATE INDEX IF NOT EXISTS idx_meta_pre_nov_date_start ON meta_pre_november_raw_insights (date_start);
    CREATE INDEX IF NOT EXISTS idx_meta_pre_nov_campaign_id ON meta_pre_november_raw_insights (campaign_id);
    CREATE INDEX IF NOT EXISTS idx_meta_pre_nov_ad_id ON meta_pre_november_raw_insights (ad_id);
  `);
}

async function fetchPreNovemberMeta() {
  if (!ACCESS_TOKEN) {
    throw new Error('META_SYSTEM_USER_ACCESS_TOKEN missing in .env');
  }

  await ensurePreNovemberMetaTable();

  const accInfo = await fetchJsonWithRetry(
    `https://graph.facebook.com/${GRAPH_VERSION}/${AD_ACCOUNT_ID}?fields=id,name,created_time,timezone_name,currency&access_token=${ACCESS_TOKEN}`
  );
  console.log('Meta Account:', accInfo.name, '| created_time:', accInfo.created_time);

  // Discover active pre-November months using date_preset=maximum
  const monthlyUrl = `https://graph.facebook.com/${GRAPH_VERSION}/${AD_ACCOUNT_ID}/insights?level=account&date_preset=maximum&time_increment=monthly&fields=date_start,date_stop,spend&limit=500&access_token=${ACCESS_TOKEN}`;
  const monthlyBody = await fetchJsonWithRetry(monthlyUrl);
  const preNovMonths: Array<{ date_start: string; date_stop: string; spend: string }> =
    (monthlyBody.data || []).filter((d: any) => d.date_start < '2026-11-01');

  if (preNovMonths.length === 0) {
    console.log('No pre-November Meta Ads insights found.');
    await pool.end();
    return;
  }

  preNovMonths.sort((a, b) => a.date_start.localeCompare(b.date_start));
  const earliestMonthStart = preNovMonths[0].date_start;
  console.log(`Active pre-Nov months (${earliestMonthStart} -> 2026-10-31):`, preNovMonths.map((m) => `${m.date_start}:${m.spend}`).join(', '));

  // Preload ad creative metadata (effective_status, creative_id, creative_name, thumbnail_url) in compact pages
  const adMetadataMap = new Map<string, { effective_status: string; creative_id: string | null; creative_name: string | null; thumbnail_url: string | null }>();
  let adsUrl: string | null = `https://graph.facebook.com/${GRAPH_VERSION}/${AD_ACCOUNT_ID}/ads?fields=id,effective_status,creative{id,name,thumbnail_url}&limit=25&access_token=${ACCESS_TOKEN}`;
  while (adsUrl) {
    try {
      const adsBody = await fetchJsonWithRetry(adsUrl);
      for (const ad of adsBody.data || []) {
        adMetadataMap.set(ad.id, {
          effective_status: ad.effective_status || 'UNKNOWN',
          creative_id: ad.creative?.id || null,
          creative_name: ad.creative?.name || null,
          thumbnail_url: ad.creative?.thumbnail_url || null,
        });
      }
      adsUrl = adsBody.paging?.next || null;
    } catch (err: any) {
      console.warn('Skipping remainder of /ads preload due to Meta complexity limit:', err.message);
      adsUrl = null;
    }
  }
  console.log(`Preloaded ${adMetadataMap.size} ad metadata records.`);

  const startDate = new Date(`${earliestMonthStart}T00:00:00Z`);
  const endDate = new Date('2026-10-31T00:00:00Z');
  let totalInserted = 0;

  for (let d = new Date(startDate); d.getTime() <= endDate.getTime(); d.setUTCDate(d.getUTCDate() + 1)) {
    const dateIso = d.toISOString().slice(0, 10);
    if (dateIso >= '2026-11-01') continue;

    let insightsUrl: string | null =
      `https://graph.facebook.com/${GRAPH_VERSION}/${AD_ACCOUNT_ID}/insights?level=ad` +
      `&time_range=${encodeURIComponent(JSON.stringify({ since: dateIso, until: dateIso }))}` +
      `&time_increment=1&fields=${encodeURIComponent(META_INSIGHT_FIELDS)}&limit=100&access_token=${ACCESS_TOKEN}`;

    let dayRows: any[] = [];
    while (insightsUrl) {
      const body = await fetchJsonWithRetry(insightsUrl);
      for (const row of body.data || []) {
        if (row.date_start < '2026-11-01' && row.date_stop < '2026-11-01') {
          dayRows.push(row);
        }
      }
      insightsUrl = body.paging?.next || null;
    }

    if (dayRows.length === 0) continue;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const row of dayRows) {
        const adMeta = adMetadataMap.get(row.ad_id) || {
          effective_status: 'UNKNOWN',
          creative_id: null,
          creative_name: null,
          thumbnail_url: null,
        };

        await client.query(
          `
          INSERT INTO meta_pre_november_raw_insights (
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
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
            $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
            $31, $32, $33, $34, $35, $36, $37, $38, $39, $40,
            $41, $42, $43, $44, $45, $46, $47, $48, $49, $50,
            $51, $52, $53, $54, $55, $56, $57, $58, $59, $60,
            $61, $62, $63
          )
          ON CONFLICT (ad_account_id, ad_id, date_start, date_stop) DO UPDATE SET
            spend = EXCLUDED.spend,
            impressions = EXCLUDED.impressions,
            reach = EXCLUDED.reach,
            clicks = EXCLUDED.clicks,
            actions = EXCLUDED.actions,
            action_values = EXCLUDED.action_values,
            purchase_roas = EXCLUDED.purchase_roas,
            thumbnail_url = COALESCE(EXCLUDED.thumbnail_url, meta_pre_november_raw_insights.thumbnail_url),
            raw_payload = EXCLUDED.raw_payload,
            fetched_at = NOW()
          `,
          [
            AD_ACCOUNT_ID,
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
            row.impressions ? parseInt(row.impressions, 10) : 0,
            row.reach ? parseInt(row.reach, 10) : 0,
            row.frequency ? Number(row.frequency) : 0,
            row.clicks ? parseInt(row.clicks, 10) : 0,
            row.unique_clicks ? parseInt(row.unique_clicks, 10) : 0,
            row.ctr ? Number(row.ctr) : 0,
            row.unique_ctr ? Number(row.unique_ctr) : 0,
            row.cpc ? Number(row.cpc) : 0,
            row.cpm ? Number(row.cpm) : 0,
            row.cpp ? Number(row.cpp) : 0,
            row.cost_per_unique_click ? Number(row.cost_per_unique_click) : 0,
            row.inline_link_clicks ? parseInt(row.inline_link_clicks, 10) : 0,
            row.inline_link_click_ctr ? Number(row.inline_link_click_ctr) : 0,
            row.cost_per_inline_link_click ? Number(row.cost_per_inline_link_click) : 0,
            row.inline_post_engagement ? parseInt(row.inline_post_engagement, 10) : 0,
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
          ]
        );
      }
      await client.query('COMMIT');
      totalInserted += dayRows.length;
      console.log(`  ${dateIso} -> stored ${dayRows.length} ad rows`);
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
      MIN(date_start)::text AS min_dt,
      MAX(date_stop)::text AS max_dt,
      COALESCE(SUM(spend), 0)::numeric(12,2) AS total_spend,
      COUNT(*) FILTER (WHERE date_start >= '2026-11-01')::int AS nov_plus_rows
    FROM meta_pre_november_raw_insights
  `);
  console.log('META_PRE_NOV_SUMMARY:', JSON.stringify({ totalInserted, ...summary.rows[0] }));
  await pool.end();
}

fetchPreNovemberMeta()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Pre-November Meta fetch failed:', err);
    process.exit(1);
  });
