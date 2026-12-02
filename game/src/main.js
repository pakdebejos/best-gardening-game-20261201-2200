// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over.
//
// ?seed=N fixes the random pattern. ?shot=start|play|harvest|season (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, GRID, SIDEBAR } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_PLANT, EVENT_WATER, EVENT_HARVEST, EVENT_DAY, EVENT_SEASON, EVENT_OVER, EVENT_GOLDEN, plotRect } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_MUTE, ACTION_BUY, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
window.__frameCount = 0;

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* storage can be off */ }
}

// Convert client (CSS) pixels to logical playfield pixels.
function toLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / 1280, rect.height / 720);
  const ox = (rect.width - 1280 * scale) / 2;
  const oy = (rect.height - 720 * scale) / 2;
  return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
}
function plotAt(lx, ly) {
  for (let i = 0; i < 12; i += 1) {
    const r = plotRect(i);
    if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) return i;
  }
  return -1;
}
function seedRowAt(lx, ly) {
  const { x, y, w } = SIDEBAR;
  if (lx < x || lx > x + w) return -1;
  for (let i = 0; i < CROPS.length; i += 1) {
    const rowY = y + 40 + i * 46;
    if (ly >= rowY - 4 && ly <= rowY + 36) return i;
  }
  return -1;
}
function canRowAt(lx, ly) {
  const { x, y, w } = SIDEBAR;
  const ty = y + 312;
  return lx >= x && lx <= x + w && ly >= ty + 36 && ly <= ty + 88;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, -1);
    window.__frameCount += 1;
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water the beds, harvest the crops.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
    audio.over(world.state.won);
    announce(world.state.won
      ? `Bountiful harvest! Coins earned ${world.state.coinsEarned}. Best ${best}.`
      : `Season's end. Coins earned ${world.state.coinsEarned}. Best ${best}.`);
  }

  function handleSound(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_GOLDEN) audio.golden();
    if (events & EVENT_DAY) audio.day();
    if (events & EVENT_SEASON) audio.day();
    if (events & EVENT_OVER) endGame();
  }

  function handleClick(click) {
    const p = toLogical(click.x, click.y);
    const s = world.state;
    const seedRow = seedRowAt(p.x, p.y);
    if (seedRow >= 0) { s.selectedSeed = seedRow; s.tool = 'seed'; audio.click(); return; }
    if (canRowAt(p.x, p.y)) {
      if (world.refill()) { audio.water(); announce('Watering can refilled at the tap.'); }
      return;
    }
    const plot = plotAt(p.x, p.y);
    if (plot >= 0) {
      // Walk the gardener to the plot, then use the tool on it.
      const r = plotRect(plot);
      s.gardener.tx = r.x + r.w / 2;
      s.gardener.ty = r.y + r.h + 34;
      const events = world.useOn(plot);
      handleSound(events);
      return;
    }
    // Click elsewhere in the garden: walk there.
    if (p.x > GRID.x - 20 && p.y > 70 && p.y < 668) {
      s.gardener.tx = Math.min(1260, Math.max(260, p.x));
      s.gardener.ty = Math.min(660, Math.max(84, p.y));
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) { const m = audio.toggleMute(); announce(m ? 'Muted.' : 'Sound on.'); }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) { startGame(); return; }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) { startGame(); return; }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; world.state.paused = true; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; world.state.paused = false; announce('Playing.'); }
    }
    if (actions & ACTION_BUY && screen === SCREEN_PLAY) {
      if (world.buySeed()) { audio.click(); announce(`Bought a ${CROPS[world.state.selectedSeed].name} seed.`); }
      else announce('Not enough coins for that seed.');
    }
    for (const key of input.takeSeedKeys()) {
      if (screen !== SCREEN_PLAY) continue;
      if (key.startsWith('Digit')) {
        world.state.selectedSeed = Number(key.slice(5)) - 1;
        world.state.tool = 'seed';
        audio.click();
      } else if (key === 'TOOL_CAN') { world.state.tool = 'can'; audio.click(); }
      else if (key === 'TOOL_FERTILIZER') { world.state.tool = 'fertilizer'; audio.click(); }
      else if (key === 'TOOL_SHOVEL') { world.state.tool = 'shovel'; audio.click(); }
    }
    const click = input.takeClick();
    if (click) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) handleClick(click);
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; world.state.paused = false; }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const dir = input.direction();
    const events = world.step(STEP, dir.x, dir.y);
    handleSound(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    // The year can also end while the world is fast-forwarded (debug) or
    // between frames: surface the game-over screen either way.
    if (world.state.over && screen === SCREEN_PLAY) endGame();
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
      if (screen === SCREEN_PAUSED) accumulator = 0;
    } else {
      accumulator = 0;
    }
    const hover = input.hover();
    const hp = toLogical(hover.x, hover.y);
    renderer.draw(world.state, screen, best, screen === SCREEN_PLAY ? plotAt(hp.x, hp.y) : -1);
    window.__frameCount += 1;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.paused = true;
      announce('Paused.');
    }
  });

  // Playtest / debug handle: state reads and deterministic fast-forward only.
  window.__debug = {
    screen: () => screen,
    state: () => {
      const s = world.state;
      return {
        coins: s.coins, coinsEarned: s.coinsEarned, score: s.score,
        harvested: s.harvested, day: s.day, season: s.season, dayTime: s.dayTime,
        water: s.water, fertilizer: s.fertilizer, over: s.over, won: s.won,
        tool: s.tool, selectedSeed: s.selectedSeed,
        seeds: { ...s.seeds }, harvest: { ...s.harvest },
        plots: s.plots.map((p) => ({
          crop: p.crop === null ? null : { type: p.crop.type, progress: Math.round(p.crop.progress * 100) / 100 },
          water: Math.round(p.water * 100) / 100, weed: p.weed, aphid: p.aphid,
          fertilized: p.fertilized, golden: p.golden,
        })),
        gardener: { x: Math.round(s.gardener.x), y: Math.round(s.gardener.y) },
      };
    },
    plotCenter: (i) => { const r = plotRect(i); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; },
    advance: (seconds) => world.advance(seconds),
    plant: (i) => world.plant(i),
    water: (i) => world.water(i),
    harvest: (i) => world.harvest(i),
    useOn: (i) => world.useOn(i),
    buySeed: () => world.buySeed(),
    refill: () => world.refill(),
    selectSeed: (i) => { world.state.selectedSeed = i; world.state.tool = 'seed'; },
    selectTool: (t) => { world.state.tool = t; },
    start: () => startGame(),
  };
  // The capture script calls this after a few frames; the scene is already staged.
  window.__stageFinal = () => true;

  announce('Sunny Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
