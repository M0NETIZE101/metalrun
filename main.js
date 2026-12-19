// METAL RUN 69 - entry point: loads everything in order, wires the UI to the game and runs the frame loop.
// Folder map:
//   src/config.js, src/state.js       tuning constants, shared state + settings + tiny event bus
//   src/scene.js, src/assets.js       three.js scene / camera / renderer / lights, texture loader
//   src/ui.js, src/audio.js           menu / HUD / modals (plain DOM), sound
//   src/world/*                       Neon Night track, Cartoon City, obstacles, map switching, scrolling
//   src/player/*                      the runner, animation clips, scooter ride mode
//   src/gameplay/*                    game flow, controls, per-frame update, camera rig
import * as THREE from 'three';
import { renderer, scene, camera } from './src/scene.js';
import { game, settings } from './src/state.js';
import { handlers, renderSoundIcons } from './src/ui.js';
import './src/audio.js';
import './src/world/neonTrack.js';
import './src/world/obstacles.js';
import { applyMapVisuals, selectMap, loadCity } from './src/world/maps.js';
import { scrollWorld } from './src/world/scroll.js';
import { rig } from './src/player/rig.js';
import { loadRunner } from './src/player/runner.js';
import { loadScooterAvatar, selectAvatar } from './src/player/scooter.js';
import { showStartScreen, startGame, updateCountdown, updateHud, applyUiState, refreshUi } from './src/gameplay/flow.js';
import './src/gameplay/controls.js';
import { updatePlaying, updateCharacterTransform, checkCollisions } from './src/gameplay/update.js';
import { updateCamera } from './src/gameplay/cameraRig.js';

// UI buttons -> game actions
handlers.start = () => startGame();
handlers.toMenu = () => showStartScreen();
handlers.selectMap = (key) => selectMap(key);
handlers.toggleAvatar = () => selectAvatar(settings.avatar === 'scooter' ? 'foot' : 'scooter');
handlers.mapsOpened = () => refreshUi();

// Render & game loop
const timer = new THREE.Timer();

function animate(timestamp) {
  requestAnimationFrame(animate);
  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), 0.05);

  if (rig.mixer) rig.mixer.update(dt);
  if (game.state === 'countdown') updateCountdown(dt);
  if (game.state === 'playing') updatePlaying(dt);

  updateCharacterTransform(dt);
  scrollWorld(dt);
  if (game.state === 'playing') checkCollisions();
  updateCamera(dt);

  renderer.render(scene, camera);
}

// The runner is loaded in the background; Start stays disabled until it (and the chosen map / avatar) is ready.
async function loadRunnerAndShowMenu() {
  await loadRunner();
  rig.assetsReady = true;
  rig.character.rotation.y = 0; // faces the camera on the menu
  showStartScreen();
  if (settings.avatar === 'scooter') loadScooterAvatar();
}

renderSoundIcons();
refreshUi();
applyUiState();
updateHud();
applyMapVisuals();
if (settings.map === 'city') loadCity();
loadRunnerAndShowMenu();
requestAnimationFrame(animate);
