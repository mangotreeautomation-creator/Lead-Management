const { buildApp } = require('../dist/app');

let appPromise = null;

function getApp() {
  if (!appPromise) {
    const app = buildApp();
    appPromise = app.ready().then(() => app);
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
