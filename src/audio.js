import { settings, persist } from './state.js';

// Audio: score-milestone sound and random character voice lines. Respects the SOUND setting.
export const milestoneAudio = new Audio('./audio/milestone.mp3');

const characterClipPaths = [
  './audio/char_1.mp3',
  './audio/char_2.mp3',
  './audio/char_3.mp3',
];
const characterAudios = characterClipPaths.map((src) => new Audio(src));

// The SOUND VOLUME setting scales every sound: these are the per-clip base levels
const BASE_VOLUME = { milestone: 0.8, voice: 0.9 };
export function applyVolume() {
  milestoneAudio.volume = BASE_VOLUME.milestone * settings.volume;
  characterAudios.forEach((a) => { a.volume = BASE_VOLUME.voice * settings.volume; });
  if (masterGain) masterGain.gain.value = settings.volume;
}
export function setVolume(value) {
  settings.volume = Math.min(1, Math.max(0, value));
  persist('volume');
  applyVolume();
}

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

// ---- Synthesized sound effects (no audio files needed) ----
let audioCtx = null;
let masterGain = null; // everything synthesized goes through this, so the volume setting applies
export function getAudioContext() {
  if (!settings.soundOn) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) {
    try {
      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = settings.volume;
      masterGain.connect(audioCtx.destination);
    } catch (err) {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

// Browsers only start audio after a tap / key press, so create the context on the first one
export function unlockAudio() {
  getAudioContext();
}
for (const type of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(type, unlockAudio, { once: true });

export function playExplosionSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const dur = 0.8;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2);
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(2600, t);
  lowpass.frequency.exponentialRampToValueAtTime(160, t + dur);
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.9;
  noise.connect(lowpass).connect(noiseGain).connect(masterGain);
  noise.start(t);

  const thump = ctx.createOscillator();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(130, t);
  thump.frequency.exponentialRampToValueAtTime(38, t + 0.4);
  const thumpGain = ctx.createGain();
  thumpGain.gain.setValueAtTime(0.9, t);
  thumpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  thump.connect(thumpGain).connect(masterGain);
  thump.start(t);
  thump.stop(t + 0.5);
}

export function playPickupSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  [[520, 0], [780, 0.09], [1040, 0.18]].forEach(([freq, delay]) => {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t + delay);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t + delay);
    gain.gain.exponentialRampToValueAtTime(0.4, t + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.22);
    osc.connect(gain).connect(masterGain);
    osc.start(t + delay);
    osc.stop(t + delay + 0.25);
  });
}

// a short blip so the player hears the new level when they let go of the volume slider
export function playTestSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(660, t);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  osc.connect(gain).connect(masterGain);
  osc.start(t);
  osc.stop(t + 0.2);
}

applyVolume();
