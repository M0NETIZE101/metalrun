import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// 1. Scene, camera, and renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x181a20);
scene.fog = new THREE.Fog(0x181a20, 30, 90); // near/far are re-set every frame in updateCamera()

// near/far kept tight: a huge range (0.01 .. 5000) makes the road, stripes and curbs flicker on phones
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 400);
camera.position.set(0, 3.4, 6.8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.style.display = 'block';
renderer.domElement.style.touchAction = 'none';
document.body.appendChild(renderer.domElement);
camera.lookAt(0, 1.4, -4);

// Resize: keeps aspect + renderer size in sync (also on rotation and mobile browser-bar changes).
// The field of view itself is set per frame by the chase rig (see updateCamera).
function onResize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
}
onResize();
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);


// 2. UI: main menu, HUD, map picker, countdown, game-over card
const GAME_TITLE = 'METAL RUN 69';
document.title = GAME_TITLE;

const SOUND_KEY = 'rawatRun.sound';
let soundOn = true;
try {
  soundOn = localStorage.getItem(SOUND_KEY) !== 'off';
} catch (err) {
  /* storage unavailable */
}

const uiStyle = document.createElement('style');
uiStyle.textContent = `
  :root { --mr-font: 'Lilita One', 'Bungee', Impact, 'Arial Black', sans-serif; }
  .mr-ui, .mr-ui * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
  .mr-ui button { font-family: var(--mr-font); border: none; padding: 0; margin: 0; cursor: pointer; }
  .mr-outline {
    color: #fff; font-family: var(--mr-font); letter-spacing: 1px;
    text-shadow: -2px -2px 0 #2b1305, 2px -2px 0 #2b1305, -2px 2px 0 #2b1305, 2px 2px 0 #2b1305, 0 4px 0 #2b1305;
  }

  /* ---------- main menu ---------- */
  #mr-menu {
    position: fixed; inset: 0; z-index: 20; display: flex; flex-direction: column;
    justify-content: space-between; align-items: center; pointer-events: none;
    padding: max(14px, env(safe-area-inset-top)) 12px max(18px, env(safe-area-inset-bottom));
  }
  #mr-menu::before {
    content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none;
    background: linear-gradient(to bottom, rgba(8,18,40,.5) 0%, rgba(8,18,40,0) 34%, rgba(8,18,40,0) 52%, rgba(8,18,40,.62) 100%);
  }
  #mr-menu button { pointer-events: auto; }

  .mr-logo {
    font-family: var(--mr-font); text-align: center; line-height: .86; margin-top: 1.5vh;
    transform: rotate(-3deg); animation: mr-bob 3.2s ease-in-out infinite;
    filter: drop-shadow(0 10px 14px rgba(0,0,0,.35));
  }
  .mr-line { display: flex; align-items: center; justify-content: center; }
  .mr-word { position: relative; display: inline-block; font-size: clamp(58px, 15vw, 118px); letter-spacing: 2px; }
  .mr-word::before {
    content: attr(data-text); position: absolute; left: 0; top: 0; color: #2b1305;
    -webkit-text-stroke: .17em #2b1305; text-shadow: 0 .07em 0 #7a2e00;
  }
  .mr-fill {
    position: relative; color: transparent; display: inline-block;
    background: linear-gradient(180deg, #fff7a8 0%, #ffe135 38%, #ffb300 62%, #ff6a00 100%);
    -webkit-background-clip: text; background-clip: text;
  }
  .mr-badge {
    font-size: clamp(34px, 9vw, 70px); width: 1.5em; height: 1.5em; margin-left: .2em; border-radius: 50%;
    display: inline-flex; align-items: center; justify-content: center; color: #fff; transform: rotate(10deg);
    background: radial-gradient(circle at 35% 30%, #ff8a7a, #e5251c 55%, #9b0d0d);
    border: .09em solid #fff3c4; box-shadow: 0 .08em 0 #4a0a0a, 0 .2em .4em rgba(0,0,0,.4);
    text-shadow: 0 .05em 0 #4a0a0a;
  }
  @keyframes mr-bob {
    0%, 100% { transform: rotate(-3deg) translateY(0); }
    50% { transform: rotate(-3deg) translateY(-8px); }
  }

  .mr-bottom { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .mr-play {
    --s: clamp(58px, min(18vw, 11vh), 88px);
    width: var(--s); height: var(--s); border-radius: 50%; position: relative;
    border: calc(var(--s) * .07) solid #ffd21f; display: grid; place-items: center;
    background: radial-gradient(circle at 38% 28%, #ff8f73 0%, #f2402c 45%, #b5160f 100%);
    box-shadow: 0 8px 0 #8a1c00, 0 14px 24px rgba(0,0,0,.45), inset 0 -8px 14px rgba(120,0,0,.45), inset 0 6px 10px rgba(255,255,255,.35);
    animation: mr-pulse 1.6s ease-in-out infinite; transition: transform .1s, box-shadow .1s;
  }
  .mr-play svg { width: 52%; height: 52%; fill: #fff; margin-left: 6%; filter: drop-shadow(0 3px 0 rgba(120,0,0,.6)); }
  .mr-play:hover { filter: brightness(1.08); }
  .mr-play:active { transform: translateY(6px); box-shadow: 0 2px 0 #8a1c00, 0 6px 12px rgba(0,0,0,.45), inset 0 -8px 14px rgba(120,0,0,.45); }
  .mr-play.mr-disabled { filter: grayscale(.85) brightness(.85); animation: none; pointer-events: none; }
  @keyframes mr-pulse { 0%, 100% { scale: 1; } 50% { scale: 1.06; } }
  .mr-playlabel { font-size: clamp(26px, 7vw, 34px); }

  .mr-btnrow { display: flex; gap: clamp(8px, 3vw, 26px); justify-content: center; align-items: flex-start; margin-top: 4px; }
  .mr-item { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .mr-lbl { font-size: 13px; }
  .mr-round, .mr-mini {
    width: clamp(46px, 13vw, 66px); height: clamp(46px, 13vw, 66px); border-radius: 50%; display: grid; place-items: center;
    border: 4px solid #ffe45c; background: radial-gradient(circle at 38% 28%, #ffc04d, #f0720f 60%, #b84400);
    box-shadow: 0 5px 0 #8a3500, 0 9px 14px rgba(0,0,0,.4); transition: transform .1s, box-shadow .1s;
  }
  .mr-round:hover, .mr-mini:hover { filter: brightness(1.1); }
  .mr-round:active, .mr-mini:active { transform: translateY(4px); box-shadow: 0 1px 0 #8a3500, 0 4px 8px rgba(0,0,0,.4); }
  .mr-static { cursor: default; }
  .mr-round.mr-on { border-color: #fff; background: radial-gradient(circle at 38% 28%, #8af5a6, #22b45a 60%, #0d6c33); box-shadow: 0 5px 0 #0a4a22, 0 0 0 3px #ffd21f, 0 9px 14px rgba(0,0,0,.4); }
  .mr-round:disabled { filter: grayscale(.6); opacity: .75; pointer-events: none; }
  .mr-round svg, .mr-mini svg {
    width: 52%; height: 52%; fill: none; stroke: #fff; stroke-width: 2.3; stroke-linecap: round; stroke-linejoin: round;
    filter: drop-shadow(0 2px 0 rgba(90,30,0,.6));
  }
  .mr-hint { margin-top: 6px; text-align: center; color: #fff; opacity: .92; font: 600 13px system-ui, sans-serif; text-shadow: 0 1px 3px rgba(0,0,0,.8); }

  /* ---------- HUD ---------- */
  #mr-hud {
    position: fixed; top: max(12px, env(safe-area-inset-top)); left: 12px; right: 12px; z-index: 10;
    display: none; align-items: center; gap: 10px; pointer-events: none; font-family: var(--mr-font); color: #fff;
  }
  #mr-hud button { pointer-events: auto; }
  #mr-hud .mr-spacer { flex: 1; }
  .mr-chip {
    padding: 6px 16px; border-radius: 999px; background: rgba(15,27,56,.78); border: 3px solid #ffd21f;
    font-size: 22px; letter-spacing: 1px; text-shadow: 0 2px 0 rgba(0,0,0,.5);
  }
  .mr-chip.lives { color: #ff5470; }
  .mr-mini { width: 46px; height: 46px; border-width: 3px; }

  /* ---------- countdown ---------- */
  #mr-count {
    position: fixed; inset: 0; z-index: 15; display: none; align-items: center; justify-content: center; pointer-events: none;
    font-family: var(--mr-font); font-size: clamp(96px, 30vw, 230px); color: #ffd21f;
    text-shadow: -4px -4px 0 #2b1305, 4px -4px 0 #2b1305, -4px 4px 0 #2b1305, 4px 4px 0 #2b1305, 0 10px 0 #2b1305, 0 18px 24px rgba(0,0,0,.4);
  }
  #mr-count.pop { animation: mr-pop .8s ease-out both; }
  @keyframes mr-pop {
    0% { transform: scale(2.2); opacity: 0; }
    25% { transform: scale(1); opacity: 1; }
    80% { transform: scale(1); opacity: 1; }
    100% { transform: scale(.8); opacity: 0; }
  }

  /* ---------- modals (map picker, game over) ---------- */
  .mr-modal {
    position: fixed; inset: 0; z-index: 30; display: none; align-items: center; justify-content: center;
    background: rgba(8,18,40,.6); padding: 16px;
  }
  .mr-panel {
    width: min(94vw, 520px); position: relative; text-align: center; padding: 20px 18px 22px;
    background: linear-gradient(#2f5aa8, #1c3770); border: 5px solid #ffd21f; border-radius: 26px;
    box-shadow: 0 10px 0 #8a6400, 0 24px 40px rgba(0,0,0,.5); animation: mr-in .25s ease-out;
  }
  @keyframes mr-in { from { transform: scale(.85); opacity: 0; } to { transform: scale(1); opacity: 1; } }
  .mr-title { font-size: clamp(30px, 8vw, 44px); margin: 0 0 14px; }
  .mr-close {
    position: absolute; top: -16px; right: -12px; width: 42px; height: 42px; border-radius: 50%;
    border: 3px solid #fff3c4; color: #fff; font-size: 22px; line-height: 1;
    background: radial-gradient(circle at 35% 30%, #ff8a7a, #e5251c 60%, #9b0d0d); box-shadow: 0 4px 0 #4a0a0a;
  }
  .mr-cards { display: flex; gap: 12px; }
  .mr-card {
    flex: 1; border-radius: 18px; border: 4px solid rgba(255,255,255,.25); background: #0e1a33; overflow: hidden;
    color: #fff; text-align: center; transition: transform .12s;
  }
  .mr-card:hover { transform: translateY(-3px); }
  .mr-card.active { border-color: #ffd21f; box-shadow: 0 0 0 3px rgba(255,210,31,.35), 0 0 22px rgba(255,210,31,.55); }
  .mr-card .pv { height: 104px; }
  .mr-card .nm { font-size: 20px; padding: 8px 4px 0; }
  .mr-card .st { font: 600 13px system-ui, sans-serif; opacity: .85; padding: 2px 4px 10px; }
  .pv-neon {
    background:
      linear-gradient(90deg, transparent 0 47%, #60a5fa 47% 53%, transparent 53% 100%) bottom / 100% 52% no-repeat,
      linear-gradient(90deg, #1b2f6b 0 16%, transparent 16% 84%, #6b1b4d 84% 100%) 0 0 / 100% 48% no-repeat,
      linear-gradient(#0b1020 0 48%, #232a3b 48% 100%);
  }
  .pv-city {
    background:
      linear-gradient(90deg, transparent 0 47%, #f4f4f4 47% 53%, transparent 53% 100%) bottom / 100% 40% no-repeat,
      linear-gradient(90deg, #d9a066 0 15%, transparent 15% 85%, #c98f9a 85% 100%) 0 0 / 100% 60% no-repeat,
      linear-gradient(#8fd0ff 0 60%, #555a66 60% 100%);
  }

  .mr-over-lbl { font-size: 20px; opacity: .95; }
  .mr-over-score { font-size: clamp(54px, 16vw, 84px); line-height: 1; margin: 2px 0 6px; }
  .mr-over-score.mr-outline { color: #ffd21f; }
  .mr-over-best { font-size: 24px; margin-bottom: 10px; }
  .mr-newbest {
    display: none; margin: 0 auto 12px; padding: 4px 18px; width: fit-content; font-size: 20px; border-radius: 999px;
    background: #e5251c; border: 3px solid #fff3c4; transform: rotate(-4deg); animation: mr-pulse 1.2s ease-in-out infinite;
  }
  .mr-btns { display: flex; flex-direction: column; gap: 12px; margin-top: 6px; }
  .mr-pill {
    width: 100%; padding: 14px; border-radius: 18px; font-size: 26px; color: #fff; letter-spacing: 1px;
    border: 4px solid #ffe45c; background: linear-gradient(#ff9a2e, #f06a00); box-shadow: 0 6px 0 #8a3500;
    text-shadow: 0 2px 0 rgba(90,30,0,.7); transition: transform .1s, box-shadow .1s;
  }
  .mr-pill.blue { background: linear-gradient(#5aa9ff, #2f6fd8); border-color: #cfe4ff; box-shadow: 0 6px 0 #173f86; text-shadow: 0 2px 0 rgba(10,30,80,.7); }
  .mr-pill:active { transform: translateY(5px); box-shadow: 0 1px 0 #8a3500; }
  .mr-pill:disabled { filter: grayscale(1); opacity: .6; pointer-events: none; }
`;
document.head.appendChild(uiStyle);

const ICON = {
  map: '<svg viewBox="0 0 24 24"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>',
  volOn: '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',
  volOff: '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
  voice: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
  scooter: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="17.5" r="3"/><circle cx="18.5" cy="17.5" r="3"/><path d="M8.5 17.5h7M15.5 17.5l-1.7-9H17M10 17.5l-2-5H5M12.5 8.5H10"/></svg>',
  trophy: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>',
};

// --- main menu ---
const menuEl = document.createElement('div');
menuEl.id = 'mr-menu';
menuEl.className = 'mr-ui';
menuEl.innerHTML = `
  <div class="mr-logo" role="img" aria-label="${GAME_TITLE}">
    <span class="mr-word" data-text="METAL"><span class="mr-fill">METAL</span></span>
    <span class="mr-line">
      <span class="mr-word" data-text="RUN"><span class="mr-fill">RUN</span></span>
      <span class="mr-badge">69</span>
    </span>
  </div>
  <div class="mr-bottom">
    <button type="button" class="mr-play" id="mr-play" aria-label="Start run">
      <svg viewBox="0 0 100 100"><polygon points="34,22 34,78 80,50"/></svg>
    </button>
    <div class="mr-outline mr-playlabel" id="mr-playlabel">START</div>
    <div class="mr-btnrow">
      <div class="mr-item"><button type="button" class="mr-round" id="mr-mapbtn" aria-label="Choose map">${ICON.map}</button><span class="mr-outline mr-lbl">MAP</span></div>
      <div class="mr-item"><button type="button" class="mr-round" id="mr-ridebtn" aria-label="Ride a scooter">${ICON.scooter}</button><span class="mr-outline mr-lbl" id="mr-ridelbl">RIDE</span></div>
      <div class="mr-item"><button type="button" class="mr-round" id="mr-soundbtn" aria-label="Toggle sound"></button><span class="mr-outline mr-lbl">SOUND</span></div>
      <div class="mr-item"><button type="button" class="mr-round" id="mr-voicebtn" aria-label="Play character voice">${ICON.voice}</button><span class="mr-outline mr-lbl">VOICE</span></div>
      <div class="mr-item"><div class="mr-round mr-static">${ICON.trophy}</div><span class="mr-outline mr-lbl" id="mr-bestlbl">BEST 0</span></div>
    </div>
    <div class="mr-hint">A / D or ← → move · W / ↑ / Space jump · S / ↓ slide · or swipe</div>
  </div>
`;

// --- HUD ---
const hudEl = document.createElement('div');
hudEl.id = 'mr-hud';
hudEl.className = 'mr-ui';
hudEl.innerHTML = `
  <div class="mr-chip" id="mr-score">SCORE 0</div>
  <div class="mr-chip lives" id="mr-lives"></div>
  <div class="mr-spacer"></div>
  <button type="button" class="mr-mini" id="mr-hudsound" aria-label="Toggle sound"></button>
`;

// --- countdown ---
const countEl = document.createElement('div');
countEl.id = 'mr-count';
countEl.className = 'mr-ui';

// --- map picker ---
const mapsEl = document.createElement('div');
mapsEl.id = 'mr-maps';
mapsEl.className = 'mr-ui mr-modal';
mapsEl.innerHTML = `
  <div class="mr-panel">
    <button type="button" class="mr-close" id="mr-mapclose" aria-label="Close">✕</button>
    <h2 class="mr-title mr-outline">CHOOSE MAP</h2>
    <div class="mr-cards">
      <button type="button" class="mr-card" data-map="neon"><div class="pv pv-neon"></div><div class="nm mr-outline">NEON NIGHT</div><div class="st"></div></button>
      <button type="button" class="mr-card" data-map="city"><div class="pv pv-city"></div><div class="nm mr-outline">CARTOON CITY</div><div class="st"></div></button>
    </div>
  </div>
`;

// --- game over ---
const overEl = document.createElement('div');
overEl.id = 'mr-over';
overEl.className = 'mr-ui mr-modal';
overEl.innerHTML = `
  <div class="mr-panel">
    <h2 class="mr-title mr-outline">GAME OVER</h2>
    <div class="mr-over-lbl mr-outline">SCORE</div>
    <div class="mr-over-score mr-outline" id="mr-overscore">0</div>
    <div class="mr-over-best mr-outline" id="mr-overbest">BEST 0</div>
    <div class="mr-newbest mr-outline" id="mr-newbest">NEW HIGH SCORE!</div>
    <div class="mr-btns">
      <button type="button" class="mr-pill" id="mr-again">PLAY AGAIN</button>
      <button type="button" class="mr-pill blue" id="mr-tomenu">MENU</button>
    </div>
  </div>
`;

document.body.append(menuEl, hudEl, countEl, mapsEl, overEl);

const $ = (id) => document.getElementById(id);
const playBtn = $('mr-play');
const playLabel = $('mr-playlabel');
const mapBtn = $('mr-mapbtn');
const rideBtn = $('mr-ridebtn');
const rideLbl = $('mr-ridelbl');
const soundBtn = $('mr-soundbtn');
const voiceBtn = $('mr-voicebtn');
const bestLbl = $('mr-bestlbl');
const scoreBadge = $('mr-score');
const livesBadge = $('mr-lives');
const hudSoundBtn = $('mr-hudsound');
const againBtn = $('mr-again');
const toMenuBtn = $('mr-tomenu');
const mapCards = Array.from(mapsEl.querySelectorAll('.mr-card'));

function renderSoundIcons() {
  const html = soundOn ? ICON.volOn : ICON.volOff;
  soundBtn.innerHTML = html;
  hudSoundBtn.innerHTML = html;
}

function setSound(on) {
  soundOn = on;
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch (err) {
    /* ignore */
  }
  renderSoundIcons();
  if (!on) stopAllAudio();
}

function openMaps() {
  mapsEl.style.display = 'flex';
  refreshMapUI();
}
function closeMaps() {
  mapsEl.style.display = 'none';
}

function fillOverCard(finalScore, isBest) {
  $('mr-overscore').textContent = String(finalScore);
  $('mr-overbest').textContent = `BEST ${best}`;
  $('mr-newbest').style.display = isBest ? 'block' : 'none';
}

// Countdown number with a pop animation (restarts the CSS animation each time)
let countdownShown = '';
function showCountText(text) {
  if (countdownShown === text) return;
  countdownShown = text;
  countEl.textContent = text;
  countEl.classList.remove('pop');
  void countEl.offsetWidth;
  countEl.classList.add('pop');
}

// Which UI layer is visible for the current game state
function setUiForState() {
  menuEl.style.display = state === 'start' ? 'flex' : 'none';
  overEl.style.display = state === 'over' ? 'flex' : 'none';
  hudEl.style.display = state === 'start' ? 'none' : 'flex';
  countEl.style.display = state === 'countdown' ? 'flex' : 'none';
  obstaclesGroup.visible = state !== 'start';
  if (state !== 'start') closeMaps();
}

// Buttons
const press = (el, fn) => el.addEventListener('click', () => { el.blur(); fn(); });
press(playBtn, () => startGame());
press(againBtn, () => startGame());
press(toMenuBtn, () => showStartScreen());
press(mapBtn, () => openMaps());
press(rideBtn, () => selectAvatar(currentAvatar === 'scooter' ? 'foot' : 'scooter'));
press($('mr-mapclose'), () => closeMaps());
press(soundBtn, () => setSound(!soundOn));
press(hudSoundBtn, () => setSound(!soundOn));
press(voiceBtn, () => {
  if (!soundOn) setSound(true);
  playRandomCharacterAudio();
});
mapsEl.addEventListener('click', (e) => { if (e.target === mapsEl) closeMaps(); });
for (const card of mapCards) {
  card.addEventListener('click', () => {
    card.blur();
    selectMap(card.dataset.map);
    closeMaps();
  });
}


// 3. Audio manager (score milestone + random character lines)
const milestoneAudio = new Audio('./audio/milestone.mp3');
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

function stopAllAudio() {
  milestoneAudio.pause();
  characterAudios.forEach((a) => a.pause());
}

function safePlay(audioEl, label = 'audio') {
  if (!audioEl || !soundOn) return;
  audioEl.currentTime = 0;
  audioEl.play().catch((err) => {
    console.warn(`Could not play ${label} (${audioEl.src}):`, err.message);
  });
}

function playRandomCharacterAudio() {
  if (characterAudios.length === 0) return;

  let idx = Math.floor(Math.random() * characterAudios.length);
  if (characterAudios.length > 1 && idx === lastRandomIndex) {
    idx = (idx + 1) % characterAudios.length;
  }
  lastRandomIndex = idx;

  safePlay(characterAudios[idx], `character #${idx + 1}`);
}

// 4. Lighting and 3-lane track visuals
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444455, 2.0);
scene.add(hemiLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
dirLight.position.set(6, 12, 6);
scene.add(dirLight);


const LANES = [-2.2, 0, 2.2];
let currentLane = 1;
const LANE_LERP_SPEED = 14;

// Speed ramps with score: BASE_SPEED -> MAX_SPEED
const BASE_SPEED = 9;
const MAX_SPEED = 24;
const SPEED_PER_POINT = 0.003;
let speed = 0; // 0 on start / game-over screens

// Jump / slide tuning
const GRAVITY = -30;
const JUMP_VELOCITY = 10;          // peak ~1.67 units: clears low barriers (0.7), not tall blocks (1.8)
const FAST_FALL_VELOCITY = -18;    // pressing slide in mid-air drops you quickly
const SLIDE_DURATION = 0.75;
const STAND_HEIGHT = 2.0;
const SLIDE_HEIGHT = 0.8;

// Lives
const MAX_LIVES = 3;
const INVULN_TIME = 1.4;

const trackGroup = new THREE.Group();
scene.add(trackGroup);

const groundGeo = new THREE.PlaneGeometry(44, 110);
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x12151c, // darker than the road so the road edges read clearly
  roughness: 0.95,
  metalness: 0.05,
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -0.01, -35);
trackGroup.add(ground);

const roadGeo = new THREE.PlaneGeometry(8.6, 110);
const roadMat = new THREE.MeshStandardMaterial({
  color: 0x353d52,
  roughness: 0.85,
  metalness: 0.05,
  polygonOffset: true, // stops the road / stripes z-fighting on phones with 16-bit depth buffers
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});
const road = new THREE.Mesh(roadGeo, roadMat);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0.005, -35);
trackGroup.add(road);

const stripeGeo = new THREE.BoxGeometry(0.08, 0.02, 2.2);
const stripeMat = new THREE.MeshStandardMaterial({
  color: 0x60a5fa,
  emissive: 0x2563eb,
  emissiveIntensity: 0.6,
  roughness: 0.5,
  polygonOffset: true,
  polygonOffsetFactor: -3,
  polygonOffsetUnits: -3,
});
const laneDividerX = [-1.1, 1.1];
const stripes = [];

laneDividerX.forEach((xPos) => {
  for (let z = 8; z > -56; z -= 5) {
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.set(xPos, 0.02, z);
    trackGroup.add(stripe);
    stripes.push(stripe);
  }
});

// High-contrast road edges: glowing curb bars + rail posts (left cyan, right magenta)
const ROAD_HALF = 4.3;
const RAIL_X = ROAD_HALF + 0.15;
const RAIL_POST_STEP = 6;
const RAIL_POST_COUNT = 15;
const RAIL_PERIOD = RAIL_POST_STEP * RAIL_POST_COUNT;
const railColors = { '-1': 0x22d3ee, '1': 0xf472b6 };
const curbGeo = new THREE.BoxGeometry(0.3, 0.28, 110);
const postGeo = new THREE.BoxGeometry(0.16, 0.75, 0.16);
const railPosts = [];
for (const side of [-1, 1]) {
  const color = railColors[side];
  const glow = new THREE.MeshStandardMaterial({ color: 0x0b1220, emissive: color, emissiveIntensity: 1.4, roughness: 0.4 });
  const curb = new THREE.Mesh(curbGeo, glow);
  curb.position.set(side * RAIL_X, 0.14, -35);
  trackGroup.add(curb);
  for (let i = 0; i < RAIL_POST_COUNT; i++) {
    const post = new THREE.Mesh(postGeo, glow);
    post.position.set(side * RAIL_X, 0.5, 8 - i * RAIL_POST_STEP);
    trackGroup.add(post);
    railPosts.push(post);
  }
}

const markerGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16);
const markerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8 });
LANES.forEach((xPos) => {
  const dot = new THREE.Mesh(markerGeo, markerMat);
  dot.position.set(xPos, 0.02, 0);
  trackGroup.add(dot);
});

// 5. Left & right building structures forming the world
const buildingsGroup = new THREE.Group();
scene.add(buildingsGroup);

const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const buildingMaterials = [
  new THREE.MeshStandardMaterial({ color: 0x44506a, roughness: 0.8, metalness: 0.15 }),
  new THREE.MeshStandardMaterial({ color: 0x4f5c78, roughness: 0.75, metalness: 0.2 }),
  new THREE.MeshStandardMaterial({ color: 0x3a4660, roughness: 0.85, metalness: 0.1 }),
  new THREE.MeshStandardMaterial({ color: 0x566683, roughness: 0.7, metalness: 0.25 }),
];
const windowStripMat = new THREE.MeshStandardMaterial({
  color: 0xfde68a,
  emissive: 0xf59e0b,
  emissiveIntensity: 0.9,
  roughness: 0.3,
});

const buildings = [];
const BUILDING_SPAWN_Z = -86;
const BUILDING_DESPAWN_Z = 14;
const BUILDING_STEP_Z = 8.5;

function createBuilding(side, zPos) {
  const width = 3.6 + Math.random() * 2.4;
  const height = 4.5 + Math.random() * 11.5;
  const depth = 5.5 + Math.random() * 3.0;
  const mat = buildingMaterials[Math.floor(Math.random() * buildingMaterials.length)];

  const container = new THREE.Group();

  const body = new THREE.Mesh(unitBoxGeo, mat);
  body.scale.set(width, height, depth);
  body.position.y = height / 2;
  container.add(body);

  const bandCount = Math.max(1, Math.floor(height / 2.2));
  const innerFaceX = side === -1 ? width / 2 + 0.02 : -(width / 2 + 0.02);
  for (let b = 1; b <= bandCount; b++) {
    const bandY = b * 2.0;
    if (bandY > height - 0.8) break;
    const band = new THREE.Mesh(unitBoxGeo, windowStripMat);
    band.scale.set(0.05, 0.28, depth * 0.72);
    band.position.set(innerFaceX, bandY, 0);
    container.add(band);
  }

  const xOffsetFromRoad = 5.4 + width / 2 + Math.random() * 1.2;
  container.position.set(side * xOffsetFromRoad, 0, zPos);
  container.userData = { side, depth };

  buildingsGroup.add(container);
  buildings.push(container);
}

function randomizeBuilding(bldg, side, zPos) {
  const width = 3.6 + Math.random() * 2.4;
  const height = 4.5 + Math.random() * 11.5;
  const depth = 5.5 + Math.random() * 3.0;
  const mat = buildingMaterials[Math.floor(Math.random() * buildingMaterials.length)];

  const body = bldg.children[0];
  if (body) {
    body.material = mat;
    body.scale.set(width, height, depth);
    body.position.y = height / 2;
  }

  const innerFaceX = side === -1 ? width / 2 + 0.02 : -(width / 2 + 0.02);
  for (let i = 1; i < bldg.children.length; i++) {
    const band = bldg.children[i];
    const bandY = i * 2.0;
    if (bandY <= height - 0.8) {
      band.visible = true;
      band.scale.set(0.05, 0.28, depth * 0.72);
      band.position.set(innerFaceX, bandY, 0);
    } else {
      band.visible = false;
    }
  }

  const xOffsetFromRoad = 5.4 + width / 2 + Math.random() * 1.2;
  bldg.position.set(side * xOffsetFromRoad, 0, zPos);
  bldg.userData.side = side;
  bldg.userData.depth = depth;
}

for (const side of [-1, 1]) {
  for (let i = 0; i < 11; i++) {
    createBuilding(side, 6 - i * BUILDING_STEP_Z);
  }
}


// 6. 3-lane obstacles: low (jump), tall (change lane), overhead (slide)
const obstaclesGroup = new THREE.Group();
scene.add(obstaclesGroup);

const OBSTACLE_TYPES = {
  low: {
    geo: new THREE.BoxGeometry(1.3, 0.7, 0.7),
    mat: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 }),
    yMin: 0, yMax: 0.7, depth: 0.7,
  },
  tall: {
    geo: new THREE.BoxGeometry(1.3, 1.8, 0.9),
    mat: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }),
    yMin: 0, yMax: 1.8, depth: 0.9,
  },
  overhead: {
    geo: new THREE.BoxGeometry(1.3, 0.5, 0.7),
    mat: new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.4, emissive: 0x6d28d9, emissiveIntensity: 0.35 }),
    yMin: 1.1, yMax: 1.6, depth: 0.7,
  },
};

const obstacles = [];
const SPAWN_Z = -46;
const DESPAWN_Z = 8;
const OBSTACLE_SPACING_Z = 14;

function pickObstacleType() {
  const r = Math.random();
  if (r < 0.4) return 'low';
  if (r < 0.7) return 'tall';
  return 'overhead';
}

function configureObstacle(mesh, laneIndex, zPos) {
  const type = pickObstacleType();
  const def = OBSTACLE_TYPES[type];
  mesh.geometry = def.geo;
  mesh.material = def.mat;
  mesh.position.set(LANES[laneIndex], (def.yMin + def.yMax) / 2, zPos);
  mesh.userData = {
    lane: laneIndex,
    type,
    yMin: def.yMin,
    yMax: def.yMax,
    halfDepth: def.depth / 2,
  };
}

function createObstacle(laneIndex, zPos) {
  const mesh = new THREE.Mesh();
  configureObstacle(mesh, laneIndex, zPos);
  obstaclesGroup.add(mesh);
  obstacles.push(mesh);
}

function resetObstacle(obs, zPos) {
  configureObstacle(obs, Math.floor(Math.random() * LANES.length), zPos);
}

function layoutObstacles() {
  obstacles.forEach((obs, i) => resetObstacle(obs, -22 - i * OBSTACLE_SPACING_Z));
}

for (let i = 0; i < 4; i++) {
  createObstacle(Math.floor(Math.random() * LANES.length), -22 - i * OBSTACLE_SPACING_Z);
}

// 7. Safe loader for PBR .png maps
const textureLoader = new THREE.TextureLoader();

function loadMap(path, isColor = false) {
  return new Promise((resolve) => {
    textureLoader.load(
      path,
      (tex) => {
        tex.flipY = true;
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

// 7b. Cartoon City map (models/CartoonCity)
// The original 150 MB street scene is reduced by tools/build-city-pack.mjs into city_pack.glb
// (4 buildings + tree) and a few textures. The road scrolls via texture offset and the buildings
// are recycled along Z, exactly like the procedural map, so it runs forever.
const CITY_DIR = './models/CartoonCity/';
const CITY_ROAD_HALF = 4.4;      // 4 x 2.2 units: lane lines land on x = +-1.1 (and +-3.3)
const CITY_CURB_H = 0.2;
const CITY_FACADE_X = 7.4;       // where building fronts stand
const CITY_TREE_X = 5.6;
const CITY_STRIP_LEN = 150;
const CITY_ROAD_TILE_LEN = 6.0;
const CITY_SIDEWALK_TILE = 3.8;
const CITY_SPAWN_Z = -90;
const CITY_DESPAWN_Z = 8;

const cityGroup = new THREE.Group();
cityGroup.visible = false;
scene.add(cityGroup);

let cityState = 'idle'; // idle | loading | ready | error
let cityPromise = null;
let cityEnvTex = null;
const cityScrollTextures = [];
const cityModels = [];
let cityTree = null;
const cityBuildings = { '-1': [], '1': [] };
const cityTrees = { '-1': [], '1': [] };

function getCityEnvironment() {
  if (!cityEnvTex) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      cityEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch (err) {
      console.warn('Could not build city environment map:', err);
    }
  }
  return cityEnvTex;
}

function setupScrollTexture(tex, repeatX, tileLen, mirrorX) {
  if (!tex) return;
  tex.wrapS = mirrorX ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, CITY_STRIP_LEN / tileLen);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  cityScrollTextures.push({ tex, tileLen });
}

function addCityStrip(width, x, y, material) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, CITY_STRIP_LEN), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, 12 - CITY_STRIP_LEN / 2);
  cityGroup.add(mesh);
}

function modelPlacement(node, frontAlongZ) {
  node.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(node);
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  // origin = bottom centre of the facade (buildings) / of the trunk (tree)
  return { node, len: size.x, shift: new THREE.Vector3(-c.x, -box.min.y, frontAlongZ ? -box.max.z : -c.z) };
}

async function buildCity() {
  const [roadMap, roadNormal, walkMap, walkNormal] = await Promise.all([
    loadMap(CITY_DIR + 'textures/road_diffuse.jpg', true),
    loadMap(CITY_DIR + 'textures/road_normal.jpg', false),
    loadMap(CITY_DIR + 'textures/sidewalk_diffuse.jpg', true),
    loadMap(CITY_DIR + 'textures/sidewalk_normal.jpg', false),
  ]);

  const gltf = await new GLTFLoader().loadAsync(CITY_DIR + 'city_pack.glb');
  gltf.scene.updateMatrixWorld(true);

  for (const name of ['bld_A', 'bld_B', 'bld_C', 'bld_D']) {
    const node = gltf.scene.getObjectByName(name);
    if (node) cityModels.push(modelPlacement(node, true));
  }
  if (cityModels.length === 0) throw new Error('city_pack.glb has no bld_* nodes');
  const treeNode = gltf.scene.getObjectByName('tree');
  if (treeNode) cityTree = modelPlacement(treeNode, false);

  // Road: the texture has one dashed centre line per 2.2 units, mirrored so tiles never show a seam
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadMap || null,
    normalMap: roadNormal || null,
    color: roadMap ? 0xffffff : 0x3a3f4a,
    roughness: 0.92,
    metalness: 0,
  });
  setupScrollTexture(roadMap, (CITY_ROAD_HALF * 2) / 2.2, CITY_ROAD_TILE_LEN, true);
  setupScrollTexture(roadNormal, (CITY_ROAD_HALF * 2) / 2.2, CITY_ROAD_TILE_LEN, true);
  addCityStrip(CITY_ROAD_HALF * 2, 0, 0.005, roadMat);

  // Sidewalks (also the ground under the buildings), slightly raised to form a curb
  const walkW = 12;
  const walkMat = new THREE.MeshStandardMaterial({
    map: walkMap || null,
    normalMap: walkNormal || null,
    color: walkMap ? 0xffffff : 0x8b8f98,
    roughness: 0.9,
    metalness: 0,
  });
  setupScrollTexture(walkMap, walkW / CITY_SIDEWALK_TILE, CITY_SIDEWALK_TILE, false);
  setupScrollTexture(walkNormal, walkW / CITY_SIDEWALK_TILE, CITY_SIDEWALK_TILE, false);
  // yellow curb face + painted top edge: stays readable against grey asphalt and pale sidewalks
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xffd21f, emissive: 0x6b4a00, emissiveIntensity: 0.5, roughness: 0.6, side: THREE.DoubleSide });
  const curbTopMat = new THREE.MeshStandardMaterial({
    color: 0xffe45c, emissive: 0x6b4a00, emissiveIntensity: 0.5, roughness: 0.6,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  for (const side of [-1, 1]) {
    addCityStrip(walkW, side * (CITY_ROAD_HALF + walkW / 2), CITY_CURB_H, walkMat);
    const curb = new THREE.Mesh(new THREE.PlaneGeometry(CITY_STRIP_LEN, CITY_CURB_H), curbMat);
    curb.rotation.y = Math.PI / 2;
    curb.position.set(side * CITY_ROAD_HALF, CITY_CURB_H / 2, 12 - CITY_STRIP_LEN / 2);
    cityGroup.add(curb);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.3, CITY_STRIP_LEN), curbTopMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(side * (CITY_ROAD_HALF + 0.15), CITY_CURB_H + 0.01, 12 - CITY_STRIP_LEN / 2);
    cityGroup.add(edge);
  }

  for (const side of [-1, 1]) {
    fillStrip(cityBuildings[side], () => spawnCityBuilding(side), 0.3);
    if (cityTree) fillStrip(cityTrees[side], () => spawnCityTree(side), 0);
  }
}

function spawnCityBuilding(side) {
  const m = cityModels[Math.floor(Math.random() * cityModels.length)];
  const obj = new THREE.Group();
  const inner = m.node.clone(true); // shares geometry + materials with the template
  inner.position.add(m.shift);
  obj.add(inner);
  // models face +Z; turn the front toward the road
  obj.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  if (Math.random() < 0.5) obj.scale.x = -1; // mirrored variant
  obj.position.x = side * CITY_FACADE_X;
  return { obj, len: m.len };
}

function spawnCityTree(side) {
  const obj = new THREE.Group();
  const inner = cityTree.node.clone(true);
  inner.position.add(cityTree.shift);
  obj.add(inner);
  obj.scale.setScalar(0.6);
  obj.rotation.y = Math.random() * Math.PI * 2;
  obj.position.set(side * CITY_TREE_X, CITY_CURB_H, 0);
  return { obj, len: 13 + Math.random() * 7 };
}

// Keeps a strip of items (sorted near -> far along -Z) filled out to CITY_SPAWN_Z
function fillStrip(list, spawn, gap) {
  const last = list[list.length - 1];
  let far = last ? last.obj.position.z - last.len / 2 : 16;
  while (far > CITY_SPAWN_Z) {
    const item = spawn();
    item.obj.position.z = far - gap - item.len / 2;
    cityGroup.add(item.obj);
    list.push(item);
    far = item.obj.position.z - item.len / 2;
  }
}

function advanceStrip(list, dz, spawn, gap) {
  for (let i = 0; i < list.length; i++) list[i].obj.position.z += dz;
  while (list.length && list[0].obj.position.z - list[0].len / 2 > CITY_DESPAWN_Z) {
    cityGroup.remove(list.shift().obj);
  }
  fillStrip(list, spawn, gap);
}

function scrollCity(dt) {
  const dz = speed * dt;
  for (const s of cityScrollTextures) {
    s.tex.offset.y = (s.tex.offset.y + dz / s.tileLen) % 1;
  }
  for (const side of [-1, 1]) {
    advanceStrip(cityBuildings[side], dz, () => spawnCityBuilding(side), 0.3);
    if (cityTree) advanceStrip(cityTrees[side], dz, () => spawnCityTree(side), 0);
  }
}

// Map selection / visuals
const fogBase = { near: 30, far: 90 }; // fog distances measured from the *default* chase camera
const MAP_KEY = 'rawatRun.map';
let currentMap = 'neon';
try {
  if (localStorage.getItem(MAP_KEY) === 'city') currentMap = 'city';
} catch (err) {
  /* storage unavailable */
}

function loadCity() {
  if (cityPromise) return cityPromise;
  cityState = 'loading';
  refreshMapUI();
  refreshStartButton();
  cityPromise = buildCity()
    .then(() => { cityState = 'ready'; })
    .catch((err) => {
      console.error('Cartoon City failed to load:', err);
      cityState = 'error';
      cityPromise = null;
      currentMap = 'neon';
    })
    .finally(() => applyMapVisuals());
  return cityPromise;
}

function applyMapVisuals() {
  const city = currentMap === 'city' && cityState === 'ready';
  trackGroup.visible = !city;
  buildingsGroup.visible = !city;
  cityGroup.visible = city;

  const sky = city ? 0xa9d6f5 : 0x181a20;
  scene.background.set(sky);
  scene.fog.color.set(sky);
  fogBase.near = 30;
  fogBase.far = city ? 92 : 90;
  hemiLight.intensity = city ? 2.2 : 2.0;
  dirLight.intensity = city ? 2.2 : 2.5;
  scene.environment = city ? getCityEnvironment() : null;
  scene.environmentIntensity = 0.5;

  refreshMapUI();
  refreshStartButton();
}

function selectMap(key) {
  if (state === 'playing') return;
  currentMap = key;
  try {
    localStorage.setItem(MAP_KEY, key);
  } catch (err) {
    /* ignore */
  }
  if (key === 'city' && cityState !== 'ready') loadCity();
  applyMapVisuals();
}

function refreshMapUI() {
  for (const card of mapCards) {
    const key = card.dataset.map;
    const active = key === currentMap;
    card.classList.toggle('active', active);
    let text = active ? '✓ Selected' : 'Tap to select';
    if (key === 'city') {
      if (cityState === 'loading') text = 'Loading…';
      else if (cityState === 'error') text = "Couldn't load city files";
    }
    card.querySelector('.st').textContent = text;
  }
}

function startReady() {
  const avatarOk = currentAvatar !== 'scooter' || (avatars.scooter && character === avatars.scooter.root);
  return assetsReady && avatarOk && (currentMap !== 'city' || cityState === 'ready');
}

function refreshStartButton() {
  const ready = startReady();
  playBtn.classList.toggle('mr-disabled', !ready);
  playLabel.textContent = ready ? 'START' : 'LOADING…';
  againBtn.disabled = !ready;
}

// 8. Character, animation mixer
let character = null;
let mixer = null;
let actions = {};
let activeAction = null;
let baseY = 0;       // character.position.y that puts the feet on the ground
let baseScaleY = 1;  // normalized scale.y (used for the slide squash)
let assetsReady = false;
let characterMaterial = null; // PBR material shared by the runner and the scooter rider

// Avatars: 'foot' = run.glb + clips, 'scooter' = rider.glb seated on scooter.glb (loaded on first use)
const AVATAR_KEY = 'rawatRun.avatar';
let currentAvatar = 'foot';
try {
  if (localStorage.getItem(AVATAR_KEY) === 'scooter') currentAvatar = 'scooter';
} catch (err) {
  /* storage unavailable */
}
const avatars = {}; // name -> { root, mixer, actions, activeAction, baseY, baseScaleY }
let activeAvatarName = 'foot';
let scooterState = 'idle'; // idle | loading | ready | error
let riding = false;

const fbxLoader = new FBXLoader();

function switchAnimation(name, fadeDuration = 0.2) {
  const nextAction = actions[name];
  if (!nextAction || nextAction === activeAction) return;

  if (activeAction) {
    activeAction.fadeOut(fadeDuration);
  }

  nextAction
    .reset()
    .setEffectiveTimeScale(1)
    .setEffectiveWeight(1)
    .fadeIn(fadeDuration)
    .play();

  activeAction = nextAction;
}

// Hips translation units: GLB files are in metres, FBX skeletons in centimetres.
function hipsUnitScale(toRigUnits) {
  const hips = character.getObjectByName('mixamorigHips');
  const rigInCm = hips ? hips.position.y > 10 : false;
  return { hips, scale: toRigUnits === 'fromMetres' ? (rigInCm ? 100 : 1) : (rigInCm ? 1 : 0.01) };
}

function addAction(name, clip, once) {
  const action = mixer.clipAction(clip);
  if (once) {
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
  }
  actions[name] = action;
}

// Legacy FBX clip (used only when the .glb version is missing)
async function loadFbxClip(name, path, once = false) {
  try {
    const fbx = await fbxLoader.loadAsync(path);
    if (fbx.animations.length === 0) return false;
    const clip = fbx.animations[0];
    const { hips, scale } = hipsUnitScale('fromCm');
    for (const track of clip.tracks.slice()) {
      if (!track.name.endsWith('.position')) continue;
      if (!hips) { clip.tracks.splice(clip.tracks.indexOf(track), 1); continue; }
      for (let i = 0; i < track.values.length; i++) track.values[i] *= scale;
    }
    addAction(name, clip, once);
    return true;
  } catch (err) {
    return false;
  }
}

// GLB clips are animation-only files (no character mesh), see models/*.glb.
//   lockZ   - play in place (the slide clip travels ~5.8 m forward)
//   clampUp - drop upward hips travel (the game's jump physics already lifts the character)
async function loadGlbClip(name, path, { once = false, lockZ = false, clampUp = false } = {}) {
  try {
    const gltf = await new GLTFLoader().loadAsync(path);
    const clip = gltf.animations[0];
    if (!clip) throw new Error('no animation in file');
    const { hips, scale } = hipsUnitScale('fromMetres');
    for (const track of clip.tracks.slice()) {
      if (!track.name.endsWith('.position')) continue;
      if (!hips) { clip.tracks.splice(clip.tracks.indexOf(track), 1); continue; }
      const v = track.values;
      const restY = v[1];
      const z0 = v[2];
      for (let i = 0; i < v.length; i += 3) {
        v[i] *= scale;
        v[i + 1] = (clampUp ? Math.min(v[i + 1], restY) : v[i + 1]) * scale;
        v[i + 2] = (lockZ ? z0 : v[i + 2]) * scale;
      }
    }
    addAction(name, clip, once);
    return true;
  } catch (err) {
    return false;
  }
}

async function loadClip(name, baseName, glbOptions = {}) {
  if (await loadGlbClip(name, `./models/${baseName}.glb`, glbOptions)) return;
  if (await loadFbxClip(name, `./models/${baseName}.fbx`, glbOptions.once)) return;
  console.info(`No ${baseName}.glb / ${baseName}.fbx found - skipping the "${name}" animation.`);
}

// Character: models/run.glb (mesh + run clip), falling back to models/run.fbx
async function loadCharacterModel() {
  try {
    const gltf = await new GLTFLoader().loadAsync('./models/run.glb');
    return { object: gltf.scene, animations: gltf.animations };
  } catch (err) {
    console.info('run.glb not found, falling back to run.fbx');
    const fbx = await fbxLoader.loadAsync('./models/run.fbx');
    return { object: fbx, animations: fbx.animations };
  }
}

// Jump: start the clip at take-off (skips the wind-up crouch); airborne part is ~0.63 s vs ~0.67 s in-game
const JUMP_CLIP_START = 0.7;
const JUMP_CLIP_SPEED = 0.95;
// Slide: the 1.53 s clip is sped up to fit SLIDE_DURATION (drop, hold low, stand up)
const SLIDE_CLIP_SPEED = 2.0;

// ---------- Scooter avatar (models/rider.glb + models/scooter.glb) ----------
// rider.glb = the same character with the seated "ride" pose (hands on the handlebars);
// scooter.glb = Vespa-style scooter whose front points to +X. Numbers below were fitted visually
// (rider-model units, before the whole group is scaled to game size).
const RIDER_LIFT = 0.18;       // raises the rider so the feet sit on the scooter's floorboard
const SCOOTER_SCALE = 1.3;
const SCOOTER_FORWARD = 0.22;  // scooter shifted forward so the seat is under the rider's hips
const SCOOTER_HALF_HEIGHT = 0.4349604; // scooter mesh is centred; its wheels bottom out at -this
const RIDE_HEIGHT = 1.7;       // collision height of the seated rider
const RIDE_HIT_CENTER_Z = -0.27;
const RIDE_HIT_MARGIN = 0.6;

async function loadScooterAvatar() {
  if (scooterState === 'loading' || scooterState === 'ready') return;
  scooterState = 'loading';
  refreshAvatarUI();
  refreshStartButton();
  try {
    const loader = new GLTFLoader();
    const [riderGltf, scooterGltf] = await Promise.all([
      loader.loadAsync('./models/rider.glb'),
      loader.loadAsync('./models/scooter.glb'),
    ]);

    const rider = riderGltf.scene;
    rider.traverse((c) => {
      if (c.isMesh) {
        if (characterMaterial) c.material = characterMaterial;
        c.frustumCulled = false; // the seated pose leaves the bind-pose bounds
      }
    });
    rider.updateMatrixWorld(true);
    const height = new THREE.Box3().setFromObject(rider).getSize(new THREE.Vector3()).y;
    const gameScale = height > 0 ? 2.0 / height : 1.24; // same apparent size as the runner
    rider.position.y = RIDER_LIFT;

    const scooter = scooterGltf.scene;
    const env = getCityEnvironment();
    scooter.traverse((c) => {
      if (c.isMesh && c.material) {
        if (env) {
          c.material.envMap = env;
          c.material.envMapIntensity = 0.9;
        }
        c.material.needsUpdate = true;
      }
    });
    scooter.rotation.y = -Math.PI / 2; // the scooter's front is +X, the rider faces +Z
    scooter.scale.setScalar(SCOOTER_SCALE);
    scooter.position.set(0, SCOOTER_HALF_HEIGHT * SCOOTER_SCALE, SCOOTER_FORWARD);

    const inner = new THREE.Group();
    inner.add(rider, scooter);
    inner.scale.setScalar(gameScale);
    const root = new THREE.Group(); // origin on the road, so squash / jump logic works unchanged
    root.add(inner);

    const rideMixer = new THREE.AnimationMixer(rider);
    const clip = riderGltf.animations[0];
    if (!clip) throw new Error('rider.glb has no animation');
    const ride = rideMixer.clipAction(clip);
    avatars.scooter = {
      root,
      mixer: rideMixer,
      actions: { run: ride, ride }, // one seated pose for the menu, the countdown and the run
      activeAction: null,
      baseY: 0,
      baseScaleY: 1,
    };
    scooterState = 'ready';
    if (currentAvatar === 'scooter') activateAvatar('scooter');
  } catch (err) {
    console.error('Scooter ride mode failed to load:', err);
    scooterState = 'error';
    currentAvatar = 'foot';
    activateAvatar('foot');
  }
  refreshAvatarUI();
  refreshStartButton();
}

function activateAvatar(name) {
  const next = avatars[name];
  if (!next || (character === next.root && activeAvatarName === name)) return;
  const prev = avatars[activeAvatarName];
  if (prev) {
    prev.activeAction = activeAction;
    scene.remove(prev.root);
  }
  character = next.root;
  mixer = next.mixer;
  actions = next.actions;
  activeAction = next.activeAction;
  baseY = next.baseY;
  baseScaleY = next.baseScaleY;
  activeAvatarName = name;
  riding = name === 'scooter';

  character.visible = true;
  character.position.x = LANES[currentLane];
  character.rotation.set(0, state === 'start' ? 0 : Math.PI, 0);
  scene.add(character);
  switchAnimation(actions.twerk ? 'twerk' : 'run', 0);
}

function selectAvatar(name) {
  if (state !== 'start') return;
  if (name === 'scooter' && scooterState === 'loading') return;
  currentAvatar = name;
  try {
    localStorage.setItem(AVATAR_KEY, name);
  } catch (err) {
    /* ignore */
  }
  if (name === 'scooter' && !avatars.scooter) loadScooterAvatar();
  else activateAvatar(name);
  refreshAvatarUI();
  refreshStartButton();
}

function refreshAvatarUI() {
  const on = currentAvatar === 'scooter';
  rideBtn.classList.toggle('mr-on', on);
  rideBtn.disabled = scooterState === 'loading';
  rideLbl.textContent = scooterState === 'loading' ? '…' : 'RIDE';
}

async function init() {
  const [diffuseMap, normalMap, roughnessMap, metallicMap] = await Promise.all([
    loadMap('./models/texture_diffuse.png', true),
    loadMap('./models/texture_normal.png', false),
    loadMap('./models/texture_roughness.png', false),
    loadMap('./models/texture_metallic.png', false),
  ]);

  const material = characterMaterial = new THREE.MeshStandardMaterial({
    map: diffuseMap || null,
    normalMap: normalMap || null,
    roughnessMap: roughnessMap || null,
    metalnessMap: metallicMap || null,
    metalness: metallicMap ? 0.25 : 0.0,
    roughness: roughnessMap ? 0.85 : 0.75,
  });

  const { object: runFbx, animations: runClips } = await loadCharacterModel();

  runFbx.traverse((child) => {
    if (child.isMesh) {
      child.material = material;
    }
  });

  runFbx.scale.setScalar(0.01);
  const initialBox = new THREE.Box3().setFromObject(runFbx);
  const size = new THREE.Vector3();
  initialBox.getSize(size);
  if (size.y > 0) {
    runFbx.scale.multiplyScalar(2.0 / size.y);
  }

  const box = new THREE.Box3().setFromObject(runFbx);
  const center = new THREE.Vector3();
  box.getCenter(center);
  runFbx.position.x = LANES[currentLane] - center.x;
  runFbx.position.z -= center.z;
  runFbx.position.y -= box.min.y;

  runFbx.rotation.y = Math.PI;

  character = runFbx;
  scene.add(character);
  baseY = character.position.y;
  baseScaleY = character.scale.y;

  mixer = new THREE.AnimationMixer(character);

  if (runClips.length > 0) {
    actions.run = mixer.clipAction(runClips[0]);
  }

  await Promise.all([
    loadClip('twerk', 'twerk'),
    loadClip('jump', 'jump', { once: true, clampUp: true }),
    loadClip('slide', 'slide', { once: true, lockZ: true }),
  ]);

  avatars.foot = { root: character, mixer, actions, activeAction: null, baseY, baseScaleY };
  activeAvatarName = 'foot';

  // Start screen pose: dance if we have it, otherwise idle on the run pose
  switchAnimation(actions.twerk ? 'twerk' : 'run', 0);
  assetsReady = true;
  character.rotation.y = 0; // faces the camera on the menu
  showStartScreen();
  if (currentAvatar === 'scooter') loadScooterAvatar();
}

// 9. Game state
const MILESTONE_STEP = 100;
const BEST_KEY = 'rawatRun.best';
function loadBest() {
  try {
    return parseInt(localStorage.getItem(BEST_KEY), 10) || 0;
  } catch (err) {
    return 0;
  }
}
function saveBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch (err) {
    /* storage unavailable - ignore */
  }
}

let state = 'start'; // 'start' | 'countdown' | 'playing' | 'over'
let score = 0;
let best = loadBest();
let lives = MAX_LIVES;
let nextMilestone = MILESTONE_STEP;
let lastShownScore = -1;
let gameOverAt = 0;

let playerY = 0;      // height of the feet above the road
let velY = 0;
let sliding = false;
let slideTimer = 0;
let slideBlend = 0;   // 0..1, drives the squash when there is no slide clip
let invuln = 0;
let shakeT = 0;

function updateHud() {
  const shown = Math.floor(score);
  if (shown !== lastShownScore) {
    scoreBadge.textContent = `SCORE ${shown}`;
    lastShownScore = shown;
  }
  bestLbl.textContent = `BEST ${best}`;
  livesBadge.textContent = '♥'.repeat(lives) + '♡'.repeat(MAX_LIVES - lives);
}

function showStartScreen() {
  state = 'start';
  speed = 0;
  currentLane = 1;
  playerY = 0;
  velY = 0;
  sliding = false;
  if (character) character.visible = true;
  switchAnimation(actions.twerk ? 'twerk' : 'run', 0.3);
  setUiForState();
  refreshStartButton();
  updateHud();
}

function resetRun() {
  score = 0;
  lastShownScore = -1;
  nextMilestone = MILESTONE_STEP;
  lives = MAX_LIVES;
  currentLane = 1;
  playerY = 0;
  velY = 0;
  sliding = false;
  slideTimer = 0;
  slideBlend = 0;
  invuln = 0;
  shakeT = 0;
  speed = BASE_SPEED;
  layoutObstacles();
  if (character) {
    character.visible = true;
    character.position.x = LANES[currentLane];
  }
  updateHud();
}

const COUNT_STEP = 0.8; // seconds per number: 3, 2, 1, then GO
let countdownT = 0;

function startGame() {
  if (!startReady() || state === 'playing' || state === 'countdown') return;
  if (state === 'over' && performance.now() - gameOverAt < 600) return; // avoid accidental instant restart
  resetRun();
  speed = 0; // the world waits during the countdown
  state = 'countdown';
  countdownT = 0;
  countdownShown = '';
  setUiForState();
  showCountText('3');
}

function updateCountdown(dt) {
  countdownT += dt;
  const step = Math.floor(countdownT / COUNT_STEP);
  if (step < 3) {
    showCountText(String(3 - step));
    return;
  }
  // GO!
  state = 'playing';
  speed = BASE_SPEED;
  switchAnimation('run', 0.15);
  setUiForState();
  countEl.style.display = 'flex';
  showCountText('GO!');
  setTimeout(() => { if (state === 'playing') countEl.style.display = 'none'; }, 700);
}

function gameOver() {
  state = 'over';
  speed = 0;
  sliding = false;
  playerY = 0;
  velY = 0;
  gameOverAt = performance.now();

  const finalScore = Math.floor(score);
  const isBest = finalScore > best;
  if (isBest) {
    best = finalScore;
    saveBest(best);
  }
  if (character) character.visible = true;
  switchAnimation(actions.twerk ? 'twerk' : 'run', 0.3);
  playRandomCharacterAudio();
  updateHud();
  fillOverCard(finalScore, isBest);
  setUiForState();
  refreshStartButton();
}

function onHit() {
  lives -= 1;
  invuln = INVULN_TIME;
  shakeT = 0.35;
  updateHud();
  if (lives <= 0) gameOver();
}

// Player actions (only while playing)
function moveLane(deltaLane) {
  if (state !== 'playing') return;
  currentLane = Math.max(0, Math.min(LANES.length - 1, currentLane + deltaLane));
}

function endSlide() {
  sliding = false;
  if (actions.slide && activeAction === actions.slide) switchAnimation('run', 0.15);
}

function jump() {
  if (state !== 'playing' || playerY > 0.001) return;
  if (sliding) endSlide();
  velY = JUMP_VELOCITY;
  playerY = 0.001;
  if (actions.jump) {
    switchAnimation('jump', 0.1);
    actions.jump.time = JUMP_CLIP_START;
    actions.jump.setEffectiveTimeScale(JUMP_CLIP_SPEED);
  }
}

function slide() {
  if (state !== 'playing') return;
  if (playerY > 0.001) velY = Math.min(velY, FAST_FALL_VELOCITY);
  if (!sliding && actions.slide) {
    switchAnimation('slide', 0.1);
    actions.slide.setEffectiveTimeScale(SLIDE_CLIP_SPEED);
  }
  sliding = true;
  slideTimer = SLIDE_DURATION;
}

// 10. Input: keyboard
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;

  if (mapsEl.style.display === 'flex') {
    if (k === 'escape') closeMaps();
    return;
  }

  if (k === 'v') {
    playRandomCharacterAudio();
    return;
  }

  if (state !== 'playing') {
    if (k === 'enter' || k === ' ') startGame();
    return;
  }

  if (k === 'arrowleft' || k === 'a') moveLane(-1);
  else if (k === 'arrowright' || k === 'd') moveLane(1);
  else if (k === 'arrowup' || k === 'w' || k === ' ') jump();
  else if (k === 'arrowdown' || k === 's') slide();
});

// Input: touch swipes (fires as soon as the swipe passes the threshold)
const SWIPE_MIN_PX = 30;
let touchStart = null;

window.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  touchStart = { x: t.clientX, y: t.clientY, done: false };
}, { passive: true });

window.addEventListener('touchmove', (e) => {
  if (state === 'playing') e.preventDefault(); // stop page scroll / pull-to-refresh
  if (!touchStart || touchStart.done || state !== 'playing') return;
  const t = e.touches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) return;

  touchStart.done = true;
  if (Math.abs(dx) > Math.abs(dy)) moveLane(dx < 0 ? -1 : 1);
  else if (dy < 0) jump();
  else slide();
}, { passive: false });

window.addEventListener('touchend', () => { touchStart = null; });
window.addEventListener('touchcancel', () => { touchStart = null; });

// 11. Per-frame updates
function updatePlaying(dt) {
  speed = Math.min(MAX_SPEED, BASE_SPEED + score * SPEED_PER_POINT);

  score += speed * dt * 12;
  const shown = Math.floor(score);
  if (shown >= nextMilestone) {
    safePlay(milestoneAudio, 'milestone');
    nextMilestone += MILESTONE_STEP;
  }

  // Slide timer
  if (sliding) {
    slideTimer -= dt;
    if (slideTimer <= 0) endSlide();
  }

  // Jump physics
  if (playerY > 0 || velY > 0) {
    velY += GRAVITY * dt;
    playerY += velY * dt;
    if (playerY <= 0) {
      playerY = 0;
      velY = 0;
      if (actions.jump && activeAction === actions.jump) switchAnimation('run', 0.1);
    }
  }

  // Run animation speeds up with the game
  if (!riding && actions.run && activeAction === actions.run) {
    activeAction.setEffectiveTimeScale(Math.min(1.6, speed / BASE_SPEED));
  }

  // Hit feedback: blink while invulnerable
  if (invuln > 0) {
    invuln -= dt;
    character.visible = invuln <= 0 || Math.floor(invuln * 14) % 2 === 0;
  } else if (character) {
    character.visible = true;
  }

  updateHud();
}

function updateCharacterTransform(dt) {
  if (!character) return;

  const targetX = LANES[currentLane];
  const lerpAlpha = 1 - Math.exp(-LANE_LERP_SPEED * dt);
  character.position.x = THREE.MathUtils.lerp(character.position.x, targetX, lerpAlpha);

  // Without a slide clip, squash the model; feet stay planted on playerY
  const squashTarget = sliding && !actions.slide ? 1 : 0;
  slideBlend += (squashTarget - slideBlend) * (1 - Math.exp(-18 * dt));
  const sy = baseScaleY * (1 - 0.5 * slideBlend);
  character.scale.y = sy;
  character.position.y = playerY + baseY * (sy / baseScaleY);

  // Scooter: bank into lane changes, nose up / down while airborne
  if (riding) {
    const roll = state === 'playing' ? THREE.MathUtils.clamp((targetX - character.position.x) * 0.1, -0.3, 0.3) : 0;
    const pitch = state === 'playing' ? THREE.MathUtils.clamp(velY * 0.022, -0.3, 0.3) : 0;
    character.rotation.z += (roll - character.rotation.z) * (1 - Math.exp(-10 * dt));
    character.rotation.x += (pitch - character.rotation.x) * (1 - Math.exp(-12 * dt));
  } else {
    character.rotation.z = 0;
    character.rotation.x = 0;
  }

  // Faces the camera on the menu, turns to face the road once the run starts
  const yawTarget = state === 'start' ? 0 : Math.PI;
  character.rotation.y += (yawTarget - character.rotation.y) * (1 - Math.exp(-6 * dt));
}

// ---------- Camera rig ----------
// Menu = close-up "hero" camera that sways around the character; when the run starts it eases into the
// chase camera. The chase camera adapts to the screen shape: on tall (portrait) screens it widens the
// field of view, pulls back and rises so all 3 lanes, both curbs and the whole runner stay in frame.
const CAM_TARGET_Y = 1.0;           // point on the runner the chase camera is anchored to
const CAM_BASE_DIST = 7.21;         // landscape distance (identical to the original fixed camera)
const CAM_BASE_ELEV = 0.333;        // landscape camera height ratio
const CAM_ELEV_PORTRAIT = 0.12;     // extra height on portrait screens
const CAM_FOV = 55;                 // landscape vertical FOV
const CAM_FOV_PORTRAIT = 76;        // vertical FOV on the tallest phones
const CAM_PORTRAIT_START = 0.8;     // aspect (w/h) where portrait adaptation begins ...
const CAM_PORTRAIT_FULL = 0.45;     // ... and where it is fully applied
const CAM_VIEW_HALF_WIDTH = 4.9;    // world half-width that must fit at the runner's depth (curbs are at 4.45)
const CAM_MAX_DIST = 18;
const CAM_FOLLOW_X = 0.25;          // camera follows this fraction of the runner's x (damped, not 1:1)
const LOOK_FOLLOW_X = 0.35;         // ...and looks this fraction toward the runner
const CAM_FOLLOW_SMOOTH = 5;        // higher = snappier follow
const CAM_LOOK_Y = 1.4;
const CAM_LOOK_Z = -4;
const CAM_LOOK_Z_PORTRAIT = -7;     // look further ahead on portrait: the runner sits lower, more road is visible
const FOG_PULL_FACTOR = 0.6;        // how much the fog start/end move out with the camera pull-back
const HERO_FOV = 55;
const HERO_LOOK = new THREE.Vector3(0, 1.15, 0);

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const heroPos = new THREE.Vector3();
const chasePos = new THREE.Vector3();
const chaseLook = new THREE.Vector3();
let camBlend = 0; // 0 = hero (menu), 1 = chase (game)
let camClock = 0;
let camFollowX = 0;
let camLookX = 0;

// Distance / FOV / height for the current screen shape (the same for every lane, so there is no zoom "pumping")
function chaseRig(aspect) {
  const k = THREE.MathUtils.clamp((CAM_PORTRAIT_START - aspect) / (CAM_PORTRAIT_START - CAM_PORTRAIT_FULL), 0, 1);
  const fov = THREE.MathUtils.lerp(CAM_FOV, CAM_FOV_PORTRAIT, k);
  const halfTan = Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect; // horizontal half-extent per unit distance
  const worstLane = Math.abs(LANES[LANES.length - 1]);
  const need = (CAM_VIEW_HALF_WIDTH + CAM_FOLLOW_X * worstLane) / halfTan;
  const dist = THREE.MathUtils.clamp(Math.max(CAM_BASE_DIST, need), CAM_BASE_DIST, CAM_MAX_DIST);
  const elev = CAM_BASE_ELEV + CAM_ELEV_PORTRAIT * k;
  const lookZ = CAM_LOOK_Z + CAM_LOOK_Z_PORTRAIT * k;
  return { fov, dist, elev, lookZ };
}

function updateCamera(dt) {
  const target = state === 'start' ? 0 : 1;
  camBlend += (target - camBlend) * (1 - Math.exp(-3.5 * dt));
  if (Math.abs(target - camBlend) < 0.001) camBlend = target;
  camClock += dt;
  const e = camBlend * camBlend * (3 - 2 * camBlend);

  // damped lateral follow: lane changes shift the view gently instead of whipping it sideways
  const runnerX = character && state !== 'start' ? character.position.x : 0;
  const follow = 1 - Math.exp(-CAM_FOLLOW_SMOOTH * dt);
  camFollowX += (runnerX * CAM_FOLLOW_X - camFollowX) * follow;
  camLookX += (runnerX * LOOK_FOLLOW_X - camLookX) * follow;

  const rig = chaseRig(camera.aspect);
  chasePos.set(camFollowX, CAM_TARGET_Y + rig.dist * rig.elev, rig.dist * Math.sqrt(1 - rig.elev * rig.elev));
  chaseLook.set(camLookX, CAM_LOOK_Y, rig.lookZ);

  const heroDist = 5.4 + Math.max(0, 1 - camera.aspect) * 1.4; // close-up, pulled back a bit on portrait phones
  heroPos.set(Math.sin(camClock * 0.6) * 0.9, 1.45, heroDist);

  camPos.copy(heroPos).lerp(chasePos, e);
  camLook.copy(HERO_LOOK).lerp(chaseLook, e);
  const fov = THREE.MathUtils.lerp(HERO_FOV, rig.fov, e);

  if (shakeT > 0) {
    shakeT -= dt;
    const m = Math.max(0, shakeT) * 0.8;
    camPos.x += (Math.random() - 0.5) * m;
    camPos.y += (Math.random() - 0.5) * m;
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  // keep the fog behind obstacles and side walls, however far the camera has pulled back
  const pull = (rig.dist - CAM_BASE_DIST) * e;
  scene.fog.near = fogBase.near + pull * FOG_PULL_FACTOR;
  scene.fog.far = fogBase.far + pull * FOG_PULL_FACTOR;
}

function scrollWorld(dt) {
  if (speed <= 0) return;
  if (currentMap === 'city' && cityState === 'ready') scrollCity(dt);
  else scrollProceduralScenery(dt);
  scrollObstacles(dt);
}

function scrollProceduralScenery(dt) {
  for (let i = 0; i < railPosts.length; i++) {
    railPosts[i].position.z += speed * dt;
    if (railPosts[i].position.z > 9) railPosts[i].position.z -= RAIL_PERIOD;
  }

  for (let i = 0; i < stripes.length; i++) {
    stripes[i].position.z += speed * dt;
    if (stripes[i].position.z > 9) {
      stripes[i].position.z -= 55;
    }
  }

  for (let i = 0; i < buildings.length; i++) {
    const bldg = buildings[i];
    bldg.position.z += speed * dt;

    if (bldg.position.z > BUILDING_DESPAWN_Z) {
      const side = bldg.userData.side;
      let minZ = BUILDING_SPAWN_Z;
      for (let j = 0; j < buildings.length; j++) {
        if (buildings[j].userData.side === side && buildings[j].position.z < minZ) {
          minZ = buildings[j].position.z;
        }
      }
      randomizeBuilding(bldg, side, minZ - BUILDING_STEP_Z);
    }
  }
}

function scrollObstacles(dt) {
  // Gaps between obstacles widen as speed rises so reaction time stays fair
  const gap = OBSTACLE_SPACING_Z + (speed - BASE_SPEED) * 0.9;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    obs.position.z += speed * dt;

    if (obs.position.z > DESPAWN_Z) {
      let minZ = SPAWN_Z;
      for (let j = 0; j < obstacles.length; j++) {
        if (obstacles[j].position.z < minZ) minZ = obstacles[j].position.z;
      }
      resetObstacle(obs, minZ - gap);
    }
  }
}

function checkCollisions() {
  if (!character || invuln > 0) return;

  const pMin = playerY;
  const pMax = playerY + (sliding ? SLIDE_HEIGHT : riding ? RIDE_HEIGHT : STAND_HEIGHT);
  const hitZ = character.position.z + (riding ? RIDE_HIT_CENTER_Z : 0);
  const zMargin = riding ? RIDE_HIT_MARGIN : 0.3;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const u = obs.userData;
    const dx = Math.abs(character.position.x - obs.position.x);
    const dz = Math.abs(hitZ - obs.position.z);

    // 0.1 vertical forgiveness so near-misses feel fair
    if (dx < 0.8 && dz < u.halfDepth + zMargin && pMin < u.yMax - 0.1 && pMax > u.yMin + 0.1) {
      onHit();
      return;
    }
  }
}

// 12. Render & game loop
const timer = new THREE.Timer();

function animate(timestamp) {
  requestAnimationFrame(animate);
  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), 0.05);

  if (mixer) mixer.update(dt);
  if (state === 'countdown') updateCountdown(dt);
  if (state === 'playing') updatePlaying(dt);

  updateCharacterTransform(dt);
  scrollWorld(dt);
  if (state === 'playing') checkCollisions();
  updateCamera(dt);

  renderer.render(scene, camera);
}

renderSoundIcons();
refreshAvatarUI();
setUiForState();
updateHud();
applyMapVisuals();
if (currentMap === 'city') loadCity();
init();
requestAnimationFrame(animate);


