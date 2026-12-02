// The rules: everything the player can do to a plot, the market, and what a
// day's end does to every plot. Every function returns a short message for the
// hint bar (or '' when nothing happened) so the UI always answers at once.
import { CROPS, CROP_IDS, GOAL_GOLD, TOTAL_DAYS, WATER_MAX, plotCenter, seasonOf, sellPrice } from './config.js';
import { rollMarket, rollWeather } from './state.js';

export function plotOf(state, bed, index) {
  return state.beds[bed].plots[index];
}

/** Growth stage 0..3 of a planted plot: seed, sprout, growing, mature. */
export function stageOf(plot) {
  if (!plot.crop) return -1;
  const crop = CROPS[plot.crop];
  if (plot.points >= crop.growDays) return 3;
  const p = plot.points / crop.growDays;
  if (p < 0.25) return 0;
  if (p < 0.55) return 1;
  return 2;
}

export function isMature(plot) {
  return plot.crop !== null && stageOf(plot) === 3;
}

/** Hoe: turn grass into a tilled plot. */
export function till(state, bed, index) {
  const plot = plotOf(state, bed, index);
  if (plot.tilled) return '';
  plot.tilled = true;
  return '开垦了一块菜地';
}

/** Sow the selected seed on a tilled, empty plot. */
export function sow(state, bed, index) {
  const plot = plotOf(state, bed, index);
  const crop = CROPS[state.selectedSeed];
  if (!plot.tilled) return '先用锄头开垦';
  if (plot.crop) return '这里已经种了' + CROPS[plot.crop].name;
  if (state.seeds[state.selectedSeed] <= 0) return crop.name + '种子没有了，去买一些';
  state.seeds[state.selectedSeed] -= 1;
  plot.crop = state.selectedSeed;
  plot.points = 0;
  plot.water = 0;
  state.planted += 1;
  return '种下了' + crop.name;
}

/** Water a planted plot: 1 can charge, water to full. */
export function water(state, bed, index) {
  const plot = plotOf(state, bed, index);
  if (!plot.crop) return '这里没有作物';
  if (plot.water >= 2) return '这块地已经浇透了';
  if (state.waterCharges <= 0) return '水壶空了，明天早上再装满';
  state.waterCharges -= 1;
  plot.water = 2;
  spawnDrops(state, bed, index);
  return '浇水了，' + CROPS[plot.crop].name + '今天会长大';
}

/** Pick a mature crop into the basket. */
export function harvest(state, bed, index) {
  const plot = plotOf(state, bed, index);
  if (!plot.crop) return '这里没有作物';
  if (!isMature(plot)) return CROPS[plot.crop].name + '还没熟，再等等';
  state.basket[plot.crop] += 1;
  state.harvested += 1;
  const name = CROPS[plot.crop].name;
  plot.crop = null;
  plot.points = 0;
  plot.water = 0;
  return '收了 1 个' + name + '，放进篮子了';
}

/** Buy one seed of a crop, if the gold covers it. */
export function buySeed(state, cropId) {
  const crop = CROPS[cropId];
  if (state.gold < crop.seed) return '金币不够买' + crop.name + '种子';
  state.gold -= crop.seed;
  state.seeds[cropId] += 1;
  return '买了 1 颗' + crop.name + '种子';
}

/** Sell the whole basket at today's prices. Returns the gold earned. */
export function sellBasket(state) {
  let earned = 0;
  let count = 0;
  for (const id of CROP_IDS) {
    const n = state.basket[id];
    if (n <= 0) continue;
    earned += n * sellPrice(id, state.day, state.swing);
    count += n;
    state.basket[id] = 0;
  }
  if (count === 0) return '篮子是空的，先去收菜';
  state.gold += earned;
  state.earned += earned;
  state.sold += count;
  return '卖了 ' + count + ' 个菜，赚了 ' + earned + ' 金币';
}

/** End the day: watered plots grow, rain waters everything, then a new day. */
export function endDay(state) {
  const grown = [];
  const season = seasonOf(state.day);
  for (const bed of state.beds) {
    for (const plot of bed.plots) {
      if (!plot.crop) continue;
      if (plot.water <= 0) continue;
      const crop = CROPS[plot.crop];
      plot.points += crop.seasons.includes(season.id) ? 2 : 1;
      plot.water -= 1;
      if (isMature(plot)) grown.push(crop.name);
    }
  }
  const matured = grown.length;
  state.day += 1;
  state.dayLog = [];
  if (state.day > TOTAL_DAYS) {
    state.screen = 'over';
    state.over = state.gold >= GOAL_GOLD
      ? { won: true, title: '丰收！目标达成', text: '40 天攒够了 ' + state.gold + ' 金币，菜圃大丰收。' }
      : { won: false, title: '季节结束了', text: '40 天只攒到 ' + state.gold + ' 金币，离 ' + GOAL_GOLD + ' 还差一点。再种一季吧。' };
    return '';
  }
  // A new morning: weather arrives, rain waters every plot, the can refills.
  state.weather = state.tomorrowWeather;
  rollWeather(state);
  rollMarket(state);
  state.waterCharges = WATER_MAX;
  if (state.weather === 'rainy') {
    for (const bed of state.beds) {
      for (const plot of bed.plots) if (plot.crop) plot.water = 2;
    }
  }
  state.summary = {
    day: state.day - 1,
    matured,
    weather: state.weather,
    season: seasonOf(state.day).name,
  };
  state.screen = 'summary';
  return '';
}

/** The win check runs after every sale: reaching the goal ends the game well. */
export function checkWin(state) {
  if (state.gold >= GOAL_GOLD && state.screen === 'play') {
    state.screen = 'over';
    state.over = { won: true, title: '丰收！目标达成', text: '第 ' + state.day + ' 天就攒够了 ' + state.gold + ' 金币，菜圃大丰收。' };
    return true;
  }
  return false;
}

function spawnDrops(state, bed, index) {
  const { x, y } = plotCenter(bed, index);
  for (let i = 0; i < 8; i += 1) {
    state.particles.push({ x: x + (Math.random() - 0.5) * 60, y: y - 10 - Math.random() * 30, vy: 2 + Math.random() * 2, life: 22, kind: 'drop' });
  }
}
