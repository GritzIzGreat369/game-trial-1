"use strict";

// ---------------------------------------------------------------------------
// Level data + a small builder DSL.
// Coordinate convention: objects are placed by (col, row).
//   col  -> grid column (x = col * TILE)
//   row  -> number of tiles the object's BOTTOM sits above the ground
//           (row 0 = resting on the ground surface)
// Ceiling-mounted objects are placed measuring downward from CEIL_Y.
// ---------------------------------------------------------------------------

function mk(type, col, row, opts = {}) {
  const wTiles = opts.wTiles != null ? opts.wTiles : 1;
  const hTiles = opts.hTiles != null ? opts.hTiles : 1;
  const w = wTiles * TILE;
  const h = hTiles * TILE;
  const o = {
    type,
    x: col * TILE,
    y: GROUND_Y - row * TILE - h,
    w, h,
  };
  return Object.assign(o, opts.extra || {});
}

class LB {
  constructor(meta) {
    this.meta = meta;
    this.objs = [];
    this.maxCol = 0;
  }
  _track(col, span = 1) { this.maxCol = Math.max(this.maxCol, col + span); }
  add(o, col) { this.objs.push(o); if (col != null) this._track(col); return this; }

  block(col, row = 0) { this._track(col); this.objs.push(mk(T.BLOCK, col, row)); return this; }
  stack(col, row, count) { for (let i = 0; i < count; i++) this.block(col, row + i); return this; }
  floor(colA, colB, row) { for (let c = colA; c <= colB; c++) this.block(c, row); return this; }

  // ceiling-hung solid block, depth tiles below the ceiling (0 = touching ceiling)
  cblock(col, depth = 0, count = 1) {
    this._track(col);
    for (let i = 0; i < count; i++) {
      const o = mk(T.BLOCK, col, 0);
      o.y = CEIL_Y + (depth + i) * TILE;
      this.objs.push(o);
    }
    return this;
  }

  spike(col, row = 0) { this._track(col); this.objs.push(mk(T.SPIKE, col, row)); return this; }
  spikeRun(col, count, row = 0) { for (let i = 0; i < count; i++) this.spike(col + i, row); return this; }

  // downward spike hanging from ceiling; depth = tiles below ceiling for its base
  cspike(col, depth = 0) {
    this._track(col);
    const o = mk(T.SPIKE_DOWN, col, 0);
    o.y = CEIL_Y + depth * TILE;
    this.objs.push(o);
    return this;
  }

  pad(col, row = 0) {
    this._track(col);
    this.objs.push(mk(T.PAD, col, row, { hTiles: 0.45 }));
    return this;
  }
  orb(col, row) {
    this._track(col);
    this.objs.push(mk(T.ORB, col, row));
    return this;
  }

  portal(kind, col) {
    this._track(col);
    const o = mk(kind, col, 0, { hTiles: 4 });
    o.trigger = o.x + o.w / 2;
    this.objs.push(o);
    return this;
  }
  toShip(col) { return this.portal(T.PORTAL_SHIP, col); }
  toCube(col) { return this.portal(T.PORTAL_CUBE, col); }
  flipGrav(col) { return this.portal(T.PORTAL_GRAV, col); }

  speed(col, mult) {
    this._track(col);
    this.objs.push({ type: T.SPEED, x: col * TILE, y: CEIL_Y, w: 8, h: GROUND_Y - CEIL_Y, mult, trigger: col * TILE });
    return this;
  }

  build(endPadCols = 8) {
    const endCol = this.maxCol + endPadCols;
    const endX = endCol * TILE;
    this.objs.push({ type: T.END, x: endX, y: CEIL_Y, w: 10, h: GROUND_Y - CEIL_Y, trigger: endX });
    return Object.assign({}, this.meta, { objects: this.objs, endX, length: endX });
  }
}

// ===========================================================================
// LEVEL 1 — "Neon Dash"  (easy, cube only)
// Teaches timing on single & double spikes, a pad, and a small platform.
// ===========================================================================
function neonDash() {
  const b = new LB({
    id: "neon",
    name: "Neon Dash",
    difficulty: "Easy",
    desc: "A gentle cyan warm-up. Learn the jump.",
    speedMult: 1.0,
    theme: {
      sky: ["#071029", "#0b2a4a"],
      accent: "#28e0ff",
      player: "#28e0ff",
      ground: "#0a1f3a",
      groundLine: "#28e0ff",
      far: "#10325c",
    },
    music: { bpm: 132, root: 220, scale: [0, 3, 5, 7, 10] },
  });

  let c = 14;
  b.spike(c); c += 9;
  b.spike(c); c += 9;
  b.spike(c); b.spike(c + 1); c += 11;       // cluster of 2 (one jump)
  b.spike(c); c += 9;
  b.pad(c); c += 14;                          // launch pad, big air, clear landing
  b.spike(c); b.spike(c + 1); b.spike(c + 2); c += 12; // cluster of 3
  b.spike(c); c += 9;
  b.spike(c); c += 9;
  b.pad(c); c += 14;
  b.spike(c); b.spike(c + 1); c += 11;
  b.spike(c); c += 9;
  b.spike(c); c += 10;

  return b.build();
}

// ===========================================================================
// LEVEL 2 — "Gravity Well"  (medium, cube + gravity flip + orbs/pads)
// ===========================================================================
function gravityWell() {
  const b = new LB({
    id: "gravity",
    name: "Gravity Well",
    difficulty: "Medium",
    desc: "Flip gravity, ride pads and rings through deep space.",
    speedMult: 1.08,
    theme: {
      sky: ["#0a0420", "#241046"],
      accent: "#c77bff",
      player: "#c77bff",
      ground: "#1a0c33",
      groundLine: "#c77bff",
      far: "#2a1455",
    },
    music: { bpm: 144, root: 196, scale: [0, 2, 3, 7, 9] },
  });

  let c = 14;
  b.spike(c); c += 9;
  b.spike(c); b.spike(c + 1); c += 11;
  b.pad(c); c += 14;
  b.orb(c, 3); c += 9;                        // open-air ring (optional bounce)
  b.spike(c); c += 10;
  // gravity flip section: run along the ceiling, dodge ceiling spikes
  b.flipGrav(c); c += 9;                      // runway to settle on ceiling
  b.cspike(c); c += 9;
  b.cspike(c); b.cspike(c + 1); c += 11;
  b.cspike(c); c += 9;
  b.flipGrav(c); c += 10;                     // flip back, runway to settle
  b.spike(c); c += 9;
  b.spike(c); b.spike(c + 1); c += 11;
  b.pad(c); c += 14;
  b.flipGrav(c); c += 9;
  b.cspike(c); c += 9;
  b.cspike(c); c += 9;
  b.flipGrav(c); c += 10;
  b.spike(c); c += 9;
  b.spike(c); b.spike(c + 1); c += 11;

  return b.build();
}

// ===========================================================================
// LEVEL 3 — "Stardust Cruiser"  (hard, ship mode corridors + speed)
// ===========================================================================
function stardustCruiser() {
  const b = new LB({
    id: "stardust",
    name: "Stardust Cruiser",
    difficulty: "Hard",
    desc: "Fly the ship through tight sunset corridors at speed.",
    speedMult: 1.12,
    theme: {
      sky: ["#2a0d04", "#5a1e08"],
      accent: "#ffb13b",
      player: "#ffb13b",
      ground: "#3a1604",
      groundLine: "#ffb13b",
      far: "#7a2e0c",
    },
    music: { bpm: 152, root: 174, scale: [0, 2, 4, 7, 9] },
  });

  let c = 12;
  // brief cube intro then ship
  b.spike(c); c += 8;
  b.toShip(c); c += 8;                        // runway after portal

  // gentle slalom: alternating floor / ceiling pillars, wide openings
  b.stack(c, 0, 3); c += 8;
  b.cblock(c, 0, 3); c += 8;
  b.stack(c, 0, 3); c += 8;
  b.cblock(c, 0, 3); c += 8;
  b.spike(c); c += 8;                         // low floor spike (stay mid/high)
  b.speed(c, 1.15); c += 4;
  b.cblock(c, 0, 3); c += 8;
  b.stack(c, 0, 3); c += 8;
  b.cspike(c, 0); c += 8;                     // ceiling spike (stay low)
  b.cblock(c, 0, 2); c += 8;
  b.stack(c, 0, 2); c += 8;
  b.speed(c, 1.0); c += 4;
  // back to cube for a finish flourish
  b.toCube(c); c += 8;                        // runway
  b.spike(c); c += 9;
  b.spike(c); b.spike(c + 1); c += 11;
  b.pad(c); c += 14;
  b.spike(c); c += 9;

  return b.build();
}

// ===========================================================================
// LEVEL 4 — "Final Mix"  (very hard, all mechanics combined)
// ===========================================================================
function finalMix() {
  const b = new LB({
    id: "finalmix",
    name: "Final Mix",
    difficulty: "Insane",
    desc: "Everything at once. Cube, ship, gravity, speed. Good luck.",
    speedMult: 1.15,
    theme: {
      sky: ["#04141a", "#0a3a3f"],
      accent: "#3bffd5",
      player: "#3bffd5",
      ground: "#06262a",
      groundLine: "#3bffd5",
      far: "#0c4a50",
    },
    music: { bpm: 160, root: 207, scale: [0, 3, 5, 6, 7, 10] },
  });

  let c = 12;
  b.spike(c); c += 9;
  b.spike(c); b.spike(c + 1); c += 11;
  b.pad(c); c += 14;
  b.spike(c); c += 9;
  // gravity flip stretch
  b.flipGrav(c); c += 9;
  b.cspike(c); c += 9;
  b.cspike(c); b.cspike(c + 1); c += 11;
  b.flipGrav(c); c += 10;
  b.spike(c); c += 9;
  // ship stretch with a speed kick
  b.toShip(c); c += 8;
  b.stack(c, 0, 3); c += 8;
  b.cblock(c, 0, 3); c += 8;
  b.speed(c, 1.15); c += 4;
  b.stack(c, 0, 3); c += 8;
  b.cblock(c, 0, 3); c += 8;
  b.cspike(c, 0); c += 8;
  b.speed(c, 1.0); c += 4;
  // cube finish
  b.toCube(c); c += 8;
  b.spike(c); c += 9;
  b.spike(c); b.spike(c + 1); c += 11;
  b.pad(c); c += 14;
  b.spike(c); b.spike(c + 1); b.spike(c + 2); c += 12;
  b.spike(c); c += 9;

  return b.build();
}

const LEVELS = [neonDash(), gravityWell(), stardustCruiser(), finalMix()];
