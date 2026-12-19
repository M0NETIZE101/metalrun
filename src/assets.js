import * as THREE from 'three';

// Safe loader for PBR .png maps
const textureLoader = new THREE.TextureLoader();

export function loadMap(path, isColor = false) {
  return new Promise((resolve) => {
    textureLoader.load(
      path,
      (tex) => {
        tex.flipY = true;
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}
