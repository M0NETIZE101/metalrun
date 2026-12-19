// Neon Night map: procedural road, glowing curbs / rail posts and the side buildings (all recycled forever).
import * as THREE from 'three';
import { scene } from '../scene.js';
import { game } from '../state.js';
import { LANES } from '../config.js';

export const trackGroup = new THREE.Group();
scene.add(trackGroup);

const groundGeo = new THREE.PlaneGeometry(44, 110);
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x12151c, // darker than the road so the road edges read clearly
  roughness: 0.95,
  metalness: 0.05,
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -0.01, -35);
trackGroup.add(ground);

const roadGeo = new THREE.PlaneGeometry(8.6, 110);
const roadMat = new THREE.MeshStandardMaterial({
  color: 0x353d52,
  roughness: 0.85,
  metalness: 0.05,
  polygonOffset: true, // stops the road / stripes z-fighting on phones with 16-bit depth buffers
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});
const road = new THREE.Mesh(roadGeo, roadMat);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0.005, -35);
trackGroup.add(road);

const stripeGeo = new THREE.BoxGeometry(0.08, 0.02, 2.2);
const stripeMat = new THREE.MeshStandardMaterial({
  color: 0x60a5fa,
  emissive: 0x2563eb,
  emissiveIntensity: 0.6,
  roughness: 0.5,
  polygonOffset: true,
  polygonOffsetFactor: -3,
  polygonOffsetUnits: -3,
});
const laneDividerX = [-1.1, 1.1];
const stripes = [];

laneDividerX.forEach((xPos) => {
  for (let z = 8; z > -56; z -= 5) {
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.set(xPos, 0.02, z);
    trackGroup.add(stripe);
    stripes.push(stripe);
  }
});

// High-contrast road edges: glowing curb bars + rail posts (left cyan, right magenta)
const ROAD_HALF = 4.3;
const RAIL_X = ROAD_HALF + 0.15;
const RAIL_POST_STEP = 6;
const RAIL_POST_COUNT = 15;
const RAIL_PERIOD = RAIL_POST_STEP * RAIL_POST_COUNT;
const railColors = { '-1': 0x22d3ee, '1': 0xf472b6 };
const curbGeo = new THREE.BoxGeometry(0.3, 0.28, 110);
const postGeo = new THREE.BoxGeometry(0.16, 0.75, 0.16);
const railPosts = [];
for (const side of [-1, 1]) {
  const color = railColors[side];
  const glow = new THREE.MeshStandardMaterial({ color: 0x0b1220, emissive: color, emissiveIntensity: 1.4, roughness: 0.4 });
  const curb = new THREE.Mesh(curbGeo, glow);
  curb.position.set(side * RAIL_X, 0.14, -35);
  trackGroup.add(curb);
  for (let i = 0; i < RAIL_POST_COUNT; i++) {
    const post = new THREE.Mesh(postGeo, glow);
    post.position.set(side * RAIL_X, 0.5, 8 - i * RAIL_POST_STEP);
    trackGroup.add(post);
    railPosts.push(post);
  }
}

const markerGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16);
const markerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8 });
LANES.forEach((xPos) => {
  const dot = new THREE.Mesh(markerGeo, markerMat);
  dot.position.set(xPos, 0.02, 0);
  trackGroup.add(dot);
});

// Left & right building blocks forming the walls of the street
export const buildingsGroup = new THREE.Group();
scene.add(buildingsGroup);

const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const buildingMaterials = [
  new THREE.MeshStandardMaterial({ color: 0x44506a, roughness: 0.8, metalness: 0.15 }),
  new THREE.MeshStandardMaterial({ color: 0x4f5c78, roughness: 0.75, metalness: 0.2 }),
  new THREE.MeshStandardMaterial({ color: 0x3a4660, roughness: 0.85, metalness: 0.1 }),
  new THREE.MeshStandardMaterial({ color: 0x566683, roughness: 0.7, metalness: 0.25 }),
];
const windowStripMat = new THREE.MeshStandardMaterial({
  color: 0xfde68a,
  emissive: 0xf59e0b,
  emissiveIntensity: 0.9,
  roughness: 0.3,
});

const buildings = [];
const BUILDING_SPAWN_Z = -86;
const BUILDING_DESPAWN_Z = 14;
const BUILDING_STEP_Z = 8.5;

function createBuilding(side, zPos) {
  const width = 3.6 + Math.random() * 2.4;
  const height = 4.5 + Math.random() * 11.5;
  const depth = 5.5 + Math.random() * 3.0;
  const mat = buildingMaterials[Math.floor(Math.random() * buildingMaterials.length)];

  const container = new THREE.Group();

  const body = new THREE.Mesh(unitBoxGeo, mat);
  body.scale.set(width, height, depth);
  body.position.y = height / 2;
  container.add(body);

  const bandCount = Math.max(1, Math.floor(height / 2.2));
  const innerFaceX = side === -1 ? width / 2 + 0.02 : -(width / 2 + 0.02);
  for (let b = 1; b <= bandCount; b++) {
    const bandY = b * 2.0;
    if (bandY > height - 0.8) break;
    const band = new THREE.Mesh(unitBoxGeo, windowStripMat);
    band.scale.set(0.05, 0.28, depth * 0.72);
    band.position.set(innerFaceX, bandY, 0);
    container.add(band);
  }

  const xOffsetFromRoad = 5.4 + width / 2 + Math.random() * 1.2;
  container.position.set(side * xOffsetFromRoad, 0, zPos);
  container.userData = { side, depth };

  buildingsGroup.add(container);
  buildings.push(container);
}

function randomizeBuilding(bldg, side, zPos) {
  const width = 3.6 + Math.random() * 2.4;
  const height = 4.5 + Math.random() * 11.5;
  const depth = 5.5 + Math.random() * 3.0;
  const mat = buildingMaterials[Math.floor(Math.random() * buildingMaterials.length)];

  const body = bldg.children[0];
  if (body) {
    body.material = mat;
    body.scale.set(width, height, depth);
    body.position.y = height / 2;
  }

  const innerFaceX = side === -1 ? width / 2 + 0.02 : -(width / 2 + 0.02);
  for (let i = 1; i < bldg.children.length; i++) {
    const band = bldg.children[i];
    const bandY = i * 2.0;
    if (bandY <= height - 0.8) {
      band.visible = true;
      band.scale.set(0.05, 0.28, depth * 0.72);
      band.position.set(innerFaceX, bandY, 0);
    } else {
      band.visible = false;
    }
  }

  const xOffsetFromRoad = 5.4 + width / 2 + Math.random() * 1.2;
  bldg.position.set(side * xOffsetFromRoad, 0, zPos);
  bldg.userData.side = side;
  bldg.userData.depth = depth;
}

for (const side of [-1, 1]) {
  for (let i = 0; i < 11; i++) {
    createBuilding(side, 6 - i * BUILDING_STEP_Z);
  }
}



export function scrollNeon(dt) {
  for (let i = 0; i < railPosts.length; i++) {
    railPosts[i].position.z += game.speed * dt;
    if (railPosts[i].position.z > 9) railPosts[i].position.z -= RAIL_PERIOD;
  }

  for (let i = 0; i < stripes.length; i++) {
    stripes[i].position.z += game.speed * dt;
    if (stripes[i].position.z > 9) {
      stripes[i].position.z -= 55;
    }
  }

  for (let i = 0; i < buildings.length; i++) {
    const bldg = buildings[i];
    bldg.position.z += game.speed * dt;

    if (bldg.position.z > BUILDING_DESPAWN_Z) {
      const side = bldg.userData.side;
      let minZ = BUILDING_SPAWN_Z;
      for (let j = 0; j < buildings.length; j++) {
        if (buildings[j].userData.side === side && buildings[j].position.z < minZ) {
          minZ = buildings[j].position.z;
        }
      }
      randomizeBuilding(bldg, side, minZ - BUILDING_STEP_Z);
    }
  }
}
