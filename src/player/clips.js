// Animation clip loading (GLB) and unit fixes between rigs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { rig } from './rig.js';

// Hips translation units: GLB files are in metres, FBX skeletons in centimetres.
function hipsUnitScale() {
  const hips = rig.character.getObjectByName('mixamorigHips');
  const rigInCm = hips ? hips.position.y > 10 : false;
  return { hips, scale: rigInCm ? 100 : 1 };
}

function addAction(name, clip, once) {
  const action = rig.mixer.clipAction(clip);
  if (once) {
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
  }
  rig.actions[name] = action;
}

// GLB clips are animation-only files (no character mesh), see models/*.glb.
//   lockZ   - play in place (the slide clip travels ~5.8 m forward)
//   clampUp - drop upward hips travel (the game's jump physics already lifts the character)
async function loadGlbClip(name, path, { once = false, lockZ = false, clampUp = false } = {}) {
  try {
    const gltf = await new GLTFLoader().loadAsync(path);
    const clip = gltf.animations[0];
    if (!clip) throw new Error('no animation in file');
    const { hips, scale } = hipsUnitScale();
    for (const track of clip.tracks.slice()) {
      if (!track.name.endsWith('.position')) continue;
      if (!hips) { clip.tracks.splice(clip.tracks.indexOf(track), 1); continue; }
      const v = track.values;
      const restY = v[1];
      const z0 = v[2];
      for (let i = 0; i < v.length; i += 3) {
        v[i] *= scale;
        v[i + 1] = (clampUp ? Math.min(v[i + 1], restY) : v[i + 1]) * scale;
        v[i + 2] = (lockZ ? z0 : v[i + 2]) * scale;
      }
    }
    addAction(name, clip, once);
    return true;
  } catch (err) {
    return false;
  }
}

export async function loadClip(name, baseName, glbOptions = {}) {
  if (await loadGlbClip(name, `./models/${baseName}.glb`, glbOptions)) return;
  console.info(`No ${baseName}.glb found - skipping the "${name}" animation.`);
}
