// Pointer and keyboard input: translate a canvas point into the tool action,
// a sidebar button, or an overlay button. Every click answers at once with a
// sound and a hint-bar message.
import { CROPS } from './config.js';
import { buySeed, endDay, harvest, sellBasket, sow, till, water, checkWin } from './sim.js';
import { newState } from './state.js';
import { plotAt, sidebarRects } from './render.js';
import { sounds } from './audio.js';

function inside(r, x, y) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

function say(state, msg) {
  state.toast = msg;
  state.toastUntil = Date.now() + 2600;
}

function act(state, msg, kind) {
  if (!msg) return;
  say(state, msg);
  if (state.muted) return;
  if (kind === 'dig') sounds.dig();
  else if (kind === 'sow') sounds.sow();
  else if (kind === 'water') sounds.water();
  else if (kind === 'harvest') sounds.harvest();
  else if (kind === 'coin') sounds.coin();
  else sounds.error();
}

/** Apply the selected tool to a plot. */
export function useToolOnPlot(state, bed, index) {
  let msg = '';
  let kind = '';
  if (state.tool === 'hoe') { msg = till(state, bed, index); kind = 'dig'; }
  else if (state.tool === 'seed') { msg = sow(state, bed, index); kind = 'sow'; }
  else if (state.tool === 'can') { msg = water(state, bed, index); kind = 'water'; }
  else { msg = harvest(state, bed, index); kind = 'harvest'; }
  act(state, msg, kind);
  checkWin(state);
}

/** Restart the game in place (keeps the same canvas and loop). */
export function restart(state) {
  const fresh = newState(state.seed + 1);
  for (const k of Object.keys(fresh)) state[k] = fresh[k];
  state.screen = 'play';
  say(state, '新的一季开始了，先开垦再播种。');
}

/** One click at canvas coordinates. Returns true when it did something. */
export function handleClick(state, x, y) {
  const rects = sidebarRects();
  if (state.screen === 'title') {
    if (inside(rects.start, x, y)) {
      state.screen = 'play';
      say(state, '先用锄头开垦，再播种、浇水。');
      return true;
    }
    return false;
  }
  if (state.screen === 'summary') {
    if (inside(rects.resume, x, y)) {
      state.screen = 'play';
      state.summary = null;
      return true;
    }
    return false;
  }
  if (state.screen === 'over') {
    if (inside(rects.again, x, y)) {
      restart(state);
      return true;
    }
    return false;
  }
  // Sidebar buttons first.
  for (const t of rects.tools) {
    if (inside(t, x, y)) {
      state.tool = t.id;
      say(state, { hoe: '拿起锄头', seed: '拿起种子', can: '拿起水壶', basket: '拿起篮子' }[t.id]);
      return true;
    }
  }
  for (const b of rects.buyButtons) {
    if (inside(b, x, y)) {
      act(state, buySeed(state, b.id), 'coin');
      return true;
    }
  }
  for (const row of rects.seedRows) {
    if (inside(row, x, y)) {
      state.tool = 'seed';
      state.selectedSeed = row.id;
      say(state, '选了' + CROPS[row.id].name + '种子，点一块开垦好的空地播种。');
      return true;
    }
  }
  if (inside(rects.sell, x, y)) {
    act(state, sellBasket(state), 'coin');
    checkWin(state);
    return true;
  }
  if (inside(rects.endDay, x, y)) {
    endDay(state);
    if (state.screen === 'over' && state.over.won && !state.muted) sounds.win();
    return true;
  }
  // Then the beds.
  const plot = plotAt(x, y);
  if (plot) {
    useToolOnPlot(state, plot.bed, plot.index);
    return true;
  }
  return false;
}

/** Hover: track the mouse and which plot it is over. */
export function handleMove(state, x, y) {
  state.mouse.x = x;
  state.mouse.y = y;
  state.hoverPlot = state.screen === 'play' ? plotAt(x, y) : null;
}

/** Keyboard shortcuts: 1-4 tools, E end day, S sell, M mute. */
export function handleKey(state, key) {
  if (state.screen === 'summary' && (key === 'e' || key === 'E' || key === 'Enter')) {
    state.screen = 'play';
    state.summary = null;
    return;
  }
  if (state.screen !== 'play') return;
  const tools = ['hoe', 'seed', 'can', 'basket'];
  if (key >= '1' && key <= '4') {
    state.tool = tools[Number(key) - 1];
    say(state, '拿起' + { hoe: '锄头', seed: '种子', can: '水壶', basket: '篮子' }[state.tool]);
  } else if (key === 'e' || key === 'E') {
    endDay(state);
    if (state.screen === 'over' && state.over.won && !state.muted) sounds.win();
  } else if (key === 's' || key === 'S') {
    act(state, sellBasket(state), 'coin');
    checkWin(state);
  } else if (key === 'm' || key === 'M') {
    state.muted = !state.muted;
    say(state, state.muted ? '已静音' : '声音已开');
  }
}
