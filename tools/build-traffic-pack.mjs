// Builds models/traffic.glb (5 low-poly vehicles) from the two downloaded packs.
//   node tools/build-traffic-pack.mjs <traffic1.glb> <traffic2.glb> [outDir]
// Every vehicle becomes ONE mesh with at most 2 materials, centred on the origin, wheels on y = 0, facing +Z.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { join, prune, dedup, quantize, meshopt, getBounds, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const [f1, f2, outDir = 'models'] = process.argv.slice(2);
if (!f1 || !f2) { console.error('usage: node tools/build-traffic-pack.mjs <traffic1.glb> <traffic2.glb> [outDir]'); process.exit(1); }
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(f2);          // 4 cars (ambulance, hatchback, sedan, police)
const junk = await io.read(f1);         // 1 quirky vehicle
mergeDocuments(doc, junk);
const root = doc.getRoot(); const scene = root.listScenes()[0];
root.listScenes().slice(1).forEach((sc) => sc.dispose());

const wanted = { SHTV_Prefab_Car_Ambilance: 'car_ambulance', SHTV_Prefab_Car_Hatchback: 'car_hatchback', SHTV_Prefab_Car_Sedan: 'car_sedan', SHTV_Prefab_Car_Police: 'car_police' };
const prefabs = root.listNodes().filter((n) => wanted[n.getName()]);
// the two files each have a top node called Sketchfab_model; the junk vehicle is the one holding 'polySurface2387'
const junkNode = root.listNodes().find((n) => n.getName() === 'polySurface2387');
let junkTop = junkNode; while (junkTop.getParentNode()) junkTop = junkTop.getParentNode();

// bake the transforms of every mesh node under its vehicle holder
const holders = [];
function makeHolder(name, subtree) {
  const holder = doc.createNode(name);
  const meshNodes = []; subtree.traverse((n) => { if (n.getMesh()) meshNodes.push(n); });
  holders.push({ holder, meshNodes });
}
for (const p of prefabs) makeHolder(wanted[p.getName()], p);
makeHolder('car_junk', junkTop);
for (const h of holders) for (const n of h.meshNodes) {
  const wm = n.getWorldMatrix();
  n.getParentNode()?.removeChild(n); scene.removeChild(n);
  n.setMatrix(wm); h.holder.addChild(n);
}
for (const c of scene.listChildren()) scene.removeChild(c);
holders.forEach((h) => scene.addChild(h.holder));
// drop the old hierarchies
for (const n of root.listNodes()) if (!n.getMesh() && !holders.some((h) => h.holder === n) && !n.listChildren().length) n.dispose();

// centre each vehicle, wheels on the ground
for (const h of holders) {
  const b = getBounds(h.holder);
  const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2;
  for (const n of h.meshNodes) { const t = n.getTranslation(); n.setTranslation([t[0] - cx, t[1] - b.min[1], t[2] - cz]); }
}

// materials: small base-colour map only (junk car: cut-out alpha instead of blending)
const maxTex = { car: 256, junk: 512 };
for (const m of root.listMaterials()) {
  m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); m.setEmissiveTexture(null);
  m.setEmissiveFactor([0, 0, 0]); m.setExtension('KHR_materials_emissive_strength', null);
  m.setRoughnessFactor(0.75); m.setMetallicFactor(0); m.setDoubleSided(false);
  if (m.getAlphaMode() === 'BLEND') { m.setAlphaMode('MASK'); m.setAlphaCutoff(0.5); m.setDoubleSided(true); }
}
for (const t of root.listTextures()) {
  const [w] = t.getSize(); const size = Math.min(w, w > 600 ? maxTex.junk : maxTex.car);
  const buf = await sharp(Buffer.from(t.getImage())).resize(size, size).jpeg({ quality: 86 }).toBuffer();
  t.setImage(buf).setMimeType('image/jpeg');
}
await doc.transform(unpartition(), dedup(), join({ keepMeshes: false, keepNamed: false }), prune({ keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));

const out = path.join(outDir, 'traffic.glb'); fs.mkdirSync(outDir, { recursive: true });
await io.write(out, doc);
for (const n of root.listScenes()[0].listChildren()) { const mesh = n.getMesh(); let t = 0; const prims = mesh ? mesh.listPrimitives() : []; prims.forEach((p) => { t += (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3; }); console.log(' ', n.getName().padEnd(14), 'prims', prims.length, 'tris', Math.round(t)); }
console.log(`Wrote ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB), ${root.listTextures().length} textures`);
