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
