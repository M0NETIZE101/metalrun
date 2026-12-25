// Obstacles: low (jump), tall (change lane), overhead (slide) blocks. The low and overhead kinds use real
// roadblock models (models/roadblockjump.glb = jersey barrier, models/roadblockslide.glb = trestle barricade)
// once they have loaded in the background; until then (and for `tall`) the plain blocks are shown. While the
// player rides the scooter everything becomes traffic vehicles (see traffic.js). Recycled along -Z.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { scene, warmUp } from '../scene.js';
import { game } from '../state.js';
import { LANES, BASE_SPEED, SWAP_OBSTACLES_BEYOND_Z, OVERHEAD_PANEL_BOTTOM, OBSTACLE_MIN_HALF_DEPTH } from '../config.js';
import { carModels, makeCar } from './traffic.js';

export const obstaclesGroup = new THREE.Group();
scene.add(obstaclesGroup);

// Collision boxes - also the visuals for `tall` and for any kind whose model has not loaded (yet).
const OBSTACLE_TYPES = {
  low: {
    geo: new THREE.BoxGeometry(1.3, 0.7, 0.7),
    mat: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 }),
    yMin: 0, yMax: 0.7, depth: 0.7,
  },
  tall: {
    geo: new THREE.BoxGeometry(1.3, 1.8, 0.9),
    mat: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }),
    yMin: 0, yMax: 1.8, depth: 0.9,
  },
  overhead: {
    geo: new THREE.BoxGeometry(1.3, 0.5, 0.7),
    mat: new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.4, emissive: 0x6d28d9, emissiveIntensity: 0.35 }),
    yMin: 1.1, yMax: 1.6, depth: 0.7,
  },
};

// Roadblock models, filled in by loadBlockModels(): { node, shift, scale, yMin, yMax, halfDepth } or null.
export const blockModels = { low: null, overhead: null };
const blockModelInfo = { state: 'idle', promise: null };

// Loads the roadblock models in the background (main.js calls this while the player is still at the menu).
// If a model fails to load the matching obstacle simply stays a plain block.
export function loadBlockModels() {
  if (blockModelInfo.promise) return blockModelInfo.promise;
  blockModelInfo.state = 'loading';
  const defs = [
    ['low', './models/roadblockjump.glb'],       // jersey barrier: sits on the road, jump over it
    ['overhead', './models/roadblockslide.glb'], // trestle barricade: scaled so the panel lines up with the spec
  ];
  blockModelInfo.promise = Promise.all(defs.map(async ([type, url]) => {
    const node = (await new GLTFLoader().loadAsync(url)).scene;
    node.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(node);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    let scale = 1;
    let yMin = 0;
    let yMax = size.y;

    if (type === 'overhead') {
      // The horizontal panel is the obstacle; find it (its mesh is called 'Barrier*') and scale the whole
      // barricade so the panel's lower edge sits at OVERHEAD_PANEL_BOTTOM. The A-frame legs stay on the road.
      let panel = null;
      node.traverse((child) => { if (child.isMesh && !panel && /barrier/i.test(child.name)) panel = child; });
      const panelBox = panel ? new THREE.Box3().setFromObject(panel) : box;
      scale = OVERHEAD_PANEL_BOTTOM / Math.max(panelBox.min.y, 0.01);
      yMin = OVERHEAD_PANEL_BOTTOM;
      yMax = panelBox.max.y * scale;
      // The stock model is flat grey; tint it so it reads as a hazard at gameplay speed.
      node.traverse((child) => { if (child.isMesh && child.material) child.material.color.setHex(0xff9a3d); });
    }

    blockModels[type] = {
      node,
      shift: new THREE.Vector3(-c.x, -box.min.y, -c.z), // centred on x / z, standing on y = 0
      scale,
      yMin,
      yMax,
      halfDepth: Math.max((size.z * scale) / 2, OBSTACLE_MIN_HALF_DEPTH),
    };
  }))
    .then(async () => {
      // compile shaders / upload textures now so the first roadblock that appears does not hitch
      const sample = new THREE.Group();
      sample.add(makeBlock(blockModels.low), makeBlock(blockModels.overhead));
      await warmUp(sample);
      blockModelInfo.state = 'ready';
    })
    .catch((err) => {
      console.error('Roadblock models failed to load (obstacles stay as blocks):', err);
      blockModelInfo.state = 'error';
    });
  return blockModelInfo.promise;
}

// a fresh roadblock instance of `type` (shares geometry + materials), standing on y = 0, centred
function makeBlock(entry) {
  const holder = new THREE.Group();
  const inner = entry.node.clone(true);
  inner.position.add(entry.shift);
  holder.add(inner);
  holder.scale.setScalar(entry.scale);
  return holder;
}

// Every obstacle is a group: a plain block mesh plus (lazily created) roadblock and vehicle instances.
// Exactly one of them is visible.
export const obstacles = [];
const SPAWN_Z = -46;
const DESPAWN_Z = 8;
const OBSTACLE_SPACING_Z = 14;
let mode = 'blocks'; // 'blocks' | 'traffic'

function pickObstacleType() {
  const r = Math.random();
  if (r < 0.4) return 'low';
  if (r < 0.7) return 'tall';
  return 'overhead';
}

function hideAllVisuals(u) {
  u.block.visible = false;
  for (const c of u.cars) if (c) c.visible = false;
  for (const b of Object.values(u.blocks)) b.visible = false;
}

function configureObstacle(obs, laneIndex, zPos) {
  const u = obs.userData;
  obs.position.set(LANES[laneIndex], 0, zPos);
  u.lane = laneIndex;

  if (mode === 'traffic' && carModels.length > 0) {
    const idx = Math.floor(Math.random() * carModels.length);
    const m = carModels[idx];
    if (!u.cars[idx]) {
      u.cars[idx] = makeCar(idx);
      obs.add(u.cars[idx]);
    }
    hideAllVisuals(u);
    u.cars[idx].visible = true;
    u.cars[idx].rotation.y = 0; // the models' fronts point to +Z, i.e. toward the player: oncoming traffic
    u.type = 'car';
    u.yMin = 0;
    u.yMax = m.height * 0.95;
    u.halfDepth = m.length / 2;
    return;
  }

  const type = pickObstacleType();
  const def = OBSTACLE_TYPES[type];
  const model = blockModels[type];
  hideAllVisuals(u);

  if (model) {
    // real roadblock (low = jersey barrier, overhead = trestle barricade); collision comes from the model
    if (!u.blocks[type]) {
      u.blocks[type] = makeBlock(model);
      obs.add(u.blocks[type]);
    }
    u.blocks[type].visible = true;
    u.yMin = model.yMin;
    u.yMax = model.yMax;
    u.halfDepth = model.halfDepth;
  } else {
    // plain block (always for `tall`, or while the roadblock models are still loading / failed)
    u.block.visible = true;
    u.block.geometry = def.geo;
    u.block.material = def.mat;
    u.block.position.y = (def.yMin + def.yMax) / 2;
    u.yMin = def.yMin;
    u.yMax = def.yMax;
    u.halfDepth = def.depth / 2;
  }
  u.type = type;
}

function createObstacle(laneIndex, zPos) {
  const obs = new THREE.Group();
  const block = new THREE.Mesh();
  obs.add(block);
  obs.userData = { block, cars: [], blocks: {} };
  configureObstacle(obs, laneIndex, zPos);
  obstaclesGroup.add(obs);
  obstacles.push(obs);
}

function resetObstacle(obs, zPos) {
  configureObstacle(obs, Math.floor(Math.random() * LANES.length), zPos);
}

export function layoutObstacles() {
  obstacles.forEach((obs, i) => resetObstacle(obs, -22 - i * OBSTACLE_SPACING_Z));
}

export function getObstacleMode() {
  return mode;
}

// 'traffic' while riding the scooter, 'blocks' otherwise. Far obstacles swap at once (hidden by the fog),
// near ones swap when they are recycled, so nothing visibly pops in front of the player.
export function setObstacleMode(next) {
  if (next === mode) return;
  mode = next;
  for (const obs of obstacles) {
    if (obs.position.z < SWAP_OBSTACLES_BEYOND_Z) configureObstacle(obs, obs.userData.lane, obs.position.z);
  }
}

for (let i = 0; i < 4; i++) {
  createObstacle(Math.floor(Math.random() * LANES.length), -22 - i * OBSTACLE_SPACING_Z);
}

export function scrollObstacles(dt) {
  // Gaps between obstacles widen as speed rises so reaction time stays fair
  const gap = OBSTACLE_SPACING_Z + (game.speed - BASE_SPEED) * 0.9;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    obs.position.z += game.speed * dt;

    if (obs.position.z > DESPAWN_Z) {
      let minZ = SPAWN_Z;
      for (let j = 0; j < obstacles.length; j++) {
        if (obstacles[j].position.z < minZ) minZ = obstacles[j].position.z;
      }
      resetObstacle(obs, minZ - gap);
    }
  }
}
