// Screenshot runner: opens Emberfall in headless Chromium at 1280x800,
// waits for each staged demo scene (window.__ready), saves one JPEG each.
// Run while `node serve.ts` serves game/:  node shots.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const require = createRequire('/home/hatch/workspace/archive/makefun-davlermid-20261128/package.json');
const { chromium } = require('playwright');

const shots = [
  { name: '1-cover.jpg', shot: 'cover' },
  { name: '2-day-gather.jpg', shot: 'day' },
  { name: '3-craft-dusk.jpg', shot: 'craft' },
  { name: '4-dawn.jpg', shot: 'dawn' },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('console', (msg) => {
  if (msg.type() === 'error') console.log('CONSOLE ERROR:', msg.text());
});
page.on('pageerror', (err) => console.log('PAGE ERROR:', err.message));
mkdirSync('screenshots', { recursive: true });
for (const s of shots) {
  await page.goto(`http://localhost:8080/?shot=${s.shot}&seed=7`, { waitUntil: 'load' });
  try {
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
  } catch {
    console.log(`TIMEOUT waiting for __ready on ${s.shot}; shooting anyway`);
  }
  await page.waitForTimeout(250);
  await page.screenshot({ path: `screenshots/${s.name}`, type: 'jpeg', quality: 80 });
  console.log(`saved screenshots/${s.name}`);
}
await browser.close();
console.log('done');
