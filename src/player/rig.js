import { game } from '../state.js';
import { JUMP_CLIP_START, JUMP_CLIP_SPEED } from '../config.js';

// The active on-screen avatar (the runner, or the rider on the scooter) and its animation mixer.
// `rig` is shared state: other modules read rig.character, rig.actions ... and player/* modules change them.
export const rig = {
  character: null,
  mixer: null,
  actions: {},
  activeAction: null,
  baseY: 0,         // character.position.y that puts the feet on the ground
  baseScaleY: 1,    // normalized scale.y (used for the slide squash)
  assetsReady: false,
  characterMaterial: null, // PBR material shared by the runner and the scooter rider
  avatars: {},      // name -> { root, mixer, actions, activeAction, baseY, baseScaleY }
  activeAvatarName: 'foot',
  scooterState: 'idle', // idle | loading | ready | error
  riding: false,
};

export function switchAnimation(name, fadeDuration = 0.2) {
  const nextAction = rig.actions[name];
  if (!nextAction || nextAction === rig.activeAction) return;

  if (rig.activeAction) {
    rig.activeAction.fadeOut(fadeDuration);
  }

  nextAction
    .reset()
    .setEffectiveTimeScale(1)
    .setEffectiveWeight(1)
    .fadeIn(fadeDuration)
    .play();

  rig.activeAction = nextAction;
}

// Starts a jump (used by the jump control and when the runner is thrown off an exploding scooter)
export function launchJump(velocity) {
  game.velY = velocity;
  game.playerY = 0.001;
  if (rig.actions.jump) {
    switchAnimation('jump', 0.1);
    rig.actions.jump.time = JUMP_CLIP_START;
    rig.actions.jump.setEffectiveTimeScale(JUMP_CLIP_SPEED);
  }
}
