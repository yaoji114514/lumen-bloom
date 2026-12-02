// Enemy spawning and per-kind steering: each kind moves and fires by its own readable rule.
import { ENEMY_KINDS, FIELD, WAVE, clamp } from './config.js';

export function spawnEnemy(kind, rng, player, wave) {
  const spec = ENEMY_KINDS[kind];
  let x = 0;
  let y = 0;
  for (let tries = 0; tries < 24; tries++) {
    const side = rng.int(0, 3);
    if (side === 0) { x = rng.range(30, FIELD.width - 30); y = 26; }
    else if (side === 1) { x = rng.range(30, FIELD.width - 30); y = FIELD.height - 26; }
    else if (side === 2) { x = 26; y = rng.range(30, FIELD.height - 30); }
    else { x = FIELD.width - 26; y = rng.range(30, FIELD.height - 30); }
    const dx = x - player.x;
    const dy = y - player.y;
    if (dx * dx + dy * dy >= WAVE.minSpawnDistance * WAVE.minSpawnDistance) break;
  }
  const speedScale = Math.min(WAVE.speedCap, 1 + WAVE.speedGrowth * (wave - 1));
  let hp = spec.hp;
  if ((kind === 'hexer' || kind === 'splitter') && wave >= 3) hp += Math.floor((wave - 1) / 3);
  return {
    kind,
    x, y,
    vx: 0, vy: 0,
    angle: rng.angle(),
    hp,
    maxHp: hp,
    radius: spec.radius,
    score: spec.score,
    speed: spec.speed * speedScale,
    age: 0,
    fireTimer: rng.range(0.7, 1.6),
    burstTimer: 2.4,
    weavePhase: rng.angle(),
    flash: 0,
    spawnIn: 0.45,
    orbitDir: rng.chance(0.5) ? 1 : -1,
  };
}

function turnToward(enemy, targetAngle, maxTurn) {
  let diff = targetAngle - enemy.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  enemy.angle += clamp(diff, -maxTurn, maxTurn);
}

export function seekShard(enemy, player, dt) {
  const target = Math.atan2(player.y - enemy.y, player.x - enemy.x);
  turnToward(enemy, target, 1.9 * dt);
  enemy.vx = Math.cos(enemy.angle) * enemy.speed;
  enemy.vy = Math.sin(enemy.angle) * enemy.speed;
  return false;
}

export function weaveDart(enemy, player, dt) {
  const target = Math.atan2(player.y - enemy.y, player.x - enemy.x);
  turnToward(enemy, target, 2.6 * dt);
  enemy.weavePhase += dt * 7.5;
  const sway = Math.sin(enemy.weavePhase) * 0.85;
  const heading = enemy.angle + sway * 0.55;
  enemy.vx = Math.cos(heading) * enemy.speed;
  enemy.vy = Math.sin(heading) * enemy.speed;
  return false;
}

export function strafeHexer(enemy, player, dt) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const want = 320;
  const radial = clamp((dist - want) / 130, -1, 1);
  const strafe = enemy.orbitDir;
  enemy.vx = (ux * radial - uy * strafe * 0.75) * enemy.speed;
  enemy.vy = (uy * radial + ux * strafe * 0.75) * enemy.speed;
  enemy.angle = Math.atan2(dy, dx);
  enemy.fireTimer -= dt;
  if (enemy.fireTimer <= 0) {
    enemy.fireTimer = 1.9;
    return true;
  }
  return false;
}

export function driftSplitter(enemy, player, dt) {
  const target = Math.atan2(player.y - enemy.y, player.x - enemy.x);
  turnToward(enemy, target, 1.1 * dt);
  enemy.vx = Math.cos(enemy.angle) * enemy.speed;
  enemy.vy = Math.sin(enemy.angle) * enemy.speed;
  return false;
}

export function orbitBulwark(enemy, player, dt) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const want = 260;
  const radial = clamp((dist - want) / 180, -1, 1);
  enemy.vx = (ux * radial - uy * enemy.orbitDir * 0.55) * enemy.speed;
  enemy.vy = (uy * radial + ux * enemy.orbitDir * 0.55) * enemy.speed;
  enemy.angle += dt * 0.7 * enemy.orbitDir;
  enemy.burstTimer -= dt;
  if (enemy.burstTimer <= 0) {
    enemy.burstTimer = 3;
    return true;
  }
  return false;
}

export function steerEnemy(enemy, player, dt) {
  enemy.age += dt;
  if (enemy.flash > 0) enemy.flash -= dt;
  if (enemy.spawnIn > 0) {
    enemy.spawnIn -= dt;
    return false;
  }
  let wantsFire = false;
  if (enemy.kind === 'shard' || enemy.kind === 'mini') wantsFire = seekShard(enemy, player, dt);
  else if (enemy.kind === 'dart') wantsFire = weaveDart(enemy, player, dt);
  else if (enemy.kind === 'hexer') wantsFire = strafeHexer(enemy, player, dt);
  else if (enemy.kind === 'splitter') wantsFire = driftSplitter(enemy, player, dt);
  else if (enemy.kind === 'bulwark') wantsFire = orbitBulwark(enemy, player, dt);
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  enemy.x = clamp(enemy.x, enemy.radius, FIELD.width - enemy.radius);
  enemy.y = clamp(enemy.y, enemy.radius, FIELD.height - enemy.radius);
  return wantsFire;
}

export function makeMini(parent, rng, wave) {
  const mini = spawnEnemy('mini', rng, parent, wave);
  mini.x = parent.x + rng.range(-14, 14);
  mini.y = parent.y + rng.range(-14, 14);
  mini.spawnIn = 0.12;
  mini.angle = rng.angle();
  return mini;
}
