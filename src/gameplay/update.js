// Per-frame gameplay: score + speed ramp, jump physics, character transform, collisions.
import * as THREE from 'three';
import { game } from '../state.js';
import {
  LANES, LANE_LERP_SPEED, BASE_SPEED, MAX_SPEED, SPEED_PER_POINT, GRAVITY, MILESTONE_STEP,
  STAND_HEIGHT, SLIDE_HEIGHT, RIDE_HEIGHT, RIDE_HIT_CENTER_Z, RIDE_HIT_MARGIN,
} from '../config.js';
import { safePlay, milestoneAudio } from '../audio.js';
import { rig, switchAnimation } from '../player/rig.js';
import { obstacles } from '../world/obstacles.js';
import { endSlide } from './controls.js';
import { updatePowerups, explodeScooter } from './ride.js';
import { updateHud, onHit } from './flow.js';

export function updatePlaying(dt) {
  game.speed = Math.min(MAX_SPEED, BASE_SPEED + game.score * SPEED_PER_POINT);

  game.score += game.speed * dt * 12;
  const shown = Math.floor(game.score);
  if (shown >= game.nextMilestone) {
    safePlay(milestoneAudio, 'milestone');
    game.nextMilestone += MILESTONE_STEP;
  }

  // Slide timer
  if (game.sliding) {
    game.slideTimer -= dt;
    if (game.slideTimer <= 0) endSlide();
  }

  // Jump physics
  if (game.playerY > 0 || game.velY > 0) {
    game.velY += GRAVITY * dt;
    game.playerY += game.velY * dt;
    if (game.playerY <= 0) {
      game.playerY = 0;
      game.velY = 0;
      if (rig.actions.jump && rig.activeAction === rig.actions.jump) switchAnimation('run', 0.1);
    }
  }

  // Run animation speeds up with the game
  if (!rig.riding && rig.actions.run && rig.activeAction === rig.actions.run) {
    rig.activeAction.setEffectiveTimeScale(Math.min(1.6, game.speed / BASE_SPEED));
  }

  // Hit feedback: blink while invulnerable
  if (game.invuln > 0) {
    game.invuln -= dt;
    rig.character.visible = game.invuln <= 0 || Math.floor(game.invuln * 14) % 2 === 0;
  } else if (rig.character) {
    rig.character.visible = true;
  }

  updatePowerups(dt, performance.now() / 1000);
  updateHud();
}

export function updateCharacterTransform(dt) {
  if (!rig.character) return;

  const targetX = LANES[game.lane];
  const lerpAlpha = 1 - Math.exp(-LANE_LERP_SPEED * dt);
  rig.character.position.x = THREE.MathUtils.lerp(rig.character.position.x, targetX, lerpAlpha);

  // Without a slide clip, squash the model; feet stay planted on playerY
  const squashTarget = game.sliding && !rig.actions.slide ? 1 : 0;
  game.slideBlend += (squashTarget - game.slideBlend) * (1 - Math.exp(-18 * dt));
  const sy = rig.baseScaleY * (1 - 0.5 * game.slideBlend);
  rig.character.scale.y = sy;
  rig.character.position.y = game.playerY + rig.baseY * (sy / rig.baseScaleY);

  // Scooter: bank into lane changes, nose up / down while airborne
  if (rig.riding) {
    const roll = game.state === 'playing' ? THREE.MathUtils.clamp((targetX - rig.character.position.x) * 0.1, -0.3, 0.3) : 0;
    const pitch = game.state === 'playing' ? THREE.MathUtils.clamp(game.velY * 0.022, -0.3, 0.3) : 0;
    rig.character.rotation.z += (roll - rig.character.rotation.z) * (1 - Math.exp(-10 * dt));
    rig.character.rotation.x += (pitch - rig.character.rotation.x) * (1 - Math.exp(-12 * dt));
  } else {
    rig.character.rotation.z = 0;
    rig.character.rotation.x = 0;
  }

  // Faces the camera on the menu, turns to face the road once the run starts
  const yawTarget = game.state === 'start' ? 0 : Math.PI;
  rig.character.rotation.y += (yawTarget - rig.character.rotation.y) * (1 - Math.exp(-6 * dt));
}


export function checkCollisions() {
  if (!rig.character || game.invuln > 0) return;

  const pMin = game.playerY;
  const pMax = game.playerY + (game.sliding ? SLIDE_HEIGHT : rig.riding ? RIDE_HEIGHT : STAND_HEIGHT);
  const hitZ = rig.character.position.z + (rig.riding ? RIDE_HIT_CENTER_Z : 0);
  const zMargin = rig.riding ? RIDE_HIT_MARGIN : 0.3;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const u = obs.userData;
    const dx = Math.abs(rig.character.position.x - obs.position.x);
    const dz = Math.abs(hitZ - obs.position.z);

    // 0.1 vertical forgiveness so near-misses feel fair
    if (dx < 0.8 && dz < u.halfDepth + zMargin && pMin < u.yMax - 0.1 && pMax > u.yMin + 0.1) {
      // the scooter takes the hit and blows up; on foot you lose a life
      if (rig.riding) explodeScooter();
      else onHit();
      return;
    }
  }
}
