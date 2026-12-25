// Background music: fades in when a run starts, plays while you run, fades out on game over.
//  - The whole track is downloaded first (in the background) and played from memory, so a slow connection can never
//    make the music stutter mid-run, and it is cached for repeat visits.
//  - Pauses when the browser tab is hidden. Follows the MUTE button and the MUSIC VOLUME setting.
//  - On phones the volume goes through the Web Audio API (iPhones ignore audio.volume).
import { settings, persist } from './state.js';
import { MUSIC_TRACKS, MUSIC_FADE_IN, MUSIC_FADE_OUT, MUSIC_PREVIEW_SECONDS, MUSIC_PREVIEW_START } from './config.js';
import { getAudioContext } from './audio.js';

// a silent clip, played inside the Start tap to "unlock" audio on iPhones while the real track is still downloading
const SILENT_WAV = 'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

const audio = new Audio();
audio.loop = true;
audio.preload = 'auto';

let trackIndex = 0;
let blobUrl = null;
let loading = null;
let ready = false;       // the real track is loaded into the audio element
let wanted = false;      // a run is in progress
let held = false;        // the game is paused: hold the track where it is, resume from the same spot
let previewT = 0;        // seconds of Settings preview left
let level = 0;           // current fade level 0..1
let hidden = false;      // browser tab hidden
let rotatePending = false;
let gainNode = null;

// Routes the element through a gain node so the volume works on iPhones (needs the audio context: created on a tap)
function connectGraph() {
  if (gainNode) return;
  const ctx = getAudioContext();
  if (!ctx || !ctx.createMediaElementSource) return;
  try {
    const source = ctx.createMediaElementSource(audio);
    gainNode = ctx.createGain();
    source.connect(gainNode);
    gainNode.connect(ctx.destination);
    audio.volume = 1;
  } catch (err) {
    gainNode = null;
  }
}

function applyLevel() {
  const v = settings.soundOn ? level * settings.musicVolume : 0;
  if (gainNode) gainNode.gain.value = v;
  else audio.volume = Math.min(1, Math.max(0, v));
}

function tryPlay() {
  if (!audio.paused) return;
  const p = audio.play();
  if (p && p.catch) p.catch(() => {}); // blocked until the next tap: harmless
}

function wantsSound() {
  return (wanted || previewT > 0) && !held && settings.soundOn && settings.musicVolume > 0 && !hidden;
}

function loadTrack(index) {
  const url = MUSIC_TRACKS[index];
  ready = false;
  loading = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.blob();
    })
    .then((blob) => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = URL.createObjectURL(blob);
      audio.src = blobUrl;
      audio.load();
      ready = true;
      if (wantsSound()) tryPlay(); // the run / preview was waiting for the download
    })
    .catch((err) => {
      console.info('[music] could not load ' + url + ': ' + err.message);
      loading = null;
    });
  return loading;
}

// Starts downloading the current track (call while the menu is showing)
export function prepareMusic() {
  if (!loading && MUSIC_TRACKS.length > 0) loadTrack(trackIndex);
}

// Inside a tap: makes sure sound can start, even if the download has not finished yet
function unlock() {
  connectGraph();
  if (!ready) {
    prepareMusic();
    if (!audio.src) audio.src = SILENT_WAV;
    tryPlay();
  }
}

export function startMusic() {
  wanted = true;
  previewT = 0;
  unlock();
  if (ready && audio.paused) {
    audio.currentTime = 0;
    tryPlay();
  }
}

export function stopMusic() {
  if (!wanted) return;
  wanted = false;
  rotatePending = MUSIC_TRACKS.length > 1;
}

// The pause overlay: hold the track instead of stopping it (stopMusic would queue the next
// track for the next run and start this one over from 0). The fade-out still runs while held.
export function holdMusic(onHold) {
  held = onHold;
  if (onHold) audio.pause();
  else if (wantsSound()) {
    connectGraph();
    tryPlay();
  }
}

// plays a few seconds while the player drags the MUSIC VOLUME slider
export function previewMusic() {
  if (wanted) return;
  const wasSilent = previewT <= 0 && audio.paused;
  previewT = MUSIC_PREVIEW_SECONDS;
  unlock();
  if (ready && wasSilent) {
    audio.currentTime = MUSIC_PREVIEW_START;
    tryPlay();
  }
}
export function stopMusicPreview() {
  previewT = 0;
}

export function setMusicVolume(value) {
  settings.musicVolume = Math.min(1, Math.max(0, value));
  persist('musicVolume');
  applyLevel();
}

// the SOUND (mute) button was pressed: bring the music back right away if a run is in progress
export function onSoundToggled(on) {
  if (on && wantsSound()) {
    connectGraph();
    tryPlay();
  }
}

// call every frame
export function updateMusic(dt) {
  if (previewT > 0) previewT -= dt;
  const target = wantsSound() ? 1 : 0;
  if (target > level) level = Math.min(target, level + dt / MUSIC_FADE_IN);
  else if (target < level) level = Math.max(target, level - dt / MUSIC_FADE_OUT);
  applyLevel();
  if (level === 0 && target === 0 && !audio.paused) {
    audio.pause();
    if (rotatePending) { // several tracks: queue the next one for the next run
      rotatePending = false;
      trackIndex = (trackIndex + 1) % MUSIC_TRACKS.length;
      loadTrack(trackIndex);
    }
  }
}

document.addEventListener('visibilitychange', () => {
  hidden = document.hidden;
  if (hidden) {
    audio.pause(); // frames stop in a hidden tab, so the fade would never finish
    level = 0;
    applyLevel();
  } else if (wantsSound()) {
    tryPlay();
  }
});
