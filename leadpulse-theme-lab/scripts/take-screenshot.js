const { spawnSync } = require('child_process');
const fs = require('fs');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outPath = 'C:\\Users\\alfaz\\.gemini\\antigravity\\brain\\97e95582-68d6-442d-bb8c-228bfc350ed8\\theme_lab_screenshot_corrected.png';

console.log('Taking screenshot...');
spawnSync(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--window-size=1280,720',
  '--run-all-compositor-stages-before-draw',
  `--screenshot=${outPath}`,
  'http://localhost:3001'
], { timeout: 15000 });

if (fs.existsSync(outPath)) {
  console.log('Screenshot saved successfully:', fs.statSync(outPath).size, 'bytes');
} else {
  console.log('Failed to save screenshot');
}
