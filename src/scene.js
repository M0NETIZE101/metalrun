import * as THREE from 'three';

// Scene, camera, renderer, lights, resize handler and render quality
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x181a20);
scene.fog = new THREE.Fog(0x181a20, 30, 90); // near/far are re-set every frame in updateCamera()

// near/far kept tight: a huge range (0.01 .. 5000) makes the road, stripes and curbs flicker on phones
export const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 400);
camera.position.set(0, 3.4, 6.8);

// Render quality. Phones start with a lower pixel ratio, and gameplay/quality.js steps it down further if the
// frame rate drops. fogScale pulls the view distance in at the lower levels (fewer buildings to draw).
const dpr = window.devicePixelRatio || 1;
const coarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
const BASE_PIXEL_RATIO = Math.min(dpr, coarsePointer ? 1.5 : 2);
export const quality = { level: 0, pixelRatio: BASE_PIXEL_RATIO, fogScale: 1 };
const QUALITY_LEVELS = [
  { pixelRatio: BASE_PIXEL_RATIO, fogScale: 1 },
  { pixelRatio: Math.min(BASE_PIXEL_RATIO, 1.25), fogScale: 0.88 },
  { pixelRatio: 1, fogScale: 0.76 },
];

// MSAA is expensive on high-density screens, where the extra pixels already hide jaggies
export const renderer = new THREE.WebGLRenderer({ antialias: dpr < 2 });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.style.display = 'block';
renderer.domElement.style.touchAction = 'none';
document.body.appendChild(renderer.domElement);
camera.lookAt(0, 1.4, -4);

// Resize: keeps aspect + renderer size in sync (also on rotation and mobile browser-bar changes).
// The field of view itself is set per frame by the chase rig (see gameplay/cameraRig.js).
export function onResize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.setSize(w, h);
}
onResize();
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

export function setQualityLevel(level) {
  const l = Math.max(0, Math.min(QUALITY_LEVELS.length - 1, level));
  quality.level = l;
  quality.pixelRatio = QUALITY_LEVELS[l].pixelRatio;
  quality.fogScale = QUALITY_LEVELS[l].fogScale;
  onResize();
}
export const MAX_QUALITY_LEVEL = QUALITY_LEVELS.length - 1;

// Compiles shaders and uploads textures for an object up front, so the first frame it appears in doesn't hitch.
// (Called while the menu / "Loading..." button is showing.)
export async function warmUp(object) {
  const wasVisible = object.visible;
  object.visible = true;
  try {
    object.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) for (const key of ['map', 'normalMap', 'emissiveMap']) if (m[key]) renderer.initTexture(m[key]);
    });
    if (renderer.compileAsync) await renderer.compileAsync(object, camera, scene);
  } catch (err) {
    /* warm-up is an optimisation only */
  } finally {
    object.visible = wasVisible;
  }
}

// Lighting
export const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444455, 2.0);
scene.add(hemiLight);
export const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
dirLight.position.set(6, 12, 6);
scene.add(dirLight);
