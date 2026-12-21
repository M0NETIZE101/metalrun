// The scooter power-up: a spinning, bobbing scooter with a glowing ring that scrolls down one random lane.
import * as THREE from 'three';
import { scene } from '../scene.js';
import { game } from '../state.js';
import { LANES, PICKUP_SPAWN_Z } from '../config.js';
import { obstacles } from './obstacles.js';

export const pickupGroup = new THREE.Group();
pickupGroup.visible = false;
scene.add(pickupGroup);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(1.0, 0.07, 8, 36),
  new THREE.MeshBasicMaterial({ color: 0xffe45c, transparent: true, opacity: 0.9, depthWrite: false })
);
ring.rotation.x = Math.PI / 2;
ring.position.y = 0.06;
pickupGroup.add(ring);

const spinner = new THREE.Group();
pickupGroup.add(spinner);

export const pickup = { active: false, lane: 0 };

export function setPickupModel(object) {
  spinner.clear();
  spinner.add(object);
}
export function hasPickupModel() {
  return spinner.children.length > 0;
}

// Appears far ahead in a lane that has no obstacle nearby. Returns false if every lane is busy right now.
export function spawnPickup() {
  const free = [];
  for (let lane = 0; lane < LANES.length; lane++) {
    if (!obstacles.some((o) => o.userData.lane === lane && Math.abs(o.position.z - PICKUP_SPAWN_Z) < 12)) free.push(lane);
  }
  if (free.length === 0) return false;
  pickup.lane = free[Math.floor(Math.random() * free.length)];
  pickup.active = true;
  pickupGroup.position.set(LANES[pickup.lane], 0, PICKUP_SPAWN_Z);
  pickupGroup.visible = true;
  return true;
}

export function clearPickup() {
  pickup.active = false;
  pickupGroup.visible = false;
}

// returns 'missed' once it has scrolled past the player
export function updatePickup(dt, seconds) {
  if (!pickup.active) return null;
  pickupGroup.position.z += game.speed * dt;
  spinner.rotation.y += dt * 1.8;
  spinner.position.y = 0.3 + Math.sin(seconds * 3) * 0.12;
  ring.scale.setScalar(1 + 0.08 * Math.sin(seconds * 5));
  if (pickupGroup.position.z > 8) {
    clearPickup();
    return 'missed';
  }
  return null;
}
