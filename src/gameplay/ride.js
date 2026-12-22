// The scooter power-up: it appears on the road now and then; grab it to ride (extra health) and the obstacles
// turn into traffic. The next crash blows the scooter up and the runner carries on on foot.
import { game } from '../state.js';
import {
  PICKUP_FIRST_DELAY, PICKUP_INTERVAL, PICKUP_AFTER_CRASH, PICKUP_SCORE, SCOOTER_CRASH_HOP, INVULN_TIME,
} from '../config.js';
import { playExplosionSound, playPickupSound } from '../audio.js';
import { setRideChip } from '../ui.js';
import { rig, launchJump } from '../player/rig.js';
import { activateAvatar } from '../player/scooter.js';
import { setObstacleMode } from '../world/obstacles.js';
import { carModels } from '../world/traffic.js';
import { pickup, pickupGroup, hasPickupModel, spawnPickup, clearPickup, updatePickup } from '../world/pickup.js';
import { spawnExplosion, spawnSparkles } from '../world/effects.js';

const between = ([a, b]) => a + Math.random() * (b - a);

// call when a run starts: back on foot, plain obstacles, first scooter a few seconds away
export function resetRide() {
  if (rig.riding) activateAvatar('foot');
  setObstacleMode('blocks');
  clearPickup();
  game.pickupTimer = between(PICKUP_FIRST_DELAY);
  setRideChip(false);
}

// the scooter (and the traffic models that go with it) are downloaded and compiled
function powerupReady() {
  return rig.scooterState === 'ready' && hasPickupModel() && carModels.length > 0;
}

export function mountScooter() {
  if (rig.riding || rig.scooterState !== 'ready') return;
  clearPickup();
  game.score += PICKUP_SCORE;
  const x = rig.character.position.x;
  activateAvatar('scooter');
  rig.character.position.x = x;
  game.sliding = false; // no sliding on the scooter
  game.slideTimer = 0;
  setObstacleMode('traffic');
  setRideChip(true);
  const p = rig.character.position;
  spawnSparkles(p.x, p.y + 0.8, p.z);
  playPickupSound();
  game.shakeT = 0.12;
}

export function explodeScooter() {
  if (!rig.riding) return;
  const x = rig.character.position.x;
  const p = rig.character.position;
  spawnExplosion(p.x, p.y + 0.5, p.z);
  activateAvatar('foot');
  rig.character.position.x = x;
  game.sliding = false;
  game.slideTimer = 0;
  launchJump(SCOOTER_CRASH_HOP); // the runner is thrown clear, then keeps running
  game.invuln = INVULN_TIME;
  game.shakeT = 0.5;
  setObstacleMode('blocks');
  setRideChip(false);
  playExplosionSound();
  game.pickupTimer = between(PICKUP_AFTER_CRASH);
}

// every frame while playing: spawn the power-up on a timer, animate it, let the runner collect it
export function updatePowerups(dt, seconds) {
  const outcome = updatePickup(dt, seconds);
  if (outcome === 'missed') game.pickupTimer = between(PICKUP_INTERVAL);

  if (!rig.riding && !pickup.active && powerupReady()) {
    game.pickupTimer -= dt;
    if (game.pickupTimer <= 0) {
      if (!spawnPickup()) game.pickupTimer = 0.5; // every lane busy: try again shortly
    }
  }

  if (pickup.active && !rig.riding && rig.character) {
    const dx = Math.abs(rig.character.position.x - pickupGroup.position.x);
    const dz = Math.abs(pickupGroup.position.z - rig.character.position.z);
    if (dx < 0.9 && dz < 1.1 && game.playerY < 1.1) mountScooter();
  }
}
