// The runner: loads models/run.glb (mesh + run clip) plus the twerk / jump / slide clips.
import * as THREE from 'three';
import { scene } from '../scene.js';
import { game } from '../state.js';
import { LANES } from '../config.js';
import { loadMap } from '../assets.js';
import { rig, switchAnimation } from './rig.js';
import { loadClip } from './clips.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Character: models/run.glb (mesh + run clip)
async function loadCharacterModel() {
  const gltf = await new GLTFLoader().loadAsync('./models/run.glb');
  return { object: gltf.scene, animations: gltf.animations };
}

export async function loadRunner() {
  // JPEG versions are ~5x smaller to download (matters on slow connections); the .png files still work as a fallback
  const loadCharacterMap = async (name, isColor) => (await loadMap(`./models/${name}.jpg`, isColor)) || loadMap(`./models/${name}.png`, isColor);
  const [diffuseMap, normalMap, roughnessMap, metallicMap] = await Promise.all([
    loadCharacterMap('texture_diffuse', true),
    loadCharacterMap('texture_normal', false),
    loadCharacterMap('texture_roughness', false),
    loadCharacterMap('texture_metallic', false),
  ]);

  const material = rig.characterMaterial = new THREE.MeshStandardMaterial({
    map: diffuseMap || null,
    normalMap: normalMap || null,
    roughnessMap: roughnessMap || null,
    metalnessMap: metallicMap || null,
    metalness: metallicMap ? 0.25 : 0.0,
    roughness: roughnessMap ? 0.85 : 0.75,
  });

  const { object: runModel, animations: runClips } = await loadCharacterModel();

  runModel.traverse((child) => {
    if (child.isMesh) {
      child.material = material;
    }
  });

  runModel.scale.setScalar(0.01);
  const initialBox = new THREE.Box3().setFromObject(runModel);
  const size = new THREE.Vector3();
  initialBox.getSize(size);
  if (size.y > 0) {
    runModel.scale.multiplyScalar(2.0 / size.y);
  }

  const box = new THREE.Box3().setFromObject(runModel);
  const center = new THREE.Vector3();
  box.getCenter(center);
  runModel.position.x = LANES[game.lane] - center.x;
  runModel.position.z -= center.z;
  runModel.position.y -= box.min.y;

  runModel.rotation.y = Math.PI;

  rig.character = runModel;
  scene.add(rig.character);
  rig.baseY = rig.character.position.y;
  rig.baseScaleY = rig.character.scale.y;

  rig.mixer = new THREE.AnimationMixer(rig.character);

  if (runClips.length > 0) {
    rig.actions.run = rig.mixer.clipAction(runClips[0]);
  }

  await Promise.all([
    loadClip('twerk', 'twerk'),
    loadClip('jump', 'jump', { once: true, clampUp: true }),
    loadClip('slide', 'slide', { once: true, lockZ: true }),
  ]);

  rig.avatars.foot = { root: rig.character, mixer: rig.mixer, actions: rig.actions, activeAction: null, baseY: rig.baseY, baseScaleY: rig.baseScaleY };
  rig.activeAvatarName = 'foot';

  // Start screen pose: dance if we have it, otherwise idle on the run pose
  switchAnimation(rig.actions.twerk ? 'twerk' : 'run', 0);
}
