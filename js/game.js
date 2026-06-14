"use strict";

const BASE_SPEED = 360; // px/sec horizontal scroll at speedMult 1.0

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d");
    this.particles = new Particles();

    this.state = "idle"; // idle | playing | paused | dead | won
    this.levelIndex = 0;
    this.level = null;

    this.player = null;
    this.camX = 0;
    this.speedMultDyn = 1;
    this.shake = 0;
    this.attempts = 1;
    this.maxProgress = 0;
    this.deathTimer = 0;
    this.bgOffset = 0;

    // input
    this.holding = false;
    this.pressBuffer = 0;

    // callbacks (wired by UI)
    this.onProgress = () => {};
    this.onWin = () => {};
    this.onDeath = () => {};
    this.onAttempt = () => {};

    this.best = this._loadBest();

    this._acc = 0;
    this._last = 0;
    this._raf = null;
    this._loop = this._loop.bind(this);
  }

  // ---------------- persistence ----------------
  _loadBest() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; }
    catch (e) { return {}; }
  }
  _saveBest() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.best)); } catch (e) {}
  }
  bestFor(id) { return this.best[id] || 0; }

  // ---------------- lifecycle ----------------
  start(levelIndex) {
    this.levelIndex = levelIndex;
    this.level = LEVELS[levelIndex];
    this.attempts = 1;
    this._partition();
    Audio.configureMusic(this.level.music);
    this._reset();
    Audio.startMusic();
    this.state = "playing";
    this.onAttempt(this.attempts);
    this._ensureLoop();
  }

  _partition() {
    const o = this.level.objects;
    this.solids = o.filter(x => x.type === T.BLOCK);
    this.spikes = o.filter(x => x.type === T.SPIKE || x.type === T.SPIKE_DOWN);
    this.pads = o.filter(x => x.type === T.PAD);
    this.orbs = o.filter(x => x.type === T.ORB);
    this.triggers = o.filter(x => x.trigger != null);
  }

  _reset() {
    this.player = {
      x: 0,
      y: GROUND_Y - PLAYER_SIZE,
      vy: 0,
      mode: MODE.CUBE,
      gravDir: 1,
      grounded: true,
      rot: 0,
    };
    this.camX = this.player.x - PLAYER_SCREEN_X;
    this.speedMultDyn = 1;
    this.shake = 0;
    this.deathTimer = 0;
    this.maxProgress = 0;
    this.particles.clear();
    for (const t of this.triggers) t._fired = false;
    for (const p of this.pads) p._used = false;
    this.onProgress(0);
  }

  restart() {
    this.attempts++;
    this._reset();
    this.state = "playing";
    Audio.startMusic();
    this.onAttempt(this.attempts);
  }

  pause() {
    if (this.state !== "playing") return;
    this.state = "paused";
    Audio.stopMusic();
  }
  resume() {
    if (this.state !== "paused") return;
    this.state = "playing";
    Audio.startMusic();
    this._last = performance.now();
  }
  quit() {
    this.state = "idle";
    Audio.stopMusic();
  }

  // ---------------- input ----------------
  pressJump() {
    this.holding = true;
    this.pressBuffer = 0.13;
    Audio.resume();
  }
  releaseJump() { this.holding = false; }

  // ---------------- main loop ----------------
  _ensureLoop() {
    if (this._raf) return;
    this._last = performance.now();
    this._raf = requestAnimationFrame(this._loop);
  }
  _loop(now) {
    this._raf = requestAnimationFrame(this._loop);
    let frame = (now - this._last) / 1000;
    this._last = now;
    if (frame > MAX_FRAME) frame = MAX_FRAME;

    this.bgOffset += frame * 30;

    if (this.state === "playing") {
      this._acc += frame;
      while (this._acc >= DT) {
        this._step(DT);
        this._acc -= DT;
        if (this.state !== "playing") break;
      }
    } else if (this.state === "dead") {
      this.deathTimer -= frame;
      if (this.deathTimer <= 0) this.restart();
    }

    this.particles.update(frame);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - frame * 60);

    this._render();
  }

  // ---------------- simulation ----------------
  _step(dt) {
    const p = this.player;
    const speed = BASE_SPEED * this.level.speedMult * this.speedMultDyn;

    // triggers (portals, speed zones, end)
    for (const t of this.triggers) {
      if (t._fired || p.x < t.trigger) continue;
      t._fired = true;
      this._fireTrigger(t);
      if (this.state !== "playing") return;
    }

    // advance world
    p.x += speed * dt;

    if (p.mode === MODE.CUBE) this._stepCube(dt);
    else this._stepShip(dt);

    if (this.pressBuffer > 0) this.pressBuffer -= dt;

    // camera follows
    this.camX = p.x - PLAYER_SCREEN_X;

    // hazards
    if (this._hitsSpike()) { this._die(); return; }

    // pads
    for (const pad of this.pads) {
      if (pad._used) continue;
      if (this._overlap(this._pbox(), pad)) {
        pad._used = true;
        p.vy = -PAD_V * p.gravDir;
        p.grounded = false;
        Audio.sfx.pad();
        this.particles.spawn(p.x + PLAYER_SIZE / 2, p.y + PLAYER_SIZE, {
          count: 12, color: "#ffe24a", life: 0.4, speedMin: 60, speedMax: 220,
          gravity: 600, angle: -Math.PI / 2,
        });
      }
    }

    // trail
    if (Math.random() < 0.8) {
      this.particles.trail(p.x + 4, p.y + PLAYER_SIZE / 2, this.level.theme.player);
    }

    // progress
    const prog = Math.min(1, p.x / this.level.endX);
    if (prog > this.maxProgress) {
      this.maxProgress = prog;
      this.onProgress(prog);
    }
  }

  _stepCube(dt) {
    const p = this.player;
    p.vy += GRAVITY * p.gravDir * dt;
    if (p.vy > MAX_FALL) p.vy = MAX_FALL;
    if (p.vy < -MAX_FALL) p.vy = -MAX_FALL;
    p.y += p.vy * dt;

    p.grounded = false;
    this._resolveSolids();
    this._resolveBounds();

    // orb (fresh press while overlapping)
    if (this.pressBuffer > 0) {
      for (const orb of this.orbs) {
        if (this._overlap(this._pbox(), orb)) {
          p.vy = -ORB_V * p.gravDir;
          p.grounded = false;
          this.pressBuffer = 0;
          Audio.sfx.orb();
          this.particles.spawn(orb.x + TILE / 2, orb.y + TILE / 2, {
            count: 14, color: "#ffe24a", life: 0.45, speedMin: 40, speedMax: 200,
          });
          break;
        }
      }
    }

    // jump (hold to auto-jump on landing, or buffered tap)
    if (p.grounded && (this.holding || this.pressBuffer > 0)) {
      p.vy = -JUMP_V * p.gravDir;
      p.grounded = false;
      this.pressBuffer = 0;
      Audio.sfx.jump();
    }

    // rotation
    if (p.grounded) {
      const q = Math.PI / 2;
      p.rot = Math.round(p.rot / q) * q;
    } else {
      p.rot += CUBE_ROT_SPEED * dt * p.gravDir;
    }
  }

  _stepShip(dt) {
    const p = this.player;
    p.vy += SHIP_GRAV * p.gravDir * dt;
    if (this.holding) p.vy -= SHIP_THRUST * p.gravDir * dt;
    if (p.vy > SHIP_MAX_V) p.vy = SHIP_MAX_V;
    if (p.vy < -SHIP_MAX_V) p.vy = -SHIP_MAX_V;
    p.y += p.vy * dt;

    p.grounded = false;
    this._resolveSolids();
    this._resolveBounds();

    // tilt toward velocity
    const target = (p.vy / SHIP_MAX_V) * 0.6 * p.gravDir;
    p.rot += (target - p.rot) * Math.min(1, dt * 12);
  }

  _pbox() { return { x: this.player.x, y: this.player.y, w: PLAYER_SIZE, h: PLAYER_SIZE }; }

  _overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  _resolveSolids() {
    const p = this.player;
    const pb = this._pbox();
    for (const b of this.solids) {
      if (b.x + b.w < p.x - 4 || b.x > p.x + PLAYER_SIZE + 4) continue;
      pb.y = p.y;
      if (!this._overlap(pb, b)) continue;
      const oxl = (pb.x + pb.w) - b.x;
      const oxr = (b.x + b.w) - pb.x;
      const overlapX = Math.min(oxl, oxr);
      const oyt = (pb.y + pb.h) - b.y;
      const oyb = (b.y + b.h) - pb.y;
      const overlapY = Math.min(oyt, oyb);

      const pcy = pb.y + pb.h / 2;
      const bcy = b.y + b.h / 2;

      if (overlapY <= overlapX) {
        // vertical resolution: landing or head-bonk
        if (pcy < bcy) {
          p.y = b.y - PLAYER_SIZE;
          if (p.vy > 0) p.vy = 0;
          if (p.gravDir === 1) p.grounded = true;
        } else {
          p.y = b.y + b.h;
          if (p.vy < 0) p.vy = 0;
          if (p.gravDir === -1) p.grounded = true;
        }
      } else {
        // ran into the side of a block
        this._die();
        return;
      }
    }
  }

  _resolveBounds() {
    const p = this.player;
    // floor
    if (p.y + PLAYER_SIZE > GROUND_Y) {
      p.y = GROUND_Y - PLAYER_SIZE;
      if (p.vy > 0) p.vy = 0;
      if (p.gravDir === 1) p.grounded = true;
    }
    // ceiling
    if (p.y < CEIL_Y) {
      p.y = CEIL_Y;
      if (p.vy < 0) p.vy = 0;
      if (p.gravDir === -1) p.grounded = true;
    }
  }

  _hitsSpike() {
    const pb = this._pbox();
    // shrink the player hitbox a touch for fairness
    const f = { x: pb.x + 5, y: pb.y + 5, w: pb.w - 10, h: pb.h - 10 };
    for (const s of this.spikes) {
      if (s.x + s.w < this.player.x - 4 || s.x > this.player.x + PLAYER_SIZE + 4) continue;
      let hb;
      if (s.type === T.SPIKE) {
        hb = { x: s.x + s.w * 0.28, y: s.y + s.h * 0.32, w: s.w * 0.44, h: s.h * 0.68 };
      } else {
        hb = { x: s.x + s.w * 0.28, y: s.y, w: s.w * 0.44, h: s.h * 0.68 };
      }
      if (this._overlap(f, hb)) return true;
    }
    return false;
  }

  _fireTrigger(t) {
    const p = this.player;
    switch (t.type) {
      case T.PORTAL_SHIP:
        p.mode = MODE.SHIP; Audio.sfx.portal(); this.shake = 6;
        this._portalBurst(t, this.level.theme.accent); break;
      case T.PORTAL_CUBE:
        p.mode = MODE.CUBE; Audio.sfx.portal(); this.shake = 6;
        this._portalBurst(t, this.level.theme.accent); break;
      case T.PORTAL_GRAV:
        p.gravDir *= -1; p.vy = 0; Audio.sfx.portal(); this.shake = 8;
        this._portalBurst(t, "#c77bff"); break;
      case T.SPEED:
        this.speedMultDyn = t.mult; break;
      case T.END:
        this._win(); break;
    }
  }

  _portalBurst(t, color) {
    this.particles.spawn(t.trigger, (CEIL_Y + GROUND_Y) / 2, {
      count: 24, color, life: 0.6, speedMin: 60, speedMax: 320,
    });
  }

  _die() {
    if (this.state !== "playing") return;
    const p = this.player;
    this.state = "dead";
    this.deathTimer = 0.55;
    this.shake = 14;
    Audio.sfx.death();
    Audio.stopMusic();
    this.particles.burst(p.x + PLAYER_SIZE / 2, p.y + PLAYER_SIZE / 2, this.level.theme.player, 30);
    this.particles.burst(p.x + PLAYER_SIZE / 2, p.y + PLAYER_SIZE / 2, "#ffffff", 14);
    // save best
    const id = this.level.id;
    if (this.maxProgress * 100 > this.bestFor(id)) {
      this.best[id] = Math.round(this.maxProgress * 100);
      this._saveBest();
    }
    this.onDeath(this.maxProgress);
  }

  _win() {
    this.state = "won";
    Audio.stopMusic();
    Audio.sfx.win();
    this.best[this.level.id] = 100;
    this._saveBest();
    this.onProgress(1);
    for (let i = 0; i < 60; i++) {
      this.particles.spawn(this.camX + VIEW_W / 2, VIEW_H / 2, {
        count: 1, color: ["#ff5d8f", "#28e0ff", "#ffe24a", "#7bff8f", "#c77bff"][i % 5],
        life: 1.2, speedMin: 100, speedMax: 480, gravity: 500, size: 7,
      });
    }
    this.onWin({ attempts: this.attempts });
  }

  // ---------------- rendering ----------------
  _render() {
    const g = this.g;
    const lv = this.level;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, VIEW_W, VIEW_H);

    if (!lv) {
      g.fillStyle = "#11121f";
      g.fillRect(0, 0, VIEW_W, VIEW_H);
      return;
    }

    // shake offset
    let sx = 0, sy = 0;
    if (this.shake > 0) {
      sx = (Math.random() * 2 - 1) * this.shake;
      sy = (Math.random() * 2 - 1) * this.shake;
    }
    g.save();
    g.translate(sx, sy);

    this._drawBackground(g, lv);
    this._drawObjects(g, lv);
    this._drawGroundCeil(g, lv);
    if (this.state !== "dead") this._drawPlayer(g, lv);
    this.particles.draw(g, this.camX);

    g.restore();
  }

  _drawBackground(g, lv) {
    const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, lv.theme.sky[0]);
    grad.addColorStop(1, lv.theme.sky[1]);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);

    // parallax far blocks
    g.fillStyle = lv.theme.far;
    g.globalAlpha = 0.5;
    const par = this.camX * 0.25;
    for (let i = 0; i < 14; i++) {
      const bx = ((i * 180 - (par % 180)) % (VIEW_W + 180)) - 90;
      const h = 80 + ((i * 53) % 140);
      g.fillRect(bx, GROUND_Y - h, 120, h);
    }
    g.globalAlpha = 1;

    // subtle grid
    g.strokeStyle = "rgba(255,255,255,0.04)";
    g.lineWidth = 1;
    const gx = -(this.camX % TILE);
    for (let x = gx; x < VIEW_W; x += TILE) {
      g.beginPath(); g.moveTo(x, CEIL_Y); g.lineTo(x, GROUND_Y); g.stroke();
    }
  }

  _drawGroundCeil(g, lv) {
    // ground
    g.fillStyle = lv.theme.ground;
    g.fillRect(0, GROUND_Y, VIEW_W, GROUND_H);
    g.strokeStyle = lv.theme.groundLine;
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, GROUND_Y); g.lineTo(VIEW_W, GROUND_Y); g.stroke();
    // moving ground texture
    g.strokeStyle = "rgba(255,255,255,0.06)";
    g.lineWidth = 2;
    const gx = -(this.camX % (TILE * 2));
    for (let x = gx; x < VIEW_W; x += TILE * 2) {
      g.beginPath(); g.moveTo(x, GROUND_Y); g.lineTo(x - 30, VIEW_H); g.stroke();
    }
    // ceiling strip
    g.fillStyle = lv.theme.ground;
    g.fillRect(0, 0, VIEW_W, CEIL_Y);
    g.strokeStyle = lv.theme.groundLine;
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, CEIL_Y); g.lineTo(VIEW_W, CEIL_Y); g.stroke();
  }

  _drawObjects(g, lv) {
    const cam = this.camX;
    for (const o of lv.objects) {
      const sx = o.x - cam;
      if (sx + (o.w || TILE) < -40 || sx > VIEW_W + 40) continue;
      switch (o.type) {
        case T.BLOCK: this._drawBlock(g, sx, o, lv); break;
        case T.SPIKE: this._drawSpike(g, sx, o, lv, false); break;
        case T.SPIKE_DOWN: this._drawSpike(g, sx, o, lv, true); break;
        case T.PAD: this._drawPad(g, sx, o); break;
        case T.ORB: this._drawOrb(g, sx, o); break;
        case T.PORTAL_SHIP: this._drawPortal(g, sx, o, "#ffb13b", "SHIP"); break;
        case T.PORTAL_CUBE: this._drawPortal(g, sx, o, "#28e0ff", "CUBE"); break;
        case T.PORTAL_GRAV: this._drawPortal(g, sx, o, "#c77bff", "GRAV"); break;
        case T.END: this._drawEnd(g, sx, o); break;
      }
    }
  }

  _drawBlock(g, sx, o, lv) {
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillRect(sx, o.y, o.w, o.h);
    g.fillStyle = lv.theme.ground;
    g.fillRect(sx + 3, o.y + 3, o.w - 6, o.h - 6);
    g.strokeStyle = lv.theme.accent;
    g.lineWidth = 3;
    g.strokeRect(sx + 1.5, o.y + 1.5, o.w - 3, o.h - 3);
  }

  _drawSpike(g, sx, o, lv, down) {
    g.fillStyle = lv.theme.accent;
    g.strokeStyle = "rgba(255,255,255,0.85)";
    g.lineWidth = 2;
    g.beginPath();
    if (!down) {
      g.moveTo(sx, o.y + o.h);
      g.lineTo(sx + o.w / 2, o.y);
      g.lineTo(sx + o.w, o.y + o.h);
    } else {
      g.moveTo(sx, o.y);
      g.lineTo(sx + o.w / 2, o.y + o.h);
      g.lineTo(sx + o.w, o.y);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }

  _drawPad(g, sx, o) {
    g.save();
    g.fillStyle = "#ffe24a";
    g.fillRect(sx, o.y + o.h - 8, o.w, 8);
    g.fillStyle = "#fff6b0";
    g.beginPath();
    g.moveTo(sx, o.y + o.h - 8);
    g.lineTo(sx + o.w / 2, o.y);
    g.lineTo(sx + o.w, o.y + o.h - 8);
    g.closePath();
    g.fill();
    g.restore();
  }

  _drawOrb(g, sx, o) {
    const cx = sx + o.w / 2, cy = o.y + o.h / 2;
    const pulse = 1 + Math.sin(this.bgOffset * 0.08) * 0.12;
    g.save();
    g.fillStyle = "rgba(255,226,74,0.18)";
    g.beginPath();
    g.arc(cx, cy, (o.w / 2) * pulse, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#ffe24a";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(cx, cy, (o.w / 2 - 4) * pulse, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "rgba(255,226,74,0.35)";
    g.beginPath();
    g.arc(cx, cy, (o.w / 4) * pulse, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  _drawPortal(g, sx, o, color, label) {
    g.save();
    g.globalAlpha = 0.85;
    g.fillStyle = color;
    // two pillars
    g.fillRect(sx, o.y, 8, o.h);
    g.fillRect(sx + o.w - 8, o.y, 8, o.h);
    g.globalAlpha = 0.22;
    g.fillRect(sx + 8, o.y, o.w - 16, o.h);
    g.restore();
    g.save();
    g.globalAlpha = 0.9;
    g.fillStyle = "#fff";
    g.font = "bold 16px Trebuchet MS, sans-serif";
    g.textAlign = "center";
    g.translate(sx + o.w / 2, o.y + o.h / 2);
    g.fillText(label, 0, 0);
    g.restore();
  }

  _drawEnd(g, sx, o) {
    const sq = 16;
    for (let y = o.y; y < o.y + o.h; y += sq) {
      for (let i = 0; i < 3; i++) {
        const xx = sx + i * sq;
        const dark = ((Math.floor(y / sq) + i) % 2) === 0;
        g.fillStyle = dark ? "#111" : "#fff";
        g.fillRect(xx, y, sq, sq);
      }
    }
  }

  _drawPlayer(g, lv) {
    const p = this.player;
    const cx = PLAYER_SCREEN_X + PLAYER_SIZE / 2;
    const cy = p.y + PLAYER_SIZE / 2;
    g.save();
    g.translate(cx, cy);
    g.rotate(p.rot);

    const s = PLAYER_SIZE;
    // cheap glow halo (no shadowBlur — keeps it smooth)
    g.fillStyle = lv.theme.player;
    g.globalAlpha = 0.18;
    g.fillRect(-s / 2 - 5, -s / 2 - 5, s + 10, s + 10);
    g.globalAlpha = 1;
    if (p.mode === MODE.SHIP) {
      // little ship: rounded body
      g.fillStyle = lv.theme.player;
      g.fillRect(-s / 2, -s / 2 + 6, s, s - 12);
      g.fillStyle = "#fff";
      g.fillRect(-s / 2 + 6, -4, s - 18, 8);
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(-s / 2, -s / 2 + 6, s, 4);
    } else {
      g.fillStyle = lv.theme.player;
      g.fillRect(-s / 2, -s / 2, s, s);
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.fillRect(-s / 2 + 6, -s / 2 + 6, s - 12, s - 12);
      g.fillStyle = lv.theme.player;
      g.fillRect(-s / 2 + 11, -s / 2 + 11, s - 22, s - 22);
    }
    g.restore();
  }
}
