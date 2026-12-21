// Traffic vehicles (models/traffic.glb): 4 low-poly cars + a quirky junk-car. They replace the plain
// obstacle blocks while the player is riding the scooter. Loaded in the background after the menu appears.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { warmUp } from '../scene.js';
import { TRAFFIC_CAR_WIDTH } from '../config.js';

export const trafficInfo = { state: 'idle', promise: null }; // idle | loading | ready | error
export const carModels = []; // { node, shift, scale, height, length }

export function loadTraffic() {
  if (trafficInfo.promise) return trafficInfo.promise;
  trafficInfo.state = 'loading';
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  trafficInfo.promise = loader.loadAsync('./models/traffic.glb')
    .then(async (gltf) => {
      gltf.scene.updateMatrixWorld(true);
      for (const node of gltf.scene.children) {
        if (!node.name.startsWith('car_')) continue;
        const box = new THREE.Box3().setFromObject(node);
        const size = box.getSize(new THREE.Vector3());
        const c = box.getCenter(new THREE.Vector3());
        const scale = TRAFFIC_CAR_WIDTH / size.x; // all vehicles are the same width: one lane fits any of them
        carModels.push({ node, shift: new THREE.Vector3(-c.x, -box.min.y, -c.z), scale, height: size.y * scale, length: size.z * scale });
      }
      if (carModels.length === 0) throw new Error('traffic.glb has no car_* nodes');
      // compile shaders / upload textures now so the first car that appears does not hitch
      const sample = new THREE.Group();
      carModels.forEach((_, i) => sample.add(makeCar(i)));
      await warmUp(sample);
      trafficInfo.state = 'ready';
    })
    .catch((err) => {
      console.error('Traffic models failed to load (obstacles stay as blocks):', err);
      trafficInfo.state = 'error';
    });
  return trafficInfo.promise;
}

// a fresh instance of vehicle `index` (shares geometry + materials), wheels on y = 0, centred, front toward +Z
export function makeCar(index) {
  const m = carModels[index];
  const holder = new THREE.Group();
  const inner = m.node.clone(true);
  inner.position.add(m.shift);
  holder.add(inner);
  holder.scale.setScalar(m.scale);
  const car = new THREE.Group();
  car.add(holder);
  return car;
}
