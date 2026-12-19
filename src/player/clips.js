// Animation clip loading (GLB first, FBX fallback) and unit fixes between rigs.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { rig } from './rig.js';

export const fbxLoader = new FBXLoader();

// Hips translation units: GLB files are in metres, FBX skeletons in centimetres.
function hipsUnitScale(toRigUnits) {
  const hips = rig.character.getObjectByName('mixamorigHips');
  const rigInCm = hips ? hips.position.y > 10 : false;
  return { hips, scale: toRigUnits === 'fromMetres' ? (rigInCm ? 100 : 1) : (rigInCm ? 1 : 0.01) };
}

function addAction(name, clip, once) {
  const action = rig.mixer.clipAction(clip);
  if (once) {
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
  }
  rig.actions[name] = action;
}

// Legacy FBX clip (used only when the .glb version is missing)
async function loadFbxClip(name, path, once = false) {
  try {
    const fbx = await fbxLoader.loadAsync(path);
    if (fbx.animations.length === 0) return false;
    const clip = fbx.animations[0];
    const { hips, scale } = hipsUnitScale('fromCm');
    for (const track of clip.tracks.slice()) {
      if (!track.name.endsWith('.position')) continue;
      if (!hips) { clip.tracks.splice(clip.tracks.indexOf(track), 1); continue; }
      for (let i = 0; i < track.values.length; i++) track.values[i] *= scale;
    }
    addAction(name, clip, once);
    return true;
  } catch (err) {
    return false;
  }
}

// GLB clips are animation-only files (no character mesh), see models/*.glb.
//   lockZ   - play in place (the slide clip travels ~5.8 m forward)
//   clampUp - drop upward hips travel (the game's jump physics already lifts the character)
async function loadGlbClip(name, path, { once = false, lockZ = false, clampUp = false } = {}) {
  try {
    const gltf = await new GLTFLoader().loadAsync(path);
    const clip = gltf.animations[0];
    if (!clip) throw new Error('no animation in file');
    const { hips, scale } = hipsUnitScale('fromMetres');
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
  if (await loadFbxClip(name, `./models/${baseName}.fbx`, glbOptions.once)) return;
  console.info(`No ${baseName}.glb / ${baseName}.fbx found - skipping the "${name}" animation.`);
}
