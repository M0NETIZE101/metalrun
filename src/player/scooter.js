// Scooter ride mode: models/rider.glb (seated pose) on models/scooter.glb. Loaded on first use.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { scene } from '../scene.js';
import { game, settings, persist, emit } from '../state.js';
import { LANES, RIDER_LIFT, SCOOTER_SCALE, SCOOTER_FORWARD, SCOOTER_HALF_HEIGHT } from '../config.js';
import { getCityEnvironment } from '../world/city.js';
import { rig, switchAnimation } from './rig.js';

export async function loadScooterAvatar() {
  if (rig.scooterState === 'loading' || rig.scooterState === 'ready') return;
  rig.scooterState = 'loading';
  emit('assets-changed');
  try {
    const loader = new GLTFLoader();
    const [riderGltf, scooterGltf] = await Promise.all([
      loader.loadAsync('./models/rider.glb'),
      loader.loadAsync('./models/scooter.glb'),
    ]);

    const rider = riderGltf.scene;
    rider.traverse((c) => {
      if (c.isMesh) {
        if (rig.characterMaterial) c.material = rig.characterMaterial;
        c.frustumCulled = false; // the seated pose leaves the bind-pose bounds
      }
    });
    rider.updateMatrixWorld(true);
    const height = new THREE.Box3().setFromObject(rider).getSize(new THREE.Vector3()).y;
    const gameScale = height > 0 ? 2.0 / height : 1.24; // same apparent size as the runner
    rider.position.y = RIDER_LIFT;

    const scooter = scooterGltf.scene;
    const env = getCityEnvironment();
    scooter.traverse((c) => {
      if (c.isMesh && c.material) {
        if (env) {
          c.material.envMap = env;
          c.material.envMapIntensity = 0.9;
        }
        c.material.needsUpdate = true;
      }
    });
    scooter.rotation.y = -Math.PI / 2; // the scooter's front is +X, the rider faces +Z
    scooter.scale.setScalar(SCOOTER_SCALE);
    scooter.position.set(0, SCOOTER_HALF_HEIGHT * SCOOTER_SCALE, SCOOTER_FORWARD);

    const inner = new THREE.Group();
    inner.add(rider, scooter);
    inner.scale.setScalar(gameScale);
    const root = new THREE.Group(); // origin on the road, so squash / jump logic works unchanged
    root.add(inner);

    const rideMixer = new THREE.AnimationMixer(rider);
    const clip = riderGltf.animations[0];
    if (!clip) throw new Error('rider.glb has no animation');
    const ride = rideMixer.clipAction(clip);
    rig.avatars.scooter = {
      root,
      mixer: rideMixer,
      actions: { run: ride, ride }, // one seated pose for the menu, the countdown and the run
      activeAction: null,
      baseY: 0,
      baseScaleY: 1,
    };
    rig.scooterState = 'ready';
    if (settings.avatar === 'scooter') activateAvatar('scooter');
  } catch (err) {
    console.error('Scooter ride mode failed to load:', err);
    rig.scooterState = 'error';
    settings.avatar = 'foot';
    activateAvatar('foot');
  }
  emit('assets-changed');
}

export function activateAvatar(name) {
  const next = rig.avatars[name];
  if (!next || (rig.character === next.root && rig.activeAvatarName === name)) return;
  const prev = rig.avatars[rig.activeAvatarName];
  if (prev) {
    prev.activeAction = rig.activeAction;
    scene.remove(prev.root);
  }
  rig.character = next.root;
  rig.mixer = next.mixer;
  rig.actions = next.actions;
  rig.activeAction = next.activeAction;
  rig.baseY = next.baseY;
  rig.baseScaleY = next.baseScaleY;
  rig.activeAvatarName = name;
  rig.riding = name === 'scooter';

  rig.character.visible = true;
  rig.character.position.x = LANES[game.lane];
  rig.character.rotation.set(0, game.state === 'start' ? 0 : Math.PI, 0);
  scene.add(rig.character);
  switchAnimation(rig.actions.twerk ? 'twerk' : 'run', 0);
}

export function selectAvatar(name) {
  if (game.state !== 'start') return;
  if (name === 'scooter' && rig.scooterState === 'loading') return;
  settings.avatar = name;
  persist('avatar');
  if (name === 'scooter' && !rig.avatars.scooter) loadScooterAvatar();
  else activateAvatar(name);
  emit('assets-changed');
}
