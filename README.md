# METAL RUN 69

A 3-lane endless runner in vanilla JavaScript + three.js (v0.183 via import map). No build step.

## Run it
ES modules need a web server (double-clicking `index.html` will not work):

    npx serve .        # or VS Code "Live Server", or any static host

## Project structure

    index.html             import map (three.js from CDN) + loads main.js
    main.js                entry point: wires UI -> game, runs the frame loop, boots everything
    src/
      config.js            tuning numbers (speeds, gravity, lives, camera fit of the scooter...) and storage keys
      state.js             shared state: `game` (current run), `settings` (saved choices), tiny event bus
      scene.js             three.js scene / camera / renderer / lights, window resize
      assets.js            texture loader for the character PNG maps
      audio.js             milestone sound + random character voice lines (respects the Sound setting)
      ui.js                menu, HUD, map picker, countdown, game-over card. Plain DOM + CSS; knows no game logic
      world/
        neonTrack.js       Neon Night map: road, glowing curbs / rail posts, side buildings
        city.js            Cartoon City map (loads models/CartoonCity/*)
        maps.js            which map is shown: sky, fog, lights; loads the city on demand
        obstacles.js       low / tall / overhead obstacles
        scroll.js          scrolls the active map + obstacles toward the player
      player/
        rig.js             the active avatar + its animation mixer (shared state)
        clips.js           loads animation clips (GLB first, FBX fallback)
        runner.js          loads models/run.glb and the twerk / jump / slide clips
        scooter.js         ride mode: models/rider.glb on models/scooter.glb
      gameplay/
        flow.js            start screen -> countdown -> playing -> game over
        controls.js        move / jump / slide + keyboard and swipe input
        update.js          per-frame: score + speed, jump physics, character transform, collisions
        cameraRig.js       hero camera on the menu, adaptive chase camera in the game, fog follow

## Where to change things
- Game feel (speed, jump, lives, slide length): `src/config.js`
- Scooter fit on the road: the scooter section of `src/config.js`
- Camera framing on phones / tablets: constants at the top of `src/gameplay/cameraRig.js`
- Menu look and texts: `src/ui.js` (CSS is the big template string)
- A new map: add a world module like `world/city.js`, then show/hide it in `world/maps.js` and scroll it in `world/scroll.js`

## How the modules talk
- Shared mutable state lives in objects (`game`, `settings`, `rig`) instead of module-level `let`s.
- `ui.js` never imports game code. `main.js` fills in `ui.handlers` (start, toMenu, selectMap, ...).
- World / player modules announce changes with `emit('assets-changed')`; `gameplay/flow.js` listens and refreshes the menu.

## Models
    models/run.glb, twerk.glb, slide.glb, jump.glb     character + animations (animation files hold no mesh)
    models/rider.glb, scooter.glb                      ride mode
    models/CartoonCity/city_pack.glb + textures/       Cartoon City
    models/texture_*.png                               character PBR maps
