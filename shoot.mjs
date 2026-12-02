// Take the game's screenshots with Playwright + the headless shell:
// serve game/, open each ?shot= scene, wait for window.__shotReady, capture
// 1280x800 JPEG. Usage: node shoot.mjs [--port 8901]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const SHELL = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const port = Number(process.argv.find((a) => a.startsWith('--port='))?.slice(7) || 8901);
const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));

const server = spawn('node', ['serve.ts', '--port', String(port)], { cwd: new URL('.', import.meta.url).pathname, stdio: 'pipe' });
await new Promise((resolve) => {
  server.stdout.on('data', (d) => { if (String(d).includes('game/ is on')) resolve(); });
  setTimeout(resolve, 5000);
});

const browser = await chromium.launch({ executablePath: SHELL, args: ['--no-sandbox', '--disable-gpu'] });
const errors = [];
try {
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(shot.name + ': ' + m.text()); });
    page.on('pageerror', (e) => errors.push(shot.name + ': ' + e.message));
    await page.goto(`http://localhost:${port}/${shot.query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `screenshots/${shot.name}`, type: 'jpeg', quality: 82 });
    const state = await page.evaluate(() => {
      const s = window.__game.state;
      return { day: s.day, screen: s.screen, gold: s.gold, weather: s.weather };
    });
    console.log(shot.name, JSON.stringify(state));
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
if (errors.length > 0) {
  console.error('PAGE ERRORS:\n' + errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('no page errors');
}
