import { eq, desc, and, gte, lte, sql } from 'drizzle-orm';
import { db } from '../../database/client';
import {
  metaAdAccounts,
  metaCampaigns,
  metaAdSets,
  metaAds,
  metaInsightsDaily,
  metaInsightsRealtime,
  metaSyncRuns,
  metaSyncErrors,
  companies,
} from '../../database/schema/index';
import { env } from '../../config/env';
import {
  extractAllMetaMetrics,
  RawMetaInsightRecord,
  ExtractedMetaMetrics,
} from './meta-metrics.extractor';
import { journeysService } from '../journeys/journeys.service';

export class MetaAdsService {
  /**
   * Check connection status of Meta Marketing API
   */
  async getConnectionStatus() {
    const hasToken = !!env.META_SYSTEM_USER_ACCESS_TOKEN && env.META_SYSTEM_USER_ACCESS_TOKEN.length > 20;

    const [lastSync] = await db
      .select()
      .from(metaSyncRuns)
      .orderBy(desc(metaSyncRuns.startedAt))
      .limit(1);

    const [account] = await db
      .select()
      .from(metaAdAccounts)
      .where(eq(metaAdAccounts.metaActId, env.META_AD_ACCOUNT_ID))
      .limit(1);

    const [realtimeCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(metaInsightsRealtime);

    const [dailyCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(metaInsightsDaily);

    return {
      connected: hasToken,
      mode: hasToken ? 'LIVE_GRAPH_API' : 'MOCK_SANDBOX',
      adAccountId: env.META_AD_ACCOUNT_ID,
      apiVersion: env.META_GRAPH_API_VERSION,
      accountName: account?.name || 'Vastu Wheel Lead Gen Ad Account',
      recordsStored: {
        realtimeInsightsToday: Number(realtimeCount?.count || 0),
        dailyHistoricalInsights: Number(dailyCount?.count || 0),
      },
      lastSync: lastSync
        ? {
            id: lastSync.id,
            status: lastSync.status,
            syncType: lastSync.syncType,
            recordsFetched: lastSync.recordsFetched,
            recordsUpdated: lastSync.recordsUpdated,
            startedAt: lastSync.startedAt,
            completedAt: lastSync.completedAt,
          }
        : null,
    };
  }

  /**
   * Helper to ensure the target Ad Account exists in DB
   */
  private async getOrCreateAdAccount() {
    let account = (
      await db
        .select()
        .from(metaAdAccounts)
        .where(eq(metaAdAccounts.metaActId, env.META_AD_ACCOUNT_ID))
        .limit(1)
    )[0];

    if (!account) {
      let [comp] = await db
        .select()
        .from(companies)
        .where(eq(companies.code, 'GLOBALINCH'))
        .limit(1);

      if (!comp) {
        [comp] = await db.select().from(companies).limit(1);
      }

      if (!comp) {
        throw new Error('No company found to associate with Meta Ad Account');
      }

      const [newAcc] = await db
        .insert(metaAdAccounts)
        .values({
          companyId: comp.id,
          metaActId: env.META_AD_ACCOUNT_ID,
          name: 'Vastu Wheel Lead Gen Ad Account',
          accountStatus: 1,
        })
        .returning();
      account = newAcc;
    }

    return account;
  }

  /**
   * Synchronize campaigns metadata (Read-Only)
   */
  async syncCampaigns(): Promise<{ success: boolean; mode: string; syncRunId: string; fetched: number; updated: number }> {
    const account = await this.getOrCreateAdAccount();

    const [syncRun] = await db
      .insert(metaSyncRuns)
      .values({
        adAccountId: account.id,
        syncType: 'CAMPAIGNS',
        status: 'RUNNING',
      })
      .returning();

    const isLive = !!env.META_SYSTEM_USER_ACCESS_TOKEN && env.META_SYSTEM_USER_ACCESS_TOKEN.length > 20;

    try {
      if (isLive) {
        const url = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.META_AD_ACCOUNT_ID}/campaigns?fields=id,name,objective,status,daily_budget,lifetime_budget,start_time,stop_time&access_token=${env.META_SYSTEM_USER_ACCESS_TOKEN}`;
        const response = await fetch(url);
        const data = (await response.json()) as any;

        if (data.error) {
          throw new Error(`Meta API error: ${data.error.message} (Code: ${data.error.code})`);
        }

        let updated = 0;
        const campaignsData = data.data || [];

        for (const c of campaignsData) {
          await db
            .insert(metaCampaigns)
            .values({
              adAccountId: account.id,
              metaCampaignId: c.id,
              name: c.name,
              objective: c.objective || 'OUTCOME_LEADS',
              status: c.status || 'ACTIVE',
              dailyBudgetPaise: c.daily_budget ? parseInt(c.daily_budget, 10) : null,
              lifetimeBudgetPaise: c.lifetime_budget ? parseInt(c.lifetime_budget, 10) : null,
              startTime: c.start_time ? new Date(c.start_time) : null,
              stopTime: c.stop_time ? new Date(c.stop_time) : null,
            })
            .onConflictDoUpdate({
              target: metaCampaigns.metaCampaignId,
              set: {
                name: c.name,
                status: c.status,
                dailyBudgetPaise: c.daily_budget ? parseInt(c.daily_budget, 10) : null,
                updatedAt: new Date(),
              },
            });
          updated++;
        }

        await db
          .update(metaSyncRuns)
          .set({
            status: 'SUCCESS',
            recordsFetched: campaignsData.length,
            recordsUpdated: updated,
            completedAt: new Date(),
          })
          .where(eq(metaSyncRuns.id, syncRun.id));

        return { success: true, mode: 'LIVE_GRAPH_API', syncRunId: syncRun.id, fetched: campaignsData.length, updated };
      } else {
        // Fallback placeholder sync when token pending
        const existingCampaigns = await db.select().from(metaCampaigns).where(eq(metaCampaigns.adAccountId, account.id));
        await db
          .update(metaSyncRuns)
          .set({
            status: 'SUCCESS',
            recordsFetched: existingCampaigns.length,
            recordsUpdated: existingCampaigns.length,
            completedAt: new Date(),
          })
          .where(eq(metaSyncRuns.id, syncRun.id));

        return { success: true, mode: 'AWAITING_CREDENTIALS', syncRunId: syncRun.id, fetched: existingCampaigns.length, updated: existingCampaigns.length };
      }
    } catch (err: any) {
      await db
        .update(metaSyncRuns)
        .set({ status: 'FAILED', errorDetails: err.message, completedAt: new Date() })
        .where(eq(metaSyncRuns.id, syncRun.id));

      await db.insert(metaSyncErrors).values({
        syncRunId: syncRun.id,
        errorCode: 'SYNC_ERROR',
        message: err.message,
      });

      throw err;
    }
  }

  /**
   * DATASET A: Intraday Realtime Insights Sync (Today's performance)
   * Corresponds to Google Apps Script A logic
   */
  async syncRealtimeIntraday(): Promise<{ success: boolean; mode: string; syncRunId: string; fetched: number; updated: number }> {
    const account = await this.getOrCreateAdAccount();

    const [syncRun] = await db
      .insert(metaSyncRuns)
      .values({
        adAccountId: account.id,
        syncType: 'INSIGHTS_REALTIME',
        status: 'RUNNING',
      })
      .returning();

    const isLive = !!env.META_SYSTEM_USER_ACCESS_TOKEN && env.META_SYSTEM_USER_ACCESS_TOKEN.length > 20;

    try {
      let records: RawMetaInsightRecord[] = [];

      if (isLive) {
        const fields = 'date_start,date_stop,campaign_id,campaign_name,spend,reach,impressions,frequency,cpm,clicks,outbound_clicks,actions,action_values';
        const url = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.META_AD_ACCOUNT_ID}/insights?level=campaign&date_preset=today&fields=${fields}&access_token=${env.META_SYSTEM_USER_ACCESS_TOKEN}`;
        
        const response = await fetch(url);
        const data = (await response.json()) as any;

        if (data.error) {
          throw new Error(`Meta API error: ${data.error.message} (Code: ${data.error.code})`);
        }

        records = data.data || [];
      } else {
        // Return clean zero sync without fabricating data
        records = [];
      }

      let updated = 0;
      for (const raw of records) {
        const metrics: ExtractedMetaMetrics = extractAllMetaMetrics(raw);

        // Link with metaCampaigns record if exists
        const [matchedCamp] = await db
          .select({ id: metaCampaigns.id })
          .from(metaCampaigns)
          .where(eq(metaCampaigns.metaCampaignId, metrics.campaignId))
          .limit(1);

        await db
          .insert(metaInsightsRealtime)
          .values({
            adAccountId: account.id,
            campaignId: matchedCamp?.id || null,
            metaCampaignId: metrics.campaignId,
            campaignName: metrics.campaignName,
            reportingDate: metrics.reportingDate,
            spendPaise: metrics.spendPaise,
            reach: metrics.reach,
            impressions: metrics.impressions,
            frequency: metrics.frequency.toString(),
            cpmPaise: metrics.cpmPaise,
            clicks: metrics.clicks,
            outboundClicks: metrics.outboundClicks,
            ctr: metrics.ctr.toString(),
            landingPageViews: metrics.landingPageViews,
            addToCart: metrics.addToCart,
            initiateCheckout: metrics.initiateCheckout,
            leadsCount: metrics.leadsCount,
            addPaymentInfo: metrics.addPaymentInfo,
            purchasesCount: metrics.purchasesCount,
            purchaseValuePaise: metrics.purchaseValuePaise,
            roas: metrics.roas.toString(),
            apvPaise: metrics.apvPaise,
            obcToLpvPct: metrics.obcToLpvPct.toString(),
            lpvToAtcPct: metrics.lpvToAtcPct.toString(),
            atcToCiPct: metrics.atcToCiPct.toString(),
            lpvToCiPct: metrics.lpvToCiPct.toString(),
            ciToPurPct: metrics.ciToPurPct.toString(),
            lpvToPurPct: metrics.lpvToPurPct.toString(),
            rawInsights: raw as any,
            lastSyncedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [metaInsightsRealtime.adAccountId, metaInsightsRealtime.metaCampaignId, metaInsightsRealtime.reportingDate],
            set: {
              campaignName: metrics.campaignName,
              spendPaise: metrics.spendPaise,
              reach: metrics.reach,
              impressions: metrics.impressions,
              frequency: metrics.frequency.toString(),
              cpmPaise: metrics.cpmPaise,
              clicks: metrics.clicks,
              outboundClicks: metrics.outboundClicks,
              ctr: metrics.ctr.toString(),
              landingPageViews: metrics.landingPageViews,
              addToCart: metrics.addToCart,
              initiateCheckout: metrics.initiateCheckout,
              leadsCount: metrics.leadsCount,
              addPaymentInfo: metrics.addPaymentInfo,
              purchasesCount: metrics.purchasesCount,
              purchaseValuePaise: metrics.purchaseValuePaise,
              roas: metrics.roas.toString(),
              apvPaise: metrics.apvPaise,
              obcToLpvPct: metrics.obcToLpvPct.toString(),
              lpvToAtcPct: metrics.lpvToAtcPct.toString(),
              atcToCiPct: metrics.atcToCiPct.toString(),
              lpvToCiPct: metrics.lpvToCiPct.toString(),
              ciToPurPct: metrics.ciToPurPct.toString(),
              lpvToPurPct: metrics.lpvToPurPct.toString(),
              rawInsights: raw as any,
              lastSyncedAt: new Date(),
            },
          });
        updated++;
      }

      await db
        .update(metaSyncRuns)
        .set({
          status: 'SUCCESS',
          recordsFetched: records.length,
          recordsUpdated: updated,
          completedAt: new Date(),
        })
        .where(eq(metaSyncRuns.id, syncRun.id));

      if (isLive) {
        const todayIso = new Date().toISOString().split('T')[0];
        await this.syncAdLevelInsightsToJourneys(todayIso, todayIso, false).catch((e: any) =>
          console.warn('[Meta Sync] Realtime ad-level auto-merge warning:', e?.message)
        );
      }

      return {
        success: true,
        mode: isLive ? 'LIVE_GRAPH_API' : 'AWAITING_CREDENTIALS',
        syncRunId: syncRun.id,
        fetched: records.length,
        updated,
      };
    } catch (err: any) {
      await db
        .update(metaSyncRuns)
        .set({ status: 'FAILED', errorDetails: err.message, completedAt: new Date() })
        .where(eq(metaSyncRuns.id, syncRun.id));

      await db.insert(metaSyncErrors).values({
        syncRunId: syncRun.id,
        errorCode: 'SYNC_REALTIME_ERROR',
        message: err.message,
      });

      throw err;
    }
  }

  /**
   * DATASET B: Historical Daily Insights Backfill (LAST 30 DAYS ONLY)
   * Corresponds to Google Apps Script B logic
   */
  async backfillHistoricalDaily30Days(): Promise<{ success: boolean; mode: string; syncRunId: string; fetched: number; updated: number; dateRange: { since: string; until: string } }> {
    const account = await this.getOrCreateAdAccount();

    const [syncRun] = await db
      .insert(metaSyncRuns)
      .values({
        adAccountId: account.id,
        syncType: 'INSIGHTS_HISTORICAL_30D',
        status: 'RUNNING',
      })
      .returning();

    // Strict 30-day boundary calculation
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const since = thirtyDaysAgo.toISOString().split('T')[0];
    const until = now.toISOString().split('T')[0];

    const isLive = !!env.META_SYSTEM_USER_ACCESS_TOKEN && env.META_SYSTEM_USER_ACCESS_TOKEN.length > 20;

    try {
      let records: RawMetaInsightRecord[] = [];

      if (isLive) {
        const fields = 'date_start,date_stop,campaign_id,campaign_name,spend,reach,impressions,frequency,cpm,clicks,outbound_clicks,actions,action_values';
        const timeRange = JSON.stringify({ since, until });
        const url = `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}/${env.META_AD_ACCOUNT_ID}/insights?level=campaign&time_range=${encodeURIComponent(timeRange)}&time_increment=1&limit=500&fields=${fields}&access_token=${env.META_SYSTEM_USER_ACCESS_TOKEN}`;

        const response = await fetch(url);
        const data = (await response.json()) as any;

        if (data.error) {
          throw new Error(`Meta API error: ${data.error.message} (Code: ${data.error.code})`);
        }

        records = data.data || [];
      } else {
        // Zero synthetic backfill
        records = [];
      }

      let updated = 0;
      for (const raw of records) {
        const metrics: ExtractedMetaMetrics = extractAllMetaMetrics(raw);

        const [matchedCamp] = await db
          .select({ id: metaCampaigns.id })
          .from(metaCampaigns)
          .where(eq(metaCampaigns.metaCampaignId, metrics.campaignId))
          .limit(1);

        await db
          .insert(metaInsightsDaily)
          .values({
            adAccountId: account.id,
            campaignId: matchedCamp?.id || null,
            metaCampaignId: metrics.campaignId,
            campaignName: metrics.campaignName,
            date: metrics.reportingDate,
            spendPaise: metrics.spendPaise,
            reach: metrics.reach,
            impressions: metrics.impressions,
            frequency: metrics.frequency.toString(),
            cpmPaise: metrics.cpmPaise,
            clicks: metrics.clicks,
            outboundClicks: metrics.outboundClicks,
            ctr: metrics.ctr.toString(),
            landingPageViews: metrics.landingPageViews,
            addToCart: metrics.addToCart,
            initiateCheckout: metrics.initiateCheckout,
            leadsCount: metrics.leadsCount,
            addPaymentInfo: metrics.addPaymentInfo,
            purchasesCount: metrics.purchasesCount,
            purchaseValuePaise: metrics.purchaseValuePaise,
            roas: metrics.roas.toString(),
            apvPaise: metrics.apvPaise,
            obcToLpvPct: metrics.obcToLpvPct.toString(),
            lpvToAtcPct: metrics.lpvToAtcPct.toString(),
            atcToCiPct: metrics.atcToCiPct.toString(),
            lpvToCiPct: metrics.lpvToCiPct.toString(),
            ciToPurPct: metrics.ciToPurPct.toString(),
            lpvToPurPct: metrics.lpvToPurPct.toString(),
            rawInsights: raw as any,
          })
          .onConflictDoUpdate({
            target: [metaInsightsDaily.adAccountId, metaInsightsDaily.metaCampaignId, metaInsightsDaily.date],
            set: {
              campaignName: metrics.campaignName,
              spendPaise: metrics.spendPaise,
              reach: metrics.reach,
              impressions: metrics.impressions,
              frequency: metrics.frequency.toString(),
              cpmPaise: metrics.cpmPaise,
              clicks: metrics.clicks,
              outboundClicks: metrics.outboundClicks,
              ctr: metrics.ctr.toString(),
              landingPageViews: metrics.landingPageViews,
              addToCart: metrics.addToCart,
              initiateCheckout: metrics.initiateCheckout,
              leadsCount: metrics.leadsCount,
              addPaymentInfo: metrics.addPaymentInfo,
              purchasesCount: metrics.purchasesCount,
              purchaseValuePaise: metrics.purchaseValuePaise,
              roas: metrics.roas.toString(),
              apvPaise: metrics.apvPaise,
              obcToLpvPct: metrics.obcToLpvPct.toString(),
              lpvToAtcPct: metrics.lpvToAtcPct.toString(),
              atcToCiPct: metrics.atcToCiPct.toString(),
              lpvToCiPct: metrics.lpvToCiPct.toString(),
              ciToPurPct: metrics.ciToPurPct.toString(),
              lpvToPurPct: metrics.lpvToPurPct.toString(),
              rawInsights: raw as any,
              updatedAt: new Date(),
            },
          });
        updated++;
      }

      await db
        .update(metaSyncRuns)
        .set({
          status: 'SUCCESS',
          recordsFetched: records.length,
          recordsUpdated: updated,
          completedAt: new Date(),
        })
        .where(eq(metaSyncRuns.id, syncRun.id));

      if (isLive) {
        await this.syncAdLevelInsightsToJourneys(since, until, true).catch((e: any) =>
          console.warn('[Meta Backfill] Ad-level auto-merge warning:', e?.message)
        );
      }

      return {
        success: true,
        mode: isLive ? 'LIVE_GRAPH_API' : 'AWAITING_CREDENTIALS',
        syncRunId: syncRun.id,
        fetched: records.length,
        updated,
        dateRange: { since, until },
      };
    } catch (err: any) {
      await db
        .update(metaSyncRuns)
        .set({ status: 'FAILED', errorDetails: err.message, completedAt: new Date() })
        .where(eq(metaSyncRuns.id, syncRun.id));

      await db.insert(metaSyncErrors).values({
        syncRunId: syncRun.id,
        errorCode: 'SYNC_HISTORICAL_ERROR',
        message: err.message,
      });

      throw err;
    }
  }

  /**
   * Get Realtime Intraday Performance
   */
  async getRealtimeInsights() {
    return db
      .select()
      .from(metaInsightsRealtime)
      .orderBy(desc(metaInsightsRealtime.spendPaise));
  }

  /**
   * Get Daily Historical Performance (default 30 days)
   */
  async getDailyInsights(days: number = 30) {
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    return db
      .select()
      .from(metaInsightsDaily)
      .where(gte(metaInsightsDaily.date, cutoffDate))
      .orderBy(desc(metaInsightsDaily.date));
  }

  /**
   * Get Aggregated Marketing Summary
   */
  async getInsightsSummary() {
    const [dailyAgg] = await db
      .select({
        totalSpendPaise: sql<number>`coalesce(sum(${metaInsightsDaily.spendPaise}), 0)`,
        totalImpressions: sql<number>`coalesce(sum(${metaInsightsDaily.impressions}), 0)`,
        totalClicks: sql<number>`coalesce(sum(${metaInsightsDaily.clicks}), 0)`,
        totalOutboundClicks: sql<number>`coalesce(sum(${metaInsightsDaily.outboundClicks}), 0)`,
        totalLeads: sql<number>`coalesce(sum(${metaInsightsDaily.leadsCount}), 0)`,
        totalPurchases: sql<number>`coalesce(sum(${metaInsightsDaily.purchasesCount}), 0)`,
        totalPurchaseValuePaise: sql<number>`coalesce(sum(${metaInsightsDaily.purchaseValuePaise}), 0)`,
      })
      .from(metaInsightsDaily);

    const [realtimeAgg] = await db
      .select({
        todaySpendPaise: sql<number>`coalesce(sum(${metaInsightsRealtime.spendPaise}), 0)`,
        todayLeads: sql<number>`coalesce(sum(${metaInsightsRealtime.leadsCount}), 0)`,
        todayPurchases: sql<number>`coalesce(sum(${metaInsightsRealtime.purchasesCount}), 0)`,
        todayPurchaseValuePaise: sql<number>`coalesce(sum(${metaInsightsRealtime.purchaseValuePaise}), 0)`,
      })
      .from(metaInsightsRealtime);

    const spendRupees = Number(dailyAgg?.totalSpendPaise || 0) / 100;
    const purchaseValRupees = Number(dailyAgg?.totalPurchaseValuePaise || 0) / 100;
    const leads = Number(dailyAgg?.totalLeads || 0);
    const purchases = Number(dailyAgg?.totalPurchases || 0);

    return {
      historical30Days: {
        totalSpend: spendRupees,
        totalImpressions: Number(dailyAgg?.totalImpressions || 0),
        totalClicks: Number(dailyAgg?.totalClicks || 0),
        totalOutboundClicks: Number(dailyAgg?.totalOutboundClicks || 0),
        totalLeads: leads,
        totalPurchases: purchases,
        totalPurchaseValue: purchaseValRupees,
        costPerLead: leads > 0 ? parseFloat((spendRupees / leads).toFixed(2)) : 0,
        costPerPurchase: purchases > 0 ? parseFloat((spendRupees / purchases).toFixed(2)) : 0,
        roas: spendRupees > 0 ? parseFloat((purchaseValRupees / spendRupees).toFixed(2)) : 0,
      },
      intradayToday: {
        spend: Number(realtimeAgg?.todaySpendPaise || 0) / 100,
        leads: Number(realtimeAgg?.todayLeads || 0),
        purchases: Number(realtimeAgg?.todayPurchases || 0),
        purchaseValue: Number(realtimeAgg?.todayPurchaseValuePaise || 0) / 100,
      },
    };
  }

  /**
   * List campaigns
   */
  async listCampaigns() {
    return db
      .select({
        id: metaCampaigns.id,
        metaCampaignId: metaCampaigns.metaCampaignId,
        name: metaCampaigns.name,
        objective: metaCampaigns.objective,
        status: metaCampaigns.status,
        dailyBudgetPaise: metaCampaigns.dailyBudgetPaise,
        createdAt: metaCampaigns.createdAt,
      })
      .from(metaCampaigns)
      .orderBy(desc(metaCampaigns.createdAt));
  }

  private adMediaCache = new Map<string, { expiresAt: number; payload: any }>();
  private adVideosIndexCache: { expiresAt: number; map: Map<string, { source?: string; picture?: string; length?: number }> } | null = null;

  private async getAdVideosIndex(token: string, version: string) {
    if (this.adVideosIndexCache && this.adVideosIndexCache.expiresAt > Date.now()) {
      return this.adVideosIndexCache.map;
    }
    const map = new Map<string, { source?: string; picture?: string; length?: number }>();
    try {
      let nextUrl: string | null =
        `https://graph.facebook.com/${version}/${env.META_AD_ACCOUNT_ID}/advideos?fields=id,source,picture,length&limit=100&access_token=${encodeURIComponent(token)}`;
      let pages = 0;
      while (nextUrl && pages < 8) {
        pages++;
        const r = await fetch(nextUrl);
        const j: any = await r.json();
        if (!r.ok || j?.error) break;
        for (const v of j.data || []) {
          if (v?.id) {
            map.set(String(v.id), { source: v.source, picture: v.picture, length: v.length });
          }
        }
        nextUrl = j?.paging?.next || null;
      }
      this.adVideosIndexCache = { expiresAt: Date.now() + 15 * 60_000, map };
    } catch {
      // Non-fatal fallback
    }
    return map;
  }

  /**
   * Resolve live playable video stream (MP4 or Meta embed player), poster, ad copy & share preview from Meta Graph API
   */
  async resolvePlayableAdMedia(adId: string) {
    const cleanAdId = String(adId || '').trim();
    if (!cleanAdId) {
      throw new Error('Missing Meta adId');
    }

    const cached = this.adMediaCache.get(cleanAdId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }

    const token = (env.META_SYSTEM_USER_ACCESS_TOKEN || '').trim();
    const version = env.META_GRAPH_API_VERSION || 'v21.0';
    if (!token) {
      return {
        adId: cleanAdId,
        mediaType: 'UNKNOWN',
        videoId: null,
        videoUrl: null,
        embedVideoSrc: null,
        posterUrl: null,
        imageUrl: null,
        durationSec: null,
        headline: null,
        adCopy: null,
        cta: null,
        previewShareableLink: null,
        previewIframeSrc: null,
        error: 'META_SYSTEM_USER_ACCESS_TOKEN not configured',
      };
    }

    const adFields =
      'id,name,effective_status,preview_shareable_link,creative{id,name,title,body,call_to_action_type,thumbnail_url,image_url,video_id,object_story_spec,asset_feed_spec,effective_object_story_id}';
    const adUrl = `https://graph.facebook.com/${version}/${encodeURIComponent(cleanAdId)}?fields=${encodeURIComponent(adFields)}&access_token=${encodeURIComponent(token)}`;
    const adRes = await fetch(adUrl);
    const adJson: any = await adRes.json();

    if (!adRes.ok || adJson?.error) {
      throw new Error(adJson?.error?.message || `Meta Graph API error (${adRes.status})`);
    }

    const creative = adJson.creative || {};
    const storySpec = creative.object_story_spec || {};
    const assetFeed = creative.asset_feed_spec || {};
    const childAttachments: any[] = storySpec.template_data?.child_attachments || [];

    const videoId: string | null =
      creative.video_id ||
      storySpec.video_data?.video_id ||
      assetFeed.videos?.[0]?.video_id ||
      childAttachments.find((c) => c?.video_id)?.video_id ||
      null;

    const posterUrl: string | null =
      storySpec.video_data?.image_url ||
      assetFeed.videos?.[0]?.thumbnail_url ||
      creative.image_url ||
      creative.thumbnail_url ||
      null;

    const imageUrl: string | null =
      creative.image_url ||
      storySpec.link_data?.picture ||
      assetFeed.images?.[0]?.url ||
      posterUrl;

    const adCopy: string | null =
      creative.body ||
      storySpec.video_data?.message ||
      storySpec.link_data?.message ||
      assetFeed.bodies?.[0]?.text ||
      null;

    const headline: string | null =
      creative.title ||
      storySpec.video_data?.title ||
      storySpec.link_data?.name ||
      assetFeed.titles?.[0]?.text ||
      creative.name ||
      null;

    const cta: string | null =
      creative.call_to_action_type ||
      storySpec.video_data?.call_to_action?.type ||
      storySpec.link_data?.call_to_action?.type ||
      null;

    let videoUrl: string | null = null;
    let embedVideoSrc: string | null = null;
    let videoPicture: string | null = posterUrl;
    let durationSec: number | null = null;
    let videoPermalink: string | null = null;

    if (videoId) {
      const [vidRes, adVidMap] = await Promise.all([
        fetch(
          `https://graph.facebook.com/${version}/${encodeURIComponent(videoId)}?fields=id,title,source,embed_html,embeddable,picture,permalink_url,length&access_token=${encodeURIComponent(token)}`
        ),
        this.getAdVideosIndex(token, version),
      ]);
      const vidJson: any = await vidRes.json();
      const idxEntry = adVidMap.get(String(videoId));
      if (vidRes.ok && !vidJson?.error) {
        videoUrl = vidJson.source || idxEntry?.source || null;
        videoPicture = vidJson.picture || idxEntry?.picture || videoPicture;
        const rawLen = vidJson.length ?? idxEntry?.length;
        durationSec = typeof rawLen === 'number' ? Math.round(rawLen) : null;
        videoPermalink = vidJson.permalink_url ? `https://www.facebook.com${vidJson.permalink_url}` : null;
        if (vidJson.embed_html) {
          const m = String(vidJson.embed_html).match(/src="([^"]+)"/);
          if (m?.[1]) {
            embedVideoSrc = `${m[1].replace(/&amp;/g, '&')}&autoplay=true&show_text=false`;
          }
        }
      } else if (idxEntry?.source) {
        videoUrl = idxEntry.source;
        videoPicture = idxEntry.picture || videoPicture;
        durationSec = typeof idxEntry.length === 'number' ? Math.round(idxEntry.length) : null;
      }
    }

    let previewIframeSrc: string | null = null;
    if (!videoUrl && !embedVideoSrc) {
      try {
        const prevUrl = `https://graph.facebook.com/${version}/${encodeURIComponent(cleanAdId)}/previews?ad_format=MOBILE_FEED_STANDARD&access_token=${encodeURIComponent(token)}`;
        const prevRes = await fetch(prevUrl);
        const prevJson: any = await prevRes.json();
        const bodyHtml = prevJson?.data?.[0]?.body || '';
        const match = bodyHtml.match(/src="([^"]+)"/);
        if (match?.[1]) previewIframeSrc = match[1].replace(/&amp;/g, '&');
      } catch {
        // Ignore optional preview fallback failure
      }
    }

    const payload = {
      adId: cleanAdId,
      name: adJson.name || null,
      effectiveStatus: adJson.effective_status || null,
      creativeId: creative.id || null,
      mediaType: videoUrl || embedVideoSrc || videoId ? 'VIDEO' : imageUrl ? 'IMAGE' : 'UNKNOWN',
      videoId,
      videoUrl,
      embedVideoSrc,
      posterUrl: videoPicture,
      imageUrl,
      durationSec,
      headline,
      adCopy,
      cta,
      previewShareableLink: adJson.preview_shareable_link || videoPermalink || null,
      previewIframeSrc,
      fetchedAt: new Date().toISOString(),
    };

    this.adMediaCache.set(cleanAdId, {
      expiresAt: Date.now() + 20 * 60_000,
      payload,
    });

    return payload;
  }

  /**
   * Fetch ad-level Meta insights for a date range, upsert into meta_november_raw_insights,
   * and re-correlate customer_journeys so attribution stays 100% automatic on every API sync.
   */
  async syncAdLevelInsightsToJourneys(since: string, until: string, triggerRebuild = true): Promise<number> {
    const token = env.META_SYSTEM_USER_ACCESS_TOKEN;
    const version = env.META_GRAPH_API_VERSION || 'v21.0';
    const accountId = env.META_AD_ACCOUNT_ID;
    if (!token || !accountId || token.length < 20) return 0;

    const adMetaMap = new Map<string, any>();
    let adsUrl: string | null = `https://graph.facebook.com/${version}/${accountId}/ads?fields=id,effective_status,creative{id,name,thumbnail_url}&limit=25&access_token=${token}`;
    while (adsUrl) {
      try {
        const res = await fetch(adsUrl);
        const body: any = await res.json();
        if (!res.ok || body.error) break;
        for (const ad of body.data || []) {
          adMetaMap.set(ad.id, {
            effective_status: ad.effective_status || 'UNKNOWN',
            creative_id: ad.creative?.id || null,
            creative_name: ad.creative?.name || null,
            thumbnail_url: ad.creative?.thumbnail_url || null,
          });
        }
        adsUrl = body.paging?.next || null;
      } catch {
        break;
      }
    }

    const fields = [
      'account_id', 'account_name', 'account_currency',
      'campaign_id', 'campaign_name', 'objective', 'buying_type',
      'adset_id', 'adset_name', 'optimization_goal', 'ad_id', 'ad_name',
      'date_start', 'date_stop', 'spend', 'impressions', 'reach', 'frequency',
      'clicks', 'unique_clicks', 'ctr', 'unique_ctr', 'cpc', 'cpm', 'cpp', 'cost_per_unique_click',
      'inline_link_clicks', 'inline_link_click_ctr', 'cost_per_inline_link_click',
      'inline_post_engagement', 'cost_per_inline_post_engagement', 'social_spend',
      'outbound_clicks', 'outbound_clicks_ctr', 'cost_per_outbound_click',
      'actions', 'unique_actions', 'action_values', 'cost_per_action_type', 'cost_per_unique_action_type',
      'conversions', 'conversion_values', 'cost_per_conversion', 'purchase_roas', 'website_purchase_roas', 'website_ctr',
      'video_play_actions', 'video_p25_watched_actions', 'video_p50_watched_actions', 'video_p75_watched_actions',
      'video_p95_watched_actions', 'video_p100_watched_actions', 'video_thruplay_watched_actions',
      'video_30_sec_watched_actions', 'video_avg_time_watched_actions',
      'quality_ranking', 'engagement_rate_ranking', 'conversion_rate_ranking',
    ].join(',');

    let nextUrl: string | null =
      `https://graph.facebook.com/${version}/${accountId}/insights?level=ad` +
      `&time_range=${encodeURIComponent(JSON.stringify({ since, until }))}` +
      `&time_increment=1&fields=${encodeURIComponent(fields)}&limit=100&access_token=${token}`;

    const collected: any[] = [];
    while (nextUrl) {
      const res = await fetch(nextUrl);
      const body: any = await res.json();
      if (!res.ok || body.error) break;
      collected.push(...(body.data || []));
      nextUrl = body.paging?.next || null;
    }

    return journeysService.upsertMetaRawInsights(
      collected,
      { accountId, adMetaMap },
      triggerRebuild && collected.length > 0
    );
  }
}

export const metaAdsService = new MetaAdsService();
