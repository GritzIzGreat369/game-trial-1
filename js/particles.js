"use strict";

// Lightweight particle system for trails and death bursts.
class Particles {
  constructor() { this.list = []; }

  spawn(x, y, opts = {}) {
    const count = opts.count || 1;
    for (let i = 0; i < count; i++) {
      const ang = opts.angle != null ? opts.angle : Math.random() * Math.PI * 2;
      const spd = (opts.speedMin || 0) + Math.random() * ((opts.speedMax || 60) - (opts.speedMin || 0));
      this.list.push({
        x, y,
        vx: Math.cos(ang) * spd + (opts.vx || 0),
        vy: Math.sin(ang) * spd + (opts.vy || 0),
        life: opts.life || 0.5,
        maxLife: opts.life || 0.5,
        size: (opts.size || 4) * (0.6 + Math.random() * 0.8),
        color: opts.color || "#ffffff",
        gravity: opts.gravity || 0,
        shrink: opts.shrink !== false,
      });
    }
  }

  burst(x, y, color, count = 26) {
    this.spawn(x, y, {
      count, color, life: 0.6, size: 6,
      speedMin: 80, speedMax: 360, gravity: 900,
    });
  }

  trail(x, y, color) {
    this.spawn(x, y, {
      count: 1, color, life: 0.35, size: 5,
      speedMin: 0, speedMax: 40, vx: -60, gravity: 200,
    });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  // particles are stored in world coords; camX is the camera world x
  draw(g, camX) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.maxLife);
      const s = p.shrink ? p.size * a : p.size;
      g.globalAlpha = a;
      g.fillStyle = p.color;
      g.fillRect(p.x - camX - s / 2, p.y - s / 2, s, s);
    }
    g.globalAlpha = 1;
  }

  clear() { this.list.length = 0; }
}
