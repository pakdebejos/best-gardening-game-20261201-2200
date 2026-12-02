// Sunny Acres rules and state: beds, crops, water, weeds, aphids, the shop,
// the day/season calendar and the score. No drawing and no browser in here:
// step() advances one fixed step and returns what happened as bit flags.
import {
  CROPS, GRID, DAY_SECONDS, DAYS_PER_SEASON, TOTAL_DAYS, GOAL_COINS,
  CAN_CAPACITY, WATER_USE, WATER_DECAY, WEED_EVERY, APHID_EVERY, GOLDEN_CHANCE,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_WEED = 8;
export const EVENT_APHID = 16;
export const EVENT_DAY = 32;
export const EVENT_SEASON = 64;
export const EVENT_OVER = 128;
export const EVENT_GOLDEN = 256;

export const STAGES = 3; // sprout -> growing -> mature -> ready (progress 0..3)

export function plotRect(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: GRID.x + col * (GRID.plotW + GRID.gapX),
    y: GRID.y + row * (GRID.plotH + GRID.gapY),
    w: GRID.plotW,
    h: GRID.plotH,
  };
}

export function seasonOf(day) { return Math.floor((day - 1) / DAYS_PER_SEASON) % 4; }
export function dayInSeason(day) { return ((day - 1) % DAYS_PER_SEASON) + 1; }

export function createWorld(random) {
  const plots = [];
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) {
    plots.push({ crop: null, water: 0, weed: false, aphid: false, fertilized: false, golden: false });
  }
  const seeds = {};
  const harvestBag = {};
  for (const c of CROPS) { seeds[c.id] = c.start; harvestBag[c.id] = 0; }
  const gardener = { x: GRID.x + 60, y: GRID.y + GRID.plotH + 90, tx: null, ty: null, speed: 340, watering: 0, facing: 1 };
  const state = {
    plots, seeds, harvest: harvestBag, gardener,
    coins: 20, coinsEarned: 0, harvested: 0, score: 0,
    water: CAN_CAPACITY, fertilizer: 3,
    day: 1, dayTime: 0, season: 0,
    selectedSeed: 0, tool: 'seed', // 'seed' | 'can' | 'fertilizer' | 'shovel'
    weedTimer: WEED_EVERY, aphidTimer: APHID_EVERY,
    over: false, won: false, paused: false,
    particles: [], floats: [], bees: [],
  };
  for (let i = 0; i < 3; i += 1) {
    state.bees.push({ x: random() * 1200 + 40, y: random() * 300 + 120, t: random() * 6.28, speed: 0.6 + random() * 0.5 });
  }

  function reset() {
    for (const p of plots) { p.crop = null; p.water = 0; p.weed = false; p.aphid = false; p.fertilized = false; p.golden = false; }
    for (const c of CROPS) { seeds[c.id] = c.start; harvestBag[c.id] = 0; }
    gardener.x = GRID.x + 60; gardener.y = GRID.y + GRID.plotH + 90; gardener.tx = null; gardener.ty = null; gardener.watering = 0;
    state.coins = 20; state.coinsEarned = 0; state.harvested = 0; state.score = 0;
    state.water = CAN_CAPACITY; state.fertilizer = 3;
    state.day = 1; state.dayTime = 0; state.season = 0;
    state.selectedSeed = 0; state.tool = 'seed';
    state.weedTimer = WEED_EVERY; state.aphidTimer = APHID_EVERY;
    state.over = false; state.won = false; state.paused = false;
    state.particles.length = 0; state.floats.length = 0;
  }

  function seasonFactor(crop) {
    if (state.season === 3) return 0.4; // winter is slow for everything
    return state.season === crop.season ? 1.5 : 1.0;
  }

  function cropOf(plot) { return plot.crop === null ? null : CROPS[plot.crop.type]; }

  /** Plant the selected seed in a plot. Returns false when it cannot be planted. */
  function plant(index) {
    const plot = plots[index];
    if (!plot || plot.crop !== null || plot.weed) return false;
    const crop = CROPS[state.selectedSeed];
    if (seeds[crop.id] <= 0) return false;
    seeds[crop.id] -= 1;
    plot.crop = { type: state.selectedSeed, progress: 0 };
    plot.golden = random() < GOLDEN_CHANCE;
    plot.water = Math.max(plot.water, 0.25);
    addFloat(plotRect(index), `Planted ${crop.name}`, '#aed581');
    return true;
  }

  /** Water a plot with the can. Returns false when the can is empty. */
  function water(index) {
    const plot = plots[index];
    if (!plot || state.water < WATER_USE) return false;
    state.water -= WATER_USE;
    plot.water = 1;
    gardener.watering = 0.6;
    const r = plotRect(index);
    for (let i = 0; i < 10; i += 1) {
      state.particles.push({ x: r.x + r.w / 2 + (random() - 0.5) * 120, y: r.y + 20, vx: (random() - 0.5) * 40, vy: 120 + random() * 80, life: 0.5, color: '#4fc3f7', size: 3 });
    }
    return true;
  }

  /** Fertilize a planted plot: growth 1.6x until harvest. */
  function fertilize(index) {
    const plot = plots[index];
    if (!plot || plot.crop === null || plot.fertilized || state.fertilizer <= 0) return false;
    state.fertilizer -= 1;
    plot.fertilized = true;
    const r = plotRect(index);
    for (let i = 0; i < 8; i += 1) {
      state.particles.push({ x: r.x + r.w / 2 + (random() - 0.5) * 100, y: r.y + r.h / 2 + (random() - 0.5) * 60, vx: (random() - 0.5) * 30, vy: -30 - random() * 40, life: 0.7, color: '#c0ca33', size: 3 });
    }
    return true;
  }

  /** Clear a weed (or dig up a crop) with the shovel. */
  function shovel(index) {
    const plot = plots[index];
    if (!plot) return false;
    if (plot.weed) { plot.weed = false; return true; }
    if (plot.crop !== null) { plot.crop = null; plot.golden = false; plot.fertilized = false; return true; }
    return false;
  }

  /** Harvest a ready crop. Returns the coins earned, or 0. */
  function harvest(index) {
    const plot = plots[index];
    if (!plot || plot.crop === null || plot.crop.progress < STAGES) return 0;
    const crop = CROPS[plot.crop.type];
    const value = crop.value * (plot.golden ? 2 : 1);
    harvestBag[crop.id] += 1;
    state.harvested += 1;
    state.coins += value;
    state.coinsEarned += value;
    state.score += value;
    const r = plotRect(index);
    addFloat(r, `+${value} coins${plot.golden ? ' GOLDEN!' : ''}`, '#ffd54f');
    for (let i = 0; i < 12; i += 1) {
      state.particles.push({ x: r.x + r.w / 2 + (random() - 0.5) * 140, y: r.y + r.h / 2, vx: (random() - 0.5) * 90, vy: -60 - random() * 90, life: 0.8, color: crop.color, size: 4 });
    }
    plot.crop = null; plot.golden = false; plot.fertilized = false; plot.water = Math.max(plot.water, 0.3);
    return value;
  }

  /** Buy one seed of the selected crop. */
  function buySeed() {
    const crop = CROPS[state.selectedSeed];
    if (state.coins < crop.cost) return false;
    state.coins -= crop.cost;
    seeds[crop.id] += 1;
    return true;
  }

  /** Refill the can at the pond (gardener near the pond, bottom-left of the garden). */
  function refill() {
    if (state.water >= CAN_CAPACITY) return false;
    state.water = CAN_CAPACITY;
    return true;
  }

  function addFloat(rect, text, color) {
    state.floats.push({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 + 10, text, color, life: 1.2 });
  }

  function spawnWeed() {
    const candidates = plots.map((p, i) => i).filter((i) => !plots[i].weed);
    if (!candidates.length) return;
    const i = candidates[Math.floor(random() * candidates.length)];
    plots[i].weed = true;
  }

  function spawnAphid() {
    const candidates = plots.map((p, i) => i).filter((i) => plots[i].crop !== null && plots[i].crop.progress >= 1 && !plots[i].aphid);
    if (!candidates.length) return;
    plots[candidates[Math.floor(random() * candidates.length)]].aphid = true;
  }

  /** Use the current tool on a plot. Returns an event flag. */
  function useOn(index) {
    if (state.over) return 0;
    const plot = plots[index];
    if (!plot) return 0;
    // A ready crop is harvested first: a harvest click never gets eaten by
    // an aphid sitting on the same bed.
    if (plot.crop !== null && plot.crop.progress >= STAGES && state.tool !== 'shovel') {
      const wasGolden = plot.golden;
      const value = harvest(index);
      return value > 0 ? EVENT_HARVEST | (wasGolden ? EVENT_GOLDEN : 0) : 0;
    }
    if (plot.aphid) { plot.aphid = false; addFloat(plotRect(index), 'Aphids shooed!', '#ce93d8'); return EVENT_APHID; }
    if (state.tool === 'seed') return plant(index) ? EVENT_PLANT : 0;
    if (state.tool === 'can') return water(index) ? EVENT_WATER : 0;
    if (state.tool === 'fertilizer') return fertilize(index) ? EVENT_PLANT : 0;
    if (state.tool === 'shovel') return shovel(index) ? EVENT_WEED : 0;
    return 0;
  }

  function step(dt, moveX, moveY) {
    let events = 0;
    if (state.over || state.paused) return events;
    // Gardener movement.
    const g = gardener;
    if (g.tx !== null) {
      const dx = g.tx - g.x; const dy = g.ty - g.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) { g.tx = null; g.ty = null; }
      else { g.x += (dx / d) * g.speed * dt; g.y += (dy / d) * g.speed * dt; g.facing = dx >= 0 ? 1 : -1; }
    } else if (moveX !== 0 || moveY !== 0) {
      g.x = Math.min(1260, Math.max(260, g.x + moveX * g.speed * dt));
      g.y = Math.min(660, Math.max(84, g.y + moveY * g.speed * dt));
      if (moveX !== 0) g.facing = moveX > 0 ? 1 : -1;
    }
    if (g.watering > 0) g.watering = Math.max(0, g.watering - dt);

    // Day clock.
    state.dayTime += dt / DAY_SECONDS;
    if (state.dayTime >= 1) {
      state.dayTime = 0;
      state.day += 1;
      events |= EVENT_DAY;
      const newSeason = seasonOf(state.day);
      if (newSeason !== state.season) { state.season = newSeason; events |= EVENT_SEASON; }
      if (state.day > TOTAL_DAYS) {
        state.over = true;
        state.won = state.coinsEarned >= GOAL_COINS;
        events |= EVENT_OVER;
      }
    }

    // Growth: only while watered, blocked by weeds, slowed by aphids.
    for (const plot of plots) {
      if (plot.crop === null) { plot.water = Math.max(0, plot.water - WATER_DECAY * dt * 0.5); continue; }
      plot.water = Math.max(0, plot.water - WATER_DECAY * dt);
      if (plot.weed || plot.water <= 0) continue;
      let rate = (1 / cropOf(plot).stageSecs) * seasonFactor(cropOf(plot));
      if (plot.fertilized) rate *= 1.6;
      if (plot.aphid) rate *= 0.3;
      plot.crop.progress = Math.min(STAGES, plot.crop.progress + rate * dt);
    }

    // Weeds and aphids arrive on a timer.
    state.weedTimer -= dt;
    if (state.weedTimer <= 0) { spawnWeed(); state.weedTimer = WEED_EVERY; }
    state.aphidTimer -= dt;
    if (state.aphidTimer <= 0) { spawnAphid(); state.aphidTimer = APHID_EVERY; }

    // Particles, floating texts, bees.
    for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const f of state.floats) { f.y -= 20 * dt; f.life -= dt; }
    state.floats = state.floats.filter((f) => f.life > 0);
    for (const b of state.bees) {
      b.t += dt * b.speed;
      b.x += Math.cos(b.t) * 26 * dt;
      b.y += Math.sin(b.t * 1.7) * 18 * dt;
      if (b.x < 260) b.x = 260; if (b.x > 1260) b.x = 1260;
      if (b.y < 100) b.y = 100; if (b.y > 640) b.y = 640;
    }
    return events;
  }

  /** Fast-forward the simulation (used by the playtest and the shot stager). */
  function advance(seconds) {
    const stepSize = 1 / 60;
    let events = 0;
    for (let t = 0; t < seconds; t += stepSize) events |= step(stepSize, 0, 0);
    return events;
  }

  reset();
  return {
    state, reset, step, advance, plant, water, fertilize, shovel, harvest,
    buySeed, refill, useOn, seasonOf, dayInSeason, cropOf, plotRect,
  };
}
