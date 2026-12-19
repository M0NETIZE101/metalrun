import * as THREE from 'three';

// Scene, camera, renderer, lights and the resize handler
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x181a20);
scene.fog = new THREE.Fog(0x181a20, 30, 90); // near/far are re-set every frame in updateCamera()

// near/far kept tight: a huge range (0.01 .. 5000) makes the road, stripes and curbs flicker on phones
export const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 400);
camera.position.set(0, 3.4, 6.8);

export const renderer = new THREE.WebGLRenderer({ antialias: true });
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
}
onResize();
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);



// Lighting
export const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444455, 2.0);
scene.add(hemiLight);
export const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
dirLight.position.set(6, 12, 6);
scene.add(dirLight);
