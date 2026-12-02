import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config();

const META_INSIGHT_FIELDS = [
  'account_id',
  'account_name',
  'account_currency',
  'campaign_id',
  'campaign_name',
  'objective',
  'buying_type',
  'adset_id',
  'adset_name',
  'optimization_goal',
  'ad_id',
  'ad_name',
  'date_start',
  'date_stop',
  'spend',
  'impressions',
  'reach',
  'frequency',
  'clicks',
  'unique_clicks',
  'ctr',
  'unique_ctr',
  'cpc',
  'cpm',
  'cpp',
  'cost_per_unique_click',
  'inline_link_clicks',
  'inline_link_click_ctr',
  'cost_per_inline_link_click',
  'inline_post_engagement',
  'cost_per_inline_post_engagement',
  'social_spend',
  'outbound_clicks',
  'outbound_clicks_ctr',
  'cost_per_outbound_click',
  'actions',
  'unique_actions',
  'action_values',
  'cost_per_action_type',
  'cost_per_unique_action_type',
  'conversions',
  'conversion_values',
  'cost_per_conversion',
  'purchase_roas',
  'website_purchase_roas',
  'website_ctr',
  'video_play_actions',
  'video_p25_watched_actions',
  'video_p50_watched_actions',
  'video_p75_watched_actions',
  'video_p95_watched_actions',
  'video_p100_watched_actions',
  'video_thruplay_watched_actions',
  'video_30_sec_watched_actions',
  'video_avg_time_watched_actions',
  'quality_ranking',
  'engagement_rate_ranking',
  'conversion_rate_ranking',
].join(',');

async function fetchJsonWithRetry(url: string, retries = 3): Promise<any> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const res = await fetch(url);
    const body = (await res.json()) as any;
    if (!body.error) return body;
    // Retry on transient Meta Graph overload (Code 1 or 2 or 17)
    if ((body.error.code === 1 || body.error.code === 2 || body.error.code === 17) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 1500 * attempt));
      continue;
    }
    throw new Error(`Meta Graph API Error (${body.error.code}): ${body.error.message}`);
  }
}

async function fetchNovemberMeta() {
  const token = process.env.META_SYSTEM_USER_ACCESS_TOKEN;
  const adAccountId = process.env.META_AD_ACCOUNT_ID || 'act_845822215217013';
  const version = process.env.META_GRAPH_API_VERSION || 'v21.0';

  if (!token || token.length < 20) {
    throw new Error('META_SYSTEM_USER_ACCESS_TOKEN missing in server/.env');
  }

  console.log('============================================================');
  console.log(`Fetching FULL November 2026 Meta Insights (${adAccountId})`);
  console.log('Range: 2026-11-01 to 2026-11-30 (day-by-day ad-level)');
  console.log('Target Table: meta_november_raw_insights (standalone)');
  console.log('============================================================');

  // 1. Fetch Ad metadata (status + creative details) map in small pages
  const adMetaMap = new Map<string, { effectiveStatus?: string; creativeId?: string; creativeName?: string; thumbnailUrl?: string }>();
  let adsNextUrl: string | null =
    `https://graph.facebook.com/${version}/${adAccountId}/ads?fields=id,name,effective_status,creative{id,name,thumbnail_url}&limit=100&access_token=${encodeURIComponent(token)}`;

  try {
    while (adsNextUrl) {
      const body = await fetchJsonWithRetry(adsNextUrl);
      for (const ad of body.data || []) {
        adMetaMap.set(ad.id, {
          effectiveStatus: ad.effective_status,
          creativeId: ad.creative?.id,
          creativeName: ad.creative?.name,
          thumbnailUrl: ad.creative?.thumbnail_url,
        });
      }
      adsNextUrl = body.paging?.next || null;
    }
    console.log(`Loaded metadata for ${adMetaMap.size} Meta ads.`);
  } catch (err: any) {
    console.warn(`Warning: Ad creative metadata preload skipped (${err.message}); continuing insights fetch...`);
  }

  // 2. Fetch daily insights day-by-day across Nov 01..30 to prevent Meta Error Code 1
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  let totalFetched = 0;

  for (let day = 1; day <= 30; day++) {
    const dayStr = String(day).padStart(2, '0');
    const dateIso = `2026-11-${dayStr}`;
    let insightsUrl: string | null =
      `https://graph.facebook.com/${version}/${adAccountId}/insights?level=ad&time_increment=1&time_range=${encodeURIComponent(
        JSON.stringify({ since: dateIso, until: dateIso })
      )}&fields=${encodeURIComponent(META_INSIGHT_FIELDS)}&limit=50&access_token=${encodeURIComponent(token)}`;

    let dayCount = 0;

    while (insightsUrl) {
      const body = await fetchJsonWithRetry(insightsUrl);

      for (const row of body.data || []) {
        totalFetched++;
        dayCount++;
        const meta = adMetaMap.get(row.ad_id) || {};

        await pool.query(
          `INSERT INTO meta_november_raw_insights (
            ad_account_id, account_name, account_currency,
            campaign_id, campaign_name, objective, buying_type,
            adset_id, adset_name, optimization_goal,
            ad_id, ad_name, effective_status, creative_id, creative_name, thumbnail_url,
            date_start, date_stop,
            spend, impressions, reach, frequency, clicks, unique_clicks,
            ctr, unique_ctr, cpc, cpm, cpp, cost_per_unique_click,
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
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
            $11,$12,$13,$14,$15,$16,$17,$18,$19,$20,
            $21,$22,$23,$24,$25,$26,$27,$28,$29,$30,
            $31,$32,$33,$34,$35,$36,$37,$38,$39,$40,
            $41,$42,$43,$44,$45,$46,$47,$48,$49,$50,
            $51,$52,$53,$54,$55,$56,$57,$58,$59,$60,
            $61,$62,$63
          )
          ON CONFLICT (ad_account_id, ad_id, date_start, date_stop) DO UPDATE SET
            spend = EXCLUDED.spend,
            impressions = EXCLUDED.impressions,
            clicks = EXCLUDED.clicks,
            actions = EXCLUDED.actions,
            action_values = EXCLUDED.action_values,
            raw_payload = EXCLUDED.raw_payload,
            fetched_at = NOW()`,
          [
            row.account_id || adAccountId,
            row.account_name || null,
            row.account_currency || null,
            row.campaign_id || null,
            row.campaign_name || null,
            row.objective || null,
            row.buying_type || null,
            row.adset_id || null,
            row.adset_name || null,
            row.optimization_goal || null,
            row.ad_id,
            row.ad_name || null,
            meta.effectiveStatus || null,
            meta.creativeId || null,
            meta.creativeName || null,
            meta.thumbnailUrl || null,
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

      insightsUrl = body.paging?.next || null;
    }

    console.log(`  ${dateIso} -> stored ${dayCount} ad insight rows`);
  }

  const summary = await pool.query('SELECT count(*), min(date_start) AS min_dt, max(date_stop) AS max_dt, coalesce(sum(spend),0) AS total_spend FROM meta_november_raw_insights');
  console.log('============================================================');
  console.log('✔ November 2026 Meta Ads Fetch Complete!');
  console.log('  Total rows fetched:', totalFetched);
  console.log('  DB Summary:', summary.rows[0]);
  console.log('============================================================');
  await pool.end();
}

fetchNovemberMeta()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Meta fetch failed:', err.message);
    process.exit(1);
  });
