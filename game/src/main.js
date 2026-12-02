// Boot and game loop: fixed-step simulation, screen state machine, best score, shot mode.
import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART,
  createInput, idleFrame,
} from './input.js';
import { createRandom, seedFromQuery } from './random.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import {
  EVENT_BIG_EXPLOSION, EVENT_DASH, EVENT_EXPLOSION, EVENT_GRAZE, EVENT_HIT,
  EVENT_OVER, EVENT_PICKUP, EVENT_PULSE, EVENT_SHOOT, EVENT_WAVE_START, createWorld,
} from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const rng = createRandom(seedFromQuery(window.location.search));
const world = createWorld(rng);
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

function readBest() {
  try {
    const value = Number.parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch (err) {
    return 0;
  }
}

function writeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch (err) {
    // Storage can be unavailable (private mode); the run still plays.
  }
}

let best = readBest();
let isNewBest = false;
let screen = SCREEN_TITLE;

function announce(text) {
  status.textContent = text;
}

function startRun() {
  world.reset();
  isNewBest = false;
  screen = SCREEN_PLAY;
  announce('Wave 1. Graze enemy orbs to raise your multiplier.');
  audio.playBanner();
}

function finishRun() {
  screen = SCREEN_OVER;
  if (world.score > best) {
    best = world.score;
    isNewBest = true;
    writeBest(best);
  }
  announce(`Game over. Final score ${world.score}. Press R to fly again.`);
}

function playEvents(events) {
  if (events & EVENT_SHOOT) audio.playShoot();
  if (events & EVENT_BIG_EXPLOSION) audio.playExplosion(true);
  else if (events & EVENT_EXPLOSION) audio.playExplosion(false);
  if (events & EVENT_GRAZE) audio.playGraze();
  if (events & EVENT_PICKUP) audio.playPickup();
  if (events & EVENT_HIT) audio.playHit();
  if (events & EVENT_PULSE) audio.playPulse();
  if (events & EVENT_DASH) audio.playDash();
  if (events & EVENT_WAVE_START) {
    audio.playBanner();
    announce(`Wave ${world.wave}.`);
  }
  if (events & EVENT_OVER) {
    audio.playGameOver();
    finishRun();
  }
}

function stepWorld(frame) {
  playEvents(world.step(STEP, frame));
}

if (shotName) {
  best = Math.max(best, 15000);
  screen = stageShot(shotName, world);
  if (screen === SCREEN_OVER && world.score > best) {
    best = world.score;
    isNewBest = true;
  }
  renderer.draw(world, screen, best, isNewBest);
  renderer.draw(world, screen, best, isNewBest);
  window.__shotReady = true;
} else {
  world.startDemo();
  announce('LUMEN BLOOM. Click or press Enter to play.');
  window.addEventListener('pointerdown', () => audio.unlock());
  window.addEventListener('keydown', () => audio.unlock());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  let last = performance.now();
  let accumulator = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const delta = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    const frame = input.frame();
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.setMuted(!audio.isMuted());
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startRun();
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (actions & ACTION_RESTART) {
        startRun();
      }
    } else if (screen === SCREEN_PAUSED) {
      if ((actions & ACTION_PAUSE) || (actions & ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Resumed.');
      } else if (actions & ACTION_RESTART) {
        startRun();
      }
    } else if (screen === SCREEN_OVER) {
      if ((actions & ACTION_RESTART) || (actions & ACTION_CONFIRM)) startRun();
    }
    accumulator += delta;
    let firstStep = true;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (screen === SCREEN_PLAY) {
        const stepFrame = firstStep ? frame : { ...frame, dash: false, pulse: false };
        stepWorld(stepFrame);
      } else if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        stepWorld(idleFrame());
      }
      firstStep = false;
    }
    renderer.draw(world, screen, best, isNewBest);
  }
  requestAnimationFrame(loop);
}
