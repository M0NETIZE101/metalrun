// Obstacles: low (jump), tall (change lane), overhead (slide) blocks. While the player rides the scooter
// they are replaced by traffic vehicles (see traffic.js). Recycled along -Z.
import * as THREE from 'three';
import { scene } from '../scene.js';
import { game } from '../state.js';
import { LANES, BASE_SPEED, SWAP_OBSTACLES_BEYOND_Z } from '../config.js';
import { carModels, makeCar } from './traffic.js';

export const obstaclesGroup = new THREE.Group();
scene.add(obstaclesGroup);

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

// Every obstacle is a group: a block mesh plus (lazily created) vehicle instances. One of them is visible.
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

function configureObstacle(obs, laneIndex, zPos) {
  const u = obs.userData;
  obs.position.set(LANES[laneIndex], 0, zPos);
  if (mode === 'traffic' && carModels.length > 0) {
    const idx = Math.floor(Math.random() * carModels.length);
    const m = carModels[idx];
    if (!u.cars[idx]) {
      u.cars[idx] = makeCar(idx);
      obs.add(u.cars[idx]);
    }
    const car = u.cars[idx];
    for (const c of u.cars) if (c) c.visible = c === car;
    car.rotation.y = 0; // the models' fronts point to +Z, i.e. toward the player: oncoming traffic
    u.block.visible = false;
    u.lane = laneIndex;
    u.type = 'car';
    u.yMin = 0;
    u.yMax = m.height * 0.95;
    u.halfDepth = m.length / 2;
  } else {
    const type = pickObstacleType();
    const def = OBSTACLE_TYPES[type];
    for (const c of u.cars) if (c) c.visible = false;
    u.block.visible = true;
    u.block.geometry = def.geo;
    u.block.material = def.mat;
    u.block.position.y = (def.yMin + def.yMax) / 2;
    u.lane = laneIndex;
    u.type = type;
    u.yMin = def.yMin;
    u.yMax = def.yMax;
    u.halfDepth = def.depth / 2;
  }
}

function createObstacle(laneIndex, zPos) {
  const obs = new THREE.Group();
  const block = new THREE.Mesh();
  obs.add(block);
  obs.userData = { block, cars: [] };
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
