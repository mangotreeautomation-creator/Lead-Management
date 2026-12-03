import type { IncomingMessage, ServerResponse } from 'http';
import { buildApp } from './app';
import { env } from './config/env';
import { backgroundScheduler } from './jobs/scheduler';
import { baileysService } from './modules/whatsapp-baileys/baileys.service';
import { journeysService } from './modules/journeys/journeys.service';
import { groqAgentService } from './modules/groq-agent/groq-agent.service';

import { automationService } from './modules/automation/automation.service';

// Prevent process exit on Windows broken pipe (EPIPE)
process.stdout.on('error', (err: any) => {
  if (err.code === 'EPIPE') return;
  console.error('[Stdout Error]:', err);
});

process.stderr.on('error', (err: any) => {
  if (err.code === 'EPIPE') return;
  console.error('[Stderr Error]:', err);
});

process.on('uncaughtException', (err) => {
  console.error('[Process Uncaught Exception]:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Process Unhandled Rejection]:', reason);
});

// Vercel Serverless Fastify Handler (exported default so Vercel Fastify builder handles `/` & all routes safely)
let serverlessAppPromise: Promise<ReturnType<typeof buildApp>> | null = null;
async function getServerlessApp(): Promise<ReturnType<typeof buildApp>> {
  if (!serverlessAppPromise) {
    const app = buildApp();
    serverlessAppPromise = (async () => {
      await app.ready();
      if (process.env.DATABASE_URL) {
        void journeysService.prewarm().catch(() => { });
      }
      return app;
    })();
  }
  return serverlessAppPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await getServerlessApp();
  app.server.emit('request', req, res);
}

async function bootstrap() {
  const app = buildApp();

  try {
    const address = await app.listen({
      port: env.PORT,
      host: env.HOST,
    });

    // Restore linked Baileys QR WhatsApp session (if previously connected), start scheduler & pre-warm hot caches in parallel
    baileysService.autoRestoreOnBoot().catch(() => { });
    backgroundScheduler.start();
    void Promise.allSettled([
      journeysService.prewarm(),
      groqAgentService.getPublicConfig(),
      groqAgentService.getAutomationConfiguredPhones(),
      automationService.listWorkflows('d3b07384-d113-4e00-a548-e8fa89b33a59'),
      automationService.listExecutions('d3b07384-d113-4e00-a548-e8fa89b33a59'),
    ]);

    console.log(`\n============================================================`);
    console.log(`🚀 LEADPULSE ENTERPRISE BACKEND SERVER RUNNING`);
    console.log(`   Address: ${address}`);
    console.log(`   Health:  ${address}/health`);
    console.log(`   Webhook: ${address}/api/v1/webhooks/razorpay/*`);
    console.log(`   Mode:    ${env.NODE_ENV}`);
    console.log(`============================================================\n`);

    const shutdown = async (signal: string) => {
      console.log(`\n[Server] Received ${signal}, closing gracefully...`);
      backgroundScheduler.stop();
      await app.close();
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

if (!process.env.VERCEL && require.main === module) {
  bootstrap();
}

