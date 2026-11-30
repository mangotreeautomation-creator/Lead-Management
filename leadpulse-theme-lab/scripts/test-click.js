const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const { spawn } = require('child_process');
const fs = require('fs');

async function test() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9223',
    '--window-size=1600,1200',
    'http://localhost:3001'
  ]);

  await new Promise(r => setTimeout(r, 2000));
  const res = await fetch('http://127.0.0.1:9223/json');
  const list = await res.json();
  const page = list.find(item => item.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);

  let id = 1;
  const send = (method, params = {}) => new Promise((resolve) => {
    const cur = id++;
    const handler = (evt) => {
      const d = JSON.parse(evt.data);
      if (d.id === cur) {
        ws.removeEventListener('message', handler);
        resolve(d.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: cur, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await new Promise(r => setTimeout(r, 3000));

  const check = await send('Runtime.evaluate', {
    expression: 'document.querySelectorAll("table tbody tr").length',
    returnByValue: true
  });
  console.log('Total tbody rows found:', check.result.value);

  // Click eye button on first row
  const clickEye = await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = document.querySelector('button[title*="Inspect Full Lead"]') || document.querySelectorAll('table tbody tr td:last-child button')[0];
      if (btn) {
        btn.click();
        return 'Clicked eye button successfully!';
      }
      return 'No eye button found';
    })()`,
    returnByValue: true
  });
  console.log('Click eye result:', clickEye.result.value);

  await new Promise(r => setTimeout(r, 1500));

  // Check if Drawer opened
  const drawerCheck = await send('Runtime.evaluate', {
    expression: `(() => {
      const drawer = document.querySelector('[role="dialog"]');
      const text = document.body.innerText;
      return {
        hasDialog: !!drawer,
        hasLeadJourney: text.includes('Lead Journey & Attribution Drilldown'),
        hasCustomer360: text.includes('Customer 360 CRM')
      };
    })()`,
    returnByValue: true
  });
  console.log('Drawer check:', drawerCheck.result.value);

  // Take screenshot of drawer
  const shot1 = await send('Page.captureScreenshot', { format: 'png' });
  const brainDir = 'C:\\Users\\alfaz\\.gemini\\antigravity\\brain\\97e95582-68d6-442d-bb8c-228bfc350ed8';
  fs.writeFileSync(`${brainDir}\\theme_lab_lead_drawer_opened.png`, Buffer.from(shot1.data, 'base64'));
  console.log('Saved theme_lab_lead_drawer_opened.png');

  // Now click Customer 360 CRM button inside drawer
  const click360 = await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = document.querySelector('#lead-drawer-customer-360-btn');
      if (btn) {
        btn.click();
        return 'Clicked #lead-drawer-customer-360-btn successfully!';
      }
      return 'Customer 360 button not found in drawer';
    })()`,
    returnByValue: true
  });
  console.log('Click 360 result:', click360.result.value);

  await new Promise(r => setTimeout(r, 1500));

  // Check if Modal opened
  const modalCheck = await send('Runtime.evaluate', {
    expression: `(() => {
      const text = document.body.innerText;
      return {
        hasCustomerProfile: text.includes('Customer 360 Profile') || text.includes('Profile Details') || text.includes('Customer Intelligence')
      };
    })()`,
    returnByValue: true
  });
  console.log('Modal check:', modalCheck.result.value);

  // Take screenshot of modal
  const shot2 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${brainDir}\\theme_lab_customer_360_modal_opened.png`, Buffer.from(shot2.data, 'base64'));
  console.log('Saved theme_lab_customer_360_modal_opened.png');

  ws.close();
  chrome.kill();
}
test().catch(console.error);
