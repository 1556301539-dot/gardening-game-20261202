// Every pixel the player sees: the top bar with its season calendar, the four
// beds with hand-drawn plants, the sidebar (tools, seeds, basket, market),
// the hint bar, and the title / day-summary / game-over screens. All art is
// drawn with canvas paths — no image files, no network.
import { CROPS, CROP_IDS, GOAL_GOLD, LAYOUT, PALETTE, SEASONS, TOTAL_DAYS, W, bedGeometry, seasonOf, sellPrice } from './config.js';
import { isMature, stageOf } from './sim.js';

const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const SERIF = 'Georgia, "Songti SC", serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight = 'normal', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// ---- sidebar layout (shared with input.js for hit-testing) ----
export function sidebarRects() {
  const s = LAYOUT.sidebar;
  const toolW = (s.w - 8) / 2;
  const tools = [
    { id: 'hoe', label: '锄头', sub: '开垦', x: s.x, y: 112, w: toolW, h: 48 },
    { id: 'seed', label: '种子', sub: '播种', x: s.x + toolW + 8, y: 112, w: toolW, h: 48 },
    { id: 'can', label: '水壶', sub: '浇水', x: s.x, y: 168, w: toolW, h: 48 },
    { id: 'basket', label: '篮子', sub: '收获', x: s.x + toolW + 8, y: 168, w: toolW, h: 48 },
  ];
  const seedRows = CROP_IDS.map((id, i) => ({ id, x: s.x, y: 258 + i * 46, w: s.w, h: 42 }));
  const buyButtons = CROP_IDS.map((id, i) => ({ id, x: s.x + s.w - 52, y: 262 + i * 46, w: 48, h: 30 }));
  return {
    tools,
    seedRows,
    buyButtons,
    sell: { id: 'sell', x: s.x, y: 636, w: s.w, h: 40 },
    endDay: { id: 'endDay', x: s.x, y: 684, w: s.w, h: 40 },
    start: { id: 'start', x: W / 2 - 130, y: 560, w: 260, h: 56 },
    again: { id: 'again', x: W / 2 - 130, y: 560, w: 260, h: 56 },
    resume: { id: 'resume', x: W / 2 - 110, y: 520, w: 220, h: 48 },
  };
}

/** Plot under a canvas point, or null. */
export function plotAt(x, y) {
  for (let b = 0; b < 4; b += 1) {
    const g = bedGeometry(b);
    for (let i = 0; i < g.plots.length; i += 1) {
      const p = g.plots[i];
      if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return { bed: b, index: i };
    }
  }
  return null;
}

// ---- plants: one recognisable drawing per crop per stage ----
function drawPlant(ctx, cropId, stage, cx, cy, s) {
  const crop = CROPS[cropId];
  ctx.save();
  ctx.translate(cx, cy);
  if (stage === 0) {
    // Seeds: three dots just poking out of the soil.
    ctx.fillStyle = crop.leaf;
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.arc(dx * s, -2 * s, 3.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stage === 1) {
    // Sprout: two small leaves.
    ctx.fillStyle = crop.leaf;
    leaf(ctx, -8 * s, -6 * s, 10 * s, -14 * s);
    leaf(ctx, 8 * s, -6 * s, -10 * s, -14 * s);
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -10 * s);
    ctx.stroke();
  } else if (cropId === 'lettuce') {
    // Rosette, then a full head.
    const r = stage === 2 ? 16 * s : 22 * s;
    ctx.fillStyle = '#a9cf7d';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      leaf(ctx, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55 - 4 * s, Math.cos(a) * r, Math.sin(a) * r - 8 * s);
    }
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(0, -6 * s, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  } else if (cropId === 'carrot') {
    // Bushy tops; at maturity an orange shoulder shows.
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3 * s;
    ctx.lineCap = 'round';
    for (const dx of [-14, -5, 5, 14]) {
      ctx.beginPath();
      ctx.moveTo(dx * 0.5 * s, 0);
      ctx.quadraticCurveTo(dx * s, -16 * s, dx * 1.2 * s, -26 * s);
      ctx.stroke();
    }
    if (stage === 3) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, 11 * s, 7 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cropId === 'tomato') {
    // Vine with yellow flowers, then red fruit.
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-6 * s, -16 * s, 2 * s, -30 * s);
    ctx.stroke();
    leaf(ctx, -10 * s, -14 * s, -18 * s, -22 * s);
    leaf(ctx, 8 * s, -20 * s, 16 * s, -28 * s);
    if (stage === 2) {
      ctx.fillStyle = '#f6d878';
      for (const [fx, fy] of [[-8, -26], [8, -30]]) {
        ctx.beginPath();
        ctx.arc(fx * s, fy * s, 3 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = crop.fruit;
      for (const [fx, fy, fr] of [[-9, -12, 7], [9, -22, 8], [0, -30, 6]]) {
        ctx.beginPath();
        ctx.arc(fx * s, fy * s, fr * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8c1f16';
        ctx.beginPath();
        ctx.arc((fx - 2) * s, (fy - 2) * s, 1.6 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = crop.fruit;
      }
    }
  } else {
    // Pumpkin: broad leaves, then a ribbed orange fruit.
    ctx.fillStyle = crop.leaf;
    for (const [lx, ly, lr] of [[-14, -8, 11], [12, -10, 12], [0, -18, 12]]) {
      ctx.beginPath();
      ctx.arc(lx * s, ly * s, lr * s, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage === 3) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(0, -4 * s, 20 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b45a1a';
      ctx.lineWidth = 1.5 * s;
      for (const dx of [-9, 0, 9]) {
        ctx.beginPath();
        ctx.ellipse(dx * s, -4 * s, 5 * s, 14 * s, 0, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(0, -18 * s);
      ctx.quadraticCurveTo(4 * s, -26 * s, 10 * s, -24 * s);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function leaf(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2 + 6, (y1 + y2) / 2 - 4, x2, y2);
  ctx.quadraticCurveTo((x1 + x2) / 2 - 6, (y1 + y2) / 2 + 4, x1, y1);
  ctx.fill();
}

// ---- top bar ----
function drawTopBar(ctx, state) {
  const bar = LAYOUT.topBar;
  ctx.fillStyle = PALETTE.bar;
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  text(ctx, '☀ 阳光菜圃', 20, 34, 26, PALETTE.barInk, 'bold');
  text(ctx, 'SUNNY PATCH', 168, 36, 12, '#bcd6ae', 'normal');
  // Gold
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(300, 32, 12, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'G', 300, 33, 14, '#7a5200', 'bold', 'center');
  text(ctx, state.gold + ' 金币', 320, 34, 20, PALETTE.barInk, 'bold');
  // Goal progress
  const gw = 170;
  text(ctx, '目标 ' + GOAL_GOLD, 420, 22, 12, '#bcd6ae');
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, 420, 30, gw, 10, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, 420, 30, gw * Math.min(1, state.gold / GOAL_GOLD), 10, 5);
  ctx.fill();
  // Season calendar: four season blocks, 10 days each, today marked.
  const calX = 630;
  const calW = 420;
  const segW = calW / 4;
  text(ctx, '第 ' + state.day + ' / ' + TOTAL_DAYS + ' 天', calX, 20, 13, PALETTE.barInk, 'bold');
  let dx = calX;
  let dayStart = 1;
  for (const s of SEASONS) {
    const cur = state.day >= dayStart && state.day < dayStart + s.days;
    ctx.fillStyle = cur ? s.color : 'rgba(255,255,255,0.18)';
    rr(ctx, dx + 1, 28, segW - 2, 24, 6);
    ctx.fill();
    text(ctx, s.name, dx + segW / 2, 40, 15, cur ? '#fff' : '#d8e4cc', 'bold', 'center');
    if (cur) {
      const dayIn = state.day - dayStart + 1;
      const mx = dx + 4 + ((dayIn - 0.5) / s.days) * (segW - 8);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(mx, 40, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    dx += segW;
    dayStart += s.days;
  }
  // Weather
  const w = { sunny: '☀ 晴', cloudy: '☁ 多云', rainy: '☂ 雨' }[state.weather];
  const wn = { sunny: '☀', cloudy: '☁', rainy: '☂' }[state.tomorrowWeather];
  text(ctx, w + '  明日 ' + wn, 1080, 34, 16, PALETTE.barInk);
  // Water charges
  text(ctx, '💧 ' + state.waterCharges + '/' + 8, 1190, 34, 16, '#a8d0f0', 'bold');
}

// ---- beds ----
function drawBeds(ctx, state) {
  const names = ['一号菜床', '二号菜床', '三号菜床', '四号菜床'];
  for (let b = 0; b < 4; b += 1) {
    const g = bedGeometry(b);
    ctx.fillStyle = '#e9dfc8';
    rr(ctx, g.x - 4, g.y - 4, g.w + 8, g.h + 8, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.grassDark;
    text(ctx, names[b], g.x + 14, g.y + 20, 15, PALETTE.ink, 'bold');
    const mature = state.beds[b].plots.filter((p) => isMature(p)).length;
    if (mature > 0) text(ctx, '✦ ' + mature + ' 棵熟了', g.x + g.w - 14, g.y + 20, 13, PALETTE.terra, 'bold', 'right');
    for (let i = 0; i < g.plots.length; i += 1) {
      drawPlot(ctx, state, b, i, g.plots[i]);
    }
  }
}

function drawPlot(ctx, state, bed, index, r) {
  const plot = state.beds[bed].plots[index];
  const hover = state.hoverPlot && state.hoverPlot.bed === bed && state.hoverPlot.index === index;
  if (!plot.tilled) {
    ctx.fillStyle = PALETTE.grass;
    rr(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.grassDark;
    ctx.lineWidth = 2;
    for (const [tx, ty] of [[r.w * 0.3, r.h * 0.4], [r.w * 0.6, r.h * 0.6], [r.w * 0.75, r.h * 0.3]]) {
      ctx.beginPath();
      ctx.moveTo(r.x + tx, r.y + ty + 6);
      ctx.lineTo(r.x + tx - 3, r.y + ty - 6);
      ctx.moveTo(r.x + tx, r.y + ty + 6);
      ctx.lineTo(r.x + tx + 3, r.y + ty - 6);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = PALETTE.soil;
    rr(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.soilDark;
    ctx.lineWidth = 2;
    for (let f = 1; f <= 3; f += 1) {
      ctx.beginPath();
      ctx.moveTo(r.x + 10, r.y + (r.h / 4) * f);
      ctx.lineTo(r.x + r.w - 10, r.y + (r.h / 4) * f);
      ctx.stroke();
    }
    if (plot.crop) {
      const stage = stageOf(plot);
      drawPlant(ctx, plot.crop, stage, r.x + r.w / 2, r.y + r.h / 2 + 14, 1.15);
      if (stage === 3) {
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 3;
        rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 8);
        ctx.stroke();
        text(ctx, '熟了', r.x + r.w - 8, r.y + 16, 12, PALETTE.gold, 'bold', 'right');
      } else if (plot.water <= 0) {
        text(ctx, '口渴', r.x + r.w - 8, r.y + 16, 12, '#e8b06a', 'bold', 'right');
      }
      if (plot.water > 0) {
        ctx.fillStyle = PALETTE.water;
        ctx.beginPath();
        ctx.arc(r.x + 14, r.y + 16, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(r.x + 12, r.y + 14, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (hover) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    rr(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 8);
    ctx.stroke();
  }
}

// ---- sidebar ----
function drawSidebar(ctx, state) {
  const s = LAYOUT.sidebar;
  const rects = sidebarRects();
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, s.x - 8, s.y - 8, s.w + 16, s.h + 16, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  rr(ctx, s.x - 8, s.y - 8, s.w + 16, s.h + 16, 14);
  ctx.stroke();
  text(ctx, '工具', s.x, 100, 16, PALETTE.ink, 'bold');
  const toolNames = { hoe: '锄头', seed: '种子', can: '水壶', basket: '篮子' };
  const toolSubs = { hoe: '开垦', seed: '播种', can: '浇水', basket: '收获' };
  const toolIcons = { hoe: '⛏', seed: '🌱', can: '💧', basket: '🧺' };
  for (const t of rects.tools) {
    const active = state.tool === t.id;
    ctx.fillStyle = active ? PALETTE.bar : '#fff';
    rr(ctx, t.x, t.y, t.w, t.h, 10);
    ctx.fill();
    if (!active) {
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.stroke();
    }
    text(ctx, toolIcons[t.id] + ' ' + toolNames[t.id], t.x + 12, t.y + 18, 16, active ? '#fff' : PALETTE.ink, 'bold');
    text(ctx, toolSubs[t.id] + (t.id === 'can' ? ' · 剩 ' + state.waterCharges + ' 次' : ''), t.x + 12, t.y + 36, 11, active ? '#bcd6ae' : PALETTE.softInk);
  }
  // Seeds: rows double as picker and shop.
  text(ctx, '种子铺', s.x, 246, 16, PALETTE.ink, 'bold');
  text(ctx, '点一行选种 · + 是买', s.x + s.w, 246, 11, PALETTE.softInk, 'normal', 'right');
  for (const row of rects.seedRows) {
    const id = row.id;
    const crop = CROPS[id];
    const picked = state.tool === 'seed' && state.selectedSeed === id;
    ctx.fillStyle = picked ? '#dfeeda' : '#fff';
    rr(ctx, row.x, row.y, row.w, row.h, 8);
    ctx.fill();
    ctx.strokeStyle = picked ? PALETTE.bar : PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.arc(row.x + 20, row.y + 21, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, crop.name, row.x + 36, row.y + 15, 15, PALETTE.ink, 'bold');
    text(ctx, crop.growDays + ' 天 · ' + (crop.seasons.includes(seasonOf(state.day).id) ? '当季 ★' : '非当季'), row.x + 36, row.y + 32, 11, PALETTE.softInk);
    text(ctx, '×' + state.seeds[id], row.x + 168, row.y + 21, 15, PALETTE.ink, 'bold', 'right');
    const buy = rects.buyButtons.find((b) => b.id === id);
    ctx.fillStyle = PALETTE.gold;
    rr(ctx, buy.x, buy.y, buy.w, buy.h, 6);
    ctx.fill();
    text(ctx, '+' + crop.seed + '金', buy.x + buy.w / 2, buy.y + 16, 12, '#7a5200', 'bold', 'center');
  }
  // Basket
  text(ctx, '收获篮', s.x, 462, 16, PALETTE.ink, 'bold');
  let bx = s.x;
  let basketValue = 0;
  for (const id of CROP_IDS) {
    const n = state.basket[id];
    basketValue += n * sellPrice(id, state.day, state.swing);
    ctx.fillStyle = '#fff';
    rr(ctx, bx, 474, 66, 46, 8);
    ctx.fill();
    ctx.fillStyle = CROPS[id].leaf;
    ctx.beginPath();
    ctx.arc(bx + 14, 497, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '×' + n, bx + 26, 497, 14, PALETTE.ink, 'bold');
    bx += 74;
  }
  text(ctx, '篮子现值 ' + basketValue + ' 金币', s.x + s.w, 540, 12, PALETTE.softInk, 'normal', 'right');
  // Market: 2x2 grid so it clears the sell button below.
  text(ctx, '今日市价', s.x, 566, 16, PALETTE.ink, 'bold');
  text(ctx, state.swing >= 1 ? '行情 ↑' : '行情 ↓', s.x + s.w, 566, 12, state.swing >= 1 ? '#3f8f3a' : PALETTE.danger, 'bold', 'right');
  CROP_IDS.forEach((id, i) => {
    const price = sellPrice(id, state.day, state.swing);
    const inSeason = CROPS[id].seasons.includes(seasonOf(state.day).id);
    const mx = s.x + (i % 2) * 150;
    const my = 592 + Math.floor(i / 2) * 22;
    text(ctx, CROPS[id].name + ' ' + price + '金' + (inSeason ? ' ★' : ''), mx, my, 13, inSeason ? PALETTE.terra : PALETTE.ink, inSeason ? 'bold' : 'normal');
  });
  // Buttons
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, rects.sell.x, rects.sell.y, rects.sell.w, rects.sell.h, 10);
  ctx.fill();
  text(ctx, '卖出收获  (S)', rects.sell.x + rects.sell.w / 2, rects.sell.y + 21, 16, '#7a5200', 'bold', 'center');
  ctx.fillStyle = PALETTE.button;
  rr(ctx, rects.endDay.x, rects.endDay.y, rects.endDay.w, rects.endDay.h, 10);
  ctx.fill();
  text(ctx, '结束今天  (E)', rects.endDay.x + rects.endDay.w / 2, rects.endDay.y + 21, 16, PALETTE.buttonInk, 'bold', 'center');
}

// ---- bottom bar + tool cursor ----
function drawBottomBar(ctx, state) {
  const bar = LAYOUT.bottomBar;
  ctx.fillStyle = '#efe7d3';
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  const toolHints = {
    hoe: '锄头：点一块草地开垦成菜地。',
    seed: '种子：先在右边选一种种子，再点开垦好的空地播种。',
    can: '水壶：点一块种了作物的地浇水，浇过水的作物今晚会长大。',
    basket: '篮子：点一棵熟了的作物收进篮子，卖了换金币。',
  };
  const hint = state.toast || toolHints[state.tool];
  text(ctx, hint, 20, bar.y + 22, 15, PALETTE.ink);
  text(ctx, '1-4 切换工具 · E 结束今天 · S 卖出 · 点击右上角静音', 20, bar.y + 46, 12, PALETTE.softInk);
  const season = seasonOf(state.day);
  text(ctx, season.name + '季第 ' + season.dayInSeason + ' 天 · 目标 ' + GOAL_GOLD + ' 金币 · 已赚 ' + state.earned, W - 20, bar.y + 22, 13, PALETTE.softInk, 'normal', 'right');
}

function drawToolCursor(ctx, state) {
  const { x, y } = state.mouse;
  if (x < 0 || state.screen !== 'play') return;
  ctx.save();
  ctx.translate(x, y);
  let label = '';
  if (state.tool === 'can') {
    // A watering can in hand, tilted over the plot.
    ctx.fillStyle = '#5b8fc0';
    rr(ctx, -16, -14, 26, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#3f6f9e';
    ctx.fillRect(-14, -20, 10, 8);
    ctx.strokeStyle = '#3f6f9e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, -6);
    ctx.lineTo(24, 4);
    ctx.stroke();
    ctx.fillStyle = '#7fb3dd';
    for (const [dx, dy] of [[26, 8], [30, 12], [24, 14]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    label = '手持：水壶';
  } else if (state.tool === 'hoe') {
    ctx.strokeStyle = '#8a5a35';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, 14);
    ctx.lineTo(12, -12);
    ctx.stroke();
    ctx.fillStyle = '#9aa0a6';
    ctx.beginPath();
    ctx.moveTo(12, -12);
    ctx.lineTo(24, -6);
    ctx.lineTo(16, 2);
    ctx.closePath();
    ctx.fill();
    label = '手持：锄头';
  } else if (state.tool === 'basket') {
    ctx.strokeStyle = '#8a5a35';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 2, 14, 0, Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#c98f4a';
    rr(ctx, -14, 0, 28, 14, 4);
    ctx.fill();
    label = '手持：篮子';
  } else {
    const crop = CROPS[state.selectedSeed];
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    label = '手持：' + crop.name + '种子';
  }
  ctx.restore();
  // The label rides in a dark chip below the tool so it never melts into a
  // plant, and flips to the left when the cursor is near the right edge.
  const w = 92;
  const lx = x + 30 + w > W - 8 ? x - 30 - w : x + 30;
  const ly = Math.min(y + 16, 800 - 30);
  ctx.fillStyle = 'rgba(46, 61, 36, 0.92)';
  rr(ctx, lx, ly, w, 24, 12);
  ctx.fill();
  text(ctx, label, lx + w / 2, ly + 13, 13, '#f7f2e7', 'bold', 'center');
}

// ---- overlays ----
function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(47, 61, 36, 0.55)';
  ctx.fillRect(0, 0, W, 800);
  ctx.fillStyle = PALETTE.paper;
  rr(ctx, 240, 90, 800, 520, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.bar;
  ctx.lineWidth = 3;
  rr(ctx, 240, 90, 800, 520, 20);
  ctx.stroke();
  text(ctx, '☀ 阳光菜圃', 640, 170, 56, PALETTE.bar, 'bold', 'center');
  text(ctx, 'SUNNY PATCH · 四季菜园经营', 640, 220, 20, PALETTE.softInk, 'normal', 'center');
  const steps = [
    '⛏  开垦草地，点一种子播下',
    '💧  每天给作物浇水，浇过的今晚长大',
    '🧺  熟了就收进篮子，卖掉换金币',
    '📅  当季作物长得快、卖得贵；40 天攒够 800 金币获胜',
  ];
  let y = 280;
  for (const s of steps) {
    text(ctx, s, 640, y, 20, PALETTE.ink, 'normal', 'center');
    y += 44;
  }
  const r = sidebarRects().start;
  ctx.fillStyle = PALETTE.button;
  rr(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  text(ctx, '开始种菜', r.x + r.w / 2, r.y + 29, 24, '#fff', 'bold', 'center');
  text(ctx, '鼠标点一点就能玩 · 键盘 1-4 换工具', 640, 660, 14, PALETTE.softInk, 'normal', 'center');
}

function drawSummary(ctx, state) {
  ctx.fillStyle = 'rgba(47, 61, 36, 0.55)';
  ctx.fillRect(0, 0, W, 800);
  const s = state.summary;
  ctx.fillStyle = PALETTE.paper;
  rr(ctx, 390, 170, 500, 400, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.bar;
  ctx.lineWidth = 3;
  rr(ctx, 390, 170, 500, 400, 20);
  ctx.stroke();
  text(ctx, '第 ' + s.day + ' 天结束了', 640, 230, 32, PALETTE.bar, 'bold', 'center');
  text(ctx, '今天有 ' + s.matured + ' 棵作物成熟了', 640, 300, 20, PALETTE.ink, 'normal', 'center');
  text(ctx, '明天是' + s.season + '季 · 天气 ' + ({ sunny: '晴', cloudy: '多云', rainy: '雨' })[s.weather], 640, 340, 20, PALETTE.ink, 'normal', 'center');
  text(ctx, s.weather === 'rainy' ? '下雨了，雨水会浇透所有作物' : '记得给作物浇水，浇过的今晚长大', 640, 380, 18, PALETTE.terra, 'normal', 'center');
  text(ctx, '金币 ' + state.gold + ' / ' + GOAL_GOLD, 640, 430, 20, PALETTE.ink, 'bold', 'center');
  const r = sidebarRects().resume;
  ctx.fillStyle = PALETTE.button;
  rr(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  text(ctx, '继续种菜', r.x + r.w / 2, r.y + 25, 20, '#fff', 'bold', 'center');
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(47, 61, 36, 0.6)';
  ctx.fillRect(0, 0, W, 800);
  ctx.fillStyle = PALETTE.paper;
  rr(ctx, 340, 150, 600, 460, 20);
  ctx.fill();
  ctx.strokeStyle = state.over.won ? PALETTE.gold : PALETTE.terra;
  ctx.lineWidth = 3;
  rr(ctx, 340, 150, 600, 460, 20);
  ctx.stroke();
  text(ctx, state.over.won ? '🎉 ' + state.over.title : state.over.title, 640, 220, 36, PALETTE.bar, 'bold', 'center');
  text(ctx, state.over.text, 640, 290, 20, PALETTE.ink, 'normal', 'center');
  text(ctx, '共收获 ' + state.harvested + ' 棵 · 卖出 ' + state.sold + ' 个 · 赚了 ' + state.earned + ' 金币', 640, 340, 18, PALETTE.softInk, 'normal', 'center');
  text(ctx, '最终金币 ' + state.gold + ' / 目标 ' + GOAL_GOLD, 640, 390, 20, PALETTE.ink, 'bold', 'center');
  const r = sidebarRects().again;
  ctx.fillStyle = PALETTE.button;
  rr(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  text(ctx, '再玩一季', r.x + r.w / 2, r.y + 29, 22, '#fff', 'bold', 'center');
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    if (p.kind === 'drop') {
      ctx.fillStyle = 'rgba(91, 143, 192, 0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Draw one frame. */
export function render(ctx, state) {
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, W, 800);
  drawTopBar(ctx, state);
  drawBeds(ctx, state);
  drawSidebar(ctx, state);
  drawBottomBar(ctx, state);
  drawParticles(ctx, state);
  if (state.screen === 'play') drawToolCursor(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'summary') drawSummary(ctx, state);
  if (state.screen === 'over') drawOver(ctx, state);
}
