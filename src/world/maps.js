// Map selection: which world is visible, sky / fog / lights, and loading the Cartoon City on demand.
import { scene, hemiLight, dirLight } from '../scene.js';
import { game, settings, persist, emit } from '../state.js';
import { trackGroup, buildingsGroup } from './neonTrack.js';
import { cityGroup, cityInfo, buildCity, getCityEnvironment } from './city.js';

// Fog distances measured from the *default* chase camera. cameraRig.js pushes them out as the camera pulls back.
export const fogBase = { near: 30, far: 90 };

export function loadCity() {
  if (cityInfo.promise) return cityInfo.promise;
  cityInfo.state = 'loading';
  emit('assets-changed');
  cityInfo.promise = buildCity()
    .then(() => { cityInfo.state = 'ready'; })
    .catch((err) => {
      console.error('Cartoon City failed to load:', err);
      cityInfo.state = 'error';
      cityInfo.promise = null;
      settings.map = 'neon';
    })
    .finally(() => applyMapVisuals());
  return cityInfo.promise;
}

export function applyMapVisuals() {
  const city = settings.map === 'city' && cityInfo.state === 'ready';
  trackGroup.visible = !city;
  buildingsGroup.visible = !city;
  cityGroup.visible = city;

  const sky = city ? 0xa9d6f5 : 0x181a20;
  scene.background.set(sky);
  scene.fog.color.set(sky);
  fogBase.near = 30;
  fogBase.far = city ? 92 : 90;
  hemiLight.intensity = city ? 2.2 : 2.0;
  dirLight.intensity = city ? 2.2 : 2.5;
  scene.environment = city ? getCityEnvironment() : null;
  scene.environmentIntensity = 0.5;

  emit('assets-changed');
}

export function selectMap(key) {
  if (game.state === 'playing') return;
  settings.map = key;
  persist('map');
  if (key === 'city' && cityInfo.state !== 'ready') loadCity();
  applyMapVisuals();
}
