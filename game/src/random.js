// Seeded randomness (mulberry32): every run and every staged screenshot replays identically.
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function range(min, max) {
    return min + next() * (max - min);
  }
  function int(min, max) {
    return Math.floor(range(min, max + 1));
  }
  function pick(list) {
    return list[Math.floor(next() * list.length)];
  }
  function chance(p) {
    return next() < p;
  }
  function angle() {
    return next() * Math.PI * 2;
  }
  return { next, range, int, pick, chance, angle };
}

export function seedFromQuery(search) {
  const raw = new URLSearchParams(search).get('seed');
  if (raw === null) return (Math.random() * 0xffffffff) >>> 0;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed >>> 0 : 7;
}
