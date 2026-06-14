# Geometry Dash Clone — Roadmap

A browser-based (HTML5 Canvas + vanilla JS) rhythm-platformer inspired by Geometry Dash, with multiple **unique, hand-designed levels**. Single-page, no build step, instantly playable.

## Goals
- Tight, responsive one-button controls (space / click / up-arrow to jump).
- Faithful core mechanics: auto-scroll, jump on spikes, fail-and-retry, attempt counter, progress bar.
- At least **3 unique levels**, each with a distinct theme, palette, mechanic twist, and difficulty curve.
- Polished feel: particles, screen shake, parallax background, sound effects + beat-synced music.

## Tech Stack
- Pure HTML/CSS/JS (Canvas 2D). No framework, no build — open `index.html` and play.
- WebAudio API for procedural SFX/music (no large binary assets needed).
- Modular JS files: `engine.js`, `player.js`, `level.js`, `levels/*.js`, `audio.js`, `ui.js`, `game.js`.

## Milestones

### 1. Project setup
- Repo scaffold, `index.html`, canvas, fixed-timestep game loop, asset/module wiring.

### 2. Core engine & physics
- Fixed-timestep update + interpolated render.
- Player "cube": gravity, grounded state, single-jump, rotation while airborne.
- Camera auto-scroll at constant speed.

### 3. Obstacles & collision
- Tile-based obstacles: spikes (instant death), blocks (land on top / die on side), pads & orbs (jump boosts).
- AABB + triangle collision, death → particle burst → respawn from start with attempt++.

### 4. Game modes (the "unique mechanic" layer)
- **Cube** mode (jump).
- **Ship** mode (hold to fly up, release to fall — flappy-style).
- **Gravity flip** portals.
- Mode portals embedded in levels so each level can mix mechanics.

### 5. Level system + content
- Data-driven level format (array of placed objects + speed/mode/portal markers + background theme).
- Design **3+ unique levels**:
  1. **"Neon Dash"** — easy intro, cube only, teaches jumps & timing. Blue/cyan neon theme.
  2. **"Gravity Well"** — medium, introduces gravity-flip portals + pads. Purple/space theme.
  3. **"Stardust Cruiser"** — hard, ship mode + tight corridors + speed changes. Orange/sunset theme.
  - (Stretch) **"Final Mix"** — combines all mechanics, hardest.

### 6. UI / UX
- Main menu, level select with per-level best progress %, in-game HUD (attempts, progress bar), pause, win screen with confetti.
- Settings: mute toggle.
- LocalStorage for best progress per level.

### 7. Audio
- Procedural WebAudio: jump blip, death thud, portal whoosh, win jingle, looping background beat per level.

### 8. Polish
- Parallax background, ground texture, particle trails, screen shake on death, smooth color theming per level.

### 9. Ship it
- Create GitHub repo, open PR with description + screenshots.
- Test all levels in-browser, record a gameplay video, share with user.
- Suggest blueprint update for future sessions.

## Definition of Done
- 3+ playable, distinct, beatable levels.
- No console errors; runs in Chrome by opening `index.html`.
- Win/lose/retry loop works; progress saved.
- PR opened + gameplay recording delivered.
