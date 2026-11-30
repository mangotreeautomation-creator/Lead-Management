const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const { spawn } = require('child_process');
const fs = require('fs');

async function shot() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9224',
    '--window-size=1600,1200',
    'http://localhost:3001'
  ]);

  await new Promise(r => setTimeout(r, 2000));
  const res = await fetch('http://127.0.0.1:9224/json');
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

  // Scroll main container down and table horizontally
  await send('Runtime.evaluate', {
    expression: '(() => { const m = document.querySelector("main"); if (m) m.scrollTop = 1150; const scroller = document.querySelector(".overflow-x-auto"); if (scroller) scroller.scrollLeft = 600; })()'
  });
  await new Promise(r => setTimeout(r, 800));

  const shotData = await send('Page.captureScreenshot', { format: 'png' });
  const brainDir = 'C:\\Users\\alfaz\\.gemini\\antigravity\\brain\\97e95582-68d6-442d-bb8c-228bfc350ed8';
  fs.writeFileSync(brainDir + '\\theme_lab_table_scrolled_horizontal.png', Buffer.from(shotData.data, 'base64'));
  console.log('Saved theme_lab_table_scrolled_horizontal.png');

  ws.close();
  chrome.kill();
}
shot().catch(console.error);
