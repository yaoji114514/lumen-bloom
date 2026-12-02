// LUMEN BLOOM tuning tables: field size, player feel, enemy kinds, wave costs, palette.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'lumen-bloom-best';
export const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

export const PLAYER = {
  radius: 14,
  drawRadius: 20,
  speed: 318,
  accel: 2600,
  fireRate: 7,
  rapidRate: 12,
  boltSpeed: 900,
  boltRadius: 5,
  boltLife: 1.15,
  spread: 0.045,
  startLives: 3,
  maxLives: 5,
  startPulses: 2,
  maxPulses: 4,
  invulnTime: 1.6,
  dashTime: 0.18,
  dashBoost: 3.2,
  dashInvuln: 0.28,
  dashCooldown: 1.1,
  grazeRadius: 46,
  grazePerStep: 5,
  maxMultiplier: 9,
  comboTime: 4,
  closeKillRange: 130,
  gemMagnet: 140,
  rapidTime: 10,
};

export const ENEMY_KINDS = {
  shard: { hp: 1, speed: 118, score: 100, radius: 16, color: '#ff3fa4', rim: '#ffd7ef', cost: 1, unlockWave: 1 },
  dart: { hp: 1, speed: 205, score: 150, radius: 15, color: '#ff8a2a', rim: '#ffe3c4', cost: 2, unlockWave: 2 },
  hexer: { hp: 3, speed: 128, score: 300, radius: 21, color: '#1fd6c1', rim: '#d2fff7', cost: 3, unlockWave: 3 },
  splitter: { hp: 4, speed: 82, score: 250, radius: 24, color: '#9b5cff', rim: '#eadcff', cost: 4, unlockWave: 4 },
  mini: { hp: 1, speed: 238, score: 50, radius: 11, color: '#c79bff', rim: '#f3eaff', cost: 0, unlockWave: 4 },
  bulwark: { hp: 14, speed: 58, score: 1000, radius: 38, color: '#ff4658', rim: '#ffd9de', cost: 10, unlockWave: 4 },
};

export const WAVE = {
  baseBudget: 6,
  budgetPerWave: 3,
  spawnPulseGap: 1.15,
  spawnBatch: 3,
  minSpawnDistance: 160,
  intermission: 2.5,
  bannerTime: 1.7,
  speedGrowth: 0.03,
  speedCap: 1.45,
  orbBaseSpeed: 208,
  orbSpeedPerWave: 6,
  orbRadius: 8,
  orbLife: 7,
};

export const PALETTE = {
  backdrop: '#05070f',
  field: '#0b1026',
  grid: 'rgba(120,150,255,0.07)',
  ship: '#aef4ff',
  shipCore: '#ffffff',
  shipGlow: 'rgba(94,225,255,0.55)',
  bolt: '#d9fbff',
  boltGlow: 'rgba(110,230,255,0.8)',
  orb: '#ff4fd8',
  orbCore: '#ffffff',
  orbAlt: '#ffb02e',
  gem: '#ffd94d',
  heart: '#ff5d7a',
  pulse: '#7df2ff',
  rapid: '#b8ff5e',
  text: '#f2f7ff',
  dim: 'rgba(205,220,255,0.72)',
  panel: 'rgba(8,12,30,0.86)',
  panelEdge: 'rgba(140,190,255,0.45)',
  danger: 'rgba(255,40,60,0.5)',
};

export function fitField(viewWidth, viewHeight) {
  const scale = Math.min(viewWidth / FIELD.width, viewHeight / FIELD.height);
  return {
    scale,
    offsetX: (viewWidth - FIELD.width * scale) / 2,
    offsetY: (viewHeight - FIELD.height * scale) / 2,
  };
}

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}
