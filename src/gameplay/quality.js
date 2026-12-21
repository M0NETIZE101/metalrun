// Adaptive quality: if the frame rate stays low while playing, lower the render resolution / view distance a step.
// It only ever steps down (never flips back and forth), and ignores the first seconds of a run (loading hitches).
import { quality, setQualityLevel, MAX_QUALITY_LEVEL } from '../scene.js';
import { applyMapVisuals } from '../world/maps.js';

const WARMUP_SECONDS = 3;
const WINDOW_SECONDS = 1.5;
const LOW_FPS = 42;
let warm = 0;
let acc = 0;
let frames = 0;
let lowWindows = 0;

export function resetFrameTracking() {
  warm = 0; acc = 0; frames = 0; lowWindows = 0;
}

// call once per frame; `active` is true while the run is in progress
export function trackFrameRate(dt, active) {
  if (!active) { acc = 0; frames = 0; lowWindows = 0; return; }
  warm += dt;
  if (warm < WARMUP_SECONDS) return;
  acc += dt; frames++;
  if (acc < WINDOW_SECONDS) return;
  const fps = frames / acc;
  acc = 0; frames = 0;
  lowWindows = fps < LOW_FPS ? lowWindows + 1 : 0;
  if (lowWindows >= 2 && quality.level < MAX_QUALITY_LEVEL) {
    lowWindows = 0;
    setQualityLevel(quality.level + 1);
    applyMapVisuals(); // fog distance follows the quality level
    console.info('[quality] frame rate was ' + fps.toFixed(0) + ' fps: render quality lowered to level ' + quality.level);
  }
}
