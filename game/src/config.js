// Sunny Patch 阳光菜圃 — every tunable number lives here: crops, seasons,
// weather, prices, the board layout and the palette. Nothing else in the game
// hard-codes a value that belongs here.
export const W = 1280;
export const H = 800;

// Four crops. growDays is how many watered days a plot needs to mature;
// in-season a watered day counts double. seed is the shop price, base the
// sell price before the day's market swing and the in-season bonus.
export const CROPS = {
  lettuce: { name: '生菜', en: 'Lettuce', growDays: 2, seed: 3, base: 6, seasons: ['spring', 'summer', 'autumn', 'winter'], leaf: '#8fc25e', fruit: '#cfe8a8' },
  carrot: { name: '胡萝卜', en: 'Carrot', growDays: 3, seed: 5, base: 10, seasons: ['spring', 'autumn'], leaf: '#4e9a3d', fruit: '#e8862e' },
  tomato: { name: '番茄', en: 'Tomato', growDays: 4, seed: 8, base: 16, seasons: ['summer'], leaf: '#3f8f3a', fruit: '#d9392b' },
  pumpkin: { name: '南瓜', en: 'Pumpkin', growDays: 5, seed: 12, base: 26, seasons: ['autumn'], leaf: '#4a7d33', fruit: '#e8862e' },
};
export const CROP_IDS = ['lettuce', 'carrot', 'tomato', 'pumpkin'];

export const SEASONS = [
  { id: 'spring', name: '春', en: 'Spring', days: 10, color: '#7da05c', sky: '#bfe3a8' },
  { id: 'summer', name: '夏', en: 'Summer', days: 10, color: '#e8a020', sky: '#f6d878' },
  { id: 'autumn', name: '秋', en: 'Autumn', days: 10, color: '#c96f4a', sky: '#f2b98a' },
  { id: 'winter', name: '冬', en: 'Winter', days: 10, color: '#7fa3b8', sky: '#cfe0ea' },
];
export const TOTAL_DAYS = 40;
export const GOAL_GOLD = 800;
export const START_GOLD = 40;
export const START_SEEDS = { lettuce: 4, carrot: 4, tomato: 2, pumpkin: 2 };
export const WATER_MAX = 8; // watering-can charges, refilled every morning
export const BEDS = 4;
export const PLOTS_PER_BED = 6; // 3 columns x 2 rows

export const WEATHERS = {
  sunny: { name: '晴', icon: '☀', color: '#e8a020' },
  cloudy: { name: '多云', icon: '☁', color: '#8a97a3' },
  rainy: { name: '雨', icon: '☂', color: '#5b8fc0' },
};

// Botanical-garden palette: cream paper, deep leaf green, terracotta, marigold.
export const PALETTE = {
  paper: '#f7f2e7',
  panel: '#eef3e2',
  panelEdge: '#c9d6b4',
  ink: '#2e3d24',
  softInk: '#5c6b4e',
  bar: '#2d5a3d',
  barInk: '#f7f2e7',
  gold: '#e8a020',
  terra: '#c96f4a',
  soil: '#6b4226',
  soilDark: '#54331c',
  soilLight: '#8a5a35',
  grass: '#7da05c',
  grassDark: '#5d8146',
  water: '#5b8fc0',
  dry: '#b08954',
  button: '#2d5a3d',
  buttonInk: '#f7f2e7',
  danger: '#b3402e',
};

// Board geometry. The beds own the left 960px; the sidebar owns the right 312px.
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 64 },
  beds: { x: 16, y: 80, w: 936, h: 640, gapX: 16, gapY: 16 },
  sidebar: { x: 968, y: 80, w: 296, h: 640 },
  bottomBar: { x: 0, y: 736, w: 1280, h: 64 },
};

// One bed's rectangle and its six plot rectangles. Every module that touches a
// plot (render, input, particles) goes through this one function.
export function bedGeometry(bed) {
  const bedW = (LAYOUT.beds.w - LAYOUT.beds.gapX) / 2; // 460
  const bedH = (LAYOUT.beds.h - LAYOUT.beds.gapY) / 2; // 312
  const x = LAYOUT.beds.x + (bed % 2) * (bedW + LAYOUT.beds.gapX);
  const y = LAYOUT.beds.y + Math.floor(bed / 2) * (bedH + LAYOUT.beds.gapY);
  const pad = 12;
  const headH = 34;
  const gap = 10;
  const plotW = (bedW - pad * 2 - gap * 2) / 3;
  const plotH = (bedH - headH - pad - gap) / 2;
  const plots = [];
  for (let i = 0; i < PLOTS_PER_BED; i += 1) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    plots.push({
      x: x + pad + col * (plotW + gap),
      y: y + headH + row * (plotH + gap),
      w: plotW,
      h: plotH,
    });
  }
  return { x, y, w: bedW, h: bedH, plots };
}

/** Centre of one plot, for particles and the watering-can hover. */
export function plotCenter(bed, index) {
  const p = bedGeometry(bed).plots[index];
  return { x: p.x + p.w / 2, y: p.y + p.h / 2 };
}

/** Season object for a day number (1-based). */
export function seasonOf(day) {
  let start = 1;
  for (const s of SEASONS) {
    if (day < start + s.days) return { ...s, dayInSeason: day - start + 1, start };
    start += s.days;
  }
  const last = SEASONS[SEASONS.length - 1];
  return { ...last, dayInSeason: last.days, start: TOTAL_DAYS - last.days + 1 };
}

/** Sell price of one crop today: base x market swing x in-season bonus. */
export function sellPrice(cropId, day, swing) {
  const crop = CROPS[cropId];
  const inSeason = crop.seasons.includes(seasonOf(day).id);
  return Math.max(1, Math.round(crop.base * swing * (inSeason ? 1.4 : 1)));
}
