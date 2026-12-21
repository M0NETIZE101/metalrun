// Particle effects: the scooter explosion (flash + fire / smoke / pink scooter debris) and pickup sparkles.
// All objects are created once and reused, so nothing is allocated while playing.
import * as THREE from 'three';
import { scene } from '../scene.js';
import { game } from '../state.js';

const COUNT = 56;
const GRAVITY = 14;
const COLORS = {
  fire: [0xffe45c, 0xff9a2e, 0xff5a1f],
  smoke: [0x3a3a3a, 0x555555],
  debris: [0xe88aa0, 0xd96a86, 0x2b2b2b],
  spark: [0xffffff, 0xffe45c, 0x7cf29a],
};

const group = new THREE.Group();
scene.add(group);
const geometry = new THREE.IcosahedronGeometry(1, 0);
const particles = [];
for (let i = 0; i < COUNT; i++) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
  mesh.visible = false;
  group.add(mesh);
  particles.push({ mesh, vel: new THREE.Vector3(), life: 0, max: 1, size: 0.1, spin: 0, gravity: GRAVITY });
}
const flash = new THREE.Mesh(
  new THREE.SphereGeometry(1, 14, 10),
  new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
);
flash.visible = false;
group.add(flash);
let flashT = 0;
const FLASH_TIME = 0.4;

let cursor = 0;
function emit(x, y, z, kind, speed, size, life, up, gravity = GRAVITY) {
  const p = particles[cursor];
  cursor = (cursor + 1) % COUNT;
  const list = COLORS[kind];
  p.mesh.material.color.setHex(list[Math.floor(Math.random() * list.length)]);
  p.mesh.position.set(x, y, z);
  const a = Math.random() * Math.PI * 2;
  const r = speed * (0.4 + Math.random() * 0.6);
  p.vel.set(Math.cos(a) * r, up * (0.5 + Math.random() * 0.8), Math.sin(a) * r);
  p.size = size * (0.6 + Math.random() * 0.8);
  p.max = life * (0.7 + Math.random() * 0.6);
  p.life = p.max;
  p.spin = (Math.random() - 0.5) * 12;
  p.gravity = gravity;
  p.mesh.visible = true;
}

export function spawnExplosion(x, y, z) {
  for (let i = 0; i < 18; i++) emit(x, y, z, 'fire', 4.5, 0.32, 0.55, 5);
  for (let i = 0; i < 14; i++) emit(x, y, z, 'smoke', 2.5, 0.42, 0.95, 3, 2);
  for (let i = 0; i < 16; i++) emit(x, y, z, 'debris', 6, 0.2, 0.9, 7);
  flash.position.set(x, y, z);
  flashT = FLASH_TIME;
  flash.visible = true;
}

export function spawnSparkles(x, y, z) {
  for (let i = 0; i < 20; i++) emit(x, y, z, 'spark', 3, 0.1, 0.6, 4.5, 6);
}

export function updateEffects(dt) {
  for (const p of particles) {
    if (!p.mesh.visible) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.mesh.visible = false;
      continue;
    }
    const k = p.life / p.max;
    p.vel.y -= p.gravity * dt;
    p.mesh.position.x += p.vel.x * dt;
    p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vel.y * dt);
    p.mesh.position.z += p.vel.z * dt + game.speed * dt; // the world keeps scrolling past the wreck
    p.mesh.rotation.x += p.spin * dt;
    p.mesh.rotation.y += p.spin * dt;
    p.mesh.scale.setScalar(p.size * (0.4 + 0.6 * k));
    p.mesh.material.opacity = Math.min(1, k * 1.8);
  }
  if (flashT > 0) {
    flashT -= dt;
    const k = Math.max(0, flashT / FLASH_TIME);
    flash.position.z += game.speed * dt;
    flash.scale.setScalar(0.6 + (1 - k) * 2.6);
    flash.material.opacity = k * 0.85;
    if (flashT <= 0) flash.visible = false;
  }
}
