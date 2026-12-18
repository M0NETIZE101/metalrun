// Builds the lightweight game assets for the Cartoon City map from the original 150 MB GLB.
//
//   npm install @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
//   node tools/build-city-pack.mjs models/CartoonCity/source/Cartoon_City_Streets_2.glb models/CartoonCity
//
// Output:  <outDir>/city_pack.glb          4 buildings + 1 tree, ~50k triangles total (~5 MB)
//          <outDir>/textures/road_*.jpg    road (curb strips cropped, so it can repeat across 3 lanes)
//          <outDir>/textures/sidewalk_*.jpg
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, unweld, normals, simplify, prune, quantize, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const [input, outDir = 'models/CartoonCity'] = process.argv.slice(2);
if (!input) { console.error('usage: node tools/build-city-pack.mjs <input.glb> [outDir]'); process.exit(1); }
const RATIO = parseFloat(process.env.RATIO || '0.15'); // fraction of triangles kept
const ERROR = parseFloat(process.env.ERROR || '0.02'); // max simplification error (relative)

await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
const root = doc.getRoot();
const scene = root.listScenes()[0];
const byName = (n) => root.listNodes().find((x) => x.getName() === n);
fs.mkdirSync(path.join(outDir, 'textures'), { recursive: true });

// 1. Road + sidewalk textures (pulled out of the GLB's own materials)
const matTex = (matName, slot) => {
  const m = root.listMaterials().find((x) => x.getName() === matName);
  const t = slot === 'normal' ? m.getNormalTexture() : m.getBaseColorTexture();
  return Buffer.from(t.getImage());
};
async function saveTex(buf, file, { cropX = 0, quality = 88 } = {}) {
  let img = sharp(buf).removeAlpha();
  const { width, height } = await img.metadata();
  if (cropX > 0) img = img.extract({ left: Math.round(width * cropX), top: 0, width: width - 2 * Math.round(width * cropX), height });
  await img.resize(1024, 1024).jpeg({ quality }).toFile(path.join(outDir, 'textures', file));
}
await saveTex(matTex('old_road_01', 'base'), 'road_diffuse.jpg', { cropX: 0.04 });
await saveTex(matTex('old_road_01', 'normal'), 'road_normal.jpg', { cropX: 0.04, quality: 90 });
await saveTex(matTex('ground_tiles_22', 'base'), 'sidewalk_diffuse.jpg');
await saveTex(matTex('ground_tiles_22', 'normal'), 'sidewalk_normal.jpg', { quality: 90 });

// 2. Keep one copy of each unique building + a tree, drop cars, duplicates, planet/sun data, animations
const KEEP = {
  'Appartment Building 1_001': 'bld_A',
  'Appartment Building 2_001': 'bld_B',
  'Appartment Building 3_001': 'bld_C',
  'Building shell': 'bld_D',
  'Tree 1 Rodin': 'tree',
};
const keepNodes = Object.entries(KEEP).map(([from, to]) => { const n = byName(from); n.setName(to); n.setTranslation([0, 0, 0]); return n; });
for (const c of scene.listChildren()) scene.removeChild(c);
keepNodes.forEach((n) => scene.addChild(n));
for (const n of root.listNodes()) if (!keepNodes.includes(n)) n.dispose();
root.listAnimations().forEach((a) => a.dispose());

// transmission / clearcoat force extra render passes in three.js - flatten them
for (const m of root.listMaterials()) {
  for (const ext of ['KHR_materials_transmission', 'KHR_materials_clearcoat', 'KHR_materials_specular', 'KHR_materials_ior']) {
    if (!m.getExtension(ext)) continue;
    if (ext === 'KHR_materials_transmission') { m.setAlphaMode('BLEND'); m.setBaseColorFactor([...m.getBaseColorFactor().slice(0, 3), 0.35]); }
    m.setExtension(ext, null);
  }
}

// 3. Geometry: the buildings are hard-edged (split vertices), so drop normals, weld on position,
//    simplify, then regenerate flat normals.
await doc.transform(
  prune(),
  dedup(),
  (d) => { for (const mesh of d.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) if (!/tree/i.test(p.getMaterial()?.getName() || '')) p.setAttribute('NORMAL', null); },
  weld({ tolerance: 0.0005 }),
  simplify({ simplifier: MeshoptSimplifier, ratio: RATIO, error: ERROR }),
  unweld(),
  normals({ overwrite: true }),
  textureCompress({ encoder: sharp, resize: [1024, 1024], targetFormat: 'jpeg', quality: 85, slots: /^(?!.*(normal|metal|rough|occlusion)).*$/ }),
  textureCompress({ encoder: sharp, resize: [512, 512], slots: /(normal|metal|rough|occlusion)/ }),
  prune(),
  quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
);

const out = path.join(outDir, 'city_pack.glb');
await io.write(out, doc);
console.log(`Wrote ${out} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB) and 4 textures in ${path.join(outDir, 'textures')}`);
