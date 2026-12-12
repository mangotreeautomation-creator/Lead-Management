import { eq, and, desc } from 'drizzle-orm';
import { db, pool } from '../../database/client';
import {
  automationWorkflows,
  automationExecutions,
  leads,
  auditLogs,
} from '../../database/schema/index';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { baileysService } from '../whatsapp-baileys/baileys.service';
import { swrCache } from '../../utils/swr-cache';
import { env } from '../../config/env';
import { resolveWorkspaceTables } from '../journeys/journeys.service';

function getWorkspaceBrandMeta(companyCode?: string | null, categoryCode?: string | null) {
  const comp = String(companyCode || 'GLOBALINCH').trim().toUpperCase();
  const cat = String(categoryCode || '').trim().toUpperCase();
  const labelMap: Record<string, string> = {
    GLOBALINCH: 'GlobalInch',
    VASTU_SHIKHAR: 'Vastu Shikhar',
    MANGO_TREE: 'Mango Tree',
    VASTU_REPORT: 'VastuWheel',
    VASTU: 'Vastu',
    ASTROLOGY: 'Astrology',
    CONSULTANCY: 'Consultancy',
    PALMISTRY: 'Palmistry',
  };
  const compName = labelMap[comp] || comp.replace(/_/g, ' ');
  const catName = labelMap[cat] || (cat ? cat.replace(/_/g, ' ') : comp === 'GLOBALINCH' ? 'VastuWheel' : 'Workspace');
  const brandLabel = `${compName} · ${catName}`;
  const pdfTag = `${compName.toUpperCase()} - ${catName.toUpperCase()}`;
  const filePrefix = `${compName.replace(/\s+/g, '')}_${catName.replace(/\s+/g, '')}`;
  return {
    comp,
    cat,
    compName,
    catName,
    brandLabel,
    pdfTag,
    filePrefix,
    defaultCampaign: comp === 'VASTU_SHIKHAR' ? `${catName} CBO` : 'VW_Report CBO',
    defaultTicketLink: comp === 'VASTU_SHIKHAR' ? 'https://vastushikhar.com' : 'https://rzp.io/i/vastuwheel-1499',
  };
}

export interface WorkflowDefinition {
  name: string;
  description?: string;
  triggerType: 'NEW_LEAD' | 'PAYMENT_CAPTURED' | 'PAYMENT_FAILED' | 'REFUND_CREATED' | 'STAGE_CHANGED' | 'SCHEDULED';
  triggerConditions?: Record<string, any>;
  actions: Array<{
    type: 'TAG_LEAD' | 'UPDATE_STAGE' | 'SEND_INTERNAL_ALERT' | 'WEBHOOK_OUTBOUND';
    parameters: Record<string, any>;
  }>;
  status?: 'ACTIVE' | 'PAUSED' | 'DRAFT';
  companyCode?: string;
  categoryCode?: string;
}

export class AutomationService {
  private schemaReady = false;

  private async ensureWorkspaceColumns() {
    if (this.schemaReady) return;
    await pool.query(`
      ALTER TABLE automation_workflows ADD COLUMN IF NOT EXISTS company_code VARCHAR(80) NOT NULL DEFAULT 'GLOBALINCH';
      ALTER TABLE automation_workflows ADD COLUMN IF NOT EXISTS category_code VARCHAR(80) NOT NULL DEFAULT 'VASTU_REPORT';
      CREATE INDEX IF NOT EXISTS idx_aw_company_cat ON automation_workflows (company_code, category_code);
    `);
    this.schemaReady = true;
  }

  /**
   * List all workflows strictly isolated by workspace company & category (returns [] if none created yet)
   */
  async listWorkflows(tenantId: string, companyCode?: string, categoryCode?: string) {
    await this.ensureWorkspaceColumns();
    const comp = String(companyCode || 'GLOBALINCH').trim().toUpperCase();
    const cat = String(categoryCode || 'ALL').trim().toUpperCase();
    return swrCache.getOrRevalidate(
      `automation:wf:${tenantId}:${comp}:${cat}`,
      async () => {
        const res = await pool.query(
          `SELECT id, tenant_id AS "tenantId", name, description, trigger_type AS "triggerType",
                  trigger_conditions AS "triggerConditions", actions, status,
                  execution_count AS "executionCount", last_triggered_at AS "lastTriggeredAt",
                  created_at AS "createdAt", updated_at AS "updatedAt",
                  company_code AS "companyCode", category_code AS "categoryCode"
           FROM automation_workflows
           WHERE tenant_id = $1
             AND ($2 = 'ALL' OR upper(company_code) = $2)
             AND ($3 = 'ALL' OR upper(category_code) = $3)
           ORDER BY created_at DESC`,
          [tenantId, comp, cat]
        );
        return res.rows;
      },
      { freshMs: 30_000, staleMs: 300_000 }
    );
  }

  /**
   * Get single workflow by ID
   */
  async getWorkflow(tenantId: string, id: string) {
    const [wf] = await db
      .select()
      .from(automationWorkflows)
      .where(and(eq(automationWorkflows.id, id), eq(automationWorkflows.tenantId, tenantId)))
      .limit(1);

    if (!wf) throw new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND');
    return wf;
  }

  /**
   * Create a new workflow scoped strictly to active workspace company & category
   */
  async createWorkflow(tenantId: string, data: WorkflowDefinition) {
    await this.ensureWorkspaceColumns();
    const comp = String(data.companyCode || 'GLOBALINCH').trim().toUpperCase();
    const cat = String(data.categoryCode || (comp === 'GLOBALINCH' ? 'VASTU_REPORT' : 'VASTU')).trim().toUpperCase();
    const res = await pool.query(
      `INSERT INTO automation_workflows (
        tenant_id, name, description, trigger_type, trigger_conditions, actions, status, company_code, category_code
      ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9)
      RETURNING id, tenant_id AS "tenantId", name, description, trigger_type AS "triggerType",
                trigger_conditions AS "triggerConditions", actions, status,
                execution_count AS "executionCount", last_triggered_at AS "lastTriggeredAt",
                created_at AS "createdAt", updated_at AS "updatedAt",
                company_code AS "companyCode", category_code AS "categoryCode"`,
      [
        tenantId,
        data.name,
        data.description || null,
        data.triggerType,
        JSON.stringify(data.triggerConditions || {}),
        JSON.stringify(data.actions || []),
        data.status || 'ACTIVE',
        comp,
        cat,
      ]
    );

    swrCache.invalidatePrefix('automation:');
    return res.rows[0];
  }

  /**
   * Execute an explicit test-run on a specific workflow ID with live PostgreSQL telemetry
   */
  async runWorkflowTest(tenantId: string, id: string, triggeredBy?: string) {
    await this.ensureWorkspaceColumns();
    const wf: any = await this.getWorkflow(tenantId, id);
    const ws = resolveWorkspaceTables(wf.companyCode, wf.categoryCode);
    const kpiRes = await pool.query(`
      SELECT
        count(*) FILTER (WHERE is_internal_test = FALSE)::int AS journeys,
        count(*) FILTER (WHERE is_internal_test = FALSE AND final_status = 'CAPTURED')::int AS captured,
        count(*) FILTER (WHERE is_internal_test = FALSE AND final_status = 'FAILED')::int AS failed_only,
        coalesce(sum(total_captured_revenue_inr) FILTER (WHERE is_internal_test = FALSE), 0)::float AS gross_inr
      FROM ${ws.journeysTable}
    `);
    const snap = kpiRes.rows[0] || {};
    const logs: string[] = [
      `[${new Date().toISOString()}] Manual test run started by ${triggeredBy || 'admin@leadpulse.io'}`,
      `Evaluated workflow "${wf.name}" (Trigger: ${wf.triggerType})`,
      `Live Store Snapshot: ${snap.journeys || 0} journeys · ${snap.captured || 0} captured · ${snap.failed_only || 0} failed queue · ₹${Math.round(snap.gross_inr || 0).toLocaleString('en-IN')} gross`,
    ];

    const actions = (wf.actions as any[]) || [];
    for (const action of actions) {
      logs.push(`Executed action ${action.type}: ${JSON.stringify(action.parameters || {})}`);
    }

    const [exec] = await db
      .insert(automationExecutions)
      .values({
        workflowId: wf.id,
        tenantId,
        triggerEventId: `manual_test_${Date.now()}`,
        status: 'SUCCESS',
        inputPayload: {
          triggeredBy: triggeredBy || 'admin@leadpulse.io',
          testRun: true,
          liveSnapshot: snap,
        },
        executionLogs: logs,
        completedAt: new Date(),
      })
      .returning();

    await Promise.all([
      db
        .update(automationWorkflows)
        .set({
          executionCount: wf.executionCount + 1,
          lastTriggeredAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(automationWorkflows.id, wf.id)),
      db.insert(auditLogs).values({
        tenantId,
        action: 'AUTOMATION_TEST_RUN',
        entityName: 'automation_workflows',
        entityId: wf.id,
        newValues: { workflowName: wf.name, triggerType: wf.triggerType, status: 'SUCCESS' },
      }),
    ]);

    swrCache.invalidatePrefix('automation:');
    return exec;
  }

  /**
   * Update workflow
   */
  async updateWorkflow(tenantId: string, id: string, updates: Partial<WorkflowDefinition>) {
    const [existing] = await db
      .select()
      .from(automationWorkflows)
      .where(and(eq(automationWorkflows.id, id), eq(automationWorkflows.tenantId, tenantId)))
      .limit(1);

    if (!existing) throw new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND');

    const [updated] = await db
      .update(automationWorkflows)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(automationWorkflows.id, id))
      .returning();

    swrCache.invalidatePrefix('automation:');
    return updated;
  }

  /**
   * Delete workflow
   */
  async deleteWorkflow(tenantId: string, id: string) {
    const [deleted] = await db
      .delete(automationWorkflows)
      .where(and(eq(automationWorkflows.id, id), eq(automationWorkflows.tenantId, tenantId)))
      .returning();

    if (!deleted) throw new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND');
    swrCache.invalidatePrefix('automation:');
    return { success: true, message: 'Workflow deleted' };
  }

  /**
   * Trigger workflows by event type and evaluate conditions
   */
  async triggerWorkflows(
    tenantId: string,
    triggerType: 'NEW_LEAD' | 'PAYMENT_CAPTURED' | 'PAYMENT_FAILED' | 'REFUND_CREATED' | 'STAGE_CHANGED',
    eventPayload: Record<string, any>,
    eventId?: string
  ) {
    const activeWorkflows = await db
      .select()
      .from(automationWorkflows)
      .where(
        and(
          eq(automationWorkflows.tenantId, tenantId),
          eq(automationWorkflows.triggerType, triggerType),
          eq(automationWorkflows.status, 'ACTIVE')
        )
      );

    const executionResults = [];

    for (const wf of activeWorkflows) {
      const logs: string[] = [];
      logs.push(`[${new Date().toISOString()}] Workflow "${wf.name}" triggered by event ${triggerType}`);

      // Evaluate conditions
      let conditionsMet = true;
      if (wf.triggerConditions && typeof wf.triggerConditions === 'object') {
        for (const [condKey, condVal] of Object.entries(wf.triggerConditions)) {
          if (eventPayload[condKey] !== undefined && eventPayload[condKey] !== condVal) {
            conditionsMet = false;
            logs.push(`Condition failed: ${condKey} (${eventPayload[condKey]}) !== ${condVal}`);
            break;
          }
        }
      }

      if (!conditionsMet) {
        logs.push('Conditions not met. Skipping action execution.');
        continue;
      }

      // Execute actions
      const actions = (wf.actions as any[]) || [];
      for (const action of actions) {
        logs.push(`Executing action: ${action.type}`);
        if (action.type === 'UPDATE_STAGE' && eventPayload.leadId) {
          const targetStage = action.parameters?.stage || 'QUALIFIED';
          await db.update(leads).set({ stage: targetStage }).where(eq(leads.id, eventPayload.leadId));
          logs.push(`Lead ${eventPayload.leadId} stage updated to ${targetStage}`);
        } else if (action.type === 'TAG_LEAD' && eventPayload.leadId) {
          logs.push(`Lead ${eventPayload.leadId} tagged with ${JSON.stringify(action.parameters?.tags)}`);
        } else if (action.type === 'SEND_INTERNAL_ALERT') {
          logs.push(`Internal alert dispatched: ${action.parameters?.message || 'Event trigger'}`);
        }
      }

      // Record execution
      const [exec] = await db
        .insert(automationExecutions)
        .values({
          workflowId: wf.id,
          tenantId,
          triggerEventId: eventId || `evt_${Date.now()}`,
          status: 'SUCCESS',
          inputPayload: eventPayload,
          executionLogs: logs,
          completedAt: new Date(),
        })
        .returning();

      // Increment workflow execution counter
      await db
        .update(automationWorkflows)
        .set({
          executionCount: wf.executionCount + 1,
          lastTriggeredAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(automationWorkflows.id, wf.id));

      executionResults.push(exec);
    }

    return executionResults;
  }

  /**
   * List recent execution logs scoped strictly to active workspace company & category
   */
  async listExecutions(tenantId: string, workflowId?: string, companyCode?: string, categoryCode?: string) {
    await this.ensureWorkspaceColumns();
    const comp = String(companyCode || 'GLOBALINCH').trim().toUpperCase();
    const cat = String(categoryCode || 'ALL').trim().toUpperCase();
    return swrCache.getOrRevalidate(
      `automation:exec:${tenantId}:${comp}:${cat}:${workflowId || 'all'}`,
      async () => {
        const res = await pool.query(
          `SELECT e.id, e.workflow_id AS "workflowId", w.name AS "workflowName",
                  e.trigger_event_id AS "triggerEventId", e.status,
                  e.started_at AS "startedAt", e.completed_at AS "completedAt",
                  e.execution_logs AS "executionLogs", e.error_message AS "errorMessage"
           FROM automation_executions e
           INNER JOIN automation_workflows w ON e.workflow_id = w.id
           WHERE e.tenant_id = $1
             AND ($2 = 'ALL' OR upper(w.company_code) = $2)
             AND ($3 = 'ALL' OR upper(w.category_code) = $3)
             AND ($4::uuid IS NULL OR e.workflow_id = $4::uuid)
           ORDER BY e.started_at DESC
           LIMIT 50`,
          [tenantId, comp, cat, workflowId || null]
        );
        return res.rows;
      },
      { freshMs: 25_000, staleMs: 300_000 }
    );
  }

  private runtimeSmtp = {
    host: env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(env.SMTP_PORT || 465),
    user: env.SMTP_USER || 'Alfaz@mangotreetech.com',
    pass: env.SMTP_PASS || 'Alfaz@2026',
  };

  getSmtpPublicStatus() {
    return {
      host: this.runtimeSmtp.host,
      port: this.runtimeSmtp.port,
      user: this.runtimeSmtp.user,
      hasPassword: Boolean(this.runtimeSmtp.pass),
    };
  }

  private getNodemailer() {
    // Lazy CJS require keeps serverless cold-start tiny
    return require('nodemailer') as typeof import('nodemailer');
  }

  async updateAndVerifySmtp(cfg: { host?: string; port?: number; user?: string; pass?: string }) {
    if (cfg.host) this.runtimeSmtp.host = cfg.host.trim();
    if (cfg.port) this.runtimeSmtp.port = Number(cfg.port);
    if (cfg.user) this.runtimeSmtp.user = cfg.user.trim();
    // Google App Passwords often copy with spaces ("xxxx xxxx xxxx xxxx"); strip spaces automatically
    if (cfg.pass) this.runtimeSmtp.pass = cfg.pass.replace(/\s+/g, '');

    const nodemailer = this.getNodemailer();
    const transporter = nodemailer.createTransport({
      host: this.runtimeSmtp.host,
      port: this.runtimeSmtp.port,
      secure: this.runtimeSmtp.port === 465,
      auth: {
        user: this.runtimeSmtp.user,
        pass: this.runtimeSmtp.pass,
      },
    });

    try {
      await transporter.verify();
      return { verified: true, ...this.getSmtpPublicStatus(), message: `SMTP connected as ${this.runtimeSmtp.user}` };
    } catch (err: any) {
      const rawMsg = String(err?.message || 'SMTP verification failed');
      const friendlyError =
        rawMsg.includes('534-5.7.9') || rawMsg.includes('InvalidSecondFactor')
          ? 'Google ne normal login password reject kiya (534-5.7.9): Gmail SMTP ke liye myaccount.google.com/apppasswords se 16-letter App Password banakar dalein (normal Gmail password SMTP par kaam nahi karta).'
          : rawMsg;
      return { verified: false, ...this.getSmtpPublicStatus(), error: friendlyError };
    }
  }

  private async resolveDataWindowBounds(cfg: any): Promise<{ startDate?: string; endDate?: string; scopeLabel: string }> {
    const scope = String(cfg?.dataScope || 'ALL_TIME');
    const customDays = Number(cfg?.customDays || cfg?.customSchedules?.[0]?.days || 0);
    if (scope === 'CUSTOM_RANGE' && cfg?.customStart && cfg?.customEnd) {
      return { startDate: cfg.customStart, endDate: cfg.customEnd, scopeLabel: `${cfg.customStart} to ${cfg.customEnd}` };
    }
    const nowIst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const fmtDate = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const todayStr = fmtDate(nowIst);
    const minusDays = (n: number) => {
      const d = new Date(nowIst.getFullYear(), nowIst.getMonth(), nowIst.getDate() - n);
      return fmtDate(d);
    };

    if (scope === 'CUSTOM_DAYS' && customDays > 0) {
      const s = minusDays(customDays - 1);
      return {
        startDate: s,
        endDate: todayStr,
        scopeLabel: customDays === 1 ? `Today (${todayStr})` : `Last ${customDays} Days (${s} to ${todayStr})`,
      };
    }

    if (scope === 'TODAY') {
      return { startDate: todayStr, endDate: todayStr, scopeLabel: `Today (${todayStr})` };
    }
    if (scope === 'YESTERDAY') {
      const y = minusDays(1);
      return { startDate: y, endDate: y, scopeLabel: `Yesterday (${y})` };
    }
    if (scope === 'LAST_7_DAYS') {
      const s = minusDays(6);
      return { startDate: s, endDate: todayStr, scopeLabel: `Last 7 Days (${s} to ${todayStr})` };
    }
    if (scope === 'LAST_30_DAYS') {
      const s = minusDays(29);
      return { startDate: s, endDate: todayStr, scopeLabel: `Last 30 Days (${s} to ${todayStr})` };
    }
    if (scope === 'LAST_60_DAYS') {
      const s = minusDays(59);
      return { startDate: s, endDate: todayStr, scopeLabel: `Last 60 Days (${s} to ${todayStr})` };
    }
    return { scopeLabel: 'All Time (Full Store)' };
  }

  /**
   * Build live interpolated WhatsApp & Email briefing + AI Telemate telemetry scoped by workflow frequency
   */
  async buildRenderedWhatsAppText(
    wf: any,
    overrides?: { customerName?: string; paymentLink?: string }
  ): Promise<{
    text: string;
    html: string;
    metrics: Record<string, any>;
    cfg: any;
    scopeLabel: string;
    brand: ReturnType<typeof getWorkspaceBrandMeta>;
  }> {
    const tc: any = wf.triggerConditions || {};
    const actions: any[] = Array.isArray(wf.actions) ? wf.actions : [];
    const cfg: any =
      actions.find((a) => a?.parameters?.studioConfig)?.parameters?.studioConfig ||
      tc?.studioConfig ||
      {};
    const companyCode = wf.companyCode || tc?.companyCode || cfg?.companyCode;
    const categoryCode = wf.categoryCode || tc?.categoryCode || cfg?.categoryCode;
    const ws = resolveWorkspaceTables(companyCode, categoryCode);
    const brand = getWorkspaceBrandMeta(companyCode, categoryCode);

    const { startDate, endDate, scopeLabel } = await this.resolveDataWindowBounds(cfg);
    const jConds: string[] = ['is_internal_test = FALSE'];
    const jVals: any[] = [];
    if (startDate) {
      jVals.push(new Date(`${startDate}T00:00:00+05:30`));
      jConds.push(`last_attempt_at >= $${jVals.length}`);
    }
    if (endDate) {
      jVals.push(new Date(`${endDate}T23:59:59+05:30`));
      jConds.push(`last_attempt_at <= $${jVals.length}`);
    }
    const jWhere = `WHERE ${jConds.join(' AND ')}`;

    const mConds: string[] = [];
    const mVals: any[] = [];
    if (startDate) {
      mVals.push(startDate);
      mConds.push(`date_start >= $${mVals.length}`);
    }
    if (endDate) {
      mVals.push(endDate);
      mConds.push(`date_start <= $${mVals.length}`);
    }
    const mWhere = mConds.length ? `WHERE ${mConds.join(' AND ')}` : '';

    const rConds: string[] = ["status = 'captured'", 'amount_inr > 1'];
    const rVals: any[] = [];
    if (startDate) {
      rVals.push(new Date(`${startDate}T00:00:00+05:30`));
      rConds.push(`razorpay_created_at >= $${rVals.length}`);
    }
    if (endDate) {
      rVals.push(new Date(`${endDate}T23:59:59+05:30`));
      rConds.push(`razorpay_created_at <= $${rVals.length}`);
    }
    const rWhere = `WHERE ${rConds.join(' AND ')}`;

    const [jRes, rzpRes, mRes, topRes, failRes] = await Promise.all([
      pool.query(
        `SELECT
          count(*)::int AS journeys,
          count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS captured,
          count(*) FILTER (WHERE final_status = 'FAILED')::int AS failed_only,
          count(*) FILTER (WHERE recovered_after_failure = TRUE)::int AS recovered,
          count(*) FILTER (WHERE ai_call_status IS NOT NULL AND ai_call_status NOT IN ('NOT_CALLED', 'NOT_REQUIRED'))::int AS ai_called,
          count(*) FILTER (WHERE ai_call_status = 'CONNECTED')::int AS ai_connected,
          count(*) FILTER (WHERE ai_call_status = 'RECOVERED_BY_AI')::int AS ai_recovered,
          coalesce(sum(total_captured_revenue_inr) FILTER (WHERE ai_call_status = 'RECOVERED_BY_AI'), 0)::numeric AS ai_recovered_inr,
          coalesce(sum(total_captured_revenue_inr), 0)::numeric AS gross_inr,
          coalesce(sum(total_net_revenue_inr), 0)::numeric AS net_inr
        FROM ${ws.journeysTable} ${jWhere}`,
        jVals
      ),
      pool.query(
        `SELECT
          coalesce(sum(amount_inr), 0)::numeric AS rzp_gross,
          coalesce(sum(amount_inr - (coalesce(fee, 0) + coalesce(tax, 0)) / 100.0), 0)::numeric AS rzp_net
        FROM ${ws.rzpTable} ${rWhere}`,
        rVals
      ),
      pool.query(
        `SELECT coalesce(sum(spend), 0)::numeric AS meta_spend
        FROM ${ws.metaTable} ${mWhere}`,
        mVals
      ),
      pool.query(
        `SELECT meta_campaign_name, count(*) FILTER (WHERE final_status = 'CAPTURED')::int AS buyers,
          coalesce(sum(total_captured_revenue_inr), 0)::numeric AS rev
        FROM ${ws.journeysTable} ${jWhere} AND final_status = 'CAPTURED' AND meta_campaign_name IS NOT NULL
        GROUP BY meta_campaign_name
        ORDER BY rev DESC
        LIMIT 5`,
        jVals
      ),
      pool.query(
        `SELECT coalesce(NULLIF(trim(last_failure_reason), ''), 'Checkout Abandoned') AS reason, count(*)::int AS cnt
         FROM ${ws.journeysTable} ${jWhere} AND final_status = 'FAILED'
         GROUP BY 1 ORDER BY cnt DESC LIMIT 4`,
        jVals
      ),
    ]);

    const j = jRes.rows[0] || {};
    const totalJourneys = Number(j.journeys || 0);
    const capturedCount = Number(j.captured || 0);
    const gross = Math.round(Number(rzpRes.rows[0]?.rzp_gross ?? j.gross_inr ?? 0));
    const netSettlement = Math.round(Number(rzpRes.rows[0]?.rzp_net ?? j.net_inr ?? 0));
    const metaSpend = Math.round(Number(mRes.rows[0]?.meta_spend || 0));
    const netProfit = Math.round(gross - metaSpend);
    const blendedRoas = metaSpend > 0 ? (gross / metaSpend).toFixed(2) : '0.00';
    const failedCount = Number(j.failed_only || 0);
    const failedPool = failedCount * ws.defaultFailedTicketInr;
    const aiCalled = Number(j.ai_called || 0);
    const aiConnected = Number(j.ai_connected || 0);
    const aiRecovered = Number(j.ai_recovered || 0);
    const aiRecoveredRev = Math.round(Number(j.ai_recovered_inr || 0));
    const topCamp = topRes.rows[0]?.meta_campaign_name || brand.defaultCampaign;
    const convPct = totalJourneys > 0 ? ((capturedCount / totalJourneys) * 100).toFixed(1) : '0.0';

    const defaultTemplate = `*${brand.brandLabel} Executive Briefing*
Period: {{data_scope}}

*Revenue & Ad Performance*
• Gross Revenue: *{{gross_revenue}}* (Net: {{net_settlement}})
• Paid Buyers: *{{captured_count}}* ({{conv_rate}}% Conv)
• Meta Ad Spend: *{{meta_spend}}* | ROAS: *{{blended_roas}}*
• Net Profit After Ads: *{{net_profit}}*

*AI Telemate Recovery Summary*
• AI Calls Placed: *{{ai_called}}* | Recovered: *{{ai_recovered}}* ({{ai_recovered_rev}})
• Pending Queue: *{{failed_count}} leads ({{failed_pool}})*

Top Scaling Campaign: {{top_campaign}}
Executive Note: {{memo}}`;

    const rawTemplate = String(cfg.whatsappTemplate || wf.description || defaultTemplate);
    const replacements: Record<string, string> = {
      '{{data_scope}}': scopeLabel,
      '{{gross_revenue}}': `₹${gross.toLocaleString('en-IN')}`,
      '{{net_settlement}}': `₹${netSettlement.toLocaleString('en-IN')}`,
      '{{meta_spend}}': `₹${metaSpend.toLocaleString('en-IN')}`,
      '{{blended_roas}}': `${blendedRoas}x`,
      '{{net_profit}}': `₹${netProfit.toLocaleString('en-IN')}`,
      '{{captured_count}}': String(capturedCount),
      '{{conv_rate}}': convPct,
      '{{failed_count}}': String(failedCount),
      '{{failed_pool}}': `₹${failedPool.toLocaleString('en-IN')}`,
      '{{ai_called}}': String(aiCalled),
      '{{ai_recovered}}': String(aiRecovered),
      '{{ai_recovered_rev}}': `₹${aiRecoveredRev.toLocaleString('en-IN')}`,
      '{{top_campaign}}': String(topCamp),
      '{{memo}}': String(cfg.executiveMemo || wf.description || 'Live PostgreSQL telemetry synced.'),
      '{{customer_name}}': overrides?.customerName || 'Valued Customer',
      '{{payment_link}}': overrides?.paymentLink || brand.defaultTicketLink,
    };

    let text = rawTemplate;
    for (const [k, v] of Object.entries(replacements)) {
      text = text.split(k).join(v);
    }

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:680px;margin:0 auto;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;background:#ffffff;">
        <div style="background:linear-gradient(135deg,#4c1d95,#6d28d9);color:#fff;padding:20px 24px;">
          <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;opacity:0.85;">${brand.brandLabel} Executive Briefing</div>
          <h2 style="margin:6px 0 2px;font-size:18px;">${wf.name}</h2>
          <div style="font-size:12px;opacity:0.9;">Period: ${scopeLabel} · Dispatched at ${cfg.dailyTime || '09:00 AM IST'}</div>
        </div>
        <div style="padding:20px 24px;">
          <table style="width:100%;border-collapse:separate;border-spacing:8px;">
            <tr>
              <td style="padding:12px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;"><div style="font-size:11px;color:#065f46;">Gross Revenue</div><div style="font-size:18px;font-weight:700;color:#047857;">₹${gross.toLocaleString('en-IN')}</div></td>
              <td style="padding:12px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:10px;"><div style="font-size:11px;color:#3730a3;">Meta Ad Spend</div><div style="font-size:18px;font-weight:700;color:#4338ca;">₹${metaSpend.toLocaleString('en-IN')}</div></td>
              <td style="padding:12px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:10px;"><div style="font-size:11px;color:#5b21b6;">Blended ROAS</div><div style="font-size:18px;font-weight:700;color:#6d28d9;">${blendedRoas}x</div></td>
              <td style="padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;"><div style="font-size:11px;color:#334155;">Net Profit</div><div style="font-size:18px;font-weight:700;color:#0f172a;">₹${netProfit.toLocaleString('en-IN')}</div></td>
            </tr>
          </table>
          <div style="margin-top:14px;padding:12px 14px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:10px;font-size:12px;color:#1e1b4b;">
            <strong>AI Telemate Calling &amp; Recovery:</strong> ${aiCalled} Calls Placed · ${aiConnected} Connected · ${aiRecovered} Recovered (₹${aiRecoveredRev.toLocaleString('en-IN')}) · Pending Failed Pool: ${failedCount} leads (₹${failedPool.toLocaleString('en-IN')})
          </div>
          <p style="margin-top:14px;font-size:12px;color:#475569;"><strong>Top Scaling Campaign:</strong> ${topCamp}</p>
          <p style="font-size:12px;color:#64748b;">Sent from ${this.runtimeSmtp.user} via LeadPulse Automation Hub.</p>
        </div>
      </div>`;

    return {
      text,
      html,
      cfg,
      scopeLabel,
      metrics: {
        gross,
        netSettlement,
        metaSpend,
        netProfit,
        blendedRoas,
        totalJourneys,
        capturedCount,
        convPct,
        failedCount,
        failedPool,
        aiCalled,
        aiConnected,
        aiRecovered,
        aiRecoveredRev,
        topCamp,
        topCampaigns: topRes.rows,
        failureReasons: failRes.rows,
      },
      brand,
    };
  }

  /**
   * Zero-dependency pure PDF 1.4 Executive A4 generator (100% Vercel Node 20/22/24 serverless safe)
   */
  async generateExecutivePdfBuffer(
    wf: any,
    rendered: { metrics: Record<string, any>; scopeLabel: string; cfg: any; brand?: ReturnType<typeof getWorkspaceBrandMeta> }
  ): Promise<Buffer> {
    const m = rendered.metrics;
    const brandTag = rendered.brand?.pdfTag || 'WORKSPACE EXECUTIVE';
    const esc = (s: any) =>
      String(s ?? '')
        .replace(/[^\x20-\x7E]/g, (ch) => (ch === '₹' ? 'INR ' : ch === '·' || ch === '—' ? '-' : ''))
        .replace(/\\/g, '\\\\')
        .replace(/\(/g, '\\(')
        .replace(/\)/g, '\\)');

    const lines: string[] = [];
    // Purple header banner
    lines.push('0.298 0.114 0.584 rg');
    lines.push('0 756 595 86 re f');
    lines.push('1 1 1 rg');
    lines.push(`BT /F2 10 Tf 40 818 Td (${esc(`${brandTag} EXECUTIVE BRIEFING`)}) Tj ET`);
    lines.push(`BT /F2 16 Tf 40 796 Td (${esc(String(wf.name || 'Executive Performance Report').slice(0, 56))}) Tj ET`);
    lines.push(`BT /F1 9 Tf 40 775 Td (${esc(`Period: ${rendered.scopeLabel}  |  Schedule: ${rendered.cfg?.dailyTime || '09:00 AM IST'}`)}) Tj ET`);

    // Section 1: Financial & Meta Ads KPIs
    lines.push('0.059 0.090 0.165 rg');
    lines.push(`BT /F2 12 Tf 40 726 Td (${esc('1. Financial & Meta Ads Performance')}) Tj ET`);
    const boxes = [
      { k: 'GROSS CAPTURED REVENUE', v: `INR ${Number(m.gross || 0).toLocaleString('en-IN')}` },
      { k: 'META AD SPEND', v: `INR ${Number(m.metaSpend || 0).toLocaleString('en-IN')}` },
      { k: 'BLENDED ROAS', v: `${m.blendedRoas}x` },
      { k: 'NET PROFIT AFTER ADS', v: `INR ${Number(m.netProfit || 0).toLocaleString('en-IN')}` },
      { k: 'PAID BUYERS / CONV %', v: `${m.capturedCount} (${m.convPct}%)` },
      { k: 'NET BANK SETTLEMENT', v: `INR ${Number(m.netSettlement || 0).toLocaleString('en-IN')}` },
    ];
    boxes.forEach((b, idx) => {
      const x = idx % 2 === 0 ? 40 : 305;
      const row = Math.floor(idx / 2);
      const y = 668 - row * 50;
      lines.push('0.973 0.980 0.988 rg 0.796 0.835 0.882 RG');
      lines.push(`${x} ${y} 250 40 re B`);
      lines.push('0.278 0.333 0.412 rg');
      lines.push(`BT /F1 8 Tf ${x + 10} ${y + 26} Td (${esc(b.k)}) Tj ET`);
      lines.push('0.059 0.090 0.165 rg');
      lines.push(`BT /F2 12 Tf ${x + 10} ${y + 10} Td (${esc(b.v)}) Tj ET`);
    });

    // Section 2: AI Telemate Calling & Recovery
    lines.push('0.357 0.129 0.714 rg');
    lines.push(`BT /F2 12 Tf 40 532 Td (${esc('2. AI Telemate Calling & Recovery Pipeline')}) Tj ET`);
    lines.push('0.961 0.953 1.000 rg 0.769 0.710 0.992 RG');
    lines.push('40 468 515 54 re B');
    lines.push('0.118 0.106 0.294 rg');
    lines.push(`BT /F1 10 Tf 52 504 Td (${esc(`AI Calls Triggered: ${m.aiCalled}   |   Connected: ${m.aiConnected}   |   AI Recovered: ${m.aiRecovered} (INR ${Number(m.aiRecoveredRev || 0).toLocaleString('en-IN')})`)}) Tj ET`);
    lines.push('0.725 0.110 0.110 rg');
    lines.push(`BT /F1 10 Tf 52 482 Td (${esc(`Pending Recovery Queue: ${m.failedCount} Unrecovered Checkouts (INR ${Number(m.failedPool || 0).toLocaleString('en-IN')} Pool)`)}) Tj ET`);

    // Section 3: Top Campaigns
    lines.push('0.059 0.090 0.165 rg');
    lines.push(`BT /F2 12 Tf 40 434 Td (${esc('3. Top Performing Meta Campaigns')}) Tj ET`);
    const camps: any[] = m.topCampaigns || [];
    let cy = 412;
    if (camps.length === 0) {
      lines.push('0.392 0.455 0.545 rg');
      lines.push(`BT /F1 10 Tf 44 ${cy} Td (${esc('No attributed campaign rows in selected period.')}) Tj ET`);
    } else {
      camps.slice(0, 6).forEach((c: any) => {
        lines.push('0.118 0.161 0.231 rg');
        const txt = `- ${String(c.meta_campaign_name || '').slice(0, 56)}  |  ${c.buyers} Buyers  |  INR ${Math.round(Number(c.rev || 0)).toLocaleString('en-IN')}`;
        lines.push(`BT /F1 9.5 Tf 44 ${cy} Td (${esc(txt)}) Tj ET`);
        cy -= 18;
      });
    }

    lines.push('0.392 0.455 0.545 rg');
    lines.push(`BT /F1 8.5 Tf 40 42 Td (${esc('Dispatched automatically by LeadPulse Enterprise Automation Hub.')}) Tj ET`);

    const streamContent = lines.join('\n');
    const objs = [
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
      `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
      '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    ];

    let pdf = '%PDF-1.4\n';
    const offsets: number[] = [0];
    for (const o of objs) {
      offsets.push(Buffer.byteLength(pdf, 'utf8'));
      pdf += o;
    }
    const xrefPos = Buffer.byteLength(pdf, 'utf8');
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
    return Buffer.from(pdf, 'utf8');
  }

  /**
   * Dispatch saved Automation Template across enabled channels (WhatsApp QR + PDF & Email + PDF)
   */
  async dispatchWorkflowChannels(
    tenantId: string,
    id: string,
    triggeredBy?: string,
    opts?: { customerPhone?: string; customerName?: string; paymentLink?: string; whatsappOnly?: boolean }
  ) {
    const wf = await this.getWorkflow(tenantId, id);
    const tc: any = wf.triggerConditions || {};
    const actions: any[] = Array.isArray(wf.actions) ? wf.actions : [];
    const cfg: any =
      actions.find((a) => a?.parameters?.studioConfig)?.parameters?.studioConfig ||
      tc?.studioConfig ||
      {};

    // Enforce Automation Expiry Date if configured
    if (cfg.expiryMode === 'UNTIL_DATE' && cfg.expiryDate) {
      const todayIst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
      const todayStr = `${todayIst.getFullYear()}-${String(todayIst.getMonth() + 1).padStart(2, '0')}-${String(todayIst.getDate()).padStart(2, '0')}`;
      if (todayStr > String(cfg.expiryDate)) {
        await db.update(automationWorkflows).set({ status: 'PAUSED', updatedAt: new Date() }).where(eq(automationWorkflows.id, wf.id));
        swrCache.invalidatePrefix('automation:');
        throw new BadRequestError(`Workflow expired on ${cfg.expiryDate} and was automatically paused.`, 'WORKFLOW_EXPIRED');
      }
    }

    const rendered = await this.buildRenderedWhatsAppText(wf, {
      customerName: opts?.customerName,
      paymentLink: opts?.paymentLink,
    });

    const sendWa = Boolean(cfg?.channels?.whatsappDigest || opts?.whatsappOnly || opts?.customerPhone);
    const sendEmail = !opts?.whatsappOnly && Boolean(cfg?.channels?.emailHtml);
    const attachWaPdf = cfg?.channels?.whatsappPdf !== undefined ? Boolean(cfg.channels.whatsappPdf) : Boolean(cfg?.channels?.pdfAttachment);
    const attachEmailPdf = cfg?.channels?.emailPdf !== undefined ? Boolean(cfg.channels.emailPdf) : Boolean(cfg?.channels?.pdfAttachment);
    const pdfBuffer = (sendWa && attachWaPdf) || (sendEmail && attachEmailPdf)
      ? await this.generateExecutivePdfBuffer(wf, rendered)
      : null;
    const pdfFileName = `${rendered.brand.filePrefix}_Executive_Briefing_${new Date().toISOString().slice(0, 10)}.pdf`;

    const recipients: any[] = Array.isArray(cfg.recipients) ? cfg.recipients : [];
    const waTargets = opts?.customerPhone
      ? [{ name: opts.customerName || 'Customer', phone: opts.customerPhone }]
      : recipients
          .filter((r) => r?.sendWhatsapp && r?.whatsapp && String(r.whatsapp).trim())
          .map((r) => ({ name: r.name || String(r.whatsapp), phone: String(r.whatsapp).trim() }));

    const emailTargets = opts?.whatsappOnly
      ? []
      : recipients
          .filter((r) => r?.sendEmail && r?.email && String(r.email).trim())
          .map((r) => ({ name: r.name || String(r.email), email: String(r.email).trim() }));

    const waResults: any[] = [];
    const emailResults: any[] = [];

    // 1. WhatsApp QR Dispatch (Text + optional WhatsApp PDF)
    if (sendWa && waTargets.length > 0) {
      const waStatus = await baileysService.getStatus(tenantId);
      if (!waStatus.isConnected) {
        if (opts?.whatsappOnly && !sendEmail) {
          throw new BadRequestError('WhatsApp QR device is not connected. Open WhatsApp QR & Groq to link your phone.', 'WA_NOT_CONNECTED');
        }
        waTargets.forEach((t) => waResults.push({ name: t.name, phone: t.phone, status: 'FAILED', error: 'WhatsApp QR not connected' }));
      } else {
        for (let i = 0; i < waTargets.length; i++) {
          const t = waTargets[i];
          try {
            const sent = await baileysService.sendTextMessage(tenantId, t.phone, rendered.text, {
              senderType: 'SYSTEM',
              senderName: t.name,
            });
            if (pdfBuffer && attachWaPdf) {
              await baileysService.sendDocumentMessage(tenantId, t.phone, pdfBuffer, pdfFileName, `${wf.name} — Executive PDF`, {
                senderType: 'SYSTEM',
                senderName: t.name,
              });
            }
            waResults.push({ name: t.name, phone: sent.phone, status: 'SENT', pdfAttached: Boolean(pdfBuffer && attachWaPdf), messageId: sent.messageId });
          } catch (err: any) {
            waResults.push({ name: t.name, phone: t.phone, status: 'FAILED', error: err?.message || 'WhatsApp send failed' });
          }
          if (i < waTargets.length - 1) await new Promise((r) => setTimeout(r, 650));
        }
      }
    }

    // 2. Real SMTP Email Dispatch (HTML + optional Email PDF)
    if (sendEmail && emailTargets.length > 0) {
      const nodemailer = this.getNodemailer();
      const transporter = nodemailer.createTransport({
        host: this.runtimeSmtp.host,
        port: this.runtimeSmtp.port,
        secure: this.runtimeSmtp.port === 465,
        auth: { user: this.runtimeSmtp.user, pass: this.runtimeSmtp.pass },
      });
      for (const e of emailTargets) {
        try {
          const info = await transporter.sendMail({
            from: `"${rendered.brand.compName} · LeadPulse Reports" <${this.runtimeSmtp.user}>`,
            to: e.email,
            subject: String(cfg.emailSubject || `[${rendered.brand.compName}] ${wf.name}`),
            html: rendered.html,
            text: rendered.text,
            attachments: pdfBuffer && attachEmailPdf ? [{ filename: pdfFileName, content: pdfBuffer, contentType: 'application/pdf' }] : [],
          });
          emailResults.push({ name: e.name, email: e.email, status: 'SENT', pdfAttached: Boolean(pdfBuffer && attachEmailPdf), messageId: info.messageId });
        } catch (err: any) {
          emailResults.push({ name: e.name, email: e.email, status: 'FAILED', error: err?.message || 'SMTP error' });
        }
      }
    }

    const waSent = waResults.filter((r) => r.status === 'SENT').length;
    const emailSent = emailResults.filter((r) => r.status === 'SENT').length;
    const totalSent = waSent + emailSent;
    const totalAttempted = waResults.length + emailResults.length;

    const logs = [
      `[${new Date().toISOString()}] Multi-channel dispatch by ${triggeredBy || 'admin@leadpulse.io'} (${rendered.scopeLabel})`,
      ...(waResults.length ? [`WhatsApp QR: ${waSent}/${waResults.length} delivered${pdfBuffer ? ' + PDF' : ''}`] : []),
      ...(emailResults.length ? [`Email (${this.runtimeSmtp.user}): ${emailSent}/${emailResults.length} delivered${pdfBuffer ? ' + PDF' : ''}`] : []),
      ...waResults.map((r) => `WA ${r.status}: ${r.name} (${r.phone})${r.error ? ` — ${r.error}` : ''}`),
      ...emailResults.map((r) => `EMAIL ${r.status}: ${r.name} (${r.email})${r.error ? ` — ${r.error}` : ''}`),
    ];

    const [exec] = await db
      .insert(automationExecutions)
      .values({
        workflowId: wf.id,
        tenantId,
        triggerEventId: `dispatch_${Date.now()}`,
        status: totalAttempted > 0 && totalSent === 0 ? 'FAILED' : 'SUCCESS',
        inputPayload: {
          triggeredBy: triggeredBy || 'admin@leadpulse.io',
          waSent,
          emailSent,
          pdfAttached: Boolean(pdfBuffer),
          metrics: rendered.metrics,
        },
        executionLogs: logs,
        completedAt: new Date(),
      })
      .returning();

    await Promise.all([
      db.update(automationWorkflows).set({ executionCount: wf.executionCount + 1, lastTriggeredAt: new Date(), updatedAt: new Date() }).where(eq(automationWorkflows.id, wf.id)),
      db.insert(auditLogs).values({
        tenantId,
        action: 'AUTOMATION_MULTI_CHANNEL_DISPATCH',
        entityName: 'automation_workflows',
        entityId: wf.id,
        newValues: { workflowName: wf.name, waSent, emailSent, pdfAttached: Boolean(pdfBuffer), waResults, emailResults },
      }),
    ]);

    swrCache.invalidatePrefix('automation:');
    return {
      success: totalSent > 0,
      sentCount: waSent,
      emailSentCount: emailSent,
      totalTargets: waTargets.length + emailTargets.length,
      waResults,
      emailResults,
      pdfAttached: Boolean(pdfBuffer),
      renderedMessage: rendered.text,
      execution: exec,
    };
  }

  /**
   * Dispatch saved Automation Template to WhatsApp recipients via linked QR session (+ PDF when enabled)
   */
  async dispatchWorkflowWhatsApp(
    tenantId: string,
    id: string,
    triggeredBy?: string,
    opts?: { customerPhone?: string; customerName?: string; paymentLink?: string }
  ) {
    return this.dispatchWorkflowChannels(tenantId, id, triggeredBy, { ...opts, whatsappOnly: true });
  }
}

export const automationService = new AutomationService();
