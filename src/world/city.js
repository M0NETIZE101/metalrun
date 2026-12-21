// Cartoon City map: loads models/CartoonCity/city_pack.glb + textures and scrolls an endless street.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { scene, renderer, quality, warmUp } from '../scene.js';
import { game, emit } from '../state.js';
import { loadMap } from '../assets.js';

// Cartoon City map state: 'idle' | 'loading' | 'ready' | 'error' (read by maps.js and the menu)
export const cityInfo = { state: 'idle', promise: null, progress: 0 };

const CITY_DIR = './models/CartoonCity/';
const CITY_ROAD_HALF = 4.4;      // 4 x 2.2 units: lane lines land on x = +-1.1 (and +-3.3)
const CITY_CURB_H = 0.2;
const CITY_FACADE_X = 7.4;       // where building fronts stand
const CITY_TREE_X = 5.6;
const CITY_STRIP_LEN = 150;
const CITY_ROAD_TILE_LEN = 6.0;
const CITY_SIDEWALK_TILE = 3.8;
const CITY_SPAWN_Z = -78;  // fog hides the far end; lower render-quality levels shorten it (see scene.js)
const CITY_DESPAWN_Z = 8;
export const CITY_FILES = [CITY_DIR + 'city_pack.glb', CITY_DIR + 'textures/road_diffuse.jpg', CITY_DIR + 'textures/road_normal.jpg', CITY_DIR + 'textures/sidewalk_diffuse.jpg', CITY_DIR + 'textures/sidewalk_normal.jpg'];
const citySpawnZ = () => CITY_SPAWN_Z * quality.fogScale;

// idle (recycled) buildings / trees, so the street never allocates new objects while you run
const buildingPool = [];
const treePool = [];

export const cityGroup = new THREE.Group();
cityGroup.visible = false;
scene.add(cityGroup);

let cityEnvTex = null;
const cityScrollTextures = [];
const cityModels = [];
let cityTree = null;
const cityBuildings = { '-1': [], '1': [] };
const cityTrees = { '-1': [], '1': [] };

export function getCityEnvironment() {
  if (!cityEnvTex) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      cityEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch (err) {
      console.warn('Could not build city environment map:', err);
    }
  }
  return cityEnvTex;
}

function setupScrollTexture(tex, repeatX, tileLen, mirrorX) {
  if (!tex) return;
  tex.wrapS = mirrorX ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, CITY_STRIP_LEN / tileLen);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  cityScrollTextures.push({ tex, tileLen });
}

function addCityStrip(width, x, y, material) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, CITY_STRIP_LEN), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, 12 - CITY_STRIP_LEN / 2);
  cityGroup.add(mesh);
}

function modelPlacement(node, frontAlongZ) {
  node.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(node);
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  // origin = bottom centre of the facade (buildings) / of the trunk (tree)
  return { node, len: size.x, shift: new THREE.Vector3(-c.x, -box.min.y, frontAlongZ ? -box.max.z : -c.z) };
}

function setProgress(value) {
  if (value - cityInfo.progress < 0.02 && value < 1) return;
  cityInfo.progress = value;
  emit('assets-changed');
}

export async function buildCity() {
  cityInfo.progress = 0;
  // start the model download first (it is the big one), then the 4 textures, in parallel
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltfPromise = loader.loadAsync(CITY_DIR + 'city_pack.glb', (e) => {
    if (e.lengthComputable && e.total > 0) setProgress(0.05 + 0.75 * (e.loaded / e.total));
  });
  const [roadMap, roadNormal, walkMap, walkNormal] = await Promise.all([
    loadMap(CITY_DIR + 'textures/road_diffuse.jpg', true),
    loadMap(CITY_DIR + 'textures/road_normal.jpg', false),
    loadMap(CITY_DIR + 'textures/sidewalk_diffuse.jpg', true),
    loadMap(CITY_DIR + 'textures/sidewalk_normal.jpg', false),
  ]);
  setProgress(0.82);

  const gltf = await gltfPromise;
  setProgress(0.9);
  gltf.scene.updateMatrixWorld(true);

  for (const name of ['bld_A', 'bld_B', 'bld_C', 'bld_D']) {
    const node = gltf.scene.getObjectByName(name);
    if (node) cityModels.push(modelPlacement(node, true));
  }
  if (cityModels.length === 0) throw new Error('city_pack.glb has no bld_* nodes');
  const treeNode = gltf.scene.getObjectByName('tree');
  if (treeNode) cityTree = modelPlacement(treeNode, false);

  // Road: the texture has one dashed centre line per 2.2 units, mirrored so tiles never show a seam
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadMap || null,
    normalMap: roadNormal || null,
    color: roadMap ? 0xffffff : 0x3a3f4a,
    roughness: 0.92,
    metalness: 0,
  });
  setupScrollTexture(roadMap, (CITY_ROAD_HALF * 2) / 2.2, CITY_ROAD_TILE_LEN, true);
  setupScrollTexture(roadNormal, (CITY_ROAD_HALF * 2) / 2.2, CITY_ROAD_TILE_LEN, true);
  addCityStrip(CITY_ROAD_HALF * 2, 0, 0.005, roadMat);

  // Sidewalks (also the ground under the buildings), slightly raised to form a curb
  const walkW = 12;
  const walkMat = new THREE.MeshStandardMaterial({
    map: walkMap || null,
    normalMap: walkNormal || null,
    color: walkMap ? 0xffffff : 0x8b8f98,
    roughness: 0.9,
    metalness: 0,
  });
  setupScrollTexture(walkMap, walkW / CITY_SIDEWALK_TILE, CITY_SIDEWALK_TILE, false);
  setupScrollTexture(walkNormal, walkW / CITY_SIDEWALK_TILE, CITY_SIDEWALK_TILE, false);
  // yellow curb face + painted top edge: stays readable against grey asphalt and pale sidewalks
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xffd21f, emissive: 0x6b4a00, emissiveIntensity: 0.5, roughness: 0.6, side: THREE.DoubleSide });
  const curbTopMat = new THREE.MeshStandardMaterial({
    color: 0xffe45c, emissive: 0x6b4a00, emissiveIntensity: 0.5, roughness: 0.6,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  for (const side of [-1, 1]) {
    addCityStrip(walkW, side * (CITY_ROAD_HALF + walkW / 2), CITY_CURB_H, walkMat);
    const curb = new THREE.Mesh(new THREE.PlaneGeometry(CITY_STRIP_LEN, CITY_CURB_H), curbMat);
    curb.rotation.y = Math.PI / 2;
    curb.position.set(side * CITY_ROAD_HALF, CITY_CURB_H / 2, 12 - CITY_STRIP_LEN / 2);
    cityGroup.add(curb);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.3, CITY_STRIP_LEN), curbTopMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(side * (CITY_ROAD_HALF + 0.15), CITY_CURB_H + 0.01, 12 - CITY_STRIP_LEN / 2);
    cityGroup.add(edge);
  }

  for (const side of [-1, 1]) {
    fillStrip(cityBuildings[side], () => spawnCityBuilding(side), 0.3);
    if (cityTree) fillStrip(cityTrees[side], () => spawnCityTree(side), 0);
  }

  // compile the shaders and upload the textures now, behind the "Loading..." button, instead of hitching on the first frames
  await warmUp(cityGroup);
  cityInfo.progress = 1;
}

function spawnCityBuilding(side) {
  const idx = Math.floor(Math.random() * cityModels.length);
  const m = cityModels[idx];
  if (!buildingPool[idx]) buildingPool[idx] = [];
  let obj = buildingPool[idx].pop();
  if (!obj) {
    obj = new THREE.Group();
    const inner = m.node.clone(true); // shares geometry + the atlas material with the template
    inner.position.add(m.shift);
    obj.add(inner);
  }
  // models face +Z; turn the front toward the road
  obj.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  obj.scale.x = Math.random() < 0.5 ? -1 : 1; // mirrored variant
  obj.position.x = side * CITY_FACADE_X;
  return { obj, len: m.len, release: () => buildingPool[idx].push(obj) };
}

function spawnCityTree(side) {
  let obj = treePool.pop();
  if (!obj) {
    obj = new THREE.Group();
    const inner = cityTree.node.clone(true);
    inner.position.add(cityTree.shift);
    obj.add(inner);
    obj.scale.setScalar(0.6);
  }
  obj.rotation.y = Math.random() * Math.PI * 2;
  obj.position.set(side * CITY_TREE_X, CITY_CURB_H, 0);
  return { obj, len: 13 + Math.random() * 7, release: () => treePool.push(obj) };
}

// Keeps a strip of items (sorted near -> far along -Z) filled out to CITY_SPAWN_Z
function fillStrip(list, spawn, gap) {
  const last = list[list.length - 1];
  let far = last ? last.obj.position.z - last.len / 2 : 16;
  while (far > citySpawnZ()) {
    const item = spawn();
    item.obj.position.z = far - gap - item.len / 2;
    cityGroup.add(item.obj);
    list.push(item);
    far = item.obj.position.z - item.len / 2;
  }
}

function advanceStrip(list, dz, spawn, gap) {
  for (let i = 0; i < list.length; i++) list[i].obj.position.z += dz;
  while (list.length && list[0].obj.position.z - list[0].len / 2 > CITY_DESPAWN_Z) {
    const done = list.shift();
    cityGroup.remove(done.obj);
    done.release();
  }
  fillStrip(list, spawn, gap);
}

export function scrollCity(dt) {
  const dz = game.speed * dt;
  for (const s of cityScrollTextures) {
    s.tex.offset.y = (s.tex.offset.y + dz / s.tileLen) % 1;
  }
  for (const side of [-1, 1]) {
    advanceStrip(cityBuildings[side], dz, () => spawnCityBuilding(side), 0.3);
    if (cityTree) advanceStrip(cityTrees[side], dz, () => spawnCityTree(side), 0);
  }
}

// Map selection / visuals
