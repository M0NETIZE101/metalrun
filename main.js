// METAL RUN 69 - entry point: loads everything in order, wires the UI to the game and runs the frame loop.
// Folder map:
//   src/config.js, src/state.js       tuning constants, shared state + settings + tiny event bus
//   src/scene.js, src/assets.js       three.js scene / camera / renderer / lights / render quality, texture loader
//   src/ui.js, src/audio.js           menu / HUD / modals (plain DOM), sound + synthesized effects
//   src/world/*                       Neon Night track, Cartoon City, obstacles, traffic, scooter pickup, effects
//   src/player/*                      the runner, animation clips, scooter + rider
//   src/gameplay/*                    game flow, controls, per-frame update, scooter power-up, camera rig, quality
import * as THREE from 'three';
import { renderer, scene, camera } from './src/scene.js';
import { game, settings } from './src/state.js';
import { handlers, renderSoundIcons, renderSettingsUi } from './src/ui.js';
import './src/audio.js';
import './src/world/neonTrack.js';
import { loadBlockModels } from './src/world/obstacles.js';
import { applyMapVisuals, selectMap, loadCity, prefetchCity } from './src/world/maps.js';
import { scrollWorld } from './src/world/scroll.js';
import { loadTraffic } from './src/world/traffic.js';
import { updateEffects } from './src/world/effects.js';
import { rig } from './src/player/rig.js';
import { loadRunner } from './src/player/runner.js';
import { loadScooterAvatar } from './src/player/scooter.js';
import { prepareMusic, updateMusic } from './src/music.js';
import { showStartScreen, startGame, updateCountdown, updateHud, applyUiState, refreshUi, pauseGame, resumeGame } from './src/gameplay/flow.js';
import './src/gameplay/controls.js';
import { updatePlaying, updateCharacterTransform, checkCollisions } from './src/gameplay/update.js';
import { updateCamera } from './src/gameplay/cameraRig.js';
import { trackFrameRate, applyGraphicsSetting } from './src/gameplay/quality.js';

// UI buttons -> game actions
handlers.start = () => startGame();
handlers.toMenu = () => showStartScreen();
handlers.selectMap = (key) => selectMap(key);
handlers.graphicsChanged = () => applyGraphicsSetting();
handlers.pause = () => pauseGame();
handlers.resume = () => resumeGame();
handlers.mapsOpened = () => {
  refreshUi();
  prefetchCity(); // the player is probably about to pick the city: start downloading it quietly
};

// Render & game loop
const timer = new THREE.Timer();

function animate(timestamp) {
  requestAnimationFrame(animate);
  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), 0.05);
  const paused = game.state === 'paused';

  // while paused the world freezes completely: no animation, no scrolling, no particles.
  // updateMusic keeps running so the fade-out to silence can finish.
  if (rig.mixer && !paused) rig.mixer.update(dt);
  if (game.state === 'countdown') updateCountdown(dt);
  if (game.state === 'playing') updatePlaying(dt);

  if (!paused) {
    updateCharacterTransform(dt);
    scrollWorld(dt);
    updateEffects(dt);
  }
  updateMusic(dt);
  if (game.state === 'playing') checkCollisions();
  updateCamera(dt);
  trackFrameRate(dt, game.state === 'playing');

  renderer.render(scene, camera);
}

// The runner is loaded first; Start stays disabled until it (and the chosen map) is ready.
async function loadRunnerAndShowMenu() {
  await loadRunner();
  rig.assetsReady = true;
  rig.character.rotation.y = 0; // faces the camera on the menu
  showStartScreen();

  // While the player looks at the menu, quietly fetch the scooter power-up and the traffic vehicles
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
  idle(() => {
    prepareMusic(); // the track downloads now, so it is ready (and never stutters) when the run starts
    loadBlockModels(); // the roadblock obstacles (they stay as plain blocks if this fails)
    loadScooterAvatar();
    loadTraffic();
  });
}

renderSoundIcons();
renderSettingsUi();
refreshUi();
applyUiState();
updateHud();
applyMapVisuals();
applyGraphicsSetting(); // saved Graphics choice (LOW starts at the lowest quality)
if (settings.map === 'city') loadCity();
loadRunnerAndShowMenu();
requestAnimationFrame(animate);

// Repeat visits load instantly: cache the models / textures / audio (see sw.js)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
