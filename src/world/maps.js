// Map selection: which world is visible, sky / fog / lights, and loading the Cartoon City on demand.
import { scene, hemiLight, dirLight, quality } from '../scene.js';
import { game, settings, persist, emit } from '../state.js';
import { trackGroup, buildingsGroup } from './neonTrack.js';
import { cityGroup, cityInfo, buildCity, getCityEnvironment, CITY_FILES } from './city.js';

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
  // shorter view distance at lower render-quality levels = fewer buildings to draw
  fogBase.near = 30 * quality.fogScale;
  fogBase.far = (city ? 82 : 90) * quality.fogScale;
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

// Warms the browser cache with the city files (low priority) once the player opens the map picker, so choosing the
// city afterwards is quick even on a slow connection. Skipped when the browser asks to save data.
let prefetched = false;
export function prefetchCity() {
  if (prefetched || cityInfo.state !== 'idle') return;
  prefetched = true;
  if (navigator.connection && navigator.connection.saveData) return;
  for (const url of CITY_FILES) {
    fetch(url, { priority: 'low' }).then((r) => r.arrayBuffer()).catch(() => {});
  }
}
