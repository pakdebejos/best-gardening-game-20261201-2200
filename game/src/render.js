// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window. Bright, high-contrast
// garden art: every required element (beds at several growth stages, the
// watering can in hand, seed + harvest inventories, the season calendar)
// is on screen at all times during play.
import { FIELD, FONT, CROPS, GRID, SIDEBAR, SEASONS, DAYS_PER_SEASON, TOTAL_DAYS, GOAL_COINS, PALETTE, CAN_CAPACITY } from './config.js';
import { plotRect, seasonOf, dayInSeason, STAGES } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) { return a + (b - a) * t; }

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let time = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }
  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }
  function circle(x, y, r) { context.beginPath(); context.arc(x, y, r, 0, Math.PI * 2); context.fill(); }
  function ellipse(x, y, rx, ry) { context.beginPath(); context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); context.fill(); }

  const SKIES = [PALETTE.skySpring, PALETTE.skySummer, PALETTE.skyAutumn, PALETTE.skyWinter];
  const GRASS = [PALETTE.grassSpring, PALETTE.grassSummer, PALETTE.grassAutumn, PALETTE.grassWinter];

  function drawSky(state) {
    const [top, bottom] = SKIES[state.season];
    const grad = context.createLinearGradient(0, 0, 0, 300);
    grad.addColorStop(0, top); grad.addColorStop(1, bottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, 300);
    // Sun arcs across the sky with the day.
    const sunX = lerp(90, 1190, state.dayTime);
    const sunY = 90 - Math.sin(state.dayTime * Math.PI) * 45;
    context.fillStyle = '#ffd54f';
    circle(sunX, sunY, 30);
    context.fillStyle = 'rgba(255, 213, 79, 0.25)';
    circle(sunX, sunY, 46);
    // Clouds drift slowly.
    context.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((time * 6 + i * 430) % 1500) - 110;
      const cy = 46 + i * 34;
      ellipse(cx, cy, 52, 16); ellipse(cx + 34, cy + 4, 38, 13); ellipse(cx - 34, cy + 5, 34, 12);
    }
    // Distant hills.
    context.fillStyle = GRASS[state.season];
    context.beginPath();
    context.moveTo(0, 300);
    context.quadraticCurveTo(320, 238, 640, 292);
    context.quadraticCurveTo(960, 240, 1280, 296);
    context.lineTo(1280, 340); context.lineTo(0, 340); context.closePath(); context.fill();
  }

  function drawGrass(state) {
    context.fillStyle = GRASS[state.season];
    context.fillRect(0, 300, FIELD.width, FIELD.height - 300);
    // Grass tufts.
    context.strokeStyle = 'rgba(0,0,0,0.12)';
    context.lineWidth = 2;
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 137) % 1280; const y = 330 + ((i * 89) % 330);
      context.beginPath(); context.moveTo(x, y); context.lineTo(x - 3, y - 8); context.moveTo(x + 4, y); context.lineTo(x + 7, y - 9); context.stroke();
    }
  }

  function drawCropPlant(crop, stage, cx, cy, s, t, golden) {
    const leaf = crop.leaf;
    context.fillStyle = leaf;
    if (crop.id === 'sunflower') {
      // Tall stem + big yellow disc.
      context.fillRect(cx - 2 * s, cy - 46 * s, 4 * s, 46 * s);
      const h = stage >= 3 ? 1 : 0.55 + stage * 0.15;
      const fy = cy - 46 * s * h;
      context.fillStyle = '#8d6e00';
      circle(cx, fy, 13 * s);
      context.fillStyle = crop.color;
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        ellipse(cx + Math.cos(a) * 15 * s, fy + Math.sin(a) * 15 * s, 7 * s, 4 * s);
      }
      context.fillStyle = '#5d4037';
      circle(cx, fy, 8 * s);
      return;
    }
    if (stage === 0) {
      // Sprout: two small leaves.
      ellipse(cx - 5 * s, cy - 6 * s, 6 * s, 3 * s);
      ellipse(cx + 5 * s, cy - 6 * s, 6 * s, 3 * s);
      context.fillStyle = '#66bb6a';
      circle(cx, cy - 10 * s, 2.5 * s);
      return;
    }
    if (stage === 1) {
      // Bushy young leaves.
      for (let i = -1; i <= 1; i += 1) ellipse(cx + i * 9 * s, cy - 8 * s, 8 * s, 5 * s);
      context.fillStyle = '#66bb6a';
      circle(cx, cy - 14 * s, 3 * s);
      return;
    }
    if (crop.id === 'carrot') {
      for (let i = -1; i <= 1; i += 1) {
        context.fillStyle = leaf;
        ellipse(cx + i * 10 * s, cy - 16 * s, 9 * s, 5 * s);
      }
      if (stage >= 2) {
        context.fillStyle = crop.color;
        context.beginPath();
        context.moveTo(cx - 7 * s, cy - 2 * s); context.lineTo(cx + 7 * s, cy - 2 * s); context.lineTo(cx, cy + 16 * s);
        context.closePath(); context.fill();
      }
      if (stage >= 3) { context.fillStyle = '#e65100'; circle(cx, cy + 4 * s, 3 * s); }
      return;
    }
    if (crop.id === 'pumpkin') {
      for (let i = -1; i <= 1; i += 1) { context.fillStyle = leaf; ellipse(cx + i * 14 * s, cy - 6 * s, 13 * s, 7 * s); }
      context.fillStyle = crop.color;
      ellipse(cx, cy + 2 * s, 20 * s, 14 * s);
      context.strokeStyle = '#bf5b00'; context.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) { context.beginPath(); context.ellipse(cx, cy + 2 * s, (10 + Math.abs(i) * 6) * s, 14 * s, 0, -1.2, 1.2); context.stroke(); }
      return;
    }
    // Tomato / strawberry: bush + round fruit.
    for (let i = -1; i <= 1; i += 1) { context.fillStyle = leaf; ellipse(cx + i * 11 * s, cy - 10 * s, 10 * s, 6 * s); }
    const fruit = crop.id === 'tomato' ? 3 : 4;
    context.fillStyle = crop.color;
    for (let i = 0; i < fruit; i += 1) {
      const fx = cx + (i - (fruit - 1) / 2) * 12 * s;
      const fy = cy - 2 * s + (i % 2) * 7 * s;
      circle(fx, fy, (stage >= 3 ? 6.5 : 4.5) * s);
      context.fillStyle = '#fff59d';
      circle(fx - 2 * s, fy - 2 * s, 1.6 * s);
      context.fillStyle = crop.color;
    }
    if (crop.id === 'strawberry' && stage >= 2) {
      context.fillStyle = '#ffffff';
      for (const [ox, oy] of [[-14, -16], [14, -16]]) { circle(cx + ox * s, cy + oy * s, 3 * s); }
    }
    if (golden && stage >= 2) {
      context.fillStyle = `rgba(255, 215, 0, ${0.5 + 0.4 * Math.sin(t * 5)})`;
      for (const [ox, oy] of [[-18, -20], [18, -18], [0, -26]]) {
        context.beginPath();
        context.moveTo(cx + ox * s, cy + (oy - 5) * s); context.lineTo(cx + (ox + 2) * s, cy + oy * s);
        context.lineTo(cx + ox * s, cy + (oy + 5) * s); context.lineTo(cx + (ox - 2) * s, cy + oy * s);
        context.closePath(); context.fill();
      }
    }
  }

  function drawPlot(plot, index, hoverIndex) {
    const r = plotRect(index);
    const wet = plot.water > 0.05;
    // Soil bed with rounded corners and furrows.
    context.fillStyle = '#8d6e63';
    roundRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12); context.fill();
    context.fillStyle = wet ? PALETTE.soilWet : PALETTE.soil;
    roundRect(r.x, r.y, r.w, r.h, 10); context.fill();
    context.strokeStyle = 'rgba(0,0,0,0.18)';
    context.lineWidth = 3;
    for (let i = 1; i <= 3; i += 1) {
      const y = r.y + (r.h / 4) * i;
      context.beginPath(); context.moveTo(r.x + 12, y); context.lineTo(r.x + r.w - 12, y); context.stroke();
    }
    if (wet) {
      context.fillStyle = 'rgba(79, 195, 247, 0.25)';
      roundRect(r.x + 6, r.y + r.h - 16, r.w - 12, 10, 5); context.fill();
    }
    if (plot.crop !== null) {
      const crop = CROPS[plot.crop.type];
      const stage = Math.floor(plot.crop.progress);
      const pulse = plot.crop.progress >= STAGES ? 1 + 0.06 * Math.sin(time * 4 + index) : 1;
      for (let i = 0; i < 3; i += 1) {
        const cx = r.x + r.w * (0.22 + i * 0.28);
        const cy = r.y + r.h * 0.62;
        drawCropPlant(crop, stage, cx, cy, pulse, time + index, plot.golden);
      }
      if (plot.crop.progress >= STAGES) {
        context.strokeStyle = `rgba(255, 213, 79, ${0.7 + 0.3 * Math.sin(time * 4)})`;
        context.lineWidth = 3;
        roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 10); context.stroke();
        text('READY!', r.x + r.w / 2, r.y + 22, 15, '#ffd54f', 'center', 'bold ');
      } else {
        const pct = Math.floor((plot.crop.progress / STAGES) * 100);
        text(`${crop.name} ${pct}%`, r.x + r.w / 2, r.y + 22, 13, 'rgba(255,255,255,0.85)', 'center');
      }
      if (plot.fertilized) text('✦ fed', r.x + r.w - 10, r.y + 22, 12, '#dcedc8', 'right');
    } else {
      text('empty bed', r.x + r.w / 2, r.y + r.h / 2, 15, 'rgba(255,255,255,0.45)', 'center');
      text('plant a seed!', r.x + r.w / 2, r.y + r.h / 2 + 20, 12, 'rgba(255,255,255,0.35)', 'center');
    }
    if (plot.weed) {
      context.fillStyle = '#33691e';
      for (const [ox, oy] of [[-40, 30], [30, 40], [0, -30], [55, -20]]) {
        const wx = r.x + r.w / 2 + ox; const wy = r.y + r.h / 2 + oy;
        ellipse(wx, wy - 8, 10, 5); ellipse(wx - 7, wy - 4, 7, 4); ellipse(wx + 7, wy - 4, 7, 4);
      }
      text('WEEDS! shovel them (C)', r.x + r.w / 2, r.y + 22, 13, '#ffccbc', 'center', 'bold ');
    }
    if (plot.aphid) {
      context.fillStyle = '#6a1b9a';
      for (const [ox, oy] of [[-30, -10], [25, 15], [0, 25]]) circle(r.x + r.w / 2 + ox, r.y + r.h / 2 + oy, 6);
      text('APHIDS! click to shoo', r.x + r.w / 2, r.y + 22, 13, '#e1bee7', 'center', 'bold ');
    }
    if (hoverIndex === index) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 3;
      roundRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12); context.stroke();
    }
  }

  function drawGardener(state) {
    const g = state.gardener;
    const bob = Math.sin(time * 6) * (g.tx !== null ? 2 : 0);
    const x = g.x; const y = g.y + bob;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.2)';
    ellipse(x, y + 26, 22, 7);
    // Body: green overalls, red shirt.
    context.fillStyle = '#e53935';
    roundRect(x - 13, y - 8, 26, 24, 8); context.fill();
    context.fillStyle = '#2e7d32';
    roundRect(x - 11, y + 6, 22, 18, 5); context.fill();
    // Head + straw hat.
    context.fillStyle = '#ffcc9e';
    circle(x, y - 16, 11);
    context.fillStyle = '#fdd835';
    ellipse(x, y - 22, 20, 6);
    context.fillStyle = '#f9a825';
    roundRect(x - 9, y - 32, 18, 10, 4); context.fill();
    // Watering can in hand (always visible), tilted while watering.
    const canX = x + 20 * g.facing;
    const tilt = g.watering > 0 ? -0.5 : 0.15;
    context.save();
    context.translate(canX, y + 2);
    context.rotate(tilt);
    context.fillStyle = '#78909c';
    roundRect(-12, -8, 22, 16, 4); context.fill();
    context.fillStyle = '#90a4ae';
    context.fillRect(8, -4, 16, 5); // spout
    context.strokeStyle = '#546e7a'; context.lineWidth = 3;
    context.beginPath(); context.arc(-14, 0, 8, Math.PI * 0.6, Math.PI * 1.5); context.stroke();
    context.restore();
    if (g.watering > 0) {
      context.fillStyle = 'rgba(79, 195, 247, 0.9)';
      for (let i = 0; i < 5; i += 1) {
        const dx = canX + 26 * g.facing + (i - 2) * 5;
        const dy = y + 14 + ((time * 90 + i * 17) % 34);
        circle(dx, dy, 2.5);
      }
    }
  }

  function drawBees(state) {
    context.fillStyle = '#ffca28';
    for (const b of state.bees) {
      circle(b.x, b.y, 4);
      context.strokeStyle = 'rgba(255,255,255,0.8)'; context.lineWidth = 2;
      const w = Math.sin(time * 30 + b.t) * 5;
      context.beginPath(); context.moveTo(b.x - 3, b.y - 3); context.lineTo(b.x - 3 + w, b.y - 9); context.stroke();
      context.beginPath(); context.moveTo(b.x + 3, b.y - 3); context.lineTo(b.x + 3 - w, b.y - 9); context.stroke();
    }
  }

  function drawHud(state) {
    // Top bar.
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, 64);
    context.fillStyle = '#d7ccc8';
    context.fillRect(0, 64, FIELD.width, 3);
    // Coins + score (left).
    context.fillStyle = PALETTE.coin;
    circle(34, 32, 15);
    text('¢', 34, 38, 20, '#8d6e00', 'center', 'bold ');
    text(`${state.coins}`, 56, 40, 26, PALETTE.text, 'left', 'bold ');
    text(`Score ${state.score}`, 150, 40, 20, PALETTE.muted, 'left');
    // Season calendar (center): 12 day boxes in 4 season groups, labels above.
    const calX = 380; const calY = 10; const box = 28; const gap = 3;
    const seasonColors = ['#aed581', '#fff176', '#ffb74d', '#90caf9'];
    for (let s = 0; s < 4; s += 1) {
      const x = calX + s * DAYS_PER_SEASON * (box + gap);
      text(SEASONS[s], x, calY + 10, 11, s === state.season ? '#e65100' : PALETTE.muted, 'left', 'bold ');
    }
    for (let d = 1; d <= TOTAL_DAYS; d += 1) {
      const s = seasonOf(d);
      const x = calX + (d - 1) * (box + gap);
      const y = calY + 14;
      context.fillStyle = d === state.day ? '#ff8f00' : seasonColors[s];
      roundRect(x, y, box, box, 6); context.fill();
      text(`${d}`, x + box / 2, y + 21, 15, d === state.day ? '#ffffff' : '#4e342e', 'center', 'bold ');
      if (d < state.day) { context.strokeStyle = '#4e342e'; context.lineWidth = 2; context.beginPath(); context.moveTo(x + 6, y + 15); context.lineTo(x + 14, y + 23); context.lineTo(x + 24, y + 8); context.stroke(); }
    }
    // Day + season + goal (right).
    text(`Day ${state.day} / ${TOTAL_DAYS}`, 1000, 26, 19, PALETTE.text, 'left', 'bold ');
    text(`${SEASONS[state.season]} · day ${dayInSeason(state.day)} of ${DAYS_PER_SEASON}`, 1000, 46, 13, PALETTE.muted, 'left');
    text(`Goal ${state.coinsEarned}/${GOAL_COINS} coins`, 1268, 26, 13, PALETTE.muted, 'right');
    const goalPct = Math.min(1, state.coinsEarned / GOAL_COINS);
    context.fillStyle = '#e0d6c3';
    roundRect(1000, 54, 268, 7, 3); context.fill();
    context.fillStyle = '#ffb300';
    if (goalPct > 0) { roundRect(1000, 54, 268 * goalPct, 7, 3); context.fill(); }
  }

  function drawSidebar(state) {
    const { x, y, w } = SIDEBAR;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, 300, 12); context.fill();
    context.strokeStyle = PALETTE.panelEdge; context.lineWidth = 2;
    roundRect(x, y, w, 300, 12); context.stroke();
    text('🌱 SEEDS  (keys 1-5, B buys)', x + 12, y + 26, 15, PALETTE.text, 'left', 'bold ');
    CROPS.forEach((crop, i) => {
      const rowY = y + 40 + i * 46;
      const selected = state.selectedSeed === i && state.tool === 'seed';
      if (selected) { context.fillStyle = '#fff3c4'; roundRect(x + 6, rowY - 4, w - 12, 40, 8); context.fill(); }
      context.fillStyle = crop.color;
      circle(x + 24, rowY + 14, 10);
      context.fillStyle = crop.leaf;
      ellipse(x + 24, rowY + 2, 7, 3);
      text(`${crop.key}  ${crop.name}`, x + 42, rowY + 18, 16, PALETTE.text, 'left', selected ? 'bold ' : '');
      text(`${state.seeds[crop.id]}×`, x + w - 52, rowY + 18, 16, state.seeds[crop.id] > 0 ? PALETTE.text : '#c62828', 'right', 'bold ');
      text(`¢${crop.cost} · sells ¢${crop.value}`, x + 42, rowY + 34, 11, PALETTE.muted, 'left');
    });
    // Tools panel.
    const ty = y + 312;
    context.fillStyle = PALETTE.panel;
    roundRect(x, ty, w, 272, 12); context.fill();
    context.strokeStyle = PALETTE.panelEdge; context.lineWidth = 2;
    roundRect(x, ty, w, 272, 12); context.stroke();
    text('🛠 TOOLS', x + 12, ty + 26, 15, PALETTE.text, 'left', 'bold ');
    // Watering can + meter.
    const canSel = state.tool === 'can';
    if (canSel) { context.fillStyle = '#fff3c4'; roundRect(x + 6, ty + 36, w - 12, 52, 8); context.fill(); }
    text('Z  Watering can', x + 12, ty + 56, 16, PALETTE.text, 'left', canSel ? 'bold ' : '');
    context.fillStyle = '#e0d6c3';
    roundRect(x + 12, ty + 64, w - 24, 14, 7); context.fill();
    context.fillStyle = '#4fc3f7';
    roundRect(x + 12, ty + 64, (w - 24) * (state.water / CAN_CAPACITY), 14, 7); context.fill();
    text(`water ${Math.round(state.water)}/${CAN_CAPACITY} — click the can to refill`, x + 12, ty + 100, 11, PALETTE.muted, 'left');
    text('X  Fertilizer', x + 12, ty + 132, 16, PALETTE.text, 'left', state.tool === 'fertilizer' ? 'bold ' : '');
    text(`×${state.fertilizer} (growth ×1.6)`, x + 128, ty + 132, 13, PALETTE.muted, 'left');
    text('C  Shovel', x + 12, ty + 164, 16, PALETTE.text, 'left', state.tool === 'shovel' ? 'bold ' : '');
    text('clears weeds', x + 128, ty + 164, 13, PALETTE.muted, 'left');
    text('How to play', x + 12, ty + 200, 13, PALETTE.text, 'left', 'bold ');
    text('Click a bed to use the', x + 12, ty + 220, 12, PALETTE.muted, 'left');
    text('selected seed or tool.', x + 12, ty + 236, 12, PALETTE.muted, 'left');
    text('Watered crops grow;', x + 12, ty + 252, 12, PALETTE.muted, 'left');
    text('harvest when READY!', x + 12, ty + 268, 12, PALETTE.muted, 'left');
  }

  function drawBottomBar(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 672, FIELD.width, 48);
    context.fillStyle = '#d7ccc8';
    context.fillRect(0, 672, FIELD.width, 2);
    text('HARVEST:', 16, 702, 15, PALETTE.text, 'left', 'bold ');
    let hx = 110;
    for (const crop of CROPS) {
      context.fillStyle = crop.color;
      circle(hx, 696, 8);
      text(`${crop.name} ${state.harvest[crop.id]}`, hx + 12, 702, 15, PALETTE.text, 'left');
      hx += 118;
    }
    text(`Total harvested: ${state.harvested}   ·   WASD/arrows move · click a bed to act · P pause · M mute`, 700, 702, 13, PALETTE.muted, 'left');
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life);
      context.fillStyle = p.color;
      circle(p.x, p.y, p.size);
    }
    context.globalAlpha = 1;
    for (const f of state.floats) {
      context.globalAlpha = Math.min(1, f.life);
      // Dark outline keeps the text readable over soil, sky or HUD.
      context.font = `bold 16px ${FONT}`;
      context.textAlign = 'center';
      context.strokeStyle = 'rgba(40, 25, 10, 0.85)';
      context.lineWidth = 4;
      context.strokeText(f.text, f.x, f.y);
      context.fillStyle = f.color;
      context.fillText(f.text, f.x, f.y);
    }
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(40, 30, 10, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 16); context.fill();
    context.strokeStyle = accent; context.lineWidth = 4;
    roundRect(x, y, width, height, 16); context.stroke();
    text(title, FIELD.width / 2, y + 64, 44, PALETTE.text, 'center', 'bold ');
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 108 + i * 30, 19, PALETTE.muted, 'center'));
    text(prompt, FIELD.width / 2, y + height - 30, 20, '#e65100', 'center', 'bold ');
  }

  function draw(state, screen, best, hoverIndex) {
    time += 1 / 60;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#7ec850';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawGrass(state);
    for (let i = 0; i < state.plots.length; i += 1) drawPlot(state.plots[i], i, screen === SCREEN_PLAY ? hoverIndex : -1);
    drawGardener(state);
    drawBees(state);
    drawHud(state);
    drawSidebar(state);
    drawBottomBar(state);
    drawParticles(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('☀️ Sunny Acres', [
        'Plant seeds, water the beds, harvest the crops.',
        'Four seasons, five crops — earn 200 coins by year\'s end!',
        `Best score: ${best}`,
      ], 'Press Space or click to start', '#ffb300');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden waits for you.'], 'Press P to resume', '#8d6e63');
    } else if (screen === SCREEN_OVER) {
      const win = state.won;
      drawPanel(win ? '🌻 Bountiful Harvest!' : '🌱 Season\'s End', [
        `Coins earned: ${state.coinsEarned}  (goal ${GOAL_COINS})`,
        `Crops harvested: ${state.harvested}`,
        `Final score: ${state.score}`,
      ], win ? 'You win! Press Space to play again' : 'Press Space to try again', win ? '#ffb300' : '#8d6e63');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
