// Screenshot staging: an autopilot plays the real simulation into each named scene.
import { FIELD, PLAYER, STEP } from './config.js';
import { idleFrame } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function nearestEnemy(world, skill) {
  const player = world.player;
  let best = null;
  let bestD2 = Infinity;
  let bestShooter = null;
  let bestShooterD2 = Infinity;
  for (const enemy of world.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const d2 = dx * dx + dy * dy;
    const shooter = enemy.kind === 'hexer' || enemy.kind === 'bulwark';
    if (shooter) {
      if (d2 < bestShooterD2) { bestShooterD2 = d2; bestShooter = enemy; }
    } else if (d2 < bestD2) { bestD2 = d2; best = enemy; }
  }
  if (skill === 'bold' && best) return { enemy: best, dist: Math.sqrt(bestD2) };
  if (bestShooter && (!best || bestShooterD2 < bestD2)) return { enemy: bestShooter, dist: Math.sqrt(bestShooterD2) };
  return best ? { enemy: best, dist: Math.sqrt(bestD2) } : null;
}

function orbThreat(world, maxT) {
  const player = world.player;
  let worst = null;
  for (const orb of world.orbs) {
    const dx = orb.x - player.x;
    const dy = orb.y - player.y;
    const v2 = orb.vx * orb.vx + orb.vy * orb.vy;
    if (v2 === 0) continue;
    let t = -(dx * orb.vx + dy * orb.vy) / v2;
    if (t < 0 || t > maxT) continue;
    const cx = dx + orb.vx * t;
    const cy = dy + orb.vy * t;
    const miss = Math.hypot(cx, cy);
    if (!worst || miss < worst.miss) worst = { orb, miss, t, cx, cy };
  }
  return worst;
}

export function autopilot(world, skill) {
  const player = world.player;
  const frame = idleFrame();
  if (!player.alive) return frame;
  const target = nearestEnemy(world, skill);
  if (target) {
    const lead = skill === 'good' ? (target.dist / PLAYER.boltSpeed) * 0.85 : 0;
    frame.aimX = target.enemy.x + target.enemy.vx * lead;
    frame.aimY = target.enemy.y + target.enemy.vy * lead;
    frame.firing = target.dist < 580;
  } else {
    frame.aimX = player.x + Math.cos(player.angle) * 200;
    frame.aimY = player.y + Math.sin(player.angle) * 200;
  }
  let moveX = 0;
  let moveY = 0;
  if (skill === 'weak') {
    if (target) {
      const dx = target.enemy.x - player.x;
      const dy = target.enemy.y - player.y;
      const dist = target.dist || 1;
      moveX = (dx / dist) * 0.4 + Math.sin(world.time * 0.7) * 0.25;
      moveY = (dy / dist) * 0.4 + Math.cos(world.time * 0.9) * 0.25;
    }
    const len = Math.hypot(moveX, moveY) || 1;
    frame.moveX = (moveX / len) * 0.55;
    frame.moveY = (moveY / len) * 0.55;
    return frame;
  }
  for (const enemy of world.enemies) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const range = skill === 'bold' ? 150 : enemy.kind === 'bulwark' ? 240 : 190;
    if (dist < range) {
      const weight = (1 - dist / range) * 2.2;
      moveX += (dx / dist) * weight;
      moveY += (dy / dist) * weight;
    }
  }
  const threat = orbThreat(world, skill === 'bold' ? 1.3 : 0.6);
  if (skill === 'bold' && threat && threat.miss < 170) {
    const ov = Math.hypot(threat.orb.vx, threat.orb.vy) || 1;
    const px = -threat.orb.vy / ov;
    const py = threat.orb.vx / ov;
    const signed = threat.cx * px + threat.cy * py;
    const side = signed >= 0 ? 1 : -1;
    const error = Math.abs(signed) - 27;
    const lateral = -side * Math.max(-2.6, Math.min(2.6, error / Math.max(0.25, threat.t) / 90));
    moveX += px * lateral;
    moveY += py * lateral;
    moveX += (threat.orb.vx / ov) * 0.35;
    moveY += (threat.orb.vy / ov) * 0.35;
    if (threat.miss < 15 && threat.t < 0.28 && player.dashCooldown <= 0) frame.dash = true;
  } else if (threat && threat.miss < 70) {
    const side = threat.cx * threat.orb.vy - threat.cy * threat.orb.vx > 0 ? 1 : -1;
    const ov = Math.hypot(threat.orb.vx, threat.orb.vy) || 1;
    moveX += (-threat.orb.vy / ov) * side * 1.7;
    moveY += (threat.orb.vx / ov) * side * 1.7;
    if (threat.miss < 26 && threat.t < 0.35 && player.dashCooldown <= 0) frame.dash = true;
  }
  if (target) {
    const dx = target.enemy.x - player.x;
    const dy = target.enemy.y - player.y;
    const dist = target.dist || 1;
    if (dist > 330) {
      moveX += (dx / dist) * 0.55;
      moveY += (dy / dist) * 0.55;
    } else if (dist >= 190) {
      const orbit = Math.sin(world.time * 0.45) > 0 ? 1 : -1;
      moveX += (-dy / dist) * 0.4 * orbit;
      moveY += (dx / dist) * 0.4 * orbit;
    }
  }
  const edge = 110;
  if (player.x < edge) moveX += (edge - player.x) / edge;
  if (player.x > FIELD.width - edge) moveX -= (player.x - (FIELD.width - edge)) / edge;
  if (player.y < edge) moveY += (edge - player.y) / edge;
  if (player.y > FIELD.height - edge) moveY -= (player.y - (FIELD.height - edge)) / edge;
  if (skill === 'bold') {
    moveX += ((FIELD.width / 2 - player.x) / FIELD.width) * 1.6;
    moveY += ((FIELD.height / 2 - player.y) / FIELD.height) * 1.6;
  }
  const len = Math.hypot(moveX, moveY);
  if (len > 0.05) {
    frame.moveX = moveX / len;
    frame.moveY = moveY / len;
  }
  const closeEnemies = world.enemies.filter((e) => Math.hypot(e.x - player.x, e.y - player.y) < 120).length;
  const pulseAt = skill === 'bold' ? 17 : 14;
  if (player.pulses > 0 && (world.orbs.length >= pulseAt || closeEnemies >= 3)) frame.pulse = true;
  return frame;
}

function coverReady(world) {
  const player = world.player;
  return world.wave >= 4 && world.wave <= 7
    && world.enemies.length >= 8
    && world.orbs.length >= 6
    && world.multiplier >= 2
    && world.particles.activeCount() > 18
    && player.lives >= 2
    && player.x > 300 && player.x < 980
    && player.y > 170 && player.y < 550;
}

function stageCover(world) {
  world.reset();
  let steps = 0;
  const cap = 60 * 420;
  while (steps < cap) {
    world.step(STEP, autopilot(world, 'bold'));
    steps++;
    if (world.over || world.wave > 7) {
      world.reset();
      continue;
    }
    if (coverReady(world)) {
      for (let i = 0; i < 3; i++) world.step(STEP, autopilot(world, 'bold'));
      return SCREEN_PLAY;
    }
  }
  world.reset();
  world.startWave(5);
  world.bannerTimer = 0;
  const kinds = ['bulwark', 'hexer', 'splitter', 'dart', 'shard', 'shard', 'dart', 'hexer'];
  for (const kind of kinds) world.spawnKind(kind);
  for (let i = 0; i < 110; i++) world.step(STEP, autopilot(world, 'bold'));
  if (world.enemies.length > 0) {
    const first = world.enemies[0];
    world.particles.burst(first.x, first.y, '#ff3fa4', 26, 320, world.rng);
    world.particles.ring(first.x, first.y, '#ff3fa4', 70);
  }
  for (let i = 0; i < 3; i++) world.step(STEP, autopilot(world, 'bold'));
  return SCREEN_PLAY;
}

function stageTitle(world) {
  world.startDemo();
  for (let i = 0; i < 60 * 4; i++) world.step(STEP, idleFrame());
  return SCREEN_TITLE;
}

function stageWave(world) {
  world.reset();
  let steps = 0;
  const cap = 60 * 150;
  while (steps < cap) {
    const frame = autopilot(world, 'good');
    if (world.wave >= 3 && world.bannerTimer > 0) frame.firing = false;
    world.step(STEP, frame);
    steps++;
    if (world.over) {
      world.reset();
      continue;
    }
    const inset = world.enemies.filter((e) => e.x > 80 && e.x < FIELD.width - 80 && e.y > 60 && e.y < FIELD.height - 60).length;
    if (world.wave >= 3 && world.bannerTimer > 0.35 && world.bannerTimer < 0.7 && inset >= 2) {
      const dashFrame = autopilot(world, 'good');
      dashFrame.dash = true;
      if (dashFrame.moveX === 0 && dashFrame.moveY === 0) dashFrame.moveX = 1;
      world.step(STEP, dashFrame);
      for (let i = 0; i < 7; i++) world.step(STEP, autopilot(world, 'good'));
      return SCREEN_PLAY;
    }
  }
  world.startWave(3);
  for (let i = 0; i < 20; i++) world.step(STEP, autopilot(world, 'good'));
  const dashFrame = autopilot(world, 'good');
  dashFrame.dash = true;
  dashFrame.moveX = 1;
  dashFrame.moveY = 0;
  world.step(STEP, dashFrame);
  for (let i = 0; i < 6; i++) world.step(STEP, autopilot(world, 'good'));
  return SCREEN_PLAY;
}

function stageGameOver(world) {
  world.reset();
  let steps = 0;
  const cap = 60 * 260;
  while (steps < cap && !world.over) {
    const built = world.wave >= 4 && world.score >= 5000;
    world.step(STEP, autopilot(world, built ? 'weak' : 'bold'));
    steps++;
    if (steps === 60 * 200 && world.player.alive) {
      world.spawnKind('bulwark');
      world.spawnKind('hexer');
      world.spawnKind('hexer');
    }
  }
  for (let i = 0; i < 75; i++) world.step(STEP, idleFrame());
  return SCREEN_OVER;
}

export function stageShot(name, world) {
  if (name === 'cover') return stageCover(world);
  if (name === 'title') return stageTitle(world);
  if (name === 'wave') return stageWave(world);
  if (name === 'gameover') return stageGameOver(world);
  world.reset();
  for (let i = 0; i < 60 * 6; i++) world.step(STEP, autopilot(world, 'good'));
  return SCREEN_PLAY;
}
