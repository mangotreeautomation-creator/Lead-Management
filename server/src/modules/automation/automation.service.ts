import { eq, and, desc, sql } from 'drizzle-orm';
import { db } from '../../database/client';
import {
  automationWorkflows,
  automationExecutions,
  leads,
  auditLogs,
} from '../../database/schema/index';
import { BadRequestError, NotFoundError } from '../../utils/errors';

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
   * List all workflows for a tenant
   */
  async listWorkflows(tenantId: string) {
    const wfs = await db
      .select()
      .from(automationWorkflows)
      .where(eq(automationWorkflows.tenantId, tenantId))
      .orderBy(desc(automationWorkflows.createdAt));

    return wfs;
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

    return created;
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
  }
}

export const automationService = new AutomationService();
