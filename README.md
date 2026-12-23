# METAL RUN 69

A 3-lane endless runner in vanilla JavaScript + three.js (v0.183 via import map). No build step.

## Run it
ES modules need a web server (double-clicking `index.html` will not work):

    npx serve .        # or VS Code "Live Server", or any static host

## Project structure

    index.html             import map (three.js from CDN) + loads main.js
    main.js                entry point: wires UI -> game, runs the frame loop, boots everything
    sw.js                  service worker: models / textures / audio are cached, so repeat visits load instantly
    src/
      config.js            tuning numbers (speeds, gravity, lives, camera fit of the scooter...) and storage keys
      state.js             shared state: `game` (current run), `settings` (saved choices), tiny event bus
      scene.js             three.js scene / camera / renderer / lights, resize, render quality, shader warm-up
      assets.js            texture loader for the character PNG maps
      audio.js             milestone sound + random character voice lines + synthesized effects (respects Sound + volume)
      music.js             background music: download, fades, pause on hidden tab, settings preview
      ui.js                menu, HUD, map picker, countdown, game-over card. Plain DOM + CSS; knows no game logic
      world/
        neonTrack.js       Neon Night map: road, glowing curbs / rail posts, side buildings
        city.js            Cartoon City map (loads models/CartoonCity/*)
        maps.js            which map is shown: sky, fog, lights; loads the city on demand
        obstacles.js       low / tall / overhead blocks, or traffic vehicles while riding the scooter
        traffic.js         loads models/traffic.glb (4 cars + a junk car)
        pickup.js          the scooter power-up on the road
        effects.js         explosion + sparkle particles
        scroll.js          scrolls the active map + obstacles toward the player
      player/
        rig.js             the active avatar + its animation mixer (shared state)
        clips.js           loads animation clips (GLB first, FBX fallback)
        runner.js          loads models/run.glb and the twerk / jump / slide clips
        scooter.js         scooter + rider avatar (models/rider.glb on models/scooter.glb), loaded in the background
      gameplay/
        flow.js            start screen -> countdown -> playing -> game over
        controls.js        move / jump / slide + keyboard and swipe input
        update.js          per-frame: score + speed, jump physics, character transform, collisions
        ride.js            the scooter power-up: spawn, pick up (extra health), explode
        cameraRig.js       hero camera on the menu, adaptive chase camera in the game, fog follow
        quality.js         lowers render resolution / view distance if the frame rate stays low

## Where to change things
- Game feel (speed, jump, lives, slide length): `src/config.js`
- Scooter fit on the road, scooter spawn timing, traffic car width: `src/config.js`
- Camera framing on phones / tablets: constants at the top of `src/gameplay/cameraRig.js`
- Menu look and texts, Settings screen: `src/ui.js` (CSS is the big template string)
- Graphics levels (pixel ratio, view distance): `QUALITY_LEVELS` in `src/scene.js`
- A new map: add a world module like `world/city.js`, then show/hide it in `world/maps.js` and scroll it in `world/scroll.js`

## How the modules talk
- Shared mutable state lives in objects (`game`, `settings`, `rig`) instead of module-level `let`s.
- `ui.js` never imports game code. `main.js` fills in `ui.handlers` (start, toMenu, selectMap, ...).
- World / player modules announce changes with `emit('assets-changed')`; `gameplay/flow.js` listens and refreshes the menu.

## Settings
The gear button on the menu opens Settings: **Music** and **Sound effects** volume sliders and **Graphics**
(Auto / High / Low). Auto starts at full quality and lowers itself if the frame rate stays low; High never lowers;
Low starts at the lowest quality. Everything is saved in the browser. Moving the music slider plays a short sample.

## Background music
`src/music.js` plays the track while a run is in progress (fades in during the countdown, fades out on game over,
restarts from the beginning each run). The track downloads in the background while you look at the menu and plays
from memory, so a slow connection cannot make it stutter. It pauses when the tab is hidden and follows the SOUND
(mute) button. More tracks: prepare them with `bash tools/prepare-music.sh` and add the file to `MUSIC_TRACKS` in
`src/config.js` (they play one after another, one per run).

## The scooter power-up
A scooter appears in a random lane every ~15-20 s (first one after ~10 s). Run into it to ride: you get an extra
"health layer", and the obstacles turn into traffic (models/traffic.glb). The next crash blows the scooter up
(no life lost) and the runner is thrown clear and keeps running; obstacles go back to blocks.
Crashing on foot still costs a life. There is no sliding on the scooter, and the vehicles are oncoming traffic
(fronts toward the player); their size is `TRAFFIC_CAR_WIDTH` in `src/config.js`.

## Performance notes (slow phones / slow Wi-Fi)
- Cartoon City: each building is ONE mesh with ONE texture atlas (1 draw call, 1 texture). The whole street is ~33 draw calls
  (it was 435) and ~38 MB of GPU memory (it was ~117 MB). Rebuild with `tools/build-city-pack.mjs`.
- Models are quantised + meshopt-compressed (smaller downloads); character textures are JPEG (1 MB instead of 8 MB).
- Shaders and textures are compiled/uploaded while the menu / "Loading..." button is showing, not during the first frames.
- Opening the map picker quietly pre-downloads the city; the scooter + traffic models download in the background after the menu appears.
- `src/gameplay/quality.js` lowers the pixel ratio and view distance by itself if the frame rate stays under ~42 fps.
- `sw.js` caches the models for repeat visits. If you replace a model but keep its file name, bump `CACHE` in `sw.js`.

## Models
    models/run.glb, twerk.glb, slide.glb, jump.glb     character + animations (animation files hold no mesh)
    models/rider.glb, scooter.glb                      the scooter power-up (rider in the seated pose)
    models/traffic.glb                                 traffic vehicles
    models/CartoonCity/city_pack.glb + textures/       Cartoon City
    models/texture_*.jpg                               character PBR maps (the old .png files still work as a fallback)
    audio/bgmusic1.mp3, milestone.mp3, char_*.mp3      music + sounds

## Rebuilding the optimised models (optional)
    cd tools && npm install
    node build-city-pack.mjs <Cartoon_City_Streets_2.glb> ../models/CartoonCity
    node build-traffic-pack.mjs <traffic1.glb> <traffic2.glb> ../models
    bash prepare-music.sh <track.mp3> ../audio/<name>.mp3 [trim_seconds]     (needs ffmpeg)
