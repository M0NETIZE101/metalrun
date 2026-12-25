// UI: main menu, HUD, map picker, countdown and game-over card (plain DOM + injected CSS).
// This module knows nothing about the game logic: it renders what it is told and calls `handlers`.
import { GAME_TITLE } from './config.js';
import { settings, persist } from './state.js';
import { stopAllAudio, playRandomCharacterAudio, unlockAudio, setVolume, playTestSound } from './audio.js';
import { setMusicVolume, previewMusic, stopMusicPreview, onSoundToggled } from './music.js';

document.title = GAME_TITLE;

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

  .mr-btnrow { display: flex; flex-wrap: wrap; row-gap: 8px; gap: clamp(8px, 3vw, 26px); justify-content: center; align-items: flex-start; margin-top: 4px; }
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
  .mr-chip.ride { display: none; align-items: center; gap: 6px; color: #7cf29a; border-color: #7cf29a; }
  .mr-chip.ride svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.3; stroke-linecap: round; stroke-linejoin: round; }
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


  /* ---------- settings ---------- */
  .mr-setrow { margin: 16px 0 6px; text-align: left; }
  .mr-setlbl { display: flex; justify-content: space-between; align-items: baseline; font-size: 20px; margin-bottom: 8px; }
  .mr-setrow input[type=range] { width: 100%; height: 30px; accent-color: #ffd21f; cursor: pointer; margin: 0; }
  .mr-seg { display: flex; gap: 8px; }
  .mr-seg button {
    flex: 1; padding: 10px 4px; border-radius: 12px; font-size: 18px; letter-spacing: 1px; color: #fff;
    border: 3px solid rgba(255,255,255,.35); background: rgba(15,27,56,.7);
  }
  .mr-seg button.active { background: #f59e0b; border-color: #ffe45c; color: #111827; box-shadow: 0 3px 0 #8a3500; }
  .mr-sethint { margin-top: 8px; color: #dbe6ff; font: 600 13px system-ui, sans-serif; min-height: 2.6em; }

  .mr-over-lbl { font-size: 20px; opacity: .95; }
  .mr-over-score { font-size: clamp(54px, 16vw, 84px); line-height: 1; margin: 2px 0 6px; }
  .mr-over-score.mr-outline { color: #ffd21f; }
  .mr-over-best { font-size: 24px; margin-bottom: 10px; }
  .mr-newbest {
    display: none; margin: 0 auto 12px; padding: 4px 18px; width: fit-content; font-size: 20px; border-radius: 999px;
    background: #e5251c; border: 3px solid #fff3c4; transform: rotate(-4deg); animation: mr-pulse 1.2s ease-in-out infinite;
  }
  .mr-btns { display: flex; flex-direction: column; gap: 12px; margin-top: 6px; }
  .mr-ui .mr-pill {
    width: 100%; padding: 14px; border-radius: 18px; font-size: 26px; color: #fff; letter-spacing: 1px;
    border: 4px solid #ffe45c; background: linear-gradient(#ff9a2e, #f06a00); box-shadow: 0 6px 0 #8a3500;
    text-shadow: 0 2px 0 rgba(90,30,0,.7); transition: transform .1s, box-shadow .1s;
  }
  .mr-ui .mr-pill.blue { background: linear-gradient(#5aa9ff, #2f6fd8); border-color: #cfe4ff; box-shadow: 0 6px 0 #173f86; text-shadow: 0 2px 0 rgba(10,30,80,.7); }
  .mr-ui .mr-pill:active { transform: translateY(5px); box-shadow: 0 1px 0 #8a3500; }
  .mr-ui .mr-pill:disabled { filter: grayscale(1); opacity: .6; pointer-events: none; }
`;
document.head.appendChild(uiStyle);

const ICON = {
  map: '<svg viewBox="0 0 24 24"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>',
  volOn: '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',
  volOff: '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
  voice: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><line x1="9" y1="5" x2="9" y2="19"/><line x1="15" y1="5" x2="15" y2="19"/></svg>',
  scooter: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="17.5" r="3"/><circle cx="18.5" cy="17.5" r="3"/><path d="M8.5 17.5h7M15.5 17.5l-1.7-9H17M10 17.5l-2-5H5M12.5 8.5H10"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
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
      <div class="mr-item"><button type="button" class="mr-round" id="mr-settingsbtn" aria-label="Settings">${ICON.gear}</button><span class="mr-outline mr-lbl">SETTINGS</span></div>
      <div class="mr-item"><button type="button" class="mr-round" id="mr-soundbtn" aria-label="Toggle sound"></button><span class="mr-outline mr-lbl">SOUND</span></div>
      <div class="mr-item"><button type="button" class="mr-round" id="mr-voicebtn" aria-label="Play character voice">${ICON.voice}</button><span class="mr-outline mr-lbl">VOICE</span></div>
      <div class="mr-item"><div class="mr-round mr-static">${ICON.trophy}</div><span class="mr-outline mr-lbl" id="mr-bestlbl">BEST 0</span></div>
    </div>
    <div class="mr-hint">A / D or ← → move · W / ↑ / Space jump · S / ↓ slide · P / Esc pause · or swipe</div>
  </div>
`;

// --- HUD ---
const hudEl = document.createElement('div');
hudEl.id = 'mr-hud';
hudEl.className = 'mr-ui';
hudEl.innerHTML = `
  <div class="mr-chip" id="mr-score">SCORE 0</div>
  <div class="mr-chip lives" id="mr-lives"></div>
  <div class="mr-chip ride" id="mr-ridechip">${ICON.scooter} SCOOTER</div>
  <div class="mr-spacer"></div>
  <button type="button" class="mr-mini" id="mr-hudsound" aria-label="Toggle sound"></button>
  <button type="button" class="mr-mini" id="mr-hudpause" aria-label="Pause game">${ICON.pause}</button>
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

// --- settings ---
const settingsEl = document.createElement('div');
settingsEl.id = 'mr-settings';
settingsEl.className = 'mr-ui mr-modal';
settingsEl.innerHTML = `
  <div class="mr-panel">
    <button type="button" class="mr-close" id="mr-setclose" aria-label="Close">✕</button>
    <h2 class="mr-title mr-outline">SETTINGS</h2>
    <div class="mr-setrow">
      <div class="mr-setlbl mr-outline"><span>MUSIC</span><span id="mr-musicval">70%</span></div>
      <input type="range" id="mr-music" min="0" max="100" step="5" value="70" aria-label="Music volume" />
    </div>
    <div class="mr-setrow">
      <div class="mr-setlbl mr-outline"><span>SOUND EFFECTS</span><span id="mr-volval">100%</span></div>
      <input type="range" id="mr-volume" min="0" max="100" step="5" value="100" aria-label="Sound effects volume" />
    </div>
    <div class="mr-setrow">
      <div class="mr-setlbl mr-outline"><span>GRAPHICS</span></div>
      <div class="mr-seg" id="mr-graphics">
        <button type="button" data-g="auto">AUTO</button>
        <button type="button" data-g="high">HIGH</button>
        <button type="button" data-g="low">LOW</button>
      </div>
      <div class="mr-sethint" id="mr-gfxhint"></div>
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

// --- pause ---
const pauseEl = document.createElement('div');
pauseEl.id = 'mr-pause';
pauseEl.className = 'mr-ui mr-modal';
pauseEl.innerHTML = `
  <div class="mr-panel">
    <h2 class="mr-title mr-outline">PAUSED</h2>
    <div class="mr-over-lbl mr-outline">SCORE</div>
    <div class="mr-over-score mr-outline" id="mr-pausescore">0</div>
    <div class="mr-btns">
      <button type="button" class="mr-pill" id="mr-resume">RESUME</button>
      <button type="button" class="mr-pill blue" id="mr-quit">MENU</button>
    </div>
  </div>
`;

document.body.append(menuEl, hudEl, countEl, mapsEl, settingsEl, overEl, pauseEl);


const $ = (id) => document.getElementById(id);
const playBtn = $('mr-play');
const playLabel = $('mr-playlabel');
const mapBtn = $('mr-mapbtn');
const settingsBtn = $('mr-settingsbtn');
const volumeInput = $('mr-volume');
const volumeValue = $('mr-volval');
const musicInput = $('mr-music');
const musicValue = $('mr-musicval');
const graphicsButtons = Array.from(settingsEl.querySelectorAll('#mr-graphics button'));
const graphicsHint = $('mr-gfxhint');
const rideChip = $('mr-ridechip');
const soundBtn = $('mr-soundbtn');
const voiceBtn = $('mr-voicebtn');
const bestLbl = $('mr-bestlbl');
const scoreBadge = $('mr-score');
const livesBadge = $('mr-lives');
const hudSoundBtn = $('mr-hudsound');
const againBtn = $('mr-again');
const toMenuBtn = $('mr-tomenu');
const mapCards = Array.from(mapsEl.querySelectorAll('.mr-card'));

// The UI never imports game logic. Game code fills in these callbacks (see main.js).
export const handlers = {
  start() {},          // Start / Play Again pressed
  toMenu() {},         // MENU pressed on the game-over / pause card
  selectMap(key) {},   // a map card was chosen
  mapsOpened() {},     // the map picker was opened
  graphicsChanged(mode) {}, // the Graphics setting changed ('auto' | 'high' | 'low')
  pause() {},          // the HUD pause button was tapped
  resume() {},         // RESUME pressed (or P / Esc while paused)
};

export function renderSoundIcons() {
  const html = settings.soundOn ? ICON.volOn : ICON.volOff;
  soundBtn.innerHTML = html;
  hudSoundBtn.innerHTML = html;
}

export function setSound(on) {
  settings.soundOn = on;
  persist('soundOn');
  renderSoundIcons();
  if (on) unlockAudio();
  else stopAllAudio();
  onSoundToggled(on);
}

function openMaps() {
  mapsEl.style.display = 'flex';
  handlers.mapsOpened();
}
function closeMaps() {
  mapsEl.style.display = 'none';
}

const GRAPHICS_HINTS = {
  auto: 'Starts at full quality and lowers itself if your device struggles.',
  high: 'Always full quality. Best looking, needs a faster device.',
  low: 'Lower resolution and a shorter view distance. Smoother on slow phones.',
};
// Shows the saved settings in the Settings screen (call at start-up and after changes)
export function renderSettingsUi() {
  const pct = Math.round(settings.volume * 100);
  volumeInput.value = String(pct);
  volumeValue.textContent = `${pct}%`;
  const musicPct = Math.round(settings.musicVolume * 100);
  musicInput.value = String(musicPct);
  musicValue.textContent = `${musicPct}%`;
  for (const b of graphicsButtons) b.classList.toggle('active', b.dataset.g === settings.graphics);
  graphicsHint.textContent = GRAPHICS_HINTS[settings.graphics];
}
function openSettings() {
  renderSettingsUi();
  settingsEl.style.display = 'flex';
}
function closeSettings() {
  settingsEl.style.display = 'none';
  stopMusicPreview();
}
// the menu's pop-up screens (map picker, settings): game keys must not act while one is open
export function isModalOpen() {
  return mapsEl.style.display === 'flex' || settingsEl.style.display === 'flex';
}
export function closeModals() {
  closeMaps();
  closeSettings();
}

export function fillOverCard(finalScore, isBest, best) {
  $('mr-overscore').textContent = String(finalScore);
  $('mr-overbest').textContent = `BEST ${best}`;
  $('mr-newbest').style.display = isBest ? 'block' : 'none';
}

// The score shown on the pause card
export function fillPauseCard(score) {
  $('mr-pausescore').textContent = String(score);
}

// HUD text
export function setScoreText(shown) {
  scoreBadge.textContent = `SCORE ${shown}`;
}
export function setBestText(best) {
  bestLbl.textContent = `BEST ${best}`;
}
export function setLivesText(lives, maxLives) {
  const n = Math.max(0, Math.min(maxLives, lives));
  livesBadge.textContent = '♥'.repeat(n) + '♡'.repeat(maxLives - n);
}

// Countdown number with a pop animation (restarts the CSS animation each time)
let countdownShown = '';
export function showCountText(text) {
  if (countdownShown === text) return;
  countdownShown = text;
  countEl.textContent = text;
  countEl.classList.remove('pop');
  void countEl.offsetWidth;
  countEl.classList.add('pop');
}
export function resetCountText() {
  countdownShown = '';
}
// "GO!" stays up for a moment after the run has started
export function showGo(isStillPlaying) {
  countEl.style.display = 'flex';
  showCountText('GO!');
  setTimeout(() => { if (isStillPlaying()) countEl.style.display = 'none'; }, 700);
}

// Which UI layer is visible for the current game state
export function setUiForState(state) {
  menuEl.style.display = state === 'start' ? 'flex' : 'none';
  overEl.style.display = state === 'over' ? 'flex' : 'none';
  pauseEl.style.display = state === 'paused' ? 'flex' : 'none';
  hudEl.style.display = state === 'start' ? 'none' : 'flex';
  countEl.style.display = state === 'countdown' ? 'flex' : 'none';
  if (state !== 'start' && state !== 'paused') closeModals();
}

// The "SCOOTER" chip in the HUD while the extra-health scooter is being ridden
export function setRideChip(on) {
  rideChip.style.display = on ? 'flex' : 'none';
}

// Menu state renderers (called from gameplay/flow.js refreshUi)
export function renderMapUi(currentMap, cityState, cityProgress = 0) {
  for (const card of mapCards) {
    const key = card.dataset.map;
    const active = key === currentMap;
    card.classList.toggle('active', active);
    let text = active ? '✓ Selected' : 'Tap to select';
    if (key === 'city') {
      if (cityState === 'loading') text = cityProgress > 0 ? `Loading ${Math.round(cityProgress * 100)}%` : 'Loading…';
      else if (cityState === 'error') text = "Couldn't load city files";
    }
    card.querySelector('.st').textContent = text;
  }
}

export function renderStartButton(ready) {
  playBtn.classList.toggle('mr-disabled', !ready);
  playLabel.textContent = ready ? 'START' : 'LOADING…';
  againBtn.disabled = !ready;
}

// Buttons
const press = (el, fn) => el.addEventListener('click', () => { el.blur(); fn(); });
press(playBtn, () => handlers.start());
press(againBtn, () => handlers.start());
press(toMenuBtn, () => handlers.toMenu());
press(mapBtn, () => openMaps());
press(settingsBtn, () => openSettings());
press($('mr-setclose'), () => closeSettings());
press($('mr-mapclose'), () => closeMaps());
press(soundBtn, () => setSound(!settings.soundOn));
press(hudSoundBtn, () => setSound(!settings.soundOn));
press($('mr-hudpause'), () => handlers.pause());
press($('mr-resume'), () => handlers.resume());
press($('mr-quit'), () => handlers.toMenu());
press(voiceBtn, () => {
  if (!settings.soundOn) setSound(true);
  playRandomCharacterAudio();
});
mapsEl.addEventListener('click', (e) => { if (e.target === mapsEl) closeMaps(); });
settingsEl.addEventListener('click', (e) => { if (e.target === settingsEl) closeSettings(); });
// slider: the level changes while dragging; a short blip plays when released so the player hears it
volumeInput.addEventListener('input', () => {
  setVolume(Number(volumeInput.value) / 100);
  volumeValue.textContent = `${volumeInput.value}%`;
});
volumeInput.addEventListener('change', () => playTestSound());
// the music slider plays a few seconds of the track so the level can be judged
musicInput.addEventListener('input', () => {
  setMusicVolume(Number(musicInput.value) / 100);
  musicValue.textContent = `${musicInput.value}%`;
});
musicInput.addEventListener('change', () => previewMusic());
for (const b of graphicsButtons) {
  b.addEventListener('click', () => {
    b.blur();
    settings.graphics = b.dataset.g;
    persist('graphics');
    renderSettingsUi();
    handlers.graphicsChanged(settings.graphics);
  });
}
for (const card of mapCards) {
  card.addEventListener('click', () => {
    card.blur();
    handlers.selectMap(card.dataset.map);
    closeMaps();
  });
}
