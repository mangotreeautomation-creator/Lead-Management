import { pool } from '../../database/client';
import { swrCache } from '../../utils/swr-cache';

const JOURNEY_SWR_OPTIONS = { freshMs: 45_000, staleMs: 600_000 };

export function invalidateJourneysCache() {
  swrCache.invalidatePrefix('journeys:');
}

function normPhone(raw: any): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits.length >= 7 ? digits : null;
}

function parseNotesUtm(notes: any) {
  const n = notes && typeof notes === 'object' ? notes : {};
  let utm: any = {};
  if (n.utm_details) {
    if (typeof n.utm_details === 'string') {
      try {
        utm = JSON.parse(n.utm_details);
      } catch {
        utm = {};
      }
    } else if (typeof n.utm_details === 'object') {
      utm = n.utm_details;
    }
  }
  return { n, utm };
}

export interface JourneyFilterParams {
  page?: number;
  limit?: number;
  finalStatus?: string; // ALL | CAPTURED | FAILED
  recoveredOnly?: boolean;
  upgradeStatus?: string; // ALL | CAPTURED | BUMP_CAPTURED | FAILED | NOT_TAKEN | ANY_UPGRADE
  minFailedCount?: number;
  landingFunnel?: string;
  reportLanguage?: string;
  metaCampaignId?: string;
  metaAdsetId?: string;
  metaAdId?: string;
  placement?: string;
  attributionStatus?: string;
  paymentMethod?: string;
  propertyType?: string;
  aiCallStatus?: string; // ALL | NOT_CALLED | NOT_REQUIRED | QUEUED | CONNECTED | RECOVERED_BY_AI | etc.
  aiCallOutcome?: string;
  excludeTests?: boolean;
  search?: string;
  startDate?: string;
  endDate?: string;
}

export class JourneysService {
  /**
   * Ensure customer_journeys table exists
   */
  async ensureSchema() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS customer_journeys (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        journey_key VARCHAR(255) NOT NULL UNIQUE,
        unique_customer_id VARCHAR(120),
        customer_name VARCHAR(255) NOT NULL,
        phone_number VARCHAR(50),
        email_id VARCHAR(255),
        is_internal_test BOOLEAN NOT NULL DEFAULT FALSE,
        landing_funnel VARCHAR(100),
        report_language VARCHAR(150),
        property_type VARCHAR(100),
        entrance_direction VARCHAR(150),
        product_plan VARCHAR(150),
        base_report_status VARCHAR(50),
        base_report_amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
        upgrade_status VARCHAR(50),
        upgrade_amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
        addon_name VARCHAR(150),
        total_attempts_count INTEGER NOT NULL DEFAULT 1,
        captured_attempts_count INTEGER NOT NULL DEFAULT 0,
        failed_attempts_count INTEGER NOT NULL DEFAULT 0,
        final_status VARCHAR(50) NOT NULL,
        last_attempt_status VARCHAR(50) NOT NULL,
        recovered_after_failure BOOLEAN NOT NULL DEFAULT FALSE,
        last_failure_reason TEXT,
        total_captured_revenue_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
        total_fee_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
        total_tax_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
        total_net_revenue_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
        refund_amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
        refund_status VARCHAR(50),
        payment_method VARCHAR(50),
        payment_vpa_or_bank VARCHAR(255),
        latest_razorpay_order_id VARCHAR(120),
        latest_razorpay_payment_id VARCHAR(120),
        all_payment_ids JSONB NOT NULL DEFAULT '[]',
        attribution_status VARCHAR(80),
        utm_source VARCHAR(100),
        placement VARCHAR(150),
        meta_campaign_id VARCHAR(100),
        meta_campaign_name VARCHAR(255),
        meta_adset_id VARCHAR(100),
        meta_adset_name VARCHAR(255),
        meta_ad_id VARCHAR(100),
        meta_ad_name VARCHAR(255),
        meta_creative_id VARCHAR(100),
        meta_creative_name TEXT,
        meta_thumbnail_url TEXT,
        ad_day_spend_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
        ad_day_impressions BIGINT NOT NULL DEFAULT 0,
        ad_day_clicks BIGINT NOT NULL DEFAULT 0,
        raw_utm_campaign TEXT,
        first_attempt_at TIMESTAMPTZ,
        last_attempt_at TIMESTAMPTZ,
        captured_at TIMESTAMPTZ,
        attempts_timeline JSONB NOT NULL DEFAULT '[]',
        ai_call_status VARCHAR(60) NOT NULL DEFAULT 'NOT_CALLED',
        ai_call_attempts INTEGER NOT NULL DEFAULT 0,
        ai_call_duration_sec INTEGER NOT NULL DEFAULT 0,
        ai_call_outcome VARCHAR(120),
        ai_call_summary TEXT,
        ai_call_recording_url TEXT,
        ai_last_called_at TIMESTAMPTZ,
        ai_recovery_link_sent BOOLEAN NOT NULL DEFAULT FALSE,
        ai_recovered_revenue_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS ai_call_status VARCHAR(60) NOT NULL DEFAULT 'NOT_CALLED';
      ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS ai_call_attempts INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS ai_call_duration_sec INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS ai_call_outcome VARCHAR(120);
      ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS ai_call_summary TEXT;
      ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS ai_call_recording_url TEXT;
      ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS ai_last_called_at TIMESTAMPTZ;
      ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS ai_recovery_link_sent BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS ai_recovered_revenue_inr NUMERIC(12, 2) NOT NULL DEFAULT 0;
      CREATE INDEX IF NOT EXISTS cj_final_status_idx ON customer_journeys (final_status);
      CREATE INDEX IF NOT EXISTS cj_last_attempt_idx ON customer_journeys (last_attempt_at DESC);
      CREATE INDEX IF NOT EXISTS cj_funnel_idx ON customer_journeys (landing_funnel);
      CREATE INDEX IF NOT EXISTS cj_campaign_idx ON customer_journeys (meta_campaign_id);
      CREATE INDEX IF NOT EXISTS cj_adset_idx ON customer_journeys (meta_adset_id);
      CREATE INDEX IF NOT EXISTS cj_ai_status_idx ON customer_journeys (ai_call_status);
      CREATE INDEX IF NOT EXISTS cj_ad_idx ON customer_journeys (meta_ad_id);
      CREATE INDEX IF NOT EXISTS cj_phone_idx ON customer_journeys (phone_number);
    `);
  }

  /**
   * Rebuild all unified customer journeys by correlating razorpay_november_raw_payments + meta_november_raw_insights
   */
  async rebuildJourneys(): Promise<{ totalRawPayments: number; totalJourneys: number; capturedJourneys: number; failedOnlyJourneys: number }> {
    invalidateJourneysCache();
    await this.ensureSchema();

    const rzpRes = await pool.query('SELECT * FROM razorpay_november_raw_payments ORDER BY razorpay_created_at ASC');
    const metaRes = await pool.query('SELECT * FROM meta_november_raw_insights');

    // Index Meta rows for fast lookup
    const metaByAdName = new Map<string, any[]>();
    const metaByAdsetId = new Map<string, any[]>();
    const metaByAdId = new Map<string, any[]>();

    for (const m of metaRes.rows) {
      if (m.ad_name) {
        const k = String(m.ad_name).trim().toLowerCase();
        if (!metaByAdName.has(k)) metaByAdName.set(k, []);
        metaByAdName.get(k)!.push(m);
      }
      if (m.adset_id) {
        const k = String(m.adset_id).trim();
        if (!metaByAdsetId.has(k)) metaByAdsetId.set(k, []);
        metaByAdsetId.get(k)!.push(m);
      }
      if (m.ad_id) {
        const k = String(m.ad_id).trim();
        if (!metaByAdId.has(k)) metaByAdId.set(k, []);
        metaByAdId.get(k)!.push(m);
      }
    }

    // Group Razorpay payments into 1 customer journey per customer
    const groups = new Map<string, any[]>();
    for (const r of rzpRes.rows) {
      const { n } = parseNotesUtm(r.notes);
      const ph = normPhone(n.phone_number || r.contact);
      const email = (n.email_id || r.email || '').trim().toLowerCase() || null;
      const custId = n.unique_customer_id || null;
      const key = ph ? `ph:${ph}` : custId ? `cid:${custId}` : email ? `em:${email}` : `pay:${r.razorpay_payment_id}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(r);
    }

    const client = await pool.connect();
    let capturedJourneys = 0;
    let failedOnlyJourneys = 0;

    try {
      await client.query('BEGIN');
      await client.query('TRUNCATE TABLE customer_journeys');

      for (const [journeyKey, attempts] of groups.entries()) {
        attempts.sort((a, b) => new Date(a.razorpay_created_at).getTime() - new Date(b.razorpay_created_at).getTime());
        const first = attempts[0];
        const latest = attempts[attempts.length - 1];

        const capturedRows = attempts.filter((a) => a.status === 'captured');
        const failedRows = attempts.filter((a) => a.status === 'failed');

        // Merge notes across all attempts (prefer non-empty values, latest for profile)
        let uniqueCustomerId: string | null = null;
        let customerName = 'Direct QR / Unknown';
        let phoneNumber: string | null = null;
        let emailId: string | null = null;
        let landingFunnel: string | null = null;
        let reportLanguage: string | null = null;
        let propertyType: string | null = null;
        let entranceDirection: string | null = null;
        let addonName: string | null = null;
        let isInternalTest = false;

        // Pick best UTM candidate across customer's attempts (direct attribution or inherited!)
        let bestUtm: any = null;
        let utmFromLatest = false;

        for (let i = 0; i < attempts.length; i++) {
          const row = attempts[i];
          const { n, utm } = parseNotesUtm(row.notes);
          if (n.unique_customer_id) uniqueCustomerId = n.unique_customer_id;
          if (n.full_name || n.name) customerName = String(n.full_name || n.name).trim();
          const ph = normPhone(n.phone_number || row.contact);
          if (ph) phoneNumber = `+91${ph}`;
          const em = (n.email_id || row.email || '').trim().toLowerCase();
          if (em) emailId = em;
          if (n.route || n.campaign) landingFunnel = String(n.route || n.campaign).trim().toLowerCase();
          if (n.report_language) reportLanguage = String(n.report_language).trim();
          if (n.property_type) propertyType = String(n.property_type).trim();
          if (n.entrance_direction) entranceDirection = String(n.entrance_direction).trim();
          if (n.addon && n.addon !== 'None') addonName = String(n.addon).trim();

          if (Number(row.amount_inr) <= 1 || (em && em.includes('@mangotreetech.com'))) {
            isInternalTest = true;
          }

          if (utm && (utm.utm_content || utm.utm_term || utm.utm_campaign || utm.utm_medium || utm.utm_source)) {
            bestUtm = { ...utm, _attemptDate: row.razorpay_created_at };
            utmFromLatest = i === attempts.length - 1;
          }
        }

        if (!landingFunnel && first.description === 'QRv2 Payment') {
          landingFunnel = 'qr_direct';
        }

        // Base Report vs Upgrade vs Consultation Bump Classification
        const baseCaptured = capturedRows.filter((r) => (r.notes?.product || 'report') === 'report');
        const baseFailed = failedRows.filter((r) => (r.notes?.product || 'report') === 'report');
        const upgCaptured = capturedRows.filter((r) => r.notes?.product === 'upgrade' || r.notes?.payment_type?.includes('upgrade'));
        const upgFailed = failedRows.filter((r) => r.notes?.product === 'upgrade' || r.notes?.payment_type?.includes('upgrade'));
        const bumpCaptured = capturedRows.some((r) => r.notes?.bump === 'true' || (r.notes?.addon && r.notes?.addon !== 'None'));

        const baseReportAmount = baseCaptured.reduce((s, r) => s + Number(r.amount_inr || 0), 0);
        const upgradeAmount = upgCaptured.reduce((s, r) => s + Number(r.amount_inr || 0), 0);

        const baseReportStatus = baseCaptured.length > 0 ? 'CAPTURED' : baseFailed.length > 0 ? 'FAILED' : 'SKIPPED';
        const upgradeStatus =
          upgCaptured.length > 0
            ? 'CAPTURED'
            : bumpCaptured
              ? 'BUMP_CAPTURED'
              : upgFailed.length > 0
                ? 'FAILED'
                : 'NOT_TAKEN';

        let productPlan = 'Vastu Report (₹1,499)';
        if (isInternalTest) productPlan = 'Internal Test (₹1)';
        else if (first.description === 'QRv2 Payment') productPlan = 'QRv2 Direct Payment';
        else if (baseCaptured.length > 0 && upgCaptured.length > 0) productPlan = 'Report + Upgrade';
        else if (baseCaptured.length > 0 && bumpCaptured) productPlan = 'Report + Consultation Bump';
        else if (upgCaptured.length > 0 && baseCaptured.length === 0) productPlan = 'Direct Upgrade Only';
        else if (baseCaptured.length === 0 && upgFailed.length > 0) productPlan = 'Upgrade Attempt (Failed)';

        // Strict "Last End" Outcome Rule:
        // If customer captured ANY payment (e.g. failed 4 times and succeeded on 5th), final_status = 'CAPTURED'.
        // Customer appears in FAILED filter ONLY when final_status = 'FAILED' (never converted).
        const finalStatus = capturedRows.length > 0 ? 'CAPTURED' : 'FAILED';
        const lastAttemptStatus = latest.status === 'captured' ? 'CAPTURED' : 'FAILED';
        const recoveredAfterFailure = finalStatus === 'CAPTURED' && failedRows.length > 0;

        if (finalStatus === 'CAPTURED') capturedJourneys++;
        else failedOnlyJourneys++;

        const totalCapturedRevenue = capturedRows.reduce((s, r) => s + Number(r.amount_inr || 0), 0);
        const totalFee = capturedRows.reduce((s, r) => s + Number(r.fee || 0) / 100, 0);
        const totalTax = capturedRows.reduce((s, r) => s + Number(r.tax || 0) / 100, 0);
        const totalNet = Math.max(0, totalCapturedRevenue - totalFee - totalTax);
        const refundAmt = attempts.reduce((s, r) => s + Number(r.amount_refunded || 0) / 100, 0);
        const refundStatus = attempts.find((r) => r.refund_status)?.refund_status || null;

        const primaryPayRow = capturedRows.length > 0 ? capturedRows[capturedRows.length - 1] : latest;
        const lastFailRow = failedRows.length > 0 ? failedRows[failedRows.length - 1] : null;
        const lastFailureReason = lastFailRow
          ? [lastFailRow.error_code, lastFailRow.error_reason, lastFailRow.error_description].filter(Boolean).join(' — ') || 'Payment Failed'
          : null;

        // Meta Attribution Matching (Direct or Inherited across customer's attempts)
        let attributionStatus = 'NO_UTM';
        let utmSource: string | null = null;
        let placement: string | null = null;
        let metaCampaignId: string | null = null;
        let metaCampaignName: string | null = null;
        let metaAdsetId: string | null = null;
        let metaAdsetName: string | null = null;
        let metaAdId: string | null = null;
        let metaAdName: string | null = null;
        let metaCreativeId: string | null = null;
        let metaCreativeName: string | null = null;
        let metaThumbnailUrl: string | null = null;
        let adDaySpend = 0;
        let adDayImpressions = 0;
        let adDayClicks = 0;
        let rawUtmCampaign: string | null = null;

        if (isInternalTest) {
          attributionStatus = 'INTERNAL_TEST';
        }

        if (bestUtm) {
          utmSource = bestUtm.utm_source || 'FB';
          placement = bestUtm.utm_medium || null;
          rawUtmCampaign = bestUtm.utm_campaign || null;

          const utmContent = String(bestUtm.utm_content || '').trim();
          const utmTerm = String(bestUtm.utm_term || '').trim();
          const utmAdId = String(bestUtm.ad_id || '').trim();

          if (utmContent.includes('{{') || (rawUtmCampaign && rawUtmCampaign.includes('{{'))) {
            if (!isInternalTest) attributionStatus = 'MACRO_UNEXPANDED';
          } else {
            const matchedByAdName = utmContent ? metaByAdName.get(utmContent.toLowerCase()) : undefined;
            const matchedByAdId = utmAdId ? metaByAdId.get(utmAdId) : undefined;
            const matchedByAdsetId = utmTerm ? metaByAdsetId.get(utmTerm) : undefined;
            const candidates = matchedByAdName || matchedByAdId || matchedByAdsetId || null;

            if (candidates && candidates.length > 0) {
              const targetDate = new Date(bestUtm._attemptDate).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
              const sameDay = candidates.find((m) => new Date(m.date_start).toISOString().slice(0, 10) === targetDate);
              const ref = sameDay || candidates[candidates.length - 1];

              metaCampaignId = ref.campaign_id;
              metaCampaignName = ref.campaign_name;
              metaAdsetId = ref.adset_id;
              metaAdsetName = ref.adset_name;
              if (matchedByAdName || matchedByAdId) {
                metaAdId = ref.ad_id;
                metaAdName = ref.ad_name;
                metaCreativeId = ref.creative_id;
                metaCreativeName = ref.creative_name;
                metaThumbnailUrl = ref.thumbnail_url;
              }
              adDaySpend = Number(ref.spend || 0);
              adDayImpressions = Number(ref.impressions || 0);
              adDayClicks = Number(ref.clicks || 0);

              if (!isInternalTest) {
                attributionStatus = utmFromLatest || attempts.length === 1 ? 'DIRECT_META_MATCH' : 'INHERITED_JOURNEY_MATCH';
              }
            } else if (!isInternalTest) {
              attributionStatus = 'LEGACY_CAMPAIGN';
            }
          }
        }

        const timeline = attempts.map((a) => ({
          paymentId: a.razorpay_payment_id,
          orderId: a.order_id,
          status: a.status,
          amountInr: Number(a.amount_inr || 0),
          product: a.notes?.product || 'report',
          paymentType: a.notes?.payment_type || null,
          method: a.method,
          vpaOrBank: a.vpa || a.bank || a.wallet || null,
          feeInr: Number(a.fee || 0) / 100,
          taxInr: Number(a.tax || 0) / 100,
          errorCode: a.error_code,
          errorDescription: a.error_description || a.error_reason,
          createdAt: a.razorpay_created_at,
          notes: a.notes,
        }));

        await client.query(
          `INSERT INTO customer_journeys (
            journey_key, unique_customer_id, customer_name, phone_number, email_id, is_internal_test,
            landing_funnel, report_language, property_type, entrance_direction,
            product_plan, base_report_status, base_report_amount_inr, upgrade_status, upgrade_amount_inr, addon_name,
            total_attempts_count, captured_attempts_count, failed_attempts_count, final_status, last_attempt_status, recovered_after_failure, last_failure_reason,
            total_captured_revenue_inr, total_fee_inr, total_tax_inr, total_net_revenue_inr, refund_amount_inr, refund_status,
            payment_method, payment_vpa_or_bank, latest_razorpay_order_id, latest_razorpay_payment_id, all_payment_ids,
            attribution_status, utm_source, placement, meta_campaign_id, meta_campaign_name, meta_adset_id, meta_adset_name,
            meta_ad_id, meta_ad_name, meta_creative_id, meta_creative_name, meta_thumbnail_url,
            ad_day_spend_inr, ad_day_impressions, ad_day_clicks, raw_utm_campaign,
            first_attempt_at, last_attempt_at, captured_at, attempts_timeline,
            ai_call_status, ai_call_attempts, ai_call_duration_sec, ai_call_outcome,
            ai_call_summary, ai_call_recording_url, ai_last_called_at,
            ai_recovery_link_sent, ai_recovered_revenue_inr
          ) VALUES (
            $1,$2,$3,$4,$5,$6,
            $7,$8,$9,$10,
            $11,$12,$13,$14,$15,$16,
            $17,$18,$19,$20,$21,$22,$23,
            $24,$25,$26,$27,$28,$29,
            $30,$31,$32,$33,$34,
            $35,$36,$37,$38,$39,$40,$41,
            $42,$43,$44,$45,$46,
            $47,$48,$49,$50,
            $51,$52,$53,$54,
            $55,$56,$57,$58,$59,$60,$61,$62,$63
          )`,
          [
            journeyKey,
            uniqueCustomerId,
            customerName,
            phoneNumber,
            emailId,
            isInternalTest,
            landingFunnel,
            reportLanguage,
            propertyType,
            entranceDirection,
            productPlan,
            baseReportStatus,
            baseReportAmount.toFixed(2),
            upgradeStatus,
            upgradeAmount.toFixed(2),
            addonName,
            attempts.length,
            capturedRows.length,
            failedRows.length,
            finalStatus,
            lastAttemptStatus,
            recoveredAfterFailure,
            lastFailureReason,
            totalCapturedRevenue.toFixed(2),
            totalFee.toFixed(2),
            totalTax.toFixed(2),
            totalNet.toFixed(2),
            refundAmt.toFixed(2),
            refundStatus,
            primaryPayRow.method || null,
            primaryPayRow.vpa || primaryPayRow.bank || primaryPayRow.wallet || null,
            primaryPayRow.order_id || latest.order_id || null,
            primaryPayRow.razorpay_payment_id || latest.razorpay_payment_id,
            JSON.stringify(attempts.map((a) => a.razorpay_payment_id)),
            attributionStatus,
            utmSource,
            placement,
            metaCampaignId,
            metaCampaignName,
            metaAdsetId,
            metaAdsetName,
            metaAdId,
            metaAdName,
            metaCreativeId,
            metaCreativeName,
            metaThumbnailUrl,
            adDaySpend.toFixed(2),
            adDayImpressions,
            adDayClicks,
            rawUtmCampaign,
            first.razorpay_created_at,
            latest.razorpay_created_at,
            capturedRows.length > 0 ? capturedRows[0].razorpay_created_at : null,
            JSON.stringify(timeline),
            failedRows.length > 0 ? 'NOT_CALLED' : 'NOT_REQUIRED',
            0,
            0,
            null,
            null,
            null,
            null,
            false,
            0,
          ]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return {
      totalRawPayments: rzpRes.rows.length,
      totalJourneys: groups.size,
      capturedJourneys,
      failedOnlyJourneys,
    };
  }

  /**
   * Build SQL WHERE clause cleanly from filters
   */
  private buildWhereClause(filters: JourneyFilterParams) {
    const conditions: string[] = [];
    const values: any[] = [];
    const pushVal = (v: any) => {
      values.push(v);
      return `$${values.length}`;
    };

    if (filters.excludeTests) {
      conditions.push(`is_internal_test = FALSE`);
    }
    const splitVals = (raw?: string, mapFn?: (s: string) => string): string[] =>
      String(raw || '')
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s && s !== 'ALL')
        .map((s) => (mapFn ? mapFn(s) : s));

    const finalStatuses = splitVals(filters.finalStatus, (s) => s.toUpperCase());
    if (finalStatuses.length > 0) {
      conditions.push(`final_status = ANY(${pushVal(finalStatuses)}::text[])`);
    }
    if (filters.recoveredOnly) {
      conditions.push(`recovered_after_failure = TRUE`);
    }
    const upgradeStatuses = splitVals(filters.upgradeStatus, (s) => s.toUpperCase());
    if (upgradeStatuses.length > 0) {
      if (upgradeStatuses.includes('ANY_UPGRADE')) {
        const rest = upgradeStatuses.filter((u) => u !== 'ANY_UPGRADE');
        const combined = Array.from(new Set(['CAPTURED', 'BUMP_CAPTURED', ...rest]));
        conditions.push(`upgrade_status = ANY(${pushVal(combined)}::text[])`);
      } else {
        conditions.push(`upgrade_status = ANY(${pushVal(upgradeStatuses)}::text[])`);
      }
    }
    if (filters.minFailedCount && filters.minFailedCount > 0) {
      conditions.push(`failed_attempts_count >= ${pushVal(filters.minFailedCount)}`);
    }
    const funnels = splitVals(filters.landingFunnel, (s) => s.toLowerCase());
    if (funnels.length > 0) {
      conditions.push(`landing_funnel = ANY(${pushVal(funnels)}::text[])`);
    }
    const languages = splitVals(filters.reportLanguage);
    if (languages.length > 0) {
      conditions.push(`report_language = ANY(${pushVal(languages)}::text[])`);
    }
    const campaignIds = splitVals(filters.metaCampaignId);
    if (campaignIds.length > 0) {
      const p = pushVal(campaignIds);
      conditions.push(`(meta_campaign_id = ANY(${p}::text[]) OR meta_campaign_name = ANY(${p}::text[]))`);
    }
    const adsetIds = splitVals(filters.metaAdsetId);
    if (adsetIds.length > 0) {
      const p = pushVal(adsetIds);
      conditions.push(`(meta_adset_id = ANY(${p}::text[]) OR meta_adset_name = ANY(${p}::text[]))`);
    }
    const adIds = splitVals(filters.metaAdId);
    if (adIds.length > 0) {
      const p = pushVal(adIds);
      conditions.push(`(meta_ad_id = ANY(${p}::text[]) OR meta_ad_name = ANY(${p}::text[]))`);
    }
    const placements = splitVals(filters.placement);
    if (placements.length > 0) {
      conditions.push(`placement = ANY(${pushVal(placements)}::text[])`);
    }
    const attrStatuses = splitVals(filters.attributionStatus);
    if (attrStatuses.length > 0) {
      conditions.push(`attribution_status = ANY(${pushVal(attrStatuses)}::text[])`);
    }
    const methods = splitVals(filters.paymentMethod, (s) => s.toLowerCase());
    if (methods.length > 0) {
      conditions.push(`payment_method = ANY(${pushVal(methods)}::text[])`);
    }
    const properties = splitVals(filters.propertyType);
    if (properties.length > 0) {
      conditions.push(`property_type = ANY(${pushVal(properties)}::text[])`);
    }
    const aiStatuses = splitVals(filters.aiCallStatus, (s) => s.toUpperCase());
    if (aiStatuses.length > 0) {
      conditions.push(`ai_call_status = ANY(${pushVal(aiStatuses)}::text[])`);
    }
    const aiOutcomes = splitVals(filters.aiCallOutcome);
    if (aiOutcomes.length > 0) {
      conditions.push(`ai_call_outcome = ANY(${pushVal(aiOutcomes)}::text[])`);
    }
    if (filters.startDate) {
      conditions.push(`last_attempt_at >= ${pushVal(new Date(`${filters.startDate}T00:00:00+05:30`))}`);
    }
    if (filters.endDate) {
      const endStr = filters.endDate.length === 10 ? `${filters.endDate}T23:59:59+05:30` : filters.endDate;
      conditions.push(`last_attempt_at <= ${pushVal(new Date(endStr))}`);
    }
    if (filters.search && filters.search.trim().length > 0) {
      const q = pushVal(`%${filters.search.trim()}%`);
      conditions.push(`(
        customer_name ILIKE ${q}
        OR phone_number ILIKE ${q}
        OR email_id ILIKE ${q}
        OR unique_customer_id ILIKE ${q}
        OR latest_razorpay_order_id ILIKE ${q}
        OR latest_razorpay_payment_id ILIKE ${q}
        OR meta_campaign_name ILIKE ${q}
        OR meta_adset_name ILIKE ${q}
        OR meta_ad_name ILIKE ${q}
        OR meta_adset_id ILIKE ${q}
        OR meta_ad_id ILIKE ${q}
      )`);
    }

    return {
      whereSql: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
      values,
    };
  }

  /**
   * List paginated unified customer journeys + real filter metadata + KPI aggregates
   */
  async listJourneys(filters: JourneyFilterParams) {
    const normalized = {
      page: Math.max(1, filters.page || 1),
      limit: Math.min(1000, filters.limit || 500),
      finalStatus: filters.finalStatus || undefined,
      recoveredOnly: Boolean(filters.recoveredOnly),
      upgradeStatus: filters.upgradeStatus || undefined,
      minFailedCount: filters.minFailedCount || undefined,
      landingFunnel: filters.landingFunnel || undefined,
      reportLanguage: filters.reportLanguage || undefined,
      metaCampaignId: filters.metaCampaignId || undefined,
      metaAdsetId: filters.metaAdsetId || undefined,
      metaAdId: filters.metaAdId || undefined,
      placement: filters.placement || undefined,
      attributionStatus: filters.attributionStatus || undefined,
      paymentMethod: filters.paymentMethod || undefined,
      propertyType: filters.propertyType || undefined,
      aiCallStatus: filters.aiCallStatus || undefined,
      aiCallOutcome: filters.aiCallOutcome || undefined,
      excludeTests: Boolean(filters.excludeTests),
      search: filters.search || undefined,
      startDate: filters.startDate || undefined,
      endDate: filters.endDate || undefined,
    };
    const cacheKey = `journeys:list:${JSON.stringify(normalized)}`;
    return swrCache.getOrRevalidate(
      cacheKey,
      () => this.computeListJourneys(normalized),
      JOURNEY_SWR_OPTIONS
    );
  }

  private async getStaticFilterOptions() {
    return swrCache.getOrRevalidate(
      'journeys:staticFilterOpts',
      async () => {
        const [optsRes, campaignsRes, adsetsRes, adsRes] = await Promise.all([
          pool.query(`
            SELECT
              array_remove(array_agg(DISTINCT landing_funnel), NULL) AS funnels,
              array_remove(array_agg(DISTINCT report_language), NULL) AS languages,
              array_remove(array_agg(DISTINCT placement), NULL) AS placements,
              array_remove(array_agg(DISTINCT payment_method), NULL) AS methods,
              array_remove(array_agg(DISTINCT property_type), NULL) AS property_types,
              array_remove(array_agg(DISTINCT attribution_status), NULL) AS attribution_statuses,
              array_remove(array_agg(DISTINCT ai_call_status), NULL) AS ai_call_statuses,
              array_remove(array_agg(DISTINCT ai_call_outcome), NULL) AS ai_call_outcomes
            FROM customer_journeys
          `),
          pool.query(`
            SELECT DISTINCT campaign_id, campaign_name, coalesce(sum(spend), 0)::numeric(12,2) AS spend, coalesce(sum(impressions), 0)::bigint AS impressions, coalesce(sum(clicks), 0)::bigint AS clicks
            FROM meta_november_raw_insights
            GROUP BY campaign_id, campaign_name
            ORDER BY spend DESC
          `),
          pool.query(`
            SELECT DISTINCT adset_id, adset_name, campaign_id
            FROM meta_november_raw_insights
            ORDER BY adset_name ASC
          `),
          pool.query(`
            SELECT DISTINCT ad_id, ad_name, creative_name, adset_id, campaign_id
            FROM meta_november_raw_insights
            ORDER BY ad_name ASC
          `),
        ]);
        return {
          ...(optsRes.rows[0] || {}),
          campaigns: campaignsRes.rows,
          adsets: adsetsRes.rows,
          ads: adsRes.rows,
        };
      },
      { freshMs: 300_000, staleMs: 1_800_000 }
    );
  }

  private async computeListJourneys(filters: JourneyFilterParams) {

    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(1000, filters.limit || 500);
    const offset = (page - 1) * limit;

    const { whereSql, values } = this.buildWhereClause(filters);

    const dateParams: string[] = [];
    const dailyWhereParts: string[] = [];
    const metaWhereParts: string[] = [];
    if (filters.startDate) {
      dateParams.push(filters.startDate.slice(0, 10));
      const pIdx = dateParams.length;
      dailyWhereParts.push(`COALESCE(r.dt, m.dt) >= $${pIdx}::date`);
      metaWhereParts.push(`date_start::date >= $${pIdx}::date`);
    }
    if (filters.endDate) {
      dateParams.push(filters.endDate.slice(0, 10));
      const pIdx = dateParams.length;
      dailyWhereParts.push(`COALESCE(r.dt, m.dt) <= $${pIdx}::date`);
      metaWhereParts.push(`date_start::date <= $${pIdx}::date`);
    }
    const dailyWhereSql = dailyWhereParts.length > 0 ? `WHERE ${dailyWhereParts.join(' AND ')}` : '';
    const metaWhereSql = metaWhereParts.length > 0 ? `WHERE ${metaWhereParts.join(' AND ')}` : '';

    // Execute filtered queries + cached static filter options concurrently to slash latency
    const [
      rowsRes,
      aggRes,
      dailyRes,
      totalMetaSpendRes,
      staticFilterOptions,
    ] = await Promise.all([
      pool.query(
        `SELECT * FROM customer_journeys ${whereSql} ORDER BY last_attempt_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        [...values, limit, offset]
      ),
      pool.query(
        `SELECT
          count(*)::int AS total_journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured_journeys,
          count(*) FILTER (WHERE final_status = 'FAILED')::int AS failed_only_journeys,
          count(*) FILTER (WHERE recovered_after_failure = TRUE)::int AS recovered_journeys,
          count(*) FILTER (WHERE upgrade_status IN ('CAPTURED', 'BUMP_CAPTURED'))::int AS upgraded_journeys,
          count(*) FILTER (WHERE is_internal_test = TRUE)::int AS test_journeys,
          coalesce(sum(total_captured_revenue_inr), 0)::numeric(12,2) AS gross_revenue_inr,
          coalesce(sum(total_fee_inr), 0)::numeric(12,2) AS total_fee_inr,
          coalesce(sum(total_tax_inr), 0)::numeric(12,2) AS total_tax_inr,
          coalesce(sum(total_net_revenue_inr), 0)::numeric(12,2) AS net_revenue_inr,
          coalesce(sum(refund_amount_inr), 0)::numeric(12,2) AS refund_inr,
          coalesce(sum(failed_attempts_count), 0)::int AS total_failed_attempts,
          count(*) FILTER (WHERE ai_call_attempts > 0)::int AS ai_called_journeys,
          count(*) FILTER (WHERE ai_call_status = 'RECOVERED_BY_AI')::int AS ai_recovered_journeys
        FROM customer_journeys ${whereSql}`,
        values
      ),
      pool.query(
        `
        WITH rzp_daily AS (
          SELECT
            (razorpay_created_at AT TIME ZONE 'Asia/Kolkata')::date AS dt,
            coalesce(sum(amount_inr) FILTER (WHERE status = 'captured' AND amount_inr > 1), 0)::numeric(12,2) AS captured_inr,
            coalesce(sum(amount_inr - (coalesce(fee, 0) + coalesce(tax, 0)) / 100.0) FILTER (WHERE status = 'captured' AND amount_inr > 1), 0)::numeric(12,2) AS net_inr,
            coalesce(sum(amount_inr) FILTER (WHERE status = 'failed' AND amount_inr > 1), 0)::numeric(12,2) AS failed_inr,
            coalesce(sum(amount_refunded) / 100.0, 0)::numeric(12,2) AS refund_inr
          FROM razorpay_november_raw_payments
          GROUP BY 1
        ),
        meta_daily AS (
          SELECT
            date_start::date AS dt,
            coalesce(sum(spend), 0)::numeric(12,2) AS spend_inr,
            coalesce(sum(impressions), 0)::bigint AS impressions,
            coalesce(sum(clicks), 0)::bigint AS clicks
          FROM meta_november_raw_insights
          GROUP BY 1
        )
        SELECT
          COALESCE(r.dt, m.dt)::text AS date,
          coalesce(r.captured_inr, 0)::float AS captured_revenue,
          coalesce(r.net_inr, 0)::float AS net_revenue,
          coalesce(r.failed_inr, 0)::float AS failed_amount,
          coalesce(r.refund_inr, 0)::float AS refund_amount,
          coalesce(m.spend_inr, 0)::float AS meta_spend,
          coalesce(m.impressions, 0)::int AS impressions,
          coalesce(m.clicks, 0)::int AS clicks
        FROM rzp_daily r
        FULL OUTER JOIN meta_daily m ON r.dt = m.dt
        ${dailyWhereSql}
        ORDER BY 1 ASC
      `,
        dateParams
      ),
      pool.query(
        `SELECT coalesce(sum(spend), 0)::numeric(12,2) AS spend FROM meta_november_raw_insights ${metaWhereSql}`,
        dateParams
      ),
      this.getStaticFilterOptions(),
    ]);

    const agg = aggRes.rows[0];
    const responsePayload = {
      data: rowsRes.rows,
      summary: {
        totalJourneys: agg.total_journeys,
        capturedJourneys: agg.captured_journeys,
        failedOnlyJourneys: agg.failed_only_journeys,
        recoveredJourneys: agg.recovered_journeys,
        upgradedJourneys: agg.upgraded_journeys,
        testJourneys: agg.test_journeys,
        grossRevenueInr: Number(agg.gross_revenue_inr || 0),
        totalFeeInr: Number(agg.total_fee_inr || 0),
        totalTaxInr: Number(agg.total_tax_inr || 0),
        netRevenueInr: Number(agg.net_revenue_inr || 0),
        refundInr: Number(agg.refund_inr || 0),
        totalFailedAttempts: agg.total_failed_attempts,
        aiCalledJourneys: agg.ai_called_journeys || 0,
        aiRecoveredJourneys: agg.ai_recovered_journeys || 0,
        totalMetaSpendInr: Number(totalMetaSpendRes.rows[0]?.spend || 0),
      },
      dailyTrend: dailyRes.rows,
      filterOptions: staticFilterOptions,
      pagination: {
        page,
        limit,
        total: agg.total_journeys,
        totalPages: Math.ceil(agg.total_journeys / limit) || 1,
      },
    };
    return responsePayload;
  }

  /**
   * Deep Growth, ROAS, Funnel, Failure & Demographic Analytics
   */
  async getAnalytics(filters: { excludeTests?: boolean; startDate?: string; endDate?: string }) {
    const cacheKey = `journeys:analytics:${JSON.stringify(filters)}`;
    return swrCache.getOrRevalidate(
      cacheKey,
      () => this.computeAnalytics(filters),
      JOURNEY_SWR_OPTIONS
    );
  }

  private async computeAnalytics(filters: { excludeTests?: boolean; startDate?: string; endDate?: string }) {
    const conds: string[] = [];
    const vals: any[] = [];
    const pushV = (v: any) => {
      vals.push(v);
      return `$${vals.length}`;
    };
    if (filters.excludeTests !== false) {
      conds.push(`is_internal_test = FALSE`);
    }
    if (filters.startDate) {
      conds.push(`last_attempt_at >= ${pushV(new Date(`${filters.startDate}T00:00:00+05:30`))}`);
    }
    if (filters.endDate) {
      const endStr = filters.endDate.length === 10 ? `${filters.endDate}T23:59:59+05:30` : filters.endDate;
      conds.push(`last_attempt_at <= ${pushV(new Date(endStr))}`);
    }
    const jWhere = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    // Meta date filter
    const mConds: string[] = [];
    const mVals: any[] = [];
    const pushM = (v: any) => {
      mVals.push(v);
      return `$${mVals.length}`;
    };
    if (filters.startDate) mConds.push(`date_start >= ${pushM(filters.startDate)}`);
    if (filters.endDate) mConds.push(`date_start <= ${pushM(filters.endDate)}`);
    const mWhere = mConds.length ? `WHERE ${mConds.join(' AND ')}` : '';

    // Razorpay date filter
    const rConds: string[] = [];
    const rVals: any[] = [];
    const pushR = (v: any) => {
      rVals.push(v);
      return `$${rVals.length}`;
    };
    if (filters.excludeTests !== false) rConds.push(`amount_inr > 1`);
    if (filters.startDate) {
      rConds.push(`razorpay_created_at >= ${pushR(new Date(`${filters.startDate}T00:00:00+05:30`))}`);
    }
    if (filters.endDate) {
      const endStr = filters.endDate.length === 10 ? `${filters.endDate}T23:59:59+05:30` : filters.endDate;
      rConds.push(`razorpay_created_at <= ${pushR(new Date(endStr))}`);
    }
    const rWhere = rConds.length ? `WHERE ${rConds.join(' AND ')}` : '';

    const [
      kpiRes,
      metaTotalsRes,
      dailyRes,
      campaignRes,
      adRes,
      funnelRes,
      languageRes,
      propertyRes,
      directionRes,
      methodRes,
      failureReasonRes,
      hourlyRes,
      placementRes,
      attrDailyRes,
      adsetRes,
      dowRes,
      attrMixRes,
      cohortRes,
    ] = await Promise.all([
      pool.query(
        `SELECT
          count(*)::int AS total_journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured_journeys,
          count(*) FILTER (WHERE final_status = 'FAILED')::int AS failed_only_journeys,
          count(*) FILTER (WHERE recovered_after_failure = TRUE)::int AS recovered_journeys,
          count(*) FILTER (WHERE failed_attempts_count > 0)::int AS ever_failed_journeys,
          count(*) FILTER (WHERE upgrade_status IN ('CAPTURED', 'BUMP_CAPTURED'))::int AS upgraded_journeys,
          count(*) FILTER (WHERE attribution_status IN ('DIRECT_META_MATCH', 'INHERITED_JOURNEY_MATCH'))::int AS meta_attributed_journeys,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS gross_revenue,
          coalesce(sum(total_fee_inr), 0)::float AS total_fee,
          coalesce(sum(total_tax_inr), 0)::float AS total_tax,
          coalesce(sum(total_net_revenue_inr), 0)::float AS net_revenue,
          coalesce(sum(upgrade_amount_inr) FILTER (WHERE upgrade_status IN ('CAPTURED', 'BUMP_CAPTURED')), 0)::float AS upgrade_revenue,
          coalesce(sum(total_captured_revenue_inr) FILTER (WHERE recovered_after_failure = TRUE), 0)::float AS recovered_revenue,
          coalesce(sum(total_captured_revenue_inr) FILTER (WHERE attribution_status IN ('DIRECT_META_MATCH', 'INHERITED_JOURNEY_MATCH')), 0)::float AS attributed_revenue
        FROM customer_journeys ${jWhere}`,
        vals
      ),
      pool.query(
        `SELECT
          coalesce(sum(spend), 0)::float AS spend,
          coalesce(sum(impressions), 0)::bigint AS impressions,
          coalesce(sum(reach), 0)::bigint AS reach,
          coalesce(sum(clicks), 0)::bigint AS clicks,
          coalesce(sum(inline_link_clicks), 0)::bigint AS inline_link_clicks,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(actions, '[]'::jsonb)) elem WHERE elem->>'action_type' = 'landing_page_view')), 0)::bigint AS landing_page_views,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(actions, '[]'::jsonb)) elem WHERE elem->>'action_type' = 'add_to_cart')), 0)::bigint AS add_to_carts,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(actions, '[]'::jsonb)) elem WHERE elem->>'action_type' = 'purchase')), 0)::bigint AS pixel_purchases,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_play_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_plays,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p25_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p25,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p50_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p50,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p75_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p75,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p100_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p100,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_thruplay_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_thruplays
        FROM meta_november_raw_insights ${mWhere}`,
        mVals
      ),
      pool.query(
        `WITH rzp_d AS (
          SELECT
            (razorpay_created_at AT TIME ZONE 'Asia/Kolkata')::date AS dt,
            coalesce(sum(amount_inr) FILTER (WHERE status = 'captured'), 0)::float AS revenue,
            coalesce(sum((coalesce(fee,0) + coalesce(tax,0)) / 100.0) FILTER (WHERE status = 'captured'), 0)::float AS gateway_cost,
            count(*) FILTER (WHERE status = 'captured')::int AS captured_txns,
            count(*) FILTER (WHERE status = 'failed')::int AS failed_txns
          FROM razorpay_november_raw_payments ${rWhere}
          GROUP BY 1
        ),
        meta_d AS (
          SELECT
            date_start::date AS dt,
            coalesce(sum(spend), 0)::float AS spend,
            coalesce(sum(impressions), 0)::bigint AS impressions,
            coalesce(sum(clicks), 0)::bigint AS clicks
          FROM meta_november_raw_insights ${mWhere}
          GROUP BY 1
        )
        SELECT
          COALESCE(r.dt, m.dt)::text AS date,
          coalesce(r.revenue, 0)::float AS revenue,
          coalesce(r.gateway_cost, 0)::float AS gateway_cost,
          coalesce(m.spend, 0)::float AS spend,
          (coalesce(r.revenue, 0) - coalesce(r.gateway_cost, 0) - coalesce(m.spend, 0))::float AS net_profit,
          CASE WHEN coalesce(m.spend, 0) > 0 THEN round((coalesce(r.revenue, 0) / m.spend)::numeric, 2)::float ELSE 0 END AS roas,
          coalesce(r.captured_txns, 0)::int AS captured_txns,
          coalesce(r.failed_txns, 0)::int AS failed_txns,
          coalesce(m.impressions, 0)::int AS impressions,
          coalesce(m.clicks, 0)::int AS clicks
        FROM rzp_d r
        FULL OUTER JOIN meta_d m ON r.dt = m.dt
        ORDER BY 1 ASC`,
        rVals.length ? rVals : mVals
      ),
      pool.query(
        `WITH m_camp AS (
          SELECT
            campaign_id,
            max(campaign_name) AS campaign_name,
            coalesce(sum(spend), 0)::float AS spend,
            coalesce(sum(impressions), 0)::bigint AS impressions,
            coalesce(sum(clicks), 0)::bigint AS clicks
          FROM meta_november_raw_insights ${mWhere}
          GROUP BY campaign_id
        ),
        j_camp AS (
          SELECT
            meta_campaign_id AS campaign_id,
            count(*)::int AS journeys,
            count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
            count(*) FILTER (WHERE final_status = 'FAILED')::int AS failed_only,
            count(*) FILTER (WHERE upgrade_status IN ('CAPTURED', 'BUMP_CAPTURED'))::int AS upgraded,
            coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
          FROM customer_journeys ${jWhere}
          GROUP BY meta_campaign_id
        )
        SELECT
          m.campaign_id,
          m.campaign_name,
          m.spend,
          m.impressions::int AS impressions,
          m.clicks::int AS clicks,
          CASE WHEN m.impressions > 0 THEN round((m.clicks::numeric / m.impressions * 100), 2)::float ELSE 0 END AS ctr,
          CASE WHEN m.clicks > 0 THEN round((m.spend::numeric / m.clicks), 2)::float ELSE 0 END AS cpc,
          coalesce(j.journeys, 0)::int AS journeys,
          coalesce(j.captured, 0)::int AS captured,
          coalesce(j.failed_only, 0)::int AS failed_only,
          coalesce(j.upgraded, 0)::int AS upgraded,
          coalesce(j.revenue, 0)::float AS revenue,
          CASE WHEN m.spend > 0 THEN round((coalesce(j.revenue, 0)::numeric / m.spend::numeric), 2)::float ELSE 0 END AS roas,
          CASE WHEN coalesce(j.captured, 0) > 0 THEN round((m.spend::numeric / j.captured), 2)::float ELSE 0 END AS cpa
        FROM m_camp m
        LEFT JOIN j_camp j ON m.campaign_id = j.campaign_id
        ORDER BY m.spend DESC`,
        mVals.length ? mVals : vals
      ),
      pool.query(
        `WITH m_ad AS (
          SELECT
            ad_id,
            max(ad_name) AS ad_name,
            max(campaign_id) AS campaign_id,
            max(campaign_name) AS campaign_name,
            max(adset_name) AS adset_name,
            max(creative_id) AS creative_id,
            max(thumbnail_url) AS thumbnail_url,
            max(effective_status) AS effective_status,
            max(quality_ranking) AS quality_ranking,
            max(conversion_rate_ranking) AS conversion_rate_ranking,
            coalesce(sum(spend), 0)::float AS spend,
            coalesce(sum(impressions), 0)::bigint AS impressions,
            coalesce(sum(reach), 0)::bigint AS reach,
            coalesce(sum(clicks), 0)::bigint AS clicks,
            coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_play_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_plays,
            coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p25_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p25,
            coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p50_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p50,
            coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p75_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p75,
            coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p100_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p100,
            coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_thruplay_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS thruplays
          FROM meta_november_raw_insights ${mWhere}
          GROUP BY ad_id
        ),
        j_ad AS (
          SELECT
            meta_ad_id AS ad_id,
            count(*)::int AS journeys,
            count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
            count(*) FILTER (WHERE failed_attempts_count > 0 AND final_status = 'FAILED')::int AS failed_only,
            coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
          FROM customer_journeys ${jWhere}
          GROUP BY meta_ad_id
        )
        SELECT
          m.ad_id,
          m.ad_name,
          m.campaign_id,
          m.campaign_name,
          m.adset_name,
          m.creative_id,
          m.thumbnail_url,
          m.effective_status,
          m.quality_ranking,
          m.conversion_rate_ranking,
          m.spend,
          m.impressions::int AS impressions,
          m.reach::int AS reach,
          m.clicks::int AS clicks,
          m.video_plays::int AS video_plays,
          m.video_p25::int AS video_p25,
          m.video_p50::int AS video_p50,
          m.video_p75::int AS video_p75,
          m.video_p100::int AS video_p100,
          m.thruplays::int AS thruplays,
          CASE WHEN m.impressions > 0 THEN round((m.clicks::numeric / m.impressions * 100), 2)::float ELSE 0 END AS ctr,
          CASE WHEN m.clicks > 0 THEN round((m.spend::numeric / m.clicks), 2)::float ELSE 0 END AS cpc,
          coalesce(j.journeys, 0)::int AS journeys,
          coalesce(j.captured, 0)::int AS captured,
          coalesce(j.failed_only, 0)::int AS failed_only,
          coalesce(j.revenue, 0)::float AS revenue,
          CASE WHEN m.spend > 0 THEN round((coalesce(j.revenue, 0)::numeric / m.spend::numeric), 2)::float ELSE 0 END AS roas
        FROM m_ad m
        LEFT JOIN j_ad j ON m.ad_id = j.ad_id
        WHERE m.spend > 0 OR coalesce(j.journeys, 0) > 0
        ORDER BY coalesce(j.revenue, 0) DESC, m.spend DESC
        LIMIT 30`,
        mVals.length ? mVals : vals
      ),
      pool.query(
        `SELECT
          coalesce(landing_funnel, 'direct') AS funnel,
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          count(*) FILTER (WHERE final_status = 'FAILED')::int AS failed_only,
          count(*) FILTER (WHERE upgrade_status IN ('CAPTURED', 'BUMP_CAPTURED'))::int AS upgraded,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1
        ORDER BY revenue DESC, journeys DESC`,
        vals
      ),
      pool.query(
        `SELECT
          coalesce(report_language, 'Unspecified') AS language,
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          count(*) FILTER (WHERE upgrade_status IN ('CAPTURED', 'BUMP_CAPTURED'))::int AS upgraded,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1
        ORDER BY journeys DESC`,
        vals
      ),
      pool.query(
        `SELECT
          coalesce(property_type, 'Unspecified') AS property_type,
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1
        ORDER BY journeys DESC`,
        vals
      ),
      pool.query(
        `SELECT
          coalesce(entrance_direction, 'Unspecified') AS direction,
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1
        ORDER BY journeys DESC
        LIMIT 12`,
        vals
      ),
      pool.query(
        `SELECT
          coalesce(lower(method), 'unknown') AS method,
          count(*)::int AS attempts,
          count(*) FILTER (WHERE status = 'captured')::int AS captured,
          count(*) FILTER (WHERE status = 'failed')::int AS failed,
          coalesce(sum(amount_inr) FILTER (WHERE status = 'captured'), 0)::float AS revenue
        FROM razorpay_november_raw_payments ${rWhere}
        GROUP BY 1
        ORDER BY attempts DESC`,
        rVals
      ),
      pool.query(
        `SELECT
          coalesce(NULLIF(trim(error_description), ''), NULLIF(trim(error_reason), ''), 'Unknown / Abandoned') AS reason,
          count(*)::int AS count
        FROM razorpay_november_raw_payments
        WHERE status = 'failed'
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 8`
      ),
      pool.query(
        `SELECT
          EXTRACT(HOUR FROM (razorpay_created_at AT TIME ZONE 'Asia/Kolkata'))::int AS hour,
          count(*) FILTER (WHERE status = 'captured')::int AS captured,
          count(*) FILTER (WHERE status = 'failed')::int AS failed,
          coalesce(sum(amount_inr) FILTER (WHERE status = 'captured'), 0)::float AS revenue
        FROM razorpay_november_raw_payments ${rWhere}
        GROUP BY 1
        ORDER BY 1 ASC`,
        rVals
      ),
      pool.query(
        `SELECT
          coalesce(NULLIF(trim(placement), ''), 'Unknown') AS placement,
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          count(*) FILTER (WHERE final_status = 'FAILED')::int AS failed_only,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1
        ORDER BY revenue DESC, journeys DESC`,
        vals
      ),
      pool.query(
        `SELECT
          (coalesce(captured_at, last_attempt_at) AT TIME ZONE 'Asia/Kolkata')::date::text AS dt,
          count(*) FILTER (WHERE final_status = 'CAPTURED' AND attribution_status IN ('DIRECT_META_MATCH', 'INHERITED_JOURNEY_MATCH'))::int AS meta_buyers,
          coalesce(sum(total_captured_revenue_inr) FILTER (WHERE attribution_status IN ('DIRECT_META_MATCH', 'INHERITED_JOURNEY_MATCH')), 0)::float AS attributed_revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1`,
        vals
      ),
      pool.query(
        `WITH m_as AS (
          SELECT
            adset_id,
            max(adset_name) AS adset_name,
            max(campaign_name) AS campaign_name,
            max(campaign_id) AS campaign_id,
            coalesce(sum(spend), 0)::float AS spend,
            coalesce(sum(impressions), 0)::bigint AS impressions,
            coalesce(sum(clicks), 0)::bigint AS clicks
          FROM meta_november_raw_insights ${mWhere}
          GROUP BY adset_id
        ),
        j_as AS (
          SELECT
            meta_adset_id AS adset_id,
            count(*)::int AS journeys,
            count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
            count(*) FILTER (WHERE failed_attempts_count > 0 AND final_status = 'FAILED')::int AS failed_only,
            coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
          FROM customer_journeys ${jWhere}
          GROUP BY meta_adset_id
        )
        SELECT
          m.adset_id,
          m.adset_name,
          m.campaign_name,
          m.campaign_id,
          m.spend,
          m.impressions::int AS impressions,
          m.clicks::int AS clicks,
          CASE WHEN m.impressions > 0 THEN round((m.clicks::numeric / m.impressions * 100), 2)::float ELSE 0 END AS ctr,
          CASE WHEN m.clicks > 0 THEN round((m.spend::numeric / m.clicks), 2)::float ELSE 0 END AS cpc,
          coalesce(j.journeys, 0)::int AS journeys,
          coalesce(j.captured, 0)::int AS captured,
          coalesce(j.failed_only, 0)::int AS failed_only,
          coalesce(j.revenue, 0)::float AS revenue,
          CASE WHEN m.spend > 0 THEN round((coalesce(j.revenue, 0)::numeric / m.spend::numeric), 2)::float ELSE 0 END AS roas,
          CASE WHEN coalesce(j.captured, 0) > 0 THEN round((m.spend::numeric / j.captured), 2)::float ELSE 0 END AS cpa
        FROM m_as m
        LEFT JOIN j_as j ON m.adset_id = j.adset_id
        WHERE m.spend > 0 OR coalesce(j.journeys, 0) > 0
        ORDER BY m.spend DESC
        LIMIT 40`,
        mVals.length ? mVals : vals
      ),
      pool.query(
        `SELECT
          EXTRACT(DOW FROM (razorpay_created_at AT TIME ZONE 'Asia/Kolkata'))::int AS dow,
          count(*) FILTER (WHERE status = 'captured')::int AS captured,
          count(*) FILTER (WHERE status = 'failed')::int AS failed,
          coalesce(sum(amount_inr) FILTER (WHERE status = 'captured'), 0)::float AS revenue
        FROM razorpay_november_raw_payments ${rWhere}
        GROUP BY 1
        ORDER BY 1 ASC`,
        rVals
      ),
      pool.query(
        `SELECT
          coalesce(attribution_status, 'NO_UTM') AS status,
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1
        ORDER BY revenue DESC`,
        vals
      ),
      pool.query(
        `SELECT
          coalesce(report_language, 'Unspecified') AS language,
          coalesce(property_type, 'Unspecified') AS property_type,
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          count(*) FILTER (WHERE upgrade_status IN ('CAPTURED', 'BUMP_CAPTURED'))::int AS upgraded,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1, 2
        ORDER BY revenue DESC, journeys DESC
        LIMIT 12`,
        vals
      ),
    ]);

    const kpi = kpiRes.rows[0] || {};
    const mTot = metaTotalsRes.rows[0] || {};
    const attrByDate = new Map<string, { meta_buyers: number; attributed_revenue: number }>();
    for (const row of attrDailyRes.rows) {
      attrByDate.set(String(row.dt).slice(0, 10), {
        meta_buyers: Number(row.meta_buyers || 0),
        attributed_revenue: Number(row.attributed_revenue || 0),
      });
    }
    const enrichedDailySeries = dailyRes.rows.map((d: any) => {
      const a = attrByDate.get(String(d.date).slice(0, 10));
      return {
        ...d,
        meta_buyers: a?.meta_buyers ?? 0,
        attributed_revenue: a?.attributed_revenue ?? 0,
      };
    });
    const spend = Number(mTot.spend || 0);
    const gross = Number(kpi.gross_revenue || 0);
    const captured = Number(kpi.captured_journeys || 0);
    const totalJ = Number(kpi.total_journeys || 0);
    const everFailed = Number(kpi.ever_failed_journeys || 0);
    const recovered = Number(kpi.recovered_journeys || 0);
    const failedOnly = Number(kpi.failed_only_journeys || 0);
    const upgraded = Number(kpi.upgraded_journeys || 0);

    const analyticsPayload = {
      kpis: {
        totalJourneys: totalJ,
        capturedJourneys: captured,
        failedOnlyJourneys: failedOnly,
        everFailedJourneys: everFailed,
        recoveredJourneys: recovered,
        upgradedJourneys: upgraded,
        grossRevenueInr: gross,
        netRevenueInr: Number(kpi.net_revenue || 0),
        totalFeeInr: Number(kpi.total_fee || 0),
        totalTaxInr: Number(kpi.total_tax || 0),
        upgradeRevenueInr: Number(kpi.upgrade_revenue || 0),
        recoveredRevenueInr: Number(kpi.recovered_revenue || 0),
        attributedRevenueInr: Number(kpi.attributed_revenue || 0),
        metaAttributedJourneys: Number(kpi.meta_attributed_journeys || 0),
        metaSpendInr: spend,
        metaImpressions: Number(mTot.impressions || 0),
        metaReach: Number(mTot.reach || 0),
        metaClicks: Number(mTot.clicks || 0),
        metaInlineLinkClicks: Number(mTot.inline_link_clicks || 0),
        metaLandingPageViews: Number(mTot.landing_page_views || 0),
        metaAddToCarts: Number(mTot.add_to_carts || 0),
        metaPixelPurchases: Number(mTot.pixel_purchases || 0),
        metaVideoPlays: Number(mTot.video_plays || 0),
        metaVideoP25: Number(mTot.video_p25 || 0),
        metaVideoP50: Number(mTot.video_p50 || 0),
        metaVideoP75: Number(mTot.video_p75 || 0),
        metaVideoP100: Number(mTot.video_p100 || 0),
        metaVideoThruplays: Number(mTot.video_thruplays || 0),
        directMetaRoas: spend > 0 ? Number((Number(kpi.attributed_revenue || 0) / spend).toFixed(2)) : 0,
        blendedRoas: spend > 0 ? Number((gross / spend).toFixed(2)) : 0,
        netProfitAfterAdSpendInr: Number((Number(kpi.net_revenue || 0) - spend).toFixed(2)),
        aovInr: captured > 0 ? Math.round(gross / captured) : 0,
        cpaInr: captured > 0 && spend > 0 ? Math.round(spend / captured) : 0,
        conversionRate: totalJ > 0 ? Number(((captured / totalJ) * 100).toFixed(1)) : 0,
        upgradeAttachRate: captured > 0 ? Number(((upgraded / captured) * 100).toFixed(1)) : 0,
        recoveryRate: everFailed > 0 ? Number(((recovered / everFailed) * 100).toFixed(1)) : 0,
        aiTelematePipelineInr: failedOnly * 1499,
      },
      dailySeries: enrichedDailySeries,
      campaigns: campaignRes.rows,
      adsets: adsetRes.rows,
      topAds: adRes.rows,
      placements: placementRes.rows,
      funnels: funnelRes.rows,
      languages: languageRes.rows,
      propertyTypes: propertyRes.rows,
      directions: directionRes.rows,
      methods: methodRes.rows,
      failureReasons: failureReasonRes.rows,
      hourlyTrend: hourlyRes.rows,
      dowSummary: dowRes.rows,
      attributionMix: attrMixRes.rows,
      audienceCohorts: cohortRes.rows,
    };
    return analyticsPayload;
  }

  /**
   * Raw Razorpay Payments from razorpay_november_raw_payments (All 384 records, excluding heavy raw_payload JSONB)
   */
  async getRawRazorpay(params: { status?: string; method?: string; search?: string; excludeTests?: boolean }) {
    const cacheKey = `journeys:raw-razorpay:${JSON.stringify(params)}`;
    return swrCache.getOrRevalidate(
      cacheKey,
      async () => {
        const conds: string[] = [];
        const vals: any[] = [];
        const pushV = (v: any) => {
          vals.push(v);
          return `$${vals.length}`;
        };
        if (params.excludeTests) {
          conds.push(`amount_inr > 1`);
        }
        if (params.status && params.status !== 'ALL') {
          conds.push(`lower(status) = ${pushV(params.status.toLowerCase())}`);
        }
        if (params.method && params.method !== 'ALL') {
          conds.push(`lower(method) = ${pushV(params.method.toLowerCase())}`);
        }
        if (params.search && params.search.trim()) {
          const q = pushV(`%${params.search.trim()}%`);
          conds.push(`(
            razorpay_payment_id ILIKE ${q}
            OR order_id ILIKE ${q}
            OR contact ILIKE ${q}
            OR email ILIKE ${q}
            OR coalesce(notes->>'name', '') ILIKE ${q}
            OR coalesce(vpa, '') ILIKE ${q}
          )`);
        }
        const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
        const [rowsRes, sumRes] = await Promise.all([
          pool.query(
            `SELECT id, razorpay_payment_id, entity, amount, amount_inr, currency, status, order_id, invoice_id,
                    international, method, amount_refunded, refund_status, captured, description, card_id,
                    card_details, bank, wallet, vpa, email, contact, fee, tax, error_code, error_description,
                    error_source, error_step, error_reason, acquirer_data, upi, notes,
                    razorpay_created_at_unix, razorpay_created_at, fetched_at
             FROM razorpay_november_raw_payments ${whereSql} ORDER BY razorpay_created_at DESC`,
            vals
          ),
          pool.query(
            `SELECT
              count(*)::int AS total_payments,
              count(*) FILTER (WHERE status = 'captured')::int AS captured_count,
              count(*) FILTER (WHERE status = 'failed')::int AS failed_count,
              count(DISTINCT order_id)::int AS distinct_orders,
              coalesce(sum(amount_inr) FILTER (WHERE status = 'captured'), 0)::float AS gross_captured_inr,
              coalesce(sum(fee) FILTER (WHERE status = 'captured') / 100.0, 0)::float AS total_fee_inr,
              coalesce(sum(tax) FILTER (WHERE status = 'captured') / 100.0, 0)::float AS total_tax_inr,
              coalesce(sum(amount_refunded) / 100.0, 0)::float AS refunded_inr
            FROM razorpay_november_raw_payments ${whereSql}`,
            vals
          ),
        ]);
        return {
          data: rowsRes.rows,
          summary: sumRes.rows[0],
        };
      },
      JOURNEY_SWR_OPTIONS
    );
  }

  /**
   * Raw Meta Insights from meta_november_raw_insights + Attributed Revenue (excluding heavy raw_payload JSONB)
   */
  async getRawMeta(params: { search?: string }) {
    const cacheKey = `journeys:raw-meta:${JSON.stringify(params)}`;
    return swrCache.getOrRevalidate(
      cacheKey,
      async () => {
        const conds: string[] = [];
        const vals: any[] = [];
        if (params.search && params.search.trim()) {
          vals.push(`%${params.search.trim()}%`);
          conds.push(`(campaign_name ILIKE $1 OR adset_name ILIKE $1 OR ad_name ILIKE $1 OR campaign_id ILIKE $1 OR adset_id ILIKE $1 OR ad_id ILIKE $1)`);
        }
        const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

        const [rowsRes, sumRes] = await Promise.all([
          pool.query(
            `SELECT id, ad_account_id, account_name, account_currency, campaign_id, campaign_name, objective,
                    buying_type, adset_id, adset_name, optimization_goal, ad_id, ad_name, effective_status,
                    creative_id, creative_name, thumbnail_url, date_start, date_stop, spend, impressions,
                    reach, frequency, clicks, unique_clicks, ctr, unique_ctr, cpc, cpm, cpp,
                    cost_per_unique_click, inline_link_clicks, inline_link_click_ctr,
                    cost_per_inline_link_click, inline_post_engagement, cost_per_inline_post_engagement,
                    social_spend, outbound_clicks, outbound_clicks_ctr, cost_per_outbound_click,
                    actions, unique_actions, action_values, cost_per_action_type,
                    cost_per_unique_action_type, conversions, conversion_values, cost_per_conversion,
                    purchase_roas, website_purchase_roas, website_ctr, video_play_actions,
                    video_p25_watched_actions, video_p50_watched_actions, video_p75_watched_actions,
                    video_p95_watched_actions, video_p100_watched_actions,
                    video_thruplay_watched_actions, video_30_sec_watched_actions,
                    video_avg_time_watched_actions, quality_ranking, engagement_rate_ranking,
                    conversion_rate_ranking, fetched_at
             FROM meta_november_raw_insights ${whereSql} ORDER BY date_start DESC, spend DESC LIMIT 1000`,
            vals
          ),
          pool.query(
            `SELECT
              count(*)::int AS total_rows,
              count(DISTINCT campaign_id)::int AS distinct_campaigns,
              count(DISTINCT adset_id)::int AS distinct_adsets,
              count(DISTINCT ad_id)::int AS distinct_ads,
              coalesce(sum(spend), 0)::float AS total_spend,
              coalesce(sum(impressions), 0)::bigint AS total_impressions,
              coalesce(sum(clicks), 0)::bigint AS total_clicks,
              coalesce(sum(inline_link_clicks), 0)::bigint AS total_link_clicks
            FROM meta_november_raw_insights ${whereSql}`,
            vals
          ),
        ]);

        return {
          data: rowsRes.rows,
          summary: sumRes.rows[0],
        };
      },
      JOURNEY_SWR_OPTIONS
    );
  }

  /**
   * Complete single-campaign deep-dive (KPIs, daily trend, adsets, ads with video stats, placements, recent journeys)
   */
  async getCampaignOverview(
    campaignId: string,
    filters: { excludeTests?: boolean; startDate?: string; endDate?: string } = {}
  ) {
    const cleanId = String(campaignId || '').trim();
    const cacheKey = `journeys:campaign-overview:${cleanId}:${JSON.stringify(filters)}`;
    return swrCache.getOrRevalidate(
      cacheKey,
      () => this.computeCampaignOverview(cleanId, filters),
      JOURNEY_SWR_OPTIONS
    );
  }

  private async computeCampaignOverview(
    campaignId: string,
    filters: { excludeTests?: boolean; startDate?: string; endDate?: string }
  ) {
    const mConds: string[] = ['campaign_id = $1'];
    const mVals: any[] = [campaignId];
    const pushM = (v: any) => {
      mVals.push(v);
      return `$${mVals.length}`;
    };
    if (filters.startDate) mConds.push(`date_start >= ${pushM(filters.startDate)}`);
    if (filters.endDate) mConds.push(`date_start <= ${pushM(filters.endDate)}`);
    const mWhere = `WHERE ${mConds.join(' AND ')}`;

    const jConds: string[] = ['(meta_campaign_id = $1 OR meta_campaign_name = $1)'];
    const jVals: any[] = [campaignId];
    const pushJ = (v: any) => {
      jVals.push(v);
      return `$${jVals.length}`;
    };
    if (filters.excludeTests !== false) jConds.push(`is_internal_test = FALSE`);
    if (filters.startDate) jConds.push(`last_attempt_at >= ${pushJ(new Date(`${filters.startDate}T00:00:00+05:30`))}`);
    if (filters.endDate) {
      const endStr = filters.endDate.length === 10 ? `${filters.endDate}T23:59:59+05:30` : filters.endDate;
      jConds.push(`last_attempt_at <= ${pushJ(new Date(endStr))}`);
    }
    const jWhere = `WHERE ${jConds.join(' AND ')}`;

    const [summaryRes, jSummaryRes, dailyMetaRes] = await Promise.all([
      pool.query(
        `SELECT
          max(campaign_id) AS campaign_id,
          max(campaign_name) AS campaign_name,
          max(objective) AS objective,
          max(buying_type) AS buying_type,
          count(DISTINCT adset_id)::int AS adset_count,
          count(DISTINCT ad_id)::int AS ad_count,
          min(date_start)::text AS first_date,
          max(date_stop)::text AS last_date,
          coalesce(sum(spend), 0)::float AS spend,
          coalesce(sum(impressions), 0)::bigint AS impressions,
          coalesce(sum(reach), 0)::bigint AS reach,
          coalesce(sum(clicks), 0)::bigint AS clicks,
          coalesce(sum(inline_link_clicks), 0)::bigint AS inline_link_clicks,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_play_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_plays,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p25_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p25,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p50_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p50,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p75_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p75,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p100_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p100,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_thruplay_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS thruplays
        FROM meta_november_raw_insights ${mWhere}`,
        mVals
      ),
      pool.query(
        `SELECT
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          count(*) FILTER (WHERE final_status = 'FAILED')::int AS failed_only,
          count(*) FILTER (WHERE recovered_after_failure = TRUE)::int AS recovered,
          count(*) FILTER (WHERE upgrade_status IN ('CAPTURED', 'BUMP_CAPTURED'))::int AS upgraded,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue,
          coalesce(sum(total_net_revenue_inr), 0)::float AS net_revenue
        FROM customer_journeys ${jWhere}`,
        jVals
      ),
      pool.query(
        `SELECT
          date_start::text AS date,
          coalesce(sum(spend), 0)::float AS spend,
          coalesce(sum(impressions), 0)::int AS impressions,
          coalesce(sum(clicks), 0)::int AS clicks
        FROM meta_november_raw_insights ${mWhere}
        GROUP BY date_start
        ORDER BY date_start ASC`,
        mVals
      ),
    ]);

    const [dailyJourneyRes, adsetsRes, adsRes] = await Promise.all([
      pool.query(
        `SELECT
          (coalesce(captured_at, last_attempt_at) AT TIME ZONE 'Asia/Kolkata')::date::text AS date,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          count(*) FILTER (WHERE final_status = 'FAILED')::int AS failed_only,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1
        ORDER BY 1 ASC`,
        jVals
      ),
      pool.query(
        `WITH m_as AS (
          SELECT
            adset_id,
            max(adset_name) AS adset_name,
            max(optimization_goal) AS optimization_goal,
            coalesce(sum(spend), 0)::float AS spend,
            coalesce(sum(impressions), 0)::bigint AS impressions,
            coalesce(sum(clicks), 0)::bigint AS clicks
          FROM meta_november_raw_insights ${mWhere}
          GROUP BY adset_id
        )
        SELECT m.* FROM m_as m ORDER BY m.spend DESC`,
        mVals
      ),
      pool.query(
        `SELECT
          ad_id,
          max(ad_name) AS ad_name,
          max(adset_id) AS adset_id,
          max(adset_name) AS adset_name,
          max(creative_id) AS creative_id,
          max(thumbnail_url) AS thumbnail_url,
          max(effective_status) AS effective_status,
          max(quality_ranking) AS quality_ranking,
          max(conversion_rate_ranking) AS conversion_rate_ranking,
          coalesce(sum(spend), 0)::float AS spend,
          coalesce(sum(impressions), 0)::bigint AS impressions,
          coalesce(sum(reach), 0)::bigint AS reach,
          coalesce(sum(clicks), 0)::bigint AS clicks,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_play_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_plays,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p25_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p25,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p50_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p50,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p75_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p75,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_p100_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS video_p100,
          coalesce(sum((SELECT coalesce(max((elem->>'value')::bigint), 0) FROM jsonb_array_elements(coalesce(video_thruplay_watched_actions, '[]'::jsonb)) elem)), 0)::bigint AS thruplays
        FROM meta_november_raw_insights ${mWhere}
        GROUP BY ad_id
        ORDER BY sum(spend) DESC`,
        mVals
      ),
    ]);

    const [placementsRes, funnelsRes, journeysRes] = await Promise.all([
      pool.query(
        `SELECT
          coalesce(NULLIF(trim(placement), ''), 'Unknown') AS placement,
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          count(*) FILTER (WHERE final_status = 'FAILED')::int AS failed_only,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1
        ORDER BY revenue DESC, journeys DESC`,
        jVals
      ),
      pool.query(
        `SELECT
          coalesce(landing_funnel, 'direct') AS funnel,
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          coalesce(sum(total_captured_revenue_inr), 0)::float AS revenue
        FROM customer_journeys ${jWhere}
        GROUP BY 1
        ORDER BY revenue DESC, journeys DESC`,
        jVals
      ),
      pool.query(
        `SELECT
          id, journey_key, customer_name, phone_number, email_id,
          landing_funnel, report_language, property_type,
          final_status, upgrade_status, recovered_after_failure,
          total_captured_revenue_inr::float AS revenue_inr,
          placement, meta_adset_id, meta_adset_name, meta_ad_id, meta_ad_name,
          captured_at, last_attempt_at
        FROM customer_journeys ${jWhere}
        ORDER BY coalesce(captured_at, last_attempt_at) DESC
        LIMIT 60`,
        jVals
      ),
    ]);

    const m = summaryRes.rows[0] || {};
    const j = jSummaryRes.rows[0] || {};
    const spend = Number(m.spend || 0);
    const impressions = Number(m.impressions || 0);
    const clicks = Number(m.clicks || 0);
    const captured = Number(j.captured || 0);
    const revenue = Number(j.revenue || 0);

    // Aggregate per-adset & per-ad journey metrics from customer_journeys in Node using mVals+jVals isolation
    const jAdsetStatsRes = await pool.query(
      `SELECT meta_adset_id AS id, count(*)::int AS journeys, count(*) FILTER (WHERE final_status='CAPTURED')::int AS captured,
              count(*) FILTER (WHERE final_status='FAILED')::int AS failed_only, coalesce(sum(total_captured_revenue_inr),0)::float AS revenue
       FROM customer_journeys ${jWhere} GROUP BY meta_adset_id`,
      jVals
    );
    const jAdStatsRes = await pool.query(
      `SELECT meta_ad_id AS id, count(*)::int AS journeys, count(*) FILTER (WHERE final_status='CAPTURED')::int AS captured,
              count(*) FILTER (WHERE final_status='FAILED')::int AS failed_only, coalesce(sum(total_captured_revenue_inr),0)::float AS revenue
       FROM customer_journeys ${jWhere} GROUP BY meta_ad_id`,
      jVals
    );

    const adsetMap = new Map(jAdsetStatsRes.rows.map((r: any) => [String(r.id), r]));
    const adMap = new Map(jAdStatsRes.rows.map((r: any) => [String(r.id), r]));

    const dailyMap = new Map<string, any>();
    for (const d of dailyMetaRes.rows) {
      dailyMap.set(d.date, {
        date: d.date,
        spend: Number(d.spend || 0),
        impressions: Number(d.impressions || 0),
        clicks: Number(d.clicks || 0),
        captured: 0,
        failed_only: 0,
        revenue: 0,
      });
    }
    for (const d of dailyJourneyRes.rows) {
      const existing = dailyMap.get(d.date) || {
        date: d.date,
        spend: 0,
        impressions: 0,
        clicks: 0,
        captured: 0,
        failed_only: 0,
        revenue: 0,
      };
      existing.captured = Number(d.captured || 0);
      existing.failed_only = Number(d.failed_only || 0);
      existing.revenue = Number(d.revenue || 0);
      dailyMap.set(d.date, existing);
    }

    const dailySeries = Array.from(dailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({
        ...d,
        roas: d.spend > 0 ? Number((d.revenue / d.spend).toFixed(2)) : 0,
      }));

    return {
      campaign: {
        campaign_id: m.campaign_id || campaignId,
        campaign_name: m.campaign_name || campaignId,
        objective: m.objective || null,
        buying_type: m.buying_type || null,
        adset_count: Number(m.adset_count || 0),
        ad_count: Number(m.ad_count || 0),
        first_date: m.first_date || null,
        last_date: m.last_date || null,
        spend,
        impressions,
        reach: Number(m.reach || 0),
        clicks,
        inline_link_clicks: Number(m.inline_link_clicks || 0),
        ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
        cpc: clicks > 0 ? Number((spend / clicks).toFixed(2)) : 0,
        cpm: impressions > 0 ? Number(((spend / impressions) * 1000).toFixed(2)) : 0,
        video_plays: Number(m.video_plays || 0),
        video_p25: Number(m.video_p25 || 0),
        video_p50: Number(m.video_p50 || 0),
        video_p75: Number(m.video_p75 || 0),
        video_p100: Number(m.video_p100 || 0),
        thruplays: Number(m.thruplays || 0),
        journeys: Number(j.journeys || 0),
        captured,
        failed_only: Number(j.failed_only || 0),
        recovered: Number(j.recovered || 0),
        upgraded: Number(j.upgraded || 0),
        revenue,
        net_revenue: Number(j.net_revenue || 0),
        net_profit: Number((revenue - spend).toFixed(2)),
        roas: spend > 0 ? Number((revenue / spend).toFixed(2)) : 0,
        cpa: captured > 0 ? Number((spend / captured).toFixed(2)) : 0,
        aov: captured > 0 ? Number((revenue / captured).toFixed(2)) : 0,
      },
      dailySeries,
      adsets: adsetsRes.rows.map((a: any) => {
        const st = adsetMap.get(String(a.adset_id)) || {};
        const aSpend = Number(a.spend || 0);
        const aImp = Number(a.impressions || 0);
        const aClk = Number(a.clicks || 0);
        const aCap = Number(st.captured || 0);
        const aRev = Number(st.revenue || 0);
        return {
          ...a,
          spend: aSpend,
          impressions: aImp,
          clicks: aClk,
          ctr: aImp > 0 ? Number(((aClk / aImp) * 100).toFixed(2)) : 0,
          cpc: aClk > 0 ? Number((aSpend / aClk).toFixed(2)) : 0,
          journeys: Number(st.journeys || 0),
          captured: aCap,
          failed_only: Number(st.failed_only || 0),
          revenue: aRev,
          roas: aSpend > 0 ? Number((aRev / aSpend).toFixed(2)) : 0,
          cpa: aCap > 0 ? Number((aSpend / aCap).toFixed(2)) : 0,
        };
      }),
      ads: adsRes.rows.map((ad: any) => {
        const st = adMap.get(String(ad.ad_id)) || {};
        const adSpend = Number(ad.spend || 0);
        const adImp = Number(ad.impressions || 0);
        const adClk = Number(ad.clicks || 0);
        const adRev = Number(st.revenue || 0);
        const adCap = Number(st.captured || 0);
        return {
          ...ad,
          campaign_id: m.campaign_id || campaignId,
          campaign_name: m.campaign_name || campaignId,
          spend: adSpend,
          impressions: adImp,
          reach: Number(ad.reach || 0),
          clicks: adClk,
          video_plays: Number(ad.video_plays || 0),
          video_p25: Number(ad.video_p25 || 0),
          video_p50: Number(ad.video_p50 || 0),
          video_p75: Number(ad.video_p75 || 0),
          video_p100: Number(ad.video_p100 || 0),
          thruplays: Number(ad.thruplays || 0),
          ctr: adImp > 0 ? Number(((adClk / adImp) * 100).toFixed(2)) : 0,
          cpc: adClk > 0 ? Number((adSpend / adClk).toFixed(2)) : 0,
          journeys: Number(st.journeys || 0),
          captured: adCap,
          failed_only: Number(st.failed_only || 0),
          revenue: adRev,
          roas: adSpend > 0 ? Number((adRev / adSpend).toFixed(2)) : 0,
        };
      }),
      placements: placementsRes.rows,
      funnels: funnelsRes.rows,
      recentJourneys: journeysRes.rows,
    };
  }

  /**
   * Pre-warm hot journey, analytics, Razorpay, and Meta datasets on boot so first UI click is 0ms DB wait
   */
  async prewarm(): Promise<void> {
    await Promise.allSettled([
      this.getAnalytics({ excludeTests: true }),
      this.listJourneys({ limit: 500, excludeTests: true }),
      this.getRawRazorpay({ excludeTests: true }),
      this.getRawMeta({}),
    ]);
  }
}

export const journeysService = new JourneysService();
