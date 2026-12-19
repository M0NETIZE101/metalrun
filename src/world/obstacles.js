// Obstacles: low (jump), tall (change lane), overhead (slide). Recycled along -Z.
import * as THREE from 'three';
import { scene } from '../scene.js';
import { game } from '../state.js';
import { LANES, BASE_SPEED } from '../config.js';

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

export const obstacles = [];
const SPAWN_Z = -46;
const DESPAWN_Z = 8;
const OBSTACLE_SPACING_Z = 14;

function pickObstacleType() {
  const r = Math.random();
  if (r < 0.4) return 'low';
  if (r < 0.7) return 'tall';
  return 'overhead';
}

function configureObstacle(mesh, laneIndex, zPos) {
  const type = pickObstacleType();
  const def = OBSTACLE_TYPES[type];
  mesh.geometry = def.geo;
  mesh.material = def.mat;
  mesh.position.set(LANES[laneIndex], (def.yMin + def.yMax) / 2, zPos);
  mesh.userData = {
    lane: laneIndex,
    type,
    yMin: def.yMin,
    yMax: def.yMax,
    halfDepth: def.depth / 2,
  };
}

function createObstacle(laneIndex, zPos) {
  const mesh = new THREE.Mesh();
  configureObstacle(mesh, laneIndex, zPos);
  obstaclesGroup.add(mesh);
  obstacles.push(mesh);
}

function resetObstacle(obs, zPos) {
  configureObstacle(obs, Math.floor(Math.random() * LANES.length), zPos);
}

export function layoutObstacles() {
  obstacles.forEach((obs, i) => resetObstacle(obs, -22 - i * OBSTACLE_SPACING_Z));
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
