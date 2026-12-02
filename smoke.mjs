// Real interactive smoke test: drive the actual game with mouse clicks the way
// a player would — start, till, sow, water, end the day, read the summary —
// and fail loudly on any console error, page error, or wrong state.
// Usage: node smoke.mjs [--port 8902]
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const SHELL = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const port = Number(process.argv.find((a) => a.startsWith('--port='))?.slice(7) || 8902);

const server = spawn('node', ['serve.ts', '--port', String(port)], { cwd: new URL('.', import.meta.url).pathname, stdio: 'pipe' });
await new Promise((resolve) => {
  server.stdout.on('data', (d) => { if (String(d).includes('game/ is on')) resolve(); });
  setTimeout(resolve, 5000);
});

const browser = await chromium.launch({ executablePath: SHELL, args: ['--no-sandbox', '--disable-gpu'] });
const errors = [];
const steps = [];
function check(name, ok, detail = '') {
  steps.push((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) errors.push(name);
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const st = () => page.evaluate(() => {
    const s = window.__game.state;
    return { screen: s.screen, day: s.day, gold: s.gold, tool: s.tool, water: s.waterCharges, seeds: s.seeds, basket: s.basket, bed0: s.beds[0].plots.map((p) => [p.tilled, p.crop, p.water]) };
  });
  let s = await st();
  check('title screen shows', s.screen === 'title', s.screen);
  await page.mouse.click(640, 588); // 开始种菜
  s = await st();
  check('start button enters play', s.screen === 'play', s.screen);
  await page.mouse.click(1038, 136); // hoe
  s = await st();
  check('hoe selected', s.tool === 'hoe', s.tool);
  await page.mouse.click(97, 178); // bed 0 plot 0: till
  s = await st();
  check('plot tilled', s.bed0[0][0] === true, JSON.stringify(s.bed0[0]));
  await page.mouse.click(1186, 136); // seed tool
  await page.mouse.click(1116, 325); // carrot row: select carrot
  s = await st();
  check('carrot seed selected', s.tool === 'seed', s.tool);
  await page.mouse.click(97, 178); // sow carrot
  s = await st();
  check('carrot sown', s.bed0[0][1] === 'carrot', JSON.stringify(s.bed0[0]));
  check('seed count dropped', s.seeds.carrot === 3, 'carrot x' + s.seeds.carrot);
  await page.mouse.click(1038, 192); // watering can
  await page.mouse.click(97, 178); // water
  s = await st();
  check('plot watered', s.bed0[0][2] === 2, 'water=' + s.bed0[0][2]);
  check('can charge spent', s.water === 7, 'charges=' + s.water);
  await page.mouse.click(1116, 704); // 结束今天
  await page.waitForTimeout(300);
  s = await st();
  check('day summary shows', s.screen === 'summary', s.screen);
  check('day advanced', s.day === 2, 'day=' + s.day);
  await page.mouse.click(640, 544); // 继续种菜
  s = await st();
  check('back to play', s.screen === 'play', s.screen);
  await page.close();
} finally {
  await browser.close();
  server.kill();
}
console.log(steps.join('\n'));
if (errors.length > 0) {
  console.error('SMOKE FAILED: ' + errors.join(' | '));
  process.exitCode = 1;
} else {
  console.log('smoke: all passed, zero page errors');
}
