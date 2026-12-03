const { buildApp } = require('../dist/app');
const { journeysService } = require('../dist/modules/journeys/journeys.service');

let appPromise = null;

function getApp() {
  if (!appPromise) {
    const app = buildApp();
    appPromise = app.ready().then(() => {
      if (process.env.DATABASE_URL) {
        void journeysService.prewarm().catch(() => {});
      }
      return app;
    });
  }
  return appPromise;
}

module.exports = async function handler(req, res) {
  try {
    const app = await getApp();
    app.server.emit('request', req, res);
  } catch (err) {
    console.error('[Vercel Fastify Invocation Error]', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'FUNCTION_INIT_ERROR',
        message: err && err.message ? err.message : 'Serverless function failed to initialize',
      })
    );
  }
};
