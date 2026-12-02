// Procedural WebAudio sounds: short synthesized blips, thumps and sweeps, no audio files.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let lastGraze = 0;
  let lastShoot = 0;

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return;
    ctx = new Factory();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  }

  function tone(freqFrom, freqTo, seconds, type, gainValue, delay) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), start + seconds);
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise(seconds, gainValue, filterFreq, delay) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + (delay || 0);
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  function playShoot() {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastShoot < 0.05) return;
    lastShoot = now;
    tone(880, 420, 0.07, 'square', 0.08);
  }

  function playExplosion(big) {
    noise(big ? 0.5 : 0.28, big ? 0.5 : 0.32, big ? 900 : 1400);
    tone(big ? 130 : 180, 42, big ? 0.45 : 0.3, 'sine', 0.4);
  }

  function playGraze() {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastGraze < 0.09) return;
    lastGraze = now;
    tone(1560, 1980, 0.08, 'sine', 0.07);
  }

  function playPickup() {
    tone(740, 740, 0.09, 'sine', 0.16);
    tone(1108, 1108, 0.14, 'sine', 0.16, 0.07);
  }

  function playHit() {
    noise(0.35, 0.45, 1100);
    tone(320, 60, 0.4, 'sawtooth', 0.3);
  }

  function playPulse() {
    tone(180, 1240, 0.42, 'sawtooth', 0.16);
    tone(523, 523, 0.3, 'triangle', 0.2, 0.08);
    tone(784, 784, 0.3, 'triangle', 0.16, 0.08);
    tone(1046, 1046, 0.34, 'triangle', 0.14, 0.08);
  }

  function playBanner() {
    tone(523, 523, 0.14, 'triangle', 0.2);
    tone(659, 659, 0.14, 'triangle', 0.2, 0.11);
    tone(784, 784, 0.24, 'triangle', 0.22, 0.22);
  }

  function playGameOver() {
    tone(392, 392, 0.22, 'triangle', 0.22);
    tone(330, 330, 0.22, 'triangle', 0.22, 0.2);
    tone(262, 262, 0.22, 'triangle', 0.22, 0.4);
    tone(196, 160, 0.5, 'triangle', 0.24, 0.6);
  }

  function playDash() {
    noise(0.18, 0.18, 2600);
    tone(300, 720, 0.16, 'sine', 0.06);
  }

  function setMuted(flag) {
    muted = flag;
    if (master) master.gain.value = muted ? 0 : 0.5;
  }

  function isMuted() {
    return muted;
  }

  return {
    unlock, playShoot, playExplosion, playGraze, playPickup,
    playHit, playPulse, playBanner, playGameOver, playDash, setMuted, isMuted,
  };
}
