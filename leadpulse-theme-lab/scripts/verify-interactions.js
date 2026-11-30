const { spawn } = require('child_process');
const fs = require('fs');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const brainDir = 'C:\\Users\\alfaz\\.gemini\\antigravity\\brain\\97e95582-68d6-442d-bb8c-228bfc350ed8';

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  console.log('Spawning Chrome with remote debugging on port 9222...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9222',
    '--window-size=1600,1200',
    'http://localhost:3001'
  ]);

  let killed = false;
  const killChrome = () => {
    if (!killed) {
      killed = true;
      try { chrome.kill(); } catch (e) {}
    }
  };

  try {
    // Wait for chrome to open port 9222
    let wsUrl = null;
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      try {
        const res = await fetch('http://127.0.0.1:9222/json');
        const list = await res.json();
        const page = list.find(item => item.type === 'page');
        if (page && page.webSocketDebuggerUrl) {
          wsUrl = page.webSocketDebuggerUrl;
          break;
        }
      } catch (err) {}
    }

    if (!wsUrl) {
      throw new Error('Failed to connect to Chrome CDP on port 9222');
    }

    console.log('Connected to Chrome CDP:', wsUrl);
    const ws = new WebSocket(wsUrl);

    let id = 1;
    const callbacks = new Map();

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.id && callbacks.has(data.id)) {
        const cb = callbacks.get(data.id);
        callbacks.delete(data.id);
        cb(data);
      }
    };

    const send = (method, params = {}) => {
      return new Promise((resolve, reject) => {
        const reqId = id++;
        callbacks.set(reqId, (res) => {
          if (res.error) reject(res.error);
          else resolve(res.result);
        });
        ws.send(JSON.stringify({ id: reqId, method, params }));
      });
    };

    await new Promise(resolve => ws.onopen = resolve);

    await send('Page.enable');
    await send('Runtime.enable');

    console.log('Waiting 3s for dashboard and live database data to render...');
    await sleep(3000);

    // Capture Scrolled Table view
    await send('Runtime.evaluate', {
      expression: `window.scrollTo({ top: 800, behavior: 'instant' });`
    });
    await sleep(500);

    const shot1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${brainDir}\\theme_lab_table_scrolled_v2.png`, Buffer.from(shot1.data, 'base64'));
    console.log('Saved theme_lab_table_scrolled_v2.png');

    // Click first lead row to open LeadDetailDrawer
    console.log('Clicking first lead row...');
    const clickRowResult = await send('Runtime.evaluate', {
      expression: `(() => {
        const row = document.querySelector('table tbody tr');
        if (row) {
          row.click();
          return 'Clicked first row: ' + row.innerText.slice(0, 40);
        }
        return 'No row found';
      })()`,
      returnByValue: true
    });
    console.log('Row click result:', clickRowResult.value);

    // Wait 1.5s for drawer transition
    await sleep(1500);

    const shot2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${brainDir}\\theme_lab_lead_drawer_opened.png`, Buffer.from(shot2.data, 'base64'));
    console.log('Saved theme_lab_lead_drawer_opened.png');

    // Click "Customer 360 CRM" button inside drawer
    console.log('Clicking Customer 360 CRM button inside drawer...');
    const click360Result = await send('Runtime.evaluate', {
      expression: `(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const btn = buttons.find(b => b.textContent && b.textContent.includes('Customer 360'));
        if (btn) {
          btn.click();
          return 'Clicked button: ' + btn.textContent.trim();
        }
        return 'Customer 360 button not found';
      })()`,
      returnByValue: true
    });
    console.log('360 Button click result:', click360Result.value);

    // Wait 1.5s for modal transition
    await sleep(1500);

    const shot3 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${brainDir}\\theme_lab_customer_360_modal_opened.png`, Buffer.from(shot3.data, 'base64'));
    console.log('Saved theme_lab_customer_360_modal_opened.png');

    ws.close();
  } catch (err) {
    console.error('Error during interaction verification:', err);
  } finally {
    killChrome();
  }
}

run();
