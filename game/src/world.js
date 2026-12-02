// Simulation core: player, bolts, orbs, graze scoring, wave director, pickups, pulse.
import { ENEMY_KINDS, FIELD, PLAYER, WAVE, clamp, distSq } from './config.js';
import { makeMini, spawnEnemy, steerEnemy } from './enemies.js';
import { createParticles } from './particles.js';

export const EVENT_SHOOT = 1;
export const EVENT_EXPLOSION = 2;
export const EVENT_GRAZE = 4;
export const EVENT_PICKUP = 8;
export const EVENT_HIT = 16;
export const EVENT_PULSE = 32;
export const EVENT_WAVE_START = 64;
export const EVENT_OVER = 128;
export const EVENT_DASH = 256;
export const EVENT_BIG_EXPLOSION = 512;

const SPAWN_WEIGHTS = { shard: 5, dart: 3, hexer: 2.4, splitter: 1.9, bulwark: 1.1 };

export function createWorld(rng) {
  const particles = createParticles();
  const world = {
    rng,
    particles,
    time: 0,
    demo: false,
    over: false,
    overAge: 0,
    player: null,
    enemies: [],
    bolts: [],
    orbs: [],
    gems: [],
    pickups: [],
    score: 0,
    multiplier: 1,
    comboTimer: 0,
    grazeBank: 0,
    totalGrazes: 0,
    kills: 0,
    bestMultiplier: 1,
    wave: 0,
    budgetLeft: 0,
    bulwarksSpawned: 0,
    spawnTimer: 0,
    intermissionTimer: 0,
    bannerTimer: 0,
    bannerWave: 0,
    shake: 0,
    hurtFlash: 0,
    freezeTimer: 0,
    deathTimer: 0,
    demoTimer: 0,
  };

  function freshPlayer() {
    return {
      x: FIELD.width / 2,
      y: FIELD.height / 2 + 60,
      vx: 0, vy: 0,
      angle: -Math.PI / 2,
      lives: PLAYER.startLives,
      pulses: PLAYER.startPulses,
      invuln: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashX: 0, dashY: -1,
      fireTimer: 0,
      rapidTimer: 0,
      alive: true,
      ghostTimer: 0,
    };
  }

  function addShake(amount) {
    world.shake = Math.min(16, world.shake + amount);
  }

  function addScore(points, x, y, showText) {
    world.score += points;
    if (showText) particles.floatText(x, y, `+${points}`, '#ffe98a');
  }

  function feedCombo() {
    world.comboTimer = PLAYER.comboTime;
  }

  function startWave(wave) {
    world.wave = wave;
    world.budgetLeft = WAVE.baseBudget + WAVE.budgetPerWave * wave;
    world.bulwarksSpawned = 0;
    world.spawnTimer = 0.35;
    world.intermissionTimer = 0;
    world.bannerTimer = WAVE.bannerTime;
    world.bannerWave = wave;
  }

  function bulwarkCap() {
    return world.wave >= 4 ? 1 + Math.floor(world.wave / 3) : 0;
  }

  function pickSpawnKind() {
    const options = [];
    let total = 0;
    for (const kind of Object.keys(SPAWN_WEIGHTS)) {
      const spec = ENEMY_KINDS[kind];
      if (spec.unlockWave > world.wave) continue;
      if (spec.cost > world.budgetLeft) continue;
      if (kind === 'bulwark' && world.bulwarksSpawned >= bulwarkCap()) continue;
      options.push(kind);
      total += SPAWN_WEIGHTS[kind];
    }
    if (options.length === 0) return null;
    if (world.wave === 4 && world.bulwarksSpawned === 0 && world.budgetLeft <= 12 && world.budgetLeft >= 10) return 'bulwark';
    let roll = rng.next() * total;
    for (const kind of options) {
      roll -= SPAWN_WEIGHTS[kind];
      if (roll <= 0) return kind;
    }
    return options[options.length - 1];
  }

  function spawnKind(kind) {
    const enemy = spawnEnemy(kind, rng, world.player, world.wave);
    world.enemies.push(enemy);
    particles.ring(enemy.x, enemy.y, ENEMY_KINDS[kind].color, 30);
    return enemy;
  }

  function runDirector(dt) {
    if (world.intermissionTimer > 0) {
      world.intermissionTimer -= dt;
      if (world.intermissionTimer <= 0) {
        startWave(world.wave + 1);
        return EVENT_WAVE_START;
      }
      return 0;
    }
    if (world.budgetLeft > 0) {
      world.spawnTimer -= dt;
      if (world.spawnTimer <= 0 && world.enemies.length < 15) {
        world.spawnTimer = WAVE.spawnPulseGap;
        for (let i = 0; i < WAVE.spawnBatch && world.budgetLeft > 0; i++) {
          const kind = pickSpawnKind();
          if (!kind) break;
          world.budgetLeft -= ENEMY_KINDS[kind].cost;
          if (kind === 'bulwark') world.bulwarksSpawned++;
          spawnKind(kind);
        }
      }
    } else if (world.enemies.length === 0 && world.player.alive) {
      world.intermissionTimer = WAVE.intermission;
    }
    return 0;
  }

  function dropPickup(kind, x, y) {
    world.pickups.push({ kind, x, y, age: 0 });
  }

  function dropGems(x, y, count) {
    for (let i = 0; i < count; i++) {
      const a = rng.angle();
      const v = rng.range(40, 150);
      world.gems.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0 });
    }
  }

  function killEnemy(enemy, events) {
    const spec = ENEMY_KINDS[enemy.kind];
    world.kills++;
    feedCombo();
    const near = distSq(enemy.x, enemy.y, world.player.x, world.player.y) <= PLAYER.closeKillRange * PLAYER.closeKillRange;
    const points = spec.score * (near ? 2 : 1) * world.multiplier;
    addScore(points, enemy.x, enemy.y - 14, true);
    particles.burst(enemy.x, enemy.y, spec.color, enemy.kind === 'bulwark' ? 46 : 18, enemy.kind === 'bulwark' ? 380 : 260, rng);
    particles.burst(enemy.x, enemy.y, spec.rim, 8, 180, rng);
    particles.ring(enemy.x, enemy.y, spec.color, enemy.kind === 'bulwark' ? 110 : 52);
    addShake(enemy.kind === 'bulwark' ? 7 : 2.2);
    if (enemy.kind === 'bulwark') {
      world.freezeTimer = Math.max(world.freezeTimer, 0.03);
      dropGems(enemy.x, enemy.y, 5);
      dropPickup(rng.chance(0.5) ? 'heart' : 'pulse', enemy.x, enemy.y);
      return events | EVENT_BIG_EXPLOSION;
    }
    if (enemy.kind === 'splitter') {
      dropGems(enemy.x, enemy.y, 2);
      for (let i = 0; i < 3; i++) world.enemies.push(makeMini(enemy, rng, world.wave));
    }
    if (enemy.kind === 'hexer' && rng.chance(0.25)) dropPickup('pulse', enemy.x, enemy.y);
    if (enemy.kind === 'dart' && rng.chance(0.1)) dropPickup('rapid', enemy.x, enemy.y);
    if (enemy.kind === 'shard' && rng.chance(0.04)) dropPickup('rapid', enemy.x, enemy.y);
    return events | EVENT_EXPLOSION;
  }

  function damageEnemy(enemy, amount, events) {
    enemy.hp -= amount;
    enemy.flash = 0.09;
    if (enemy.hp <= 0) return killEnemy(enemy, events);
    return events;
  }

  function firePulse(events) {
    const player = world.player;
    player.pulses--;
    for (const orb of world.orbs) {
      world.gems.push({ x: orb.x, y: orb.y, vx: orb.vx * 0.25, vy: orb.vy * 0.25, age: 0 });
    }
    world.orbs.length = 0;
    particles.ring(player.x, player.y, '#7df2ff', 340);
    particles.burst(player.x, player.y, '#aef4ff', 30, 420, rng);
    addShake(8);
    const survivors = [];
    for (const enemy of world.enemies) {
      events = damageEnemy(enemy, 2, events);
      if (enemy.hp > 0) survivors.push(enemy);
    }
    world.enemies = survivors;
    return events | EVENT_PULSE;
  }

  function playerHit(fromX, fromY, events) {
    const player = world.player;
    player.lives--;
    player.invuln = PLAYER.invulnTime;
    world.hurtFlash = 0.4;
    world.freezeTimer = Math.max(world.freezeTimer, 0.03);
    addShake(9);
    const dx = player.x - fromX;
    const dy = player.y - fromY;
    const len = Math.hypot(dx, dy) || 1;
    player.vx += (dx / len) * 260;
    player.vy += (dy / len) * 260;
    particles.burst(player.x, player.y, '#ff5d7a', 22, 320, rng);
    if (player.lives <= 0) {
      player.alive = false;
      world.deathTimer = 0.8;
      particles.burst(player.x, player.y, '#aef4ff', 60, 460, rng);
      particles.burst(player.x, player.y, '#ffffff', 24, 300, rng);
      particles.ring(player.x, player.y, '#aef4ff', 150);
      addShake(13);
    }
    return events | EVENT_HIT;
  }

  function updatePlayer(dt, frame, events) {
    const player = world.player;
    if (!player.alive) return events;
    player.angle = Math.atan2(frame.aimY - player.y, frame.aimX - player.x);
    if (player.invuln > 0) player.invuln -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.rapidTimer > 0) player.rapidTimer -= dt;
    if (frame.dash && player.dashCooldown <= 0 && player.dashTimer <= 0) {
      player.dashTimer = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      if (frame.moveX !== 0 || frame.moveY !== 0) {
        player.dashX = frame.moveX;
        player.dashY = frame.moveY;
      } else {
        player.dashX = Math.cos(player.angle);
        player.dashY = Math.sin(player.angle);
      }
      player.invuln = Math.max(player.invuln, PLAYER.dashInvuln);
      events |= EVENT_DASH;
    }
    const dashing = player.dashTimer > 0;
    if (dashing) {
      player.dashTimer -= dt;
      player.vx = player.dashX * PLAYER.speed * PLAYER.dashBoost;
      player.vy = player.dashY * PLAYER.speed * PLAYER.dashBoost;
      player.ghostTimer -= dt;
      if (player.ghostTimer <= 0) {
        player.ghostTimer = 0.02;
        particles.ghost(player.x, player.y, player.angle);
      }
    } else {
      const wantX = frame.moveX * PLAYER.speed;
      const wantY = frame.moveY * PLAYER.speed;
      const blend = Math.min(1, dt * 11);
      player.vx += (wantX - player.vx) * blend;
      player.vy += (wantY - player.vy) * blend;
    }
    player.x = clamp(player.x + player.vx * dt, PLAYER.drawRadius, FIELD.width - PLAYER.drawRadius);
    player.y = clamp(player.y + player.vy * dt, PLAYER.drawRadius, FIELD.height - PLAYER.drawRadius);
    if (frame.pulse && player.pulses > 0) events = firePulse(events);
    player.fireTimer -= dt;
    if (frame.firing && player.fireTimer <= 0) {
      const rate = player.rapidTimer > 0 ? PLAYER.rapidRate : PLAYER.fireRate;
      player.fireTimer = 1 / rate;
      const spread = rng.range(-PLAYER.spread, PLAYER.spread);
      const a = player.angle + spread;
      world.bolts.push({
        x: player.x + Math.cos(player.angle) * 20,
        y: player.y + Math.sin(player.angle) * 20,
        vx: Math.cos(a) * PLAYER.boltSpeed + player.vx * 0.25,
        vy: Math.sin(a) * PLAYER.boltSpeed + player.vy * 0.25,
        life: PLAYER.boltLife,
        angle: a,
      });
      particles.sparkle(player.x + Math.cos(player.angle) * 24, player.y + Math.sin(player.angle) * 24, '#d9fbff', rng);
      events |= EVENT_SHOOT;
    }
    if (rng.chance(0.7)) {
      particles.burst(
        player.x - Math.cos(player.angle) * 16,
        player.y - Math.sin(player.angle) * 16,
        '#3fb9ff', 1, 60, rng,
      );
    }
    return events;
  }

  function updateBolts(dt, events) {
    const kept = [];
    for (const bolt of world.bolts) {
      bolt.life -= dt;
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      if (bolt.life <= 0 || bolt.x < -20 || bolt.x > FIELD.width + 20 || bolt.y < -20 || bolt.y > FIELD.height + 20) continue;
      let spent = false;
      for (const enemy of world.enemies) {
        if (enemy.hp <= 0 || enemy.spawnIn > 0.25) continue;
        const reach = PLAYER.boltRadius + enemy.radius;
        if (distSq(bolt.x, bolt.y, enemy.x, enemy.y) <= reach * reach) {
          enemy.x += bolt.vx * 0.012;
          enemy.y += bolt.vy * 0.012;
          events = damageEnemy(enemy, 1, events);
          particles.sparkle(bolt.x, bolt.y, ENEMY_KINDS[enemy.kind].rim, rng);
          spent = true;
          break;
        }
      }
      if (!spent) kept.push(bolt);
    }
    world.bolts = kept;
    world.enemies = world.enemies.filter((enemy) => enemy.hp > 0);
    return events;
  }

  function spawnOrb(x, y, angle, speed, alt) {
    world.orbs.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: WAVE.orbLife,
      grazed: false,
      alt: Boolean(alt),
    });
  }

  function updateEnemies(dt) {
    const player = world.player;
    const orbSpeed = WAVE.orbBaseSpeed + WAVE.orbSpeedPerWave * world.wave;
    for (const enemy of world.enemies) {
      const wantsFire = steerEnemy(enemy, player, dt);
      if (!wantsFire || world.demo) continue;
      if (enemy.kind === 'hexer') {
        const aimed = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        spawnOrb(enemy.x, enemy.y, aimed - 0.15, orbSpeed, false);
        spawnOrb(enemy.x, enemy.y, aimed + 0.15, orbSpeed, false);
      } else if (enemy.kind === 'bulwark') {
        const base = rng.angle();
        for (let i = 0; i < 14; i++) spawnOrb(enemy.x, enemy.y, base + (i / 14) * Math.PI * 2, orbSpeed * 0.82, true);
      }
    }
  }

  function registerGraze(orb, player) {
    orb.grazed = true;
    world.totalGrazes++;
    world.grazeBank++;
    feedCombo();
    particles.sparkle(orb.x, orb.y, '#ffe98a', rng);
    if (world.grazeBank >= PLAYER.grazePerStep) {
      world.grazeBank -= PLAYER.grazePerStep;
      if (world.multiplier < PLAYER.maxMultiplier) {
        world.multiplier++;
        world.bestMultiplier = Math.max(world.bestMultiplier, world.multiplier);
        particles.floatText(player.x, player.y - 30, `x${world.multiplier}`, '#7df2ff');
      }
    }
    return EVENT_GRAZE;
  }

  function updateOrbs(dt, events) {
    const player = world.player;
    const kept = [];
    for (const orb of world.orbs) {
      orb.life -= dt;
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      if (orb.life <= 0 || orb.x < -24 || orb.x > FIELD.width + 24 || orb.y < -24 || orb.y > FIELD.height + 24) continue;
      if (player.alive && !world.demo) {
        const d2 = distSq(orb.x, orb.y, player.x, player.y);
        const hitReach = PLAYER.radius + WAVE.orbRadius;
        const grazeReach = PLAYER.grazeRadius + WAVE.orbRadius;
        if (d2 <= hitReach * hitReach) {
          if (player.invuln <= 0) {
            events = playerHit(orb.x, orb.y, events);
            continue;
          }
          if (!orb.grazed) events |= registerGraze(orb, player);
        } else if (!orb.grazed && d2 <= grazeReach * grazeReach) {
          events |= registerGraze(orb, player);
        }
      }
      kept.push(orb);
    }
    world.orbs = kept;
    return events;
  }

  function updateCollisions(events) {
    const player = world.player;
    if (!player.alive || world.demo || player.invuln > 0) return events;
    for (const enemy of world.enemies) {
      if (enemy.hp <= 0 || enemy.spawnIn > 0) continue;
      const reach = PLAYER.radius + enemy.radius * 0.82;
      if (distSq(enemy.x, enemy.y, player.x, player.y) <= reach * reach) {
        enemy.hp = 0;
        particles.burst(enemy.x, enemy.y, ENEMY_KINDS[enemy.kind].color, 16, 260, rng);
        events = playerHit(enemy.x, enemy.y, events);
        events |= EVENT_EXPLOSION;
        break;
      }
    }
    world.enemies = world.enemies.filter((enemy) => enemy.hp > 0);
    return events;
  }

  function updateGems(dt, events) {
    const player = world.player;
    const vacuum = world.intermissionTimer > 0;
    const kept = [];
    for (const gem of world.gems) {
      gem.age += dt;
      if (gem.age > 12) continue;
      const dx = player.x - gem.x;
      const dy = player.y - gem.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (player.alive && (vacuum || dist < PLAYER.gemMagnet)) {
        const pull = vacuum ? 1500 : 900;
        gem.vx += (dx / dist) * pull * dt;
        gem.vy += (dy / dist) * pull * dt;
      } else {
        gem.vx *= 0.94;
        gem.vy *= 0.94;
      }
      gem.x += gem.vx * dt;
      gem.y += gem.vy * dt;
      if (player.alive && dist < 28) {
        addScore(10 * world.multiplier, gem.x, gem.y, false);
        particles.sparkle(gem.x, gem.y, '#ffd94d', rng);
        events |= EVENT_PICKUP;
        continue;
      }
      kept.push(gem);
    }
    world.gems = kept;
    return events;
  }

  function updatePickups(dt, events) {
    const player = world.player;
    const kept = [];
    for (const pickup of world.pickups) {
      pickup.age += dt;
      if (pickup.age > 8) continue;
      if (player.alive && distSq(pickup.x, pickup.y, player.x, player.y) <= 32 * 32) {
        if (pickup.kind === 'heart') {
          player.lives = Math.min(PLAYER.maxLives, player.lives + 1);
          particles.floatText(pickup.x, pickup.y - 16, '+1 HULL', '#ff8fa5');
        } else if (pickup.kind === 'pulse') {
          player.pulses = Math.min(PLAYER.maxPulses, player.pulses + 1);
          particles.floatText(pickup.x, pickup.y - 16, '+1 PULSE', '#7df2ff');
        } else {
          player.rapidTimer = PLAYER.rapidTime;
          particles.floatText(pickup.x, pickup.y - 16, 'RAPID', '#b8ff5e');
        }
        particles.ring(pickup.x, pickup.y, '#ffffff', 44);
        events |= EVENT_PICKUP;
        continue;
      }
      kept.push(pickup);
    }
    world.pickups = kept;
    return events;
  }

  function demoStep(dt) {
    world.demoTimer -= dt;
    if (world.demoTimer <= 0 && world.enemies.length < 9) {
      world.demoTimer = 1.4;
      spawnKind(rng.pick(['shard', 'shard', 'dart', 'hexer', 'splitter']));
    }
    const player = world.player;
    const orbit = world.time * 0.35;
    player.x = FIELD.width / 2 + Math.cos(orbit) * 150;
    player.y = FIELD.height / 2 + Math.sin(orbit * 1.3) * 90;
    player.angle = orbit + Math.PI / 2;
    if (rng.chance(0.12)) particles.sparkle(rng.range(60, FIELD.width - 60), rng.range(60, FIELD.height - 60), '#7df2ff', rng);
    updateEnemies(dt);
    particles.update(dt);
  }

  function step(dt, frame) {
    if (world.freezeTimer > 0) {
      world.freezeTimer -= dt;
      world.time += dt * 0.12;
      particles.update(dt * 0.12);
      return 0;
    }
    world.time += dt;
    world.shake *= Math.pow(0.0018, dt);
    if (world.shake < 0.05) world.shake = 0;
    if (world.hurtFlash > 0) world.hurtFlash -= dt;
    if (world.bannerTimer > 0) world.bannerTimer -= dt;
    if (world.demo) {
      demoStep(dt);
      return 0;
    }
    let events = 0;
    if (world.over) {
      world.overAge += dt;
      updateEnemies(dt);
      events = updateOrbs(dt, events);
      particles.update(dt);
      return events;
    }
    if (!world.player.alive) {
      world.deathTimer -= dt;
      updateEnemies(dt);
      events = updateOrbs(dt, events);
      particles.update(dt);
      if (world.deathTimer <= 0) {
        world.over = true;
        world.overAge = 0;
        events |= EVENT_OVER;
      }
      return events;
    }
    if (world.comboTimer > 0) {
      world.comboTimer -= dt;
      if (world.comboTimer <= 0) {
        world.comboTimer = 0;
        world.multiplier = 1;
        world.grazeBank = 0;
      }
    }
    events |= runDirector(dt);
    events = updatePlayer(dt, frame, events);
    updateEnemies(dt);
    events = updateBolts(dt, events);
    events = updateOrbs(dt, events);
    events = updateCollisions(events);
    events = updateGems(dt, events);
    events = updatePickups(dt, events);
    particles.update(dt);
    return events;
  }

  function reset() {
    world.time = 0;
    world.demo = false;
    world.over = false;
    world.overAge = 0;
    world.player = freshPlayer();
    world.enemies = [];
    world.bolts = [];
    world.orbs = [];
    world.gems = [];
    world.pickups = [];
    world.score = 0;
    world.multiplier = 1;
    world.comboTimer = 0;
    world.grazeBank = 0;
    world.totalGrazes = 0;
    world.kills = 0;
    world.bestMultiplier = 1;
    world.shake = 0;
    world.hurtFlash = 0;
    world.freezeTimer = 0;
    world.deathTimer = 0;
    particles.clear();
    startWave(1);
  }

  function startDemo() {
    reset();
    world.demo = true;
    world.demoTimer = 0;
    world.bannerTimer = 0;
    for (let i = 0; i < 5; i++) spawnKind(rng.pick(['shard', 'dart', 'hexer']));
  }

  world.step = step;
  world.reset = reset;
  world.startDemo = startDemo;
  world.spawnKind = spawnKind;
  world.startWave = startWave;
  reset();
  return world;
}
