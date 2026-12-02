// The whole game in one plain object, and the only way to make one.
// A plot: tilled soil, an optional crop with growth points, and water 0..2.
// A bed: six plots. The sidebar reads seeds/basket; the top bar reads day,
// gold and the market swing.
import { BEDS, GOAL_GOLD, PLOTS_PER_BED, START_GOLD, START_SEEDS, WATER_MAX, seasonOf } from './config.js';
import { mulberry32, weightedPick } from './random.js';

export function newState(seed) {
  const rand = mulberry32(seed);
  const beds = [];
  for (let b = 0; b < BEDS; b += 1) {
    const plots = [];
    for (let p = 0; p < PLOTS_PER_BED; p += 1) {
      plots.push({ tilled: false, crop: null, points: 0, water: 0 });
    }
    beds.push({ plots });
  }
  const state = {
    seed,
    rand,
    day: 1,
    gold: START_GOLD,
    goal: GOAL_GOLD,
    weather: 'sunny',
    tomorrowWeather: 'cloudy',
    swing: 1,
    waterCharges: WATER_MAX,
    seeds: { ...START_SEEDS },
    basket: { lettuce: 0, carrot: 0, tomato: 0, pumpkin: 0 },
    beds,
    tool: 'can', // hoe | seed | can | basket
    selectedSeed: 'carrot',
    screen: 'title', // title | play | summary | over
    summary: null,
    over: null,
    earned: 0,
    harvested: 0,
    planted: 0,
    sold: 0,
    mouse: { x: -100, y: -100, down: false },
    hoverPlot: null,
    hoverButton: null,
    toast: '',
    toastUntil: 0,
    muted: false,
    particles: [],
    dayLog: [],
  };
  rollWeather(state);
  rollMarket(state);
  return state;
}

/** Deal tomorrow's weather from the seeded RNG (sunny 5 / cloudy 3 / rainy 2). */
export function rollWeather(state) {
  state.tomorrowWeather = weightedPick(state.rand, [['sunny', 5], ['cloudy', 3], ['rainy', 2]]);
}

/** Deal today's market swing, 0.8 .. 1.2. */
export function rollMarket(state) {
  state.swing = 0.8 + state.rand() * 0.4;
}

/** Season object for the state's current day. */
export function season(state) {
  return seasonOf(state.day);
}
