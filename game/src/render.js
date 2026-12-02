// Canvas rendering: starfield backdrop, glowing entities, HUD, banners and panels.
import { ENEMY_KINDS, FIELD, FONT, PALETTE, PLAYER, fitField } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function polygon(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
}

function regularPoints(sides, radius, rotation) {
  const points = [];
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i / sides) * Math.PI * 2;
    points.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return points;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  backdrop.width = FIELD.width;
  backdrop.height = FIELD.height;
  const starRng = createRandom(20261202);
  const starsFar = [];
  const starsNear = [];
  for (let i = 0; i < 150; i++) starsFar.push({ x: starRng.range(0, FIELD.width), y: starRng.range(0, FIELD.height), r: starRng.range(0.6, 1.4), tw: starRng.angle() });
  for (let i = 0; i < 80; i++) starsNear.push({ x: starRng.range(0, FIELD.width), y: starRng.range(0, FIELD.height), r: starRng.range(1.1, 2.3), tw: starRng.angle() });
  paintBackdrop();

  function paintBackdrop() {
    const b = backdrop.getContext('2d');
    b.fillStyle = PALETTE.field;
    b.fillRect(0, 0, FIELD.width, FIELD.height);
    const glows = [
      [300, 170, 340, 'rgba(70,90,255,0.16)'],
      [1020, 540, 380, 'rgba(255,63,164,0.10)'],
      [760, 140, 280, 'rgba(31,214,193,0.09)'],
    ];
    for (const [x, y, r, color] of glows) {
      const grad = b.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = grad;
      b.fillRect(x - r, y - r, r * 2, r * 2);
    }
    b.strokeStyle = PALETTE.grid;
    b.lineWidth = 1;
    const hexR = 34;
    const hexW = hexR * Math.sqrt(3);
    for (let row = -1; row < FIELD.height / (hexR * 1.5) + 2; row++) {
      for (let col = -1; col < FIELD.width / hexW + 2; col++) {
        const cx = col * hexW + (row % 2 === 0 ? 0 : hexW / 2);
        const cy = row * hexR * 1.5;
        polygon(b, regularPoints(6, hexR, Math.PI / 6).map(([px, py]) => [cx + px, cy + py]));
        b.stroke();
      }
    }
    const vig = b.createRadialGradient(FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.42, FIELD.width / 2, FIELD.height / 2, FIELD.width * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,3,10,0.55)');
    b.fillStyle = vig;
    b.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
  }
  window.addEventListener('resize', resize);
  resize();

  function drawStars(time) {
    ctx.fillStyle = '#cfe4ff';
    for (const s of starsFar) {
      const y = (s.y + time * 7) % FIELD.height;
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 1.4 + s.tw);
      ctx.beginPath();
      ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of starsNear) {
      const y = (s.y + time * 17) % FIELD.height;
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 2.1 + s.tw);
      ctx.beginPath();
      ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawGem(gem, time) {
    const pulse = 1 + Math.sin(time * 6 + gem.x * 0.05) * 0.14;
    ctx.save();
    ctx.translate(gem.x, gem.y);
    ctx.rotate(time * 2.4 + gem.x * 0.02);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = PALETTE.gem;
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 1.6;
    polygon(ctx, [[0, -8], [6, 0], [0, 8], [-6, 0]]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawPickup(pickup, time) {
    const bob = Math.sin(pickup.age * 4.2) * 4;
    const blink = pickup.age > 6 && Math.sin(pickup.age * 14) > 0;
    ctx.save();
    ctx.translate(pickup.x, pickup.y + bob);
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.fillStyle = 'rgba(8,14,34,0.85)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (pickup.kind === 'heart') {
      ctx.fillStyle = PALETTE.heart;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-11, -1, -8, -9, -4, -9);
      ctx.bezierCurveTo(-1.5, -9, 0, -6.5, 0, -4.5);
      ctx.bezierCurveTo(0, -6.5, 1.5, -9, 4, -9);
      ctx.bezierCurveTo(8, -9, 11, -1, 0, 8);
      ctx.fill();
    } else if (pickup.kind === 'pulse') {
      ctx.strokeStyle = PALETTE.pulse;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.pulse;
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = PALETTE.rapid;
      polygon(ctx, [[2, -9], [-4, 1], [0, 1], [-2, 9], [4, -1], [0, -1]]);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemy(enemy, time) {
    const spec = ENEMY_KINDS[enemy.kind];
    const spawnScale = enemy.spawnIn > 0 ? 1 - enemy.spawnIn / 0.45 : 1;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.globalAlpha = 0.35 + 0.65 * spawnScale;
    ctx.scale(0.5 + 0.5 * spawnScale, 0.5 + 0.5 * spawnScale);
    ctx.rotate(enemy.angle);
    const r = enemy.radius;
    let shape;
    if (enemy.kind === 'shard' || enemy.kind === 'mini') shape = [[r, 0], [0, r * 0.72], [-r, 0], [0, -r * 0.72]];
    else if (enemy.kind === 'dart') shape = [[r * 1.15, 0], [-r * 0.8, r * 0.78], [-r * 0.35, 0], [-r * 0.8, -r * 0.78]];
    else if (enemy.kind === 'hexer') shape = regularPoints(6, r, 0);
    else if (enemy.kind === 'splitter') shape = regularPoints(5, r, -Math.PI / 2);
    else shape = regularPoints(8, r, enemy.age * 0.5);
    ctx.fillStyle = spec.color;
    ctx.strokeStyle = spec.rim;
    ctx.lineWidth = 2.4;
    polygon(ctx, shape);
    ctx.fill();
    ctx.stroke();
    if (enemy.flash > 0) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffffff';
      polygon(ctx, shape);
      ctx.fill();
      ctx.globalAlpha = 0.35 + 0.65 * spawnScale;
    }
    ctx.globalAlpha *= 0.5;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    polygon(ctx, shape.map(([px, py]) => [px * 0.58, py * 0.58]));
    ctx.fill();
    ctx.globalAlpha = 0.35 + 0.65 * spawnScale;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.4, r * 0.16), 0, Math.PI * 2);
    ctx.fill();
    if (enemy.kind === 'bulwark') {
      ctx.rotate(-enemy.angle * 2);
      ctx.strokeStyle = spec.rim;
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const start = enemy.age * 1.6 + (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(0, 0, r + 9, start, start + 0.9);
        ctx.stroke();
      }
    }
    ctx.restore();
    if (enemy.maxHp > 1 && enemy.hp < enemy.maxHp) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.radius + 7, -Math.PI / 2, -Math.PI / 2 + (enemy.hp / enemy.maxHp) * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawOrb(orb, time) {
    const wobble = 1 + Math.sin(time * 9 + orb.x * 0.04) * 0.1;
    ctx.save();
    ctx.translate(orb.x, orb.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = orb.alt ? 'rgba(255,176,46,0.30)' : 'rgba(255,79,216,0.30)';
    ctx.beginPath();
    ctx.arc(0, 0, 15 * wobble, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = orb.alt ? PALETTE.orbAlt : PALETTE.orb;
    ctx.beginPath();
    ctx.arc(0, 0, 8 * wobble, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.orbCore;
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBolt(bolt) {
    ctx.save();
    ctx.translate(bolt.x, bolt.y);
    ctx.rotate(bolt.angle);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = PALETTE.boltGlow;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = PALETTE.bolt;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(player, time) {
    if (!player.alive) return;
    const blinking = player.invuln > 0 && player.dashTimer <= 0 && Math.sin(time * 26) > 0.2;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    ctx.globalAlpha = blinking ? 0.35 : 1;
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 42);
    glow.addColorStop(0, PALETTE.shipGlow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const flame = 13 + Math.sin(time * 38) * 4 + (player.dashTimer > 0 ? 14 : 0);
    ctx.fillStyle = '#ffb02e';
    polygon(ctx, [[-12, 5], [-12 - flame, 0], [-12, -5]]);
    ctx.fill();
    ctx.fillStyle = '#ffe98a';
    polygon(ctx, [[-12, 2.6], [-12 - flame * 0.55, 0], [-12, -2.6]]);
    ctx.fill();
    ctx.fillStyle = '#2fb9e8';
    polygon(ctx, [[22, 0], [-6, 13], [-13, 6], [-9, 0], [-13, -6], [-6, -13]]);
    ctx.fill();
    ctx.fillStyle = PALETTE.ship;
    polygon(ctx, [[21, 0], [-4, 8.5], [-8, 0], [-4, -8.5]]);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    polygon(ctx, [[21, 0], [-4, 8.5], [-8, 0], [-4, -8.5]]);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.shipCore;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function shadowText(text, x, y, font, color, align) {
    ctx.font = font;
    ctx.textAlign = align || 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 0;
  }

  function drawShipIcon(x, y, scale, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.scale(scale, scale);
    ctx.globalAlpha = filled ? 1 : 0.22;
    ctx.fillStyle = filled ? PALETTE.ship : '#8fa8c8';
    polygon(ctx, [[12, 0], [-5, 8], [-8, 0], [-5, -8]]);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHud(world, best) {
    const player = world.player;
    try { ctx.letterSpacing = '3px'; } catch (err) { /* older canvas: spacing is cosmetic */ }
    shadowText('SCORE', FIELD.width / 2, 30, `700 14px ${FONT}`, PALETTE.dim);
    try { ctx.letterSpacing = '1px'; } catch (err) { /* cosmetic */ }
    shadowText(String(world.score).padStart(6, '0'), FIELD.width / 2, 70, `800 42px ${FONT}`, PALETTE.text);
    const multColor = world.multiplier >= 5 ? '#ffe98a' : PALETTE.pulse;
    shadowText(`x${world.multiplier}`, FIELD.width / 2, 98, `800 24px ${FONT}`, multColor);
    const barW = 150;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(FIELD.width / 2 - barW / 2, 106, barW, 6);
    ctx.fillStyle = multColor;
    ctx.fillRect(FIELD.width / 2 - barW / 2, 106, barW * Math.max(0, world.comboTimer / PLAYER.comboTime), 6);
    shadowText(`WAVE ${world.wave}`, 26, 46, `800 28px ${FONT}`, PALETTE.text, 'left');
    shadowText(world.intermissionTimer > 0 ? 'WAVE CLEAR' : `${world.enemies.length + world.budgetLeft} HOSTILES`, 26, 70, `700 13px ${FONT}`, PALETTE.dim, 'left');
    shadowText('HULL', FIELD.width - 26, 30, `700 13px ${FONT}`, PALETTE.dim, 'right');
    for (let i = 0; i < PLAYER.maxLives; i++) {
      drawShipIcon(FIELD.width - 40 - i * 30, 52, 1.05, i < player.lives);
    }
    shadowText('PULSE', FIELD.width - 26, 88, `700 13px ${FONT}`, PALETTE.dim, 'right');
    for (let i = 0; i < PLAYER.maxPulses; i++) {
      const x = FIELD.width - 40 - i * 26;
      ctx.globalAlpha = i < player.pulses ? 1 : 0.22;
      ctx.strokeStyle = PALETTE.pulse;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x, 106, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.pulse;
      ctx.beginPath();
      ctx.arc(x, 106, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const dashReady = player.dashCooldown <= 0;
    const dashFill = dashReady ? 1 : 1 - player.dashCooldown / PLAYER.dashCooldown;
    shadowText('DASH', 26, FIELD.height - 44, `700 13px ${FONT}`, PALETTE.dim, 'left');
    ctx.strokeStyle = dashReady ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(42, FIELD.height - 22, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = dashReady ? PALETTE.pulse : 'rgba(125,242,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(42, FIELD.height - 22);
    ctx.arc(42, FIELD.height - 22, 9, -Math.PI / 2, -Math.PI / 2 + dashFill * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    if (player.rapidTimer > 0) shadowText(`RAPID ${player.rapidTimer.toFixed(0)}s`, 70, FIELD.height - 17, `700 14px ${FONT}`, PALETTE.rapid, 'left');
    shadowText(`BEST ${String(best).padStart(6, '0')}`, FIELD.width - 26, FIELD.height - 18, `700 15px ${FONT}`, PALETTE.dim, 'right');
    shadowText('WASD move · mouse aim · hold fire · Shift dash · E pulse', FIELD.width / 2, FIELD.height - 14, `600 13px ${FONT}`, 'rgba(205,220,255,0.5)');
    try { ctx.letterSpacing = '0px'; } catch (err) { /* cosmetic */ }
  }

  function drawBanner(world) {
    if (world.bannerTimer <= 0) return;
    const total = 1.7;
    const age = total - world.bannerTimer;
    const inT = Math.min(1, age / 0.28);
    const outT = Math.min(1, world.bannerTimer / 0.35);
    const alpha = Math.min(inT, outT);
    const scale = 0.82 + 0.18 * inT;
    const notes = { 1: 'SHARDS INBOUND', 2: 'DARTS INBOUND', 3: 'HEXERS INBOUND', 4: 'SPLITTER + BULWARK SIGNATURES' };
    ctx.save();
    ctx.translate(FIELD.width / 2, FIELD.height / 2 - 110);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    try { ctx.letterSpacing = '10px'; } catch (err) { /* cosmetic */ }
    shadowText(`WAVE ${world.bannerWave}`, 0, 0, `800 64px ${FONT}`, PALETTE.text);
    try { ctx.letterSpacing = '4px'; } catch (err) { /* cosmetic */ }
    shadowText(notes[world.bannerWave] || 'THE STORM INTENSIFIES', 0, 40, `700 17px ${FONT}`, PALETTE.pulse);
    ctx.restore();
    try { ctx.letterSpacing = '0px'; } catch (err) { /* cosmetic */ }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();
  }

  function drawLegend(cx, y) {
    const rows = [
      ['shard', 'SHARD 100'], ['dart', 'DART 150'], ['hexer', 'HEXER 300'],
      ['splitter', 'SPLITTER 250'], ['bulwark', 'BULWARK 1000'],
    ];
    const startX = cx - 300;
    rows.forEach(([kind, label], i) => {
      const x = startX + i * 150;
      const fake = { kind, x, y, angle: -Math.PI / 2, radius: kind === 'bulwark' ? 20 : 15, flash: 0, spawnIn: 0, age: 1, hp: 1, maxHp: 1 };
      drawEnemy(fake, 1);
      shadowText(label, x, y + 38, `700 12px ${FONT}`, PALETTE.dim);
    });
  }

  function drawTitle(world, best) {
    const cx = FIELD.width / 2;
    panel(cx - 390, 92, 780, 536);
    try { ctx.letterSpacing = '6px'; } catch (err) { /* cosmetic */ }
    shadowText('LUMEN BLOOM', cx, 182, `800 66px ${FONT}`, PALETTE.text);
    try { ctx.letterSpacing = '2px'; } catch (err) { /* cosmetic */ }
    shadowText('Graze the storm. Risk pays.', cx, 222, `600 22px ${FONT}`, PALETTE.pulse);
    shadowText('Near misses raise your multiplier. Close kills pay double.', cx, 256, `600 17px ${FONT}`, PALETTE.dim);
    shadowText('Move WASD or arrows · aim with the mouse · hold fire to shoot', cx, 296, `600 17px ${FONT}`, PALETTE.text);
    shadowText('Shift dash · E or right-click pulse · P pause · M mute', cx, 324, `600 17px ${FONT}`, PALETTE.text);
    drawLegend(cx, 392);
    shadowText(`BEST ${String(best).padStart(6, '0')}`, cx, 486, `700 19px ${FONT}`, PALETTE.dim);
    const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
    ctx.globalAlpha = pulse;
    shadowText('Click or press Enter to play', cx, 538, `800 24px ${FONT}`, '#ffe98a');
    ctx.globalAlpha = 1;
    shadowText('Pulse turns enemy orbs into gems — save it for dense fields.', cx, 578, `600 15px ${FONT}`, PALETTE.dim);
    try { ctx.letterSpacing = '0px'; } catch (err) { /* cosmetic */ }
  }

  function drawPaused() {
    const cx = FIELD.width / 2;
    ctx.fillStyle = 'rgba(3,5,14,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(cx - 250, 250, 500, 220);
    try { ctx.letterSpacing = '6px'; } catch (err) { /* cosmetic */ }
    shadowText('PAUSED', cx, 330, `800 44px ${FONT}`, PALETTE.text);
    try { ctx.letterSpacing = '0px'; } catch (err) { /* cosmetic */ }
    shadowText('Press P or click to resume', cx, 378, `600 19px ${FONT}`, PALETTE.dim);
    shadowText('WASD move · mouse aim · Shift dash · E pulse', cx, 414, `600 15px ${FONT}`, PALETTE.dim);
  }

  function drawGameOver(world, best, isNewBest) {
    const cx = FIELD.width / 2;
    ctx.fillStyle = 'rgba(3,5,14,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(cx - 320, 110, 640, 500);
    try { ctx.letterSpacing = '6px'; } catch (err) { /* cosmetic */ }
    shadowText('GAME OVER', cx, 196, `800 54px ${FONT}`, '#ff8fa5');
    try { ctx.letterSpacing = '3px'; } catch (err) { /* cosmetic */ }
    shadowText('FINAL SCORE', cx, 240, `700 16px ${FONT}`, PALETTE.dim);
    const t = Math.min(1, world.overAge / 0.9);
    const shown = Math.floor(world.score * (1 - Math.pow(1 - t, 3)));
    shadowText(String(shown).padStart(6, '0'), cx, 300, `800 58px ${FONT}`, PALETTE.text);
    try { ctx.letterSpacing = '0px'; } catch (err) { /* cosmetic */ }
    if (isNewBest) shadowText('NEW BEST!', cx, 336, `800 22px ${FONT}`, '#ffe98a');
    else shadowText(`BEST ${String(best).padStart(6, '0')}`, cx, 336, `700 18px ${FONT}`, PALETTE.dim);
    const stats = [
      ['WAVE REACHED', String(world.wave)],
      ['KILLS', String(world.kills)],
      ['GRAZES', String(world.totalGrazes)],
      ['BEST MULTIPLIER', `x${world.bestMultiplier}`],
    ];
    stats.forEach(([label, value], i) => {
      const x = cx - 150 + (i % 2) * 300;
      const y = 392 + Math.floor(i / 2) * 74;
      shadowText(label, x, y, `700 13px ${FONT}`, PALETTE.dim);
      shadowText(value, x, y + 32, `800 28px ${FONT}`, PALETTE.text);
    });
    const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
    ctx.globalAlpha = pulse;
    shadowText('Press R or click to fly again', cx, 572, `800 22px ${FONT}`, '#ffe98a');
    ctx.globalAlpha = 1;
  }

  function drawVignette(world) {
    let alpha = 0;
    if (world.hurtFlash > 0) alpha = Math.max(alpha, world.hurtFlash * 1.1);
    if (world.player.alive && world.player.lives === 1) alpha = Math.max(alpha, 0.22 + 0.14 * Math.sin(world.time * 5));
    if (alpha <= 0) return;
    const grad = ctx.createRadialGradient(FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.36, FIELD.width / 2, FIELD.height / 2, FIELD.width * 0.7);
    grad.addColorStop(0, 'rgba(255,30,55,0)');
    grad.addColorStop(1, `rgba(255,30,55,${Math.min(0.65, alpha)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function draw(world, screen, best, isNewBest) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const fit = fitField(canvas.width, canvas.height);
    const shakeX = world.shake > 0 ? Math.sin(world.time * 91) * world.shake : 0;
    const shakeY = world.shake > 0 ? Math.cos(world.time * 113) * world.shake * 0.7 : 0;
    ctx.setTransform(fit.scale, 0, 0, fit.scale, fit.offsetX + shakeX * fit.scale, fit.offsetY + shakeY * fit.scale);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, FIELD.width, FIELD.height);
    ctx.clip();
    ctx.drawImage(backdrop, 0, 0);
    drawStars(world.time);
    for (const gem of world.gems) drawGem(gem, world.time);
    for (const pickup of world.pickups) drawPickup(pickup, world.time);
    for (const enemy of world.enemies) drawEnemy(enemy, world.time);
    for (const bolt of world.bolts) drawBolt(bolt);
    for (const orb of world.orbs) drawOrb(orb, world.time);
    world.particles.draw(ctx);
    drawShip(world.player, world.time);
    drawVignette(world);
    ctx.restore();
    ctx.strokeStyle = 'rgba(140,190,255,0.35)';
    ctx.lineWidth = 2 / fit.scale;
    ctx.strokeRect(1, 1, FIELD.width - 2, FIELD.height - 2);
    if (screen === SCREEN_TITLE) {
      drawTitle(world, best);
    } else {
      drawHud(world, best);
      drawBanner(world);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawGameOver(world, best, isNewBest);
    }
  }

  return { draw, resize };
}
