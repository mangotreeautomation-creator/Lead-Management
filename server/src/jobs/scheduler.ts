import { eq } from 'drizzle-orm';
import { db } from '../database/client';
import { backgroundJobs, automationWorkflows } from '../database/schema/index';
import { metaAdsService } from '../modules/meta-ads/meta-ads.service';
import { baileysService } from '../modules/whatsapp-baileys/baileys.service';
import { automationService } from '../modules/automation/automation.service';
import { env } from '../config/env';

const PRIMARY_TENANT_ID = 'd3b07384-d113-4e00-a548-e8fa89b33a59';

export class BackgroundScheduler {
  private timer: NodeJS.Timeout | null = null;
  private isProcessing: boolean = false;
  private lastRunTime: number = 0;

  /**
   * Determine whether current time in Asia/Kolkata is active hours (8am - 11pm)
   */
  private isActiveHoursIST(): boolean {
    const kolkataTime = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const hour = kolkataTime.getHours();
    return hour >= 8 && hour < 23;
  }

  /**
   * Get sync interval in milliseconds
   * 15 minutes in active hours, 60 minutes overnight
   */
  private getRequiredIntervalMs(): number {
    return this.isActiveHoursIST() ? 15 * 60 * 1000 : 60 * 60 * 1000;
  }

  /**
   * Execute scheduled background jobs
   */
  async runScheduledTasks(): Promise<void> {
    if (this.isProcessing) {
      console.log('[Scheduler] Task execution already in progress, skipping tick.');
      return;
    }

    const now = Date.now();
    const intervalMs = this.getRequiredIntervalMs();

    // Always evaluate due Automation Hub WhatsApp schedules every 60s tick
    await this.runScheduledAutomationsIST().catch((e) =>
      console.warn('[Scheduler Automation Tick]:', e?.message || e)
    );

    if (!env.META_SYSTEM_USER_ACCESS_TOKEN) {
      return;
    }

    if (now - this.lastRunTime < intervalMs) {
      // Not yet time for next periodic run
      return;
    }

    this.isProcessing = true;
    this.lastRunTime = now;

    // Distributed lock attempt
    const [job] = await db
      .insert(backgroundJobs)
      .values({
        jobType: 'META_REALTIME_SYNC',
        status: 'PROCESSING',
        lockedAt: new Date(),
        attempts: 1,
      })
      .returning();

    try {
      console.log(`[Scheduler] Starting scheduled Meta Realtime sync (Active Hours: ${this.isActiveHoursIST()})...`);
      const result = await metaAdsService.syncRealtimeIntraday();
      console.log(`[Scheduler] Meta Realtime sync succeeded: ${result.fetched} fetched, ${result.updated} updated.`);

      if (job) {
        await db
          .update(backgroundJobs)
          .set({
            status: 'COMPLETED',
            completedAt: new Date(),
            payload: result as any,
          })
          .where(eq(backgroundJobs.id, job.id));
      }
    } catch (err: any) {
      console.error('[Scheduler] Error during scheduled Meta sync:', err.message);
      if (job) {
        await db
          .update(backgroundJobs)
          .set({
            status: 'FAILED',
            errorDetails: err.message,
            completedAt: new Date(),
          })
          .where(eq(backgroundJobs.id, job.id));
      }
    } finally {
      this.isProcessing = false;
    }
  }

  private parseTimeTo24h(timeLabel: string): { hour: number; minute: number } {
    const m = String(timeLabel || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!m) return { hour: 9, minute: 0 };
    let hour = parseInt(m[1], 10);
    const minute = parseInt(m[2], 10);
    const ampm = (m[3] || '').toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    return { hour, minute };
  }

  async runScheduledAutomationsIST(): Promise<void> {
    const waStatus = await baileysService.getStatus(PRIMARY_TENANT_ID);
    if (!waStatus.isConnected) return;

    const istDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const curHour = istDate.getHours();
    const curMinute = istDate.getMinutes();
    const todayStr = `${istDate.getFullYear()}-${String(istDate.getMonth() + 1).padStart(2, '0')}-${String(istDate.getDate()).padStart(2, '0')}`;
    const weekdayName = istDate.toLocaleDateString('en-US', { weekday: 'long' });

    const wfs = await db
      .select()
      .from(automationWorkflows)
      .where(eq(automationWorkflows.tenantId, PRIMARY_TENANT_ID));

    for (const wf of wfs) {
      if (wf.status !== 'ACTIVE' || wf.triggerType !== 'SCHEDULED') continue;

      if (wf.lastTriggeredAt) {
        const lastIst = new Date(new Date(wf.lastTriggeredAt).toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const lastStr = `${lastIst.getFullYear()}-${String(lastIst.getMonth() + 1).padStart(2, '0')}-${String(lastIst.getDate()).padStart(2, '0')}`;
        if (lastStr === todayStr) continue;
      }

      const tc: any = wf.triggerConditions || {};
      const actions: any[] = Array.isArray(wf.actions) ? wf.actions : [];
      const cfg: any =
        actions.find((a) => a?.parameters?.studioConfig)?.parameters?.studioConfig ||
        tc?.studioConfig ||
        {};

      if (!cfg?.channels?.whatsappDigest) continue;

      const cadenceMode = String(cfg.cadenceMode || 'RECURRING');
      if (cadenceMode === 'CUSTOM_DATE') {
        if (cfg.exactDate !== todayStr) continue;
      } else {
        const freqs: string[] = Array.isArray(cfg.frequencies) ? cfg.frequencies : ['DAILY'];
        const dayOfMonth = istDate.getDate();
        const matchesDay =
          freqs.includes('DAILY') ||
          (freqs.includes('WEEKLY') && Array.isArray(cfg.weeklyDays) && cfg.weeklyDays.includes(weekdayName)) ||
          (freqs.includes('MONTHLY') && dayOfMonth === (Number(cfg.monthlyDay) || 1)) ||
          (freqs.includes('BI_MONTHLY') && dayOfMonth === 1 && (istDate.getMonth() + 1) % 2 === 1);
        if (!matchesDay) continue;
      }

      const { hour, minute } = this.parseTimeTo24h(
        cadenceMode === 'CUSTOM_DATE' ? cfg.exactTime : cfg.dailyTime || '09:00 AM IST'
      );
      if (curHour === hour && curMinute === minute) {
        try {
          await automationService.dispatchWorkflowWhatsApp(PRIMARY_TENANT_ID, wf.id, 'scheduler@cron');
        } catch (err: any) {
          console.warn(`[Scheduler] Automation "${wf.name}" skipped: ${err?.message}`);
        }
      }
    }
  }

  /**
   * Start scheduler loop (checks every 60 seconds)
   */
  start(): void {
    if (this.timer) return;
    console.log('[Scheduler] Background job scheduler initialized.');
    this.timer = setInterval(() => {
      this.runScheduledTasks().catch((err) => console.error('[Scheduler Uncaught]', err));
    }, 60000);
  }

  /**
   * Stop scheduler loop
   */
  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const backgroundScheduler = new BackgroundScheduler();
