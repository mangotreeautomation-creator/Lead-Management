import { buildApp } from './app';
import { env } from './config/env';
import { backgroundScheduler } from './jobs/scheduler';
import { baileysService } from './modules/whatsapp-baileys/baileys.service';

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

async function bootstrap() {
  const app = buildApp();

  try {
    const address = await app.listen({
      port: env.PORT,
      host: env.HOST,
    });

    // Restore linked Baileys QR WhatsApp session (if previously connected) & start automation scheduler
    baileysService.autoRestoreOnBoot().catch(() => {});
    backgroundScheduler.start();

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

bootstrap();

