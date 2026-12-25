// Shared runtime state. Modules import these objects instead of sharing module-level `let`s.
import { BEST_KEY, SOUND_KEY, MAP_KEY, VOLUME_KEY, GRAPHICS_KEY, MUSIC_VOLUME_KEY, DEFAULT_MUSIC_VOLUME, MAX_LIVES, MILESTONE_STEP } from './config.js';

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch (err) {
    return null; // storage unavailable
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch (err) {
    /* storage unavailable - ignore */
  }
};

const readLevel = (key, fallback) => {
  const v = parseFloat(read(key));
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
};
const readVolume = () => readLevel(VOLUME_KEY, 1);
const readGraphics = () => {
  const g = read(GRAPHICS_KEY);
  return g === 'high' || g === 'low' ? g : 'auto';
};

// The current run
export const game = {
  state: 'start', // 'start' | 'countdown' | 'playing' | 'paused' | 'over'
  score: 0,
  best: parseInt(read(BEST_KEY), 10) || 0,
  lives: MAX_LIVES,
  nextMilestone: MILESTONE_STEP,
  lastShownScore: -1,
  gameOverAt: 0,
  countdownT: 0,
  speed: 0,         // 0 on the start / game-over screens
  lane: 1,          // index into LANES
  playerY: 0,       // height of the feet above the road
  velY: 0,
  sliding: false,
  slideTimer: 0,
  slideBlend: 0,    // 0..1, drives the squash when there is no slide clip
  invuln: 0,
  shakeT: 0,
  pickupTimer: 0,   // seconds until the next scooter power-up may appear
};

// Player choices that are saved between visits
export const settings = {
  soundOn: read(SOUND_KEY) !== 'off',
  map: read(MAP_KEY) === 'city' ? 'city' : 'neon',
  volume: readVolume(),                  // 0..1, scales the sound effects and voices
  musicVolume: readLevel(MUSIC_VOLUME_KEY, DEFAULT_MUSIC_VOLUME), // 0..1, background music
  graphics: readGraphics(),              // 'auto' | 'high' | 'low'
};

export function saveBest(value) {
  write(BEST_KEY, String(value));
}

// persist('soundOn' | 'map' | 'volume' | 'musicVolume' | 'graphics') writes the current value of that setting
export function persist(name) {
  if (name === 'soundOn') write(SOUND_KEY, settings.soundOn ? 'on' : 'off');
  else if (name === 'map') write(MAP_KEY, settings.map);
  else if (name === 'volume') write(VOLUME_KEY, String(settings.volume));
  else if (name === 'musicVolume') write(MUSIC_VOLUME_KEY, String(settings.musicVolume));
  else if (name === 'graphics') write(GRAPHICS_KEY, settings.graphics);
}

// Tiny event bus. Lets world / player modules say "something changed" without importing the UI.
//   'assets-changed' - a map, the runner or the scooter finished loading (or failed): refresh the menu
const listeners = new Map();
export function on(name, fn) {
  if (!listeners.has(name)) listeners.set(name, []);
  listeners.get(name).push(fn);
}
export function emit(name, ...args) {
  for (const fn of listeners.get(name) || []) fn(...args);
}
