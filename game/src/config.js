// Sunny Acres — tuning, crops and palette in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it.

export const FIELD = { width: 1280, height: 720 };

// Garden grid: 4 columns x 3 rows of beds.
export const GRID = { cols: 4, rows: 3, x: 268, y: 84, plotW: 238, plotH: 172, gapX: 10, gapY: 12 };
export const SIDEBAR = { x: 12, y: 76, w: 240, h: 584 };

export const DAY_SECONDS = 60;      // one in-game day lasts 60 real seconds
export const DAYS_PER_SEASON = 3;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const TOTAL_DAYS = 12;        // one full year
export const GOAL_COINS = 200;       // reach this by year's end to win

export const CAN_CAPACITY = 100;     // watering-can water
export const WATER_USE = 34;         // water spent per watering
export const WATER_DECAY = 0.022;    // plot water drains per second
export const WEED_EVERY = 22;        // seconds between weed spawns
export const APHID_EVERY = 30;       // seconds between aphid visits
export const GOLDEN_CHANCE = 0.06;   // planted crop is golden (2x value)

// Crops: stage seconds are per growth stage while the plot is watered.
// season: the season a crop loves (1.5x growth there, 0.6x in Winter for all).
export const CROPS = [
  { id: 'carrot',    name: 'Carrot',    key: '1', cost: 2,  value: 6,  stageSecs: 7,  season: 0, color: '#ff7f2a', leaf: '#3f9e3f', start: 3 },
  { id: 'tomato',    name: 'Tomato',    key: '2', cost: 4,  value: 12, stageSecs: 10, season: 1, color: '#e63946', leaf: '#2e7d32', start: 2 },
  { id: 'strawberry',name: 'Strawberry',key: '3', cost: 5,  value: 15, stageSecs: 11, season: 0, color: '#ff4d6d', leaf: '#43a047', start: 2 },
  { id: 'sunflower', name: 'Sunflower', key: '4', cost: 4,  value: 14, stageSecs: 12, season: 1, color: '#ffc93c', leaf: '#558b2f', start: 2 },
  { id: 'pumpkin',   name: 'Pumpkin',   key: '5', cost: 6,  value: 22, stageSecs: 15, season: 2, color: '#f4841f', leaf: '#33691e', start: 1 },
];

export const PALETTE = {
  skySpring: ['#8fd3ff', '#dff3ff'],
  skySummer: ['#5fb8ff', '#cfeeff'],
  skyAutumn: ['#ffb36b', '#ffe8c2'],
  skyWinter: ['#aebfd4', '#e8eef5'],
  grassSpring: '#7ec850', grassSummer: '#69b844', grassAutumn: '#a8a04a', grassWinter: '#c9d4c2',
  soil: '#6b4a2f', soilWet: '#4e3423', soilRow: '#7d5a38',
  panel: '#fff8e7', panelEdge: '#8d6e63', text: '#3e2723', muted: '#8d6e63',
  gold: '#ffb300', coin: '#ffca28',
  hud: '#fff3d6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'sunny-acres.best';
