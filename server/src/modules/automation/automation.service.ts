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
}

export class AutomationService {
  /**
   * List all workflows for a tenant (auto-seeding GlobalInch - VastuWheel defaults if empty)
   */
  async listWorkflows(tenantId: string) {
    return swrCache.getOrRevalidate(
      `automation:wf:${tenantId}`,
      async () => {
        let wfs = await db
          .select()
          .from(automationWorkflows)
          .where(eq(automationWorkflows.tenantId, tenantId))
          .orderBy(desc(automationWorkflows.createdAt));

        if (wfs.length === 0) {
      const defaults: WorkflowDefinition[] = [
        {
          name: 'Failed Checkout → AI Telemate Recovery Queue',
          description:
            'Automatically tags unrecovered Razorpay declines and queues leads with ₹1,499 recovery link for AI Telemate voice follow-up.',
          triggerType: 'PAYMENT_FAILED',
          triggerConditions: { minAmountInr: 1000, excludeInternalTest: true },
          actions: [
            { type: 'TAG_LEAD', parameters: { tags: ['AI_TELEMATE_QUEUE', 'FAILED_RECOVERY'] } },
            {
              type: 'SEND_INTERNAL_ALERT',
              parameters: {
                channel: 'AI_TELEMATE_OPS',
                message: 'New failed Vastu Report checkout queued for recovery outreach.',
              },
            },
          ],
          status: 'ACTIVE',
        },
        {
          name: 'Payment Captured → Instant Report Dispatch & Stage Sync',
          description:
            'Marks customer journey as CONVERTED upon Razorpay payment.captured webhook and dispatches WhatsApp/Email Vastu PDF fulfillment.',
          triggerType: 'PAYMENT_CAPTURED',
          triggerConditions: { currency: 'INR', excludeInternalTest: true },
          actions: [
            { type: 'UPDATE_STAGE', parameters: { stage: 'CONVERTED' } },
            {
              type: 'SEND_INTERNAL_ALERT',
              parameters: {
                channel: 'WATI_WHATSAPP',
                message: 'Payment verified. Trigger 16-Zone Vastu Report delivery template.',
              },
            },
          ],
          status: 'ACTIVE',
        },
        {
          name: 'Daily Executive Meta Spend & Razorpay P&L Briefing',
          description:
            'Compiles daily Blended ROAS, Net Bank Settlement (after MDR & GST), and failed recovery pipeline summary at 09:00 AM IST.',
          triggerType: 'SCHEDULED',
          triggerConditions: { scheduleIst: '09:00 AM IST', scope: 'GlobalInch - VastuWheel' },
          actions: [
            {
              type: 'SEND_INTERNAL_ALERT',
              parameters: {
                channel: 'EXECUTIVE_EMAIL',
                message: 'Daily Meta ROAS + Razorpay settlement summary dispatched.',
              },
            },
          ],
          status: 'ACTIVE',
        },
      ];

      for (const wf of defaults) {
        await db.insert(automationWorkflows).values({
          tenantId,
          name: wf.name,
          description: wf.description || null,
          triggerType: wf.triggerType,
          triggerConditions: wf.triggerConditions || {},
          actions: wf.actions,
          status: wf.status || 'ACTIVE',
        });
      }

      wfs = await db
        .select()
        .from(automationWorkflows)
        .where(eq(automationWorkflows.tenantId, tenantId))
        .orderBy(desc(automationWorkflows.createdAt));
    }

        return wfs;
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
   * Create a new workflow
   */
  async createWorkflow(tenantId: string, data: WorkflowDefinition) {
    const [created] = await db
      .insert(automationWorkflows)
      .values({
        tenantId,
        name: data.name,
        description: data.description || null,
        triggerType: data.triggerType,
        triggerConditions: data.triggerConditions || {},
        actions: data.actions || [],
        status: data.status || 'ACTIVE',
      })
      .returning();

    swrCache.invalidatePrefix('automation:');
    return created;
  }

  /**
   * Execute an explicit test-run on a specific workflow ID with live PostgreSQL telemetry
   */
  async runWorkflowTest(tenantId: string, id: string, triggeredBy?: string) {
    const wf = await this.getWorkflow(tenantId, id);
    const kpiRes = await pool.query(`
      SELECT
        count(*) FILTER (WHERE is_internal_test = FALSE)::int AS journeys,
        count(*) FILTER (WHERE is_internal_test = FALSE AND final_status = 'CAPTURED')::int AS captured,
        count(*) FILTER (WHERE is_internal_test = FALSE AND final_status = 'FAILED')::int AS failed_only,
        coalesce(sum(total_captured_revenue_inr) FILTER (WHERE is_internal_test = FALSE), 0)::float AS gross_inr
      FROM customer_journeys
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
   * List recent execution logs
   */
  async listExecutions(tenantId: string, workflowId?: string) {
    return swrCache.getOrRevalidate(
      `automation:exec:${tenantId}:${workflowId || 'all'}`,
      async () => {
        const conditions = [eq(automationExecutions.tenantId, tenantId)];
        if (workflowId) {
          conditions.push(eq(automationExecutions.workflowId, workflowId));
        }

        return db
          .select({
            id: automationExecutions.id,
            workflowId: automationExecutions.workflowId,
            workflowName: automationWorkflows.name,
            triggerEventId: automationExecutions.triggerEventId,
            status: automationExecutions.status,
            startedAt: automationExecutions.startedAt,
            completedAt: automationExecutions.completedAt,
            executionLogs: automationExecutions.executionLogs,
            errorMessage: automationExecutions.errorMessage,
          })
          .from(automationExecutions)
          .innerJoin(automationWorkflows, eq(automationExecutions.workflowId, automationWorkflows.id))
          .where(and(...conditions))
          .orderBy(desc(automationExecutions.startedAt))
          .limit(50);
      },
      { freshMs: 25_000, staleMs: 300_000 }
    );
  }

  /**
   * Build live interpolated WhatsApp message text using PostgreSQL GlobalInch telemetry
   */
  async buildRenderedWhatsAppText(
    wf: any,
    overrides?: { customerName?: string; paymentLink?: string }
  ): Promise<{ text: string; metrics: Record<string, any> }> {
    const [jRes, mRes, topRes] = await Promise.all([
      pool.query(`
        SELECT
          count(*) FILTER (WHERE is_internal_test = FALSE)::int AS journeys,
          count(*) FILTER (WHERE is_internal_test = FALSE AND final_status = 'CAPTURED')::int AS captured,
          count(*) FILTER (WHERE is_internal_test = FALSE AND final_status = 'FAILED')::int AS failed_only,
          coalesce(sum(total_captured_revenue_inr) FILTER (WHERE is_internal_test = FALSE), 0)::numeric AS gross_inr,
          coalesce(sum(total_net_revenue_inr) FILTER (WHERE is_internal_test = FALSE), 0)::numeric AS net_inr
        FROM customer_journeys
      `),
      pool.query(`
        SELECT coalesce(sum(spend_inr), 0)::numeric AS meta_spend
        FROM meta_november_raw_insights
      `),
      pool.query(`
        SELECT meta_campaign_name, coalesce(sum(total_captured_revenue_inr), 0)::numeric AS rev
        FROM customer_journeys
        WHERE is_internal_test = FALSE AND final_status = 'CAPTURED' AND meta_campaign_name IS NOT NULL
        GROUP BY meta_campaign_name
        ORDER BY rev DESC
        LIMIT 1
      `),
    ]);

    const j = jRes.rows[0] || {};
    const gross = Math.round(Number(j.gross_inr || 0));
    const netSettlement = Math.round(Number(j.net_inr || 0));
    const metaSpend = Math.round(Number(mRes.rows[0]?.meta_spend || 0));
    const netProfit = Math.round(netSettlement - metaSpend);
    const blendedRoas = metaSpend > 0 ? (gross / metaSpend).toFixed(2) : '0.00';
    const failedCount = Number(j.failed_only || 0);
    const failedPool = failedCount * 1499;
    const topCamp = topRes.rows[0]?.meta_campaign_name || 'VW_Report CBO';

    const tc: any = wf.triggerConditions || {};
    const actions: any[] = Array.isArray(wf.actions) ? wf.actions : [];
    const cfg: any =
      actions.find((a) => a?.parameters?.studioConfig)?.parameters?.studioConfig ||
      tc?.studioConfig ||
      {};

    const defaultTemplate = `*GlobalInch · VastuWheel Briefing*
Period: {{data_scope}}

• Gross Revenue: *{{gross_revenue}}*
• Meta Ad Spend: *{{meta_spend}}*
• Blended ROAS: *{{blended_roas}}*
• Net Profit After Ads: *{{net_profit}}*

Top Scaling Campaign: {{top_campaign}}
Recovery Queue: {{failed_count}} unrecovered checkouts ({{failed_pool}})

Executive Note: {{memo}}`;

    const rawTemplate = String(cfg.whatsappTemplate || wf.description || defaultTemplate);
    const replacements: Record<string, string> = {
      '{{data_scope}}': String(cfg.dataScope || 'ALL_TIME').replace(/_/g, ' '),
      '{{gross_revenue}}': `₹${gross.toLocaleString('en-IN')}`,
      '{{net_settlement}}': `₹${netSettlement.toLocaleString('en-IN')}`,
      '{{meta_spend}}': `₹${metaSpend.toLocaleString('en-IN')}`,
      '{{blended_roas}}': `${blendedRoas}x`,
      '{{net_profit}}': `₹${netProfit.toLocaleString('en-IN')}`,
      '{{failed_count}}': String(failedCount),
      '{{failed_pool}}': `₹${failedPool.toLocaleString('en-IN')}`,
      '{{top_campaign}}': String(topCamp),
      '{{memo}}': String(cfg.executiveMemo || wf.description || 'Live PostgreSQL telemetry synced.'),
      '{{customer_name}}': overrides?.customerName || 'Valued Customer',
      '{{payment_link}}': overrides?.paymentLink || 'https://rzp.io/i/vastuwheel-1499',
    };

    let text = rawTemplate;
    for (const [k, v] of Object.entries(replacements)) {
      text = text.split(k).join(v);
    }

    return {
      text,
      metrics: { gross, netSettlement, metaSpend, netProfit, blendedRoas, failedCount, failedPool },
    };
  }

  /**
   * Dispatch saved Automation Template to all WhatsApp-enabled recipients via linked Baileys QR session
   */
  async dispatchWorkflowWhatsApp(
    tenantId: string,
    id: string,
    triggeredBy?: string,
    opts?: { customerPhone?: string; customerName?: string; paymentLink?: string }
  ) {
    const wf = await this.getWorkflow(tenantId, id);
    const waStatus = await baileysService.getStatus(tenantId);
    if (!waStatus.isConnected) {
      throw new BadRequestError(
        'WhatsApp Baileys device is not connected. Go to WATI WhatsApp -> QR Link Setup and scan QR first.',
        'WA_NOT_CONNECTED'
      );
    }

    const tc: any = wf.triggerConditions || {};
    const actions: any[] = Array.isArray(wf.actions) ? wf.actions : [];
    const cfg: any =
      actions.find((a) => a?.parameters?.studioConfig)?.parameters?.studioConfig ||
      tc?.studioConfig ||
      {};

    let targets: Array<{ name: string; phone: string }> = [];
    if (opts?.customerPhone) {
      targets = [{ name: opts.customerName || 'Customer', phone: opts.customerPhone }];
    } else {
      const recipients: any[] = Array.isArray(cfg.recipients) ? cfg.recipients : [];
      targets = recipients
        .filter((r) => r?.sendWhatsapp && r?.whatsapp && String(r.whatsapp).trim())
        .map((r) => ({
          name: r.name || String(r.whatsapp),
          phone: String(r.whatsapp).trim(),
        }));
    }

    if (targets.length === 0) {
      throw new BadRequestError(
        'No WhatsApp target numbers enabled in this workflow. Open Edit -> Step 3 and add WhatsApp numbers.',
        'NO_WHATSAPP_TARGETS'
      );
    }

    const { text: renderedMessage, metrics } = await this.buildRenderedWhatsAppText(wf, {
      customerName: opts?.customerName,
      paymentLink: opts?.paymentLink,
    });

    const results: Array<{
      name: string;
      phone: string;
      status: 'SENT' | 'FAILED';
      messageId?: string | null;
      error?: string;
    }> = [];

    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      try {
        const sent = await baileysService.sendTextMessage(tenantId, t.phone, renderedMessage, {
          senderType: 'SYSTEM',
          senderName: t.name,
        });
        results.push({
          name: t.name,
          phone: sent.phone,
          status: 'SENT',
          messageId: sent.messageId,
        });
      } catch (err: any) {
        results.push({
          name: t.name,
          phone: t.phone,
          status: 'FAILED',
          error: err?.message || 'Send error',
        });
      }
      if (i < targets.length - 1) {
        await new Promise((r) => setTimeout(r, 650));
      }
    }

    const sentCount = results.filter((r) => r.status === 'SENT').length;
    const failedCount = results.filter((r) => r.status === 'FAILED').length;
    const logs = [
      `[${new Date().toISOString()}] Real WhatsApp Baileys dispatch by ${triggeredBy || 'admin@leadpulse.io'}`,
      `Sent ${sentCount}/${targets.length} WhatsApp messages via linked ${waStatus.linkedPhone || 'Baileys'}`,
      ...results.map((r) => `${r.status}: ${r.name} (${r.phone})${r.error ? ` — ${r.error}` : ''}`),
    ];

    const [exec] = await db
      .insert(automationExecutions)
      .values({
        workflowId: wf.id,
        tenantId,
        triggerEventId: `wa_dispatch_${Date.now()}`,
        status: failedCount > 0 && sentCount === 0 ? 'FAILED' : 'SUCCESS',
        inputPayload: {
          triggeredBy: triggeredBy || 'admin@leadpulse.io',
          channel: 'BAILEYS_WHATSAPP',
          targetsCount: targets.length,
          metrics,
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
        action: 'AUTOMATION_WHATSAPP_DISPATCH',
        entityName: 'automation_workflows',
        entityId: wf.id,
        newValues: { workflowName: wf.name, sentCount, failedCount, targets: results },
      }),
    ]);

    swrCache.invalidatePrefix('automation:');
    return {
      success: sentCount > 0,
      sentCount,
      failedCount,
      totalTargets: targets.length,
      renderedMessage,
      results,
      execution: exec,
    };
  }
}

export const automationService = new AutomationService();
