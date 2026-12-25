// Player actions (move / jump / slide) and the keyboard + touch-swipe input that triggers them.
import { game } from '../state.js';
import {
  LANES, JUMP_VELOCITY, FAST_FALL_VELOCITY, SLIDE_DURATION, SWIPE_MIN_PX, SLIDE_CLIP_SPEED,
} from '../config.js';
import { isModalOpen, closeModals } from '../ui.js';
import { playRandomCharacterAudio } from '../audio.js';
import { rig, switchAnimation, launchJump } from '../player/rig.js';
import { startGame, pauseGame, resumeGame } from './flow.js';

// Player actions (only while playing)
export function moveLane(deltaLane) {
  if (game.state !== 'playing') return;
  game.lane = Math.max(0, Math.min(LANES.length - 1, game.lane + deltaLane));
}

export function endSlide() {
  game.sliding = false;
  if (rig.actions.slide && rig.activeAction === rig.actions.slide) switchAnimation('run', 0.15);
}

export function jump() {
  if (game.state !== 'playing' || game.playerY > 0.001) return;
  if (game.sliding) endSlide();
  launchJump(JUMP_VELOCITY);
}

export function slide() {
  if (game.state !== 'playing' || rig.riding) return; // no sliding on the scooter (traffic is dodged or jumped, never slid under)
  if (game.playerY > 0.001) game.velY = Math.min(game.velY, FAST_FALL_VELOCITY);
  if (!game.sliding && rig.actions.slide) {
    switchAnimation('slide', 0.1);
    rig.actions.slide.setEffectiveTimeScale(SLIDE_CLIP_SPEED);
  }
  game.sliding = true;
  game.slideTimer = SLIDE_DURATION;
}

// Input: keyboard
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;

  if (isModalOpen()) {
    if (k === 'escape') closeModals();
    return;
  }

  // while paused, only the resume keys do anything (the run keys stay frozen)
  if (game.state === 'paused') {
    if (k === 'p' || k === 'escape' || k === ' ' || k === 'enter') resumeGame();
    return;
  }

  if (k === 'v') {
    playRandomCharacterAudio();
    return;
  }

  if (game.state !== 'playing') {
    if (k === 'enter' || k === ' ') startGame();
    return;
  }

  if (k === 'p' || k === 'escape') {
    pauseGame();
    return;
  }

  if (k === 'arrowleft' || k === 'a') moveLane(-1);
  else if (k === 'arrowright' || k === 'd') moveLane(1);
  else if (k === 'arrowup' || k === 'w' || k === ' ') jump();
  else if (k === 'arrowdown' || k === 's') slide();
});

// Input: touch swipes (fires as soon as the swipe passes the threshold)
let touchStart = null;

window.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  touchStart = { x: t.clientX, y: t.clientY, done: false };
}, { passive: true });

window.addEventListener('touchmove', (e) => {
  if (game.state === 'playing') e.preventDefault(); // stop page scroll / pull-to-refresh
  if (!touchStart || touchStart.done || game.state !== 'playing') return;
  const t = e.touches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) return;

  touchStart.done = true;
  if (Math.abs(dx) > Math.abs(dy)) moveLane(dx < 0 ? -1 : 1);
  else if (dy < 0) jump();
  else slide();
}, { passive: false });

window.addEventListener('touchend', () => { touchStart = null; });
window.addEventListener('touchcancel', () => { touchStart = null; });
