// Staged screenshot scenes. Each one plays the real rules forward from a fresh
// seeded world, steered by a simple autopilot (harvest what's ripe, sell,
// buy in-season seed, sow the empty beds, water the plots nearest ripe), so
// every frame is what a real game looks like and the same seed always gives
// the same frame. No scene reads or writes anything outside the game.
import { CROP_IDS, CROPS, WATER_MAX, plotCenter, seasonOf } from './config.js';
import { newState } from './state.js';
import { buySeed, endDay, harvest, isMature, sellBasket, sow, stageOf, till, water } from './sim.js';

/** One autopilot day: harvest, sell, shop, till, sow, water, end the day. */
function autopilotDay(state, opts = {}) {
  // 1. Harvest everything ripe (unless this is the harvest scene's last day).
  if (!opts.skipHarvest) {
    for (let b = 0; b < 4; b += 1) {
      for (let i = 0; i < 6; i += 1) {
        const plot = state.beds[b].plots[i];
        if (isMature(plot)) harvest(state, b, i);
      }
    }
  }
  // 2. Sell the basket.
  let hasBasket = false;
  for (const id of CROP_IDS) if (state.basket[id] > 0) hasBasket = true;
  if (hasBasket) sellBasket(state);
  // 3. Buy seed while the gold allows, best earners first.
  const season = seasonOf(state.day);
  const want = [...CROP_IDS].sort((a, b) => {
    const sa = CROPS[a].seasons.includes(season.id) ? 0 : 1;
    const sb = CROPS[b].seasons.includes(season.id) ? 0 : 1;
    return sa - sb || CROPS[b].base - CROPS[a].base;
  });
  for (const id of want) {
    while (state.gold >= 20 && state.seeds[id] < 4) buySeed(state, id);
  }
  // 4. Till every bed, then sow the empty tilled plots in a seasonal mix.
  for (let b = 0; b < 4; b += 1) {
    for (let i = 0; i < 6; i += 1) {
      const plot = state.beds[b].plots[i];
      if (!plot.tilled) till(state, b, i);
    }
  }
  let pick = 0;
  for (let b = 0; b < 4; b += 1) {
    for (let i = 0; i < 6; i += 1) {
      const plot = state.beds[b].plots[i];
      if (plot.tilled && !plot.crop) {
        for (let tries = 0; tries < CROP_IDS.length; tries += 1) {
          const id = want[(pick + tries) % want.length];
          if (state.seeds[id] > 0) {
            state.selectedSeed = id;
            sow(state, b, i);
            pick += 1;
            break;
          }
        }
      }
    }
  }
  // 5. Water the plots nearest ripe, up to the can's charges.
  const thirsty = [];
  for (let b = 0; b < 4; b += 1) {
    for (let i = 0; i < 6; i += 1) {
      const plot = state.beds[b].plots[i];
      if (plot.crop && plot.water < 2 && !isMature(plot)) {
        thirsty.push({ b, i, ratio: plot.points / CROPS[plot.crop].growDays });
      }
    }
  }
  thirsty.sort((a, b) => b.ratio - a.ratio);
  for (const t of thirsty) {
    if (state.waterCharges <= 0) break;
    water(state, t.b, t.i);
  }
  // 6. End the day.
  endDay(state);
  if (state.screen === 'summary') state.screen = 'play';
  state.summary = null;
}

/**
 * Build the named scene on a fresh seeded state and return it:
 * start (day 1, first sowing), play (day 6, mid-growth mix),
 * harvest (day 13, ripe beds and a full basket), end (day 30 summary).
 */
export function stageShot(name, seed = 7) {
  const state = newState(seed);
  state.muted = true;
  state.screen = 'play';
  if (name === 'start') {
    // Day one: till the first bed, sow a mixed row, water it, can in hand.
    for (let i = 0; i < 6; i += 1) till(state, 0, i);
    const mix = ['lettuce', 'carrot', 'tomato', 'pumpkin', 'lettuce', 'carrot'];
    mix.forEach((id, i) => {
      state.selectedSeed = id;
      sow(state, 0, i);
    });
    for (let i = 0; i < 6; i += 1) water(state, 0, i);
    state.tool = 'can';
    state.mouse = { ...plotCenter(0, 2), down: false };
    state.hoverPlot = { bed: 0, index: 2 };
  } else if (name === 'play') {
    for (let d = 0; d < 5; d += 1) autopilotDay(state);
    state.tool = 'can';
    const target = findPlot(state, (p) => p.crop && stageOf(p) === 2) || { bed: 0, index: 0 };
    state.mouse = { ...plotCenter(target.bed, target.index), down: false };
    state.hoverPlot = target;
  } else if (name === 'harvest') {
    for (let d = 0; d < 11; d += 1) autopilotDay(state);
    autopilotDay(state, { skipHarvest: true });
    // Pick a few ripe crops into the basket so the harvest inventory is visible.
    let picked = 0;
    for (let b = 0; b < 4 && picked < 3; b += 1) {
      for (let i = 0; i < 6 && picked < 3; i += 1) {
        if (isMature(state.beds[b].plots[i])) {
          harvest(state, b, i);
          picked += 1;
        }
      }
    }
    state.tool = 'basket';
    const target = findPlot(state, (p) => isMature(p)) || { bed: 0, index: 0 };
    state.mouse = { ...plotCenter(target.bed, target.index), down: false };
    state.hoverPlot = target;
  } else {
    // end: play to day 30 and leave the day-summary on screen.
    for (let d = 0; d < 29; d += 1) autopilotDay(state);
    endDay(state);
    state.mouse = { x: -100, y: -100, down: false };
    state.hoverPlot = null;
  }
  state.particles = [];
  state.toast = '';
  return state;
}

function findPlot(state, test) {
  for (let b = 0; b < 4; b += 1) {
    for (let i = 0; i < 6; i += 1) {
      if (test(state.beds[b].plots[i])) return { bed: b, index: i };
    }
  }
  return null;
}
