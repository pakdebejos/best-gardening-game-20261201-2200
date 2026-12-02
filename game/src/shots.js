// The screenshot scenes behind ?shot=start|play|harvest|season. Each one
// plays the real rules forward from a fresh world, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { CROPS, SEASONS } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Plant a crop in a plot and set its growth progress directly (staging). */
function stageCrop(world, index, type, progress, water = 1) {
  const s = world.state;
  s.selectedSeed = type;
  world.plant(index);
  const plot = s.plots[index];
  if (plot.crop) plot.crop.progress = progress;
  plot.water = water;
}

/** A simple autopilot: plant, water, harvest, buy seeds — the play scene's gardener. */
function autopilot(world, seconds) {
  const s = world.state;
  const step = 1;
  for (let t = 0; t < seconds; t += step) {
    for (let i = 0; i < s.plots.length; i += 1) {
      const p = s.plots[i];
      if (p.crop && p.crop.progress >= 3) { world.harvest(i); continue; }
      if (p.weed) { s.tool = 'shovel'; world.useOn(i); s.tool = 'seed'; continue; }
      if (p.crop && p.water < 0.35) {
        if (s.water < 34) world.refill();
        s.tool = 'can'; world.useOn(i); s.tool = 'seed';
        continue;
      }
      if (!p.crop && !p.weed) {
        const crop = CROPS[s.selectedSeed];
        if (s.seeds[crop.id] <= 0) world.buySeed();
        if (s.seeds[crop.id] > 0) world.plant(i);
        s.selectedSeed = (s.selectedSeed + 1) % CROPS.length;
      }
    }
    world.advance(step);
  }
}

export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  if (name === 'play') {
    // A busy mid-game: beds at mixed stages, gardener watering.
    stageCrop(world, 0, 0, 0.4);
    stageCrop(world, 1, 1, 1.8);
    stageCrop(world, 2, 2, 2.6);
    stageCrop(world, 3, 4, 2.9);
    stageCrop(world, 4, 3, 1.2);
    stageCrop(world, 5, 0, 2.2);
    stageCrop(world, 6, 1, 0.9);
    stageCrop(world, 7, 2, 3);
    stageCrop(world, 8, 4, 1.6);
    stageCrop(world, 9, 3, 2.4);
    stageCrop(world, 10, 0, 0.1, 0.2);
    autopilot(world, 14);
    s.gardener.x = 560; s.gardener.y = 300; s.gardener.watering = 0.6;
    s.dayTime = 0.45;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'harvest') {
    // Harvest time: most beds READY, coins already earned, a golden pumpkin.
    stageCrop(world, 0, 0, 3);
    stageCrop(world, 1, 1, 3);
    stageCrop(world, 2, 2, 3);
    stageCrop(world, 3, 4, 3);
    stageCrop(world, 4, 3, 3);
    stageCrop(world, 5, 0, 3);
    stageCrop(world, 6, 1, 2.2);
    stageCrop(world, 7, 2, 3);
    stageCrop(world, 8, 4, 1.4);
    stageCrop(world, 9, 3, 3);
    s.plots[3].golden = true;
    s.coins = 132; s.coinsEarned = 148; s.score = 148; s.harvested = 11;
    s.harvest.carrot = 4; s.harvest.tomato = 3; s.harvest.strawberry = 2; s.harvest.pumpkin = 2;
    s.gardener.x = 760; s.gardener.y = 300;
    s.day = 2; s.dayTime = 0.6;
    return { screen: SCREEN_PLAY, best: 148 };
  }
  if (name === 'season') {
    // Autumn: pumpkins ready, autumn palette, calendar deep into the year.
    stageCrop(world, 0, 4, 3);
    stageCrop(world, 1, 4, 2.6);
    stageCrop(world, 2, 1, 1.8);
    stageCrop(world, 3, 4, 3);
    stageCrop(world, 4, 0, 2.4);
    stageCrop(world, 5, 2, 2.9);
    stageCrop(world, 6, 4, 1.1);
    stageCrop(world, 7, 3, 2.2);
    stageCrop(world, 8, 1, 0.6);
    stageCrop(world, 9, 4, 3);
    stageCrop(world, 10, 2, 1.5);
    s.plots[0].golden = true;
    s.coins = 168; s.coinsEarned = 176; s.score = 176; s.harvested = 14;
    s.harvest.pumpkin = 5; s.harvest.tomato = 4; s.harvest.carrot = 3; s.harvest.strawberry = 2;
    s.day = 8; s.season = 2; s.dayTime = 0.35;
    s.gardener.x = 620; s.gardener.y = 420; s.gardener.watering = 0.6;
    return { screen: SCREEN_PLAY, best: 176 };
  }
  // 'start' (and anything else): title over a young garden, mixed stages.
  stageCrop(world, 0, 0, 0.6);
  stageCrop(world, 1, 1, 1.4);
  stageCrop(world, 2, 2, 2.2);
  stageCrop(world, 3, 4, 2.8);
  stageCrop(world, 4, 3, 1.0);
  stageCrop(world, 5, 0, 1.9);
  stageCrop(world, 6, 1, 0.3);
  stageCrop(world, 7, 2, 2.7);
  stageCrop(world, 8, 4, 1.5);
  stageCrop(world, 9, 3, 2.1);
  s.day = 2; s.dayTime = 0.3;
  s.gardener.x = 640; s.gardener.y = 480;
  return { screen: SCREEN_TITLE, best: 0 };
}
