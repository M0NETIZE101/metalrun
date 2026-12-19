// Camera: menu hero shot -> chase camera that adapts to portrait screens (wider FOV, pull-back, damped follow),
// plus fog distances that follow the camera.
import * as THREE from 'three';
import { scene, camera } from '../scene.js';
import { game } from '../state.js';
import { rig } from '../player/rig.js';
import { LANES } from '../config.js';
import { fogBase } from '../world/maps.js';

// ---------- Camera rig ----------
// Menu = close-up "hero" camera that sways around the character; when the run starts it eases into the
// chase camera. The chase camera adapts to the screen shape: on tall (portrait) screens it widens the
// field of view, pulls back and rises so all 3 lanes, both curbs and the whole runner stay in frame.
const CAM_TARGET_Y = 1.0;           // point on the runner the chase camera is anchored to
const CAM_BASE_DIST = 7.21;         // landscape distance (identical to the original fixed camera)
const CAM_BASE_ELEV = 0.333;        // landscape camera height ratio
const CAM_ELEV_PORTRAIT = 0.12;     // extra height on portrait screens
const CAM_FOV = 55;                 // landscape vertical FOV
const CAM_FOV_PORTRAIT = 76;        // vertical FOV on the tallest phones
const CAM_PORTRAIT_START = 0.8;     // aspect (w/h) where portrait adaptation begins ...
const CAM_PORTRAIT_FULL = 0.45;     // ... and where it is fully applied
const CAM_VIEW_HALF_WIDTH = 4.9;    // world half-width that must fit at the runner's depth (curbs are at 4.45)
const CAM_MAX_DIST = 18;
const CAM_FOLLOW_X = 0.25;          // camera follows this fraction of the runner's x (damped, not 1:1)
const LOOK_FOLLOW_X = 0.35;         // ...and looks this fraction toward the runner
const CAM_FOLLOW_SMOOTH = 5;        // higher = snappier follow
const CAM_LOOK_Y = 1.4;
const CAM_LOOK_Z = -4;
const CAM_LOOK_Z_PORTRAIT = -7;     // look further ahead on portrait: the runner sits lower, more road is visible
const FOG_PULL_FACTOR = 0.6;        // how much the fog start/end move out with the camera pull-back
const HERO_FOV = 55;
const HERO_LOOK = new THREE.Vector3(0, 1.15, 0);

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const heroPos = new THREE.Vector3();
const chasePos = new THREE.Vector3();
const chaseLook = new THREE.Vector3();
let camBlend = 0; // 0 = hero (menu), 1 = chase (game)
let camClock = 0;
let camFollowX = 0;
let camLookX = 0;

// Distance / FOV / height for the current screen shape (the same for every lane, so there is no zoom "pumping")
function chaseRig(aspect) {
  const k = THREE.MathUtils.clamp((CAM_PORTRAIT_START - aspect) / (CAM_PORTRAIT_START - CAM_PORTRAIT_FULL), 0, 1);
  const fov = THREE.MathUtils.lerp(CAM_FOV, CAM_FOV_PORTRAIT, k);
  const halfTan = Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect; // horizontal half-extent per unit distance
  const worstLane = Math.abs(LANES[LANES.length - 1]);
  const need = (CAM_VIEW_HALF_WIDTH + CAM_FOLLOW_X * worstLane) / halfTan;
  const dist = THREE.MathUtils.clamp(Math.max(CAM_BASE_DIST, need), CAM_BASE_DIST, CAM_MAX_DIST);
  const elev = CAM_BASE_ELEV + CAM_ELEV_PORTRAIT * k;
  const lookZ = CAM_LOOK_Z + CAM_LOOK_Z_PORTRAIT * k;
  return { fov, dist, elev, lookZ };
}

export function updateCamera(dt) {
  const target = game.state === 'start' ? 0 : 1;
  camBlend += (target - camBlend) * (1 - Math.exp(-3.5 * dt));
  if (Math.abs(target - camBlend) < 0.001) camBlend = target;
  camClock += dt;
  const e = camBlend * camBlend * (3 - 2 * camBlend);

  // damped lateral follow: lane changes shift the view gently instead of whipping it sideways
  const runnerX = rig.character && game.state !== 'start' ? rig.character.position.x : 0;
  const follow = 1 - Math.exp(-CAM_FOLLOW_SMOOTH * dt);
  camFollowX += (runnerX * CAM_FOLLOW_X - camFollowX) * follow;
  camLookX += (runnerX * LOOK_FOLLOW_X - camLookX) * follow;

  const shape = chaseRig(camera.aspect);
  chasePos.set(camFollowX, CAM_TARGET_Y + shape.dist * shape.elev, shape.dist * Math.sqrt(1 - shape.elev * shape.elev));
  chaseLook.set(camLookX, CAM_LOOK_Y, shape.lookZ);

  const heroDist = 5.4 + Math.max(0, 1 - camera.aspect) * 1.4; // close-up, pulled back a bit on portrait phones
  heroPos.set(Math.sin(camClock * 0.6) * 0.9, 1.45, heroDist);

  camPos.copy(heroPos).lerp(chasePos, e);
  camLook.copy(HERO_LOOK).lerp(chaseLook, e);
  const fov = THREE.MathUtils.lerp(HERO_FOV, shape.fov, e);

  if (game.shakeT > 0) {
    game.shakeT -= dt;
    const m = Math.max(0, game.shakeT) * 0.8;
    camPos.x += (Math.random() - 0.5) * m;
    camPos.y += (Math.random() - 0.5) * m;
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  // keep the fog behind obstacles and side walls, however far the camera has pulled back
  const pull = (shape.dist - CAM_BASE_DIST) * e;
  scene.fog.near = fogBase.near + pull * FOG_PULL_FACTOR;
  scene.fog.far = fogBase.far + pull * FOG_PULL_FACTOR;
}
