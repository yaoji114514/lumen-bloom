// Pooled juice: sparks, expanding rings, floating score text, dash ghosts, engine trail.
import { FONT } from './config.js';

const MAX_SPARKS = 700;
const MAX_RINGS = 48;
const MAX_TEXTS = 64;
const MAX_GHOSTS = 90;

export function createParticles() {
  const sparks = [];
  const rings = [];
  const texts = [];
  const ghosts = [];
  let sparkCursor = 0;

  function burst(x, y, color, count, speed, rng) {
    for (let i = 0; i < count; i++) {
      const a = rng.angle();
      const v = speed * (0.25 + rng.next() * 0.95);
      const spark = {
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0,
        span: 0.32 + rng.next() * 0.55,
        size: 1.6 + rng.next() * 2.8,
        color,
      };
      if (sparks.length < MAX_SPARKS) sparks.push(spark);
      else { sparks[sparkCursor] = spark; sparkCursor = (sparkCursor + 1) % MAX_SPARKS; }
    }
  }

  function ring(x, y, color, maxRadius) {
    if (rings.length >= MAX_RINGS) rings.shift();
    rings.push({ x, y, color, life: 0, span: 0.42, maxRadius: maxRadius || 64 });
  }

  function floatText(x, y, text, color) {
    if (texts.length >= MAX_TEXTS) texts.shift();
    texts.push({ x, y, text, color, life: 0, span: 0.95 });
  }

  function ghost(x, y, angle) {
    if (ghosts.length >= MAX_GHOSTS) ghosts.shift();
    ghosts.push({ x, y, angle, life: 0, span: 0.3 });
  }

  function sparkle(x, y, color, rng) {
    burst(x, y, color, 5, 130, rng);
  }

  function update(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dt;
      if (s.life >= s.span) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.92;
      s.vy *= 0.92;
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].life += dt;
      if (rings[i].life >= rings[i].span) rings.splice(i, 1);
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      t.life += dt;
      t.y -= 44 * dt;
      if (t.life >= t.span) texts.splice(i, 1);
    }
    for (let i = ghosts.length - 1; i >= 0; i--) {
      ghosts[i].life += dt;
      if (ghosts[i].life >= ghosts[i].span) ghosts.splice(i, 1);
    }
  }

  function draw(ctx) {
    for (const g of ghosts) {
      const fade = 1 - g.life / g.span;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      ctx.globalAlpha = fade * 0.4;
      ctx.fillStyle = '#5ee1ff';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-13, 11);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-13, -11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const s of sparks) {
      const fade = 1 - s.life / s.span;
      ctx.globalAlpha = fade;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (0.5 + fade * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of rings) {
      const t = r.life / r.span;
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3 * (1 - t) + 0.6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 6 + r.maxRadius * t, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = `700 17px ${FONT}`;
    for (const t of texts) {
      const fade = 1 - t.life / t.span;
      ctx.globalAlpha = Math.min(1, fade * 1.6);
      ctx.fillStyle = t.color;
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 5;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  function activeCount() {
    return sparks.length + rings.length;
  }

  function clear() {
    sparks.length = 0;
    rings.length = 0;
    texts.length = 0;
    ghosts.length = 0;
  }

  return { burst, ring, floatText, ghost, sparkle, update, draw, activeCount, clear };
}
