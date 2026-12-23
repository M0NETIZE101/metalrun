// Game flow: start screen -> countdown -> playing -> game over, plus the menu refresh helpers.
import { game, settings, saveBest, on } from '../state.js';
import { LANES, BASE_SPEED, MAX_LIVES, MILESTONE_STEP, COUNT_STEP, INVULN_TIME } from '../config.js';
import {
  setUiForState, renderMapUi, renderStartButton, setScoreText, setBestText, setLivesText,
  showCountText, resetCountText, showGo, fillOverCard,
} from '../ui.js';
import { playRandomCharacterAudio } from '../audio.js';
import { startMusic, stopMusic } from '../music.js';
import { rig, switchAnimation } from '../player/rig.js';
import { obstaclesGroup, layoutObstacles } from '../world/obstacles.js';
import { cityInfo } from '../world/city.js';
import { loadScooterAvatar } from '../player/scooter.js';
import { loadTraffic } from '../world/traffic.js';
import { resetRide } from './ride.js';
import { resetFrameTracking } from './quality.js';

// Everything (map, runner, scooter) is loaded and the player may press Start
export function startReady() {
  return rig.assetsReady && (settings.map !== 'city' || cityInfo.state === 'ready');
}

// Redraws the map picker and Start button from the current state (safe to call any time)
export function refreshUi() {
  renderMapUi(settings.map, cityInfo.state, cityInfo.progress);
  renderStartButton(startReady());
}
on('assets-changed', refreshUi);

// Shows the right UI layer for the current state
export function applyUiState() {
  setUiForState(game.state);
  obstaclesGroup.visible = game.state !== 'start';
}

export function updateHud() {
  const shown = Math.floor(game.score);
  if (shown !== game.lastShownScore) {
    setScoreText(shown);
    game.lastShownScore = shown;
  }
  setBestText(game.best);
  setLivesText(game.lives, MAX_LIVES);
}

export function showStartScreen() {
  game.state = 'start';
  game.speed = 0;
  game.lane = 1;
  game.playerY = 0;
  game.velY = 0;
  game.sliding = false;
  if (rig.character) rig.character.visible = true;
  switchAnimation(rig.actions.twerk ? 'twerk' : 'run', 0.3);
  applyUiState();
  renderStartButton(startReady());
  updateHud();
}

function resetRun() {
  game.score = 0;
  game.lastShownScore = -1;
  game.nextMilestone = MILESTONE_STEP;
  game.lives = MAX_LIVES;
  game.lane = 1;
  game.playerY = 0;
  game.velY = 0;
  game.sliding = false;
  game.slideTimer = 0;
  game.slideBlend = 0;
  game.invuln = 0;
  game.shakeT = 0;
  game.speed = BASE_SPEED;
  resetRide(); // back on foot, plain obstacles, first scooter a few seconds away
  layoutObstacles();
  if (rig.character) {
    rig.character.visible = true;
    rig.character.position.x = LANES[game.lane];
  }
  updateHud();
}

export function startGame() {
  if (!startReady() || game.state === 'playing' || game.state === 'countdown') return;
  if (game.state === 'over' && performance.now() - game.gameOverAt < 600) return; // avoid accidental instant restart
  resetRun();
  resetFrameTracking();
  startMusic(); // inside the Start tap, so the browser allows sound; it fades in during the countdown
  loadScooterAvatar(); // no-ops if already loaded: the scooter power-up needs these in the background
  loadTraffic();
  game.speed = 0; // the world waits during the countdown
  game.state = 'countdown';
  game.countdownT = 0;
  resetCountText();
  applyUiState();
  showCountText('3');
}

export function updateCountdown(dt) {
  game.countdownT += dt;
  const step = Math.floor(game.countdownT / COUNT_STEP);
  if (step < 3) {
    showCountText(String(3 - step));
    return;
  }
  // GO!
  game.state = 'playing';
  game.speed = BASE_SPEED;
  switchAnimation('run', 0.15);
  applyUiState();
  showGo(() => game.state === 'playing');
}

function gameOver() {
  stopMusic(); // fades out
  game.state = 'over';
  game.speed = 0;
  game.sliding = false;
  game.playerY = 0;
  game.velY = 0;
  game.gameOverAt = performance.now();

  const finalScore = Math.floor(game.score);
  const isBest = finalScore > game.best;
  if (isBest) {
    game.best = finalScore;
    saveBest(game.best);
  }
  if (rig.character) rig.character.visible = true;
  switchAnimation(rig.actions.twerk ? 'twerk' : 'run', 0.3);
  playRandomCharacterAudio();
  updateHud();
  fillOverCard(finalScore, isBest, game.best);
  applyUiState();
  renderStartButton(startReady());
}

export function onHit() {
  game.lives -= 1;
  game.invuln = INVULN_TIME;
  game.shakeT = 0.35;
  updateHud();
  if (game.lives <= 0) gameOver();
}
