import { settings } from './state.js';

// Audio: score-milestone sound and random character voice lines. Respects the SOUND setting.
export const milestoneAudio = new Audio('./audio/milestone.mp3');
milestoneAudio.volume = 0.8;

const characterClipPaths = [
  './audio/char_1.mp3',
  './audio/char_2.mp3',
  './audio/char_3.mp3',
];
const characterAudios = characterClipPaths.map((src) => {
  const audio = new Audio(src);
  audio.volume = 0.9;
  return audio;
});

let lastRandomIndex = -1;

export function stopAllAudio() {
  milestoneAudio.pause();
  characterAudios.forEach((a) => a.pause());
}

export function safePlay(audioEl, label = 'audio') {
  if (!audioEl || !settings.soundOn) return;
  audioEl.currentTime = 0;
  audioEl.play().catch((err) => {
    console.warn(`Could not play ${label} (${audioEl.src}):`, err.message);
  });
}

export function playRandomCharacterAudio() {
  if (characterAudios.length === 0) return;

  let idx = Math.floor(Math.random() * characterAudios.length);
  if (characterAudios.length > 1 && idx === lastRandomIndex) {
    idx = (idx + 1) % characterAudios.length;
  }
  lastRandomIndex = idx;

  safePlay(characterAudios[idx], `character #${idx + 1}`);
}
