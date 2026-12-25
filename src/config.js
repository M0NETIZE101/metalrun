// Tuning values and storage keys. Change gameplay numbers here.
export const GAME_TITLE = 'METAL RUN 69';

// localStorage keys (kept from the original names so existing saves keep working)
export const BEST_KEY = 'rawatRun.best';
export const SOUND_KEY = 'rawatRun.sound';
export const MAP_KEY = 'rawatRun.map';
export const VOLUME_KEY = 'rawatRun.volume';
export const GRAPHICS_KEY = 'rawatRun.graphics';
export const MUSIC_VOLUME_KEY = 'rawatRun.musicVolume';

// Lanes
export const LANES = [-2.2, 0, 2.2];
export const LANE_LERP_SPEED = 14;

// Speed ramps with score: BASE_SPEED -> MAX_SPEED
export const BASE_SPEED = 9;
export const MAX_SPEED = 24;
export const SPEED_PER_POINT = 0.003;

// Jump / slide tuning
export const GRAVITY = -30;
export const JUMP_VELOCITY = 10;          // peak ~1.67 units: clears low barriers (0.7), not tall blocks (1.8)
export const FAST_FALL_VELOCITY = -18;    // pressing slide in mid-air drops you quickly
export const SLIDE_DURATION = 0.75;
export const STAND_HEIGHT = 2.0;
export const SLIDE_HEIGHT = 0.8;

// Lives, score, countdown, touch
export const MAX_LIVES = 3;
export const INVULN_TIME = 1.4;
export const MILESTONE_STEP = 100;
export const COUNT_STEP = 0.8; // seconds per number: 3, 2, 1, then GO
export const SWIPE_MIN_PX = 30;

// Animation clips
// Jump: start the clip at take-off (skips the wind-up crouch); airborne part is ~0.63 s vs ~0.67 s in-game
export const JUMP_CLIP_START = 0.7;
export const JUMP_CLIP_SPEED = 0.95;
// Slide: the 1.53 s clip is sped up to fit SLIDE_DURATION (drop, hold low, stand up)
export const SLIDE_CLIP_SPEED = 2.0;

// Obstacles: roadblock models (models/roadblockjump.glb, models/roadblockslide.glb) replace the plain
// low / overhead blocks once loaded. Collision height comes from the model; these two numbers tune it.
export const OVERHEAD_PANEL_BOTTOM = 1.1;     // slide barricade: the panel's lower edge is scaled to sit here
export const OBSTACLE_MIN_HALF_DEPTH = 0.35;  // collision depth floor, so fast obstacles can't be tunneled through

// Scooter avatar (rider.glb + scooter.glb). Fitted visually, in rider-model units
// (before the whole group is scaled to game size).
export const RIDER_LIFT = 0.18;       // raises the rider so the feet sit on the scooter's floorboard
export const SCOOTER_SCALE = 1.3;
export const SCOOTER_FORWARD = 0.22;  // scooter shifted forward so the seat is under the rider's hips
export const SCOOTER_HALF_HEIGHT = 0.4349604; // scooter mesh is centred; its wheels bottom out at -this
export const RIDE_HEIGHT = 1.7;       // collision height of the seated rider
export const RIDE_HIT_CENTER_Z = -0.27;
export const RIDE_HIT_MARGIN = 0.6;

// Scooter power-up and traffic
export const TRAFFIC_CAR_WIDTH = 2.1;           // every vehicle is scaled to this width (a lane is 2.2 wide, so it just fits)
export const SWAP_OBSTACLES_BEYOND_Z = -28;     // when the obstacle style changes, only obstacles farther than this swap at once
export const PICKUP_FIRST_DELAY = [9, 12];      // seconds into a run before the first scooter appears
export const PICKUP_INTERVAL = [14, 22];        // seconds between scooters (if one was missed)
export const PICKUP_AFTER_CRASH = [12, 18];     // seconds before the next scooter once one has blown up
export const PICKUP_SPAWN_Z = -62;
export const PICKUP_SCORE = 50;                 // bonus for grabbing a scooter
export const SCOOTER_CRASH_HOP = 9;             // upward launch of the runner when the scooter blows up

// Background music. Add more tracks here and they play one after another (one per run).
export const MUSIC_TRACKS = ['./audio/bgmusic1.mp3'];
export const DEFAULT_MUSIC_VOLUME = 0.7;   // the tracks are mastered quiet (about -19 LUFS) so they sit under the effects
export const MUSIC_FADE_IN = 1.2;          // seconds
export const MUSIC_FADE_OUT = 0.9;
export const MUSIC_PREVIEW_SECONDS = 2.5;  // how long the Settings slider plays a sample
export const MUSIC_PREVIEW_START = 8;      // sample from this point (the intro is very quiet)
