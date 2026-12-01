/* animation.js – Zeitleisten, 2D-Partikel (Staub, Gras, Abgas, Puff-Wolke) und Pilotenfigur */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;

  /** einfache Zeitleiste für filmische Sequenzen */
  class Timeline {
    constructor() { this.t = 0; this.events = []; this.done = false; }
    at(t, fn) { this.events.push({ t, fn, fired: false }); return this; }
    update(dt) {
      this.t += dt;
      let pending = 0;
      for (const e of this.events) { if (!e.fired && this.t >= e.t) { e.fired = true; e.fn(); } if (!e.fired) pending++; }
      this.done = pending === 0;
    }
  }

  /** Partikel in Bildschirmkoordinaten (relativ zum Flugzeug-Anker der Szene) */
  class Particles {
    constructor() { this.list = []; }
    clear() { this.list.length = 0; }
    emit(p) { if (this.list.length < 220) this.list.push(Object.assign({ life: 0, vx: 0, vy: 0, grow: 0, drag: 1.5, grav: 0, alpha: 0.8 }, p)); }
    update(dt) {
      const L = this.list;
      for (let i = L.length - 1; i >= 0; i--) {
        const p = L[i]; p.life += dt;
        if (p.life >= p.max) { L.splice(i, 1); continue; }
        const d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vy = p.vy * d + p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.grow * dt;
      }
    }
    draw(ctx, layer) {
      for (const p of this.list) {
        if ((p.layer || 'front') !== layer) continue;
        const a = (1 - p.life / p.max) * p.alpha; if (a <= 0.01) continue;
        ctx.globalAlpha = a; ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, U.TAU); ctx.fill();
        if (p.kind === 'puff') {
          ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.5, 0, U.TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(120,96,70,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0.2, Math.PI - 0.2); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    dust(x, y, col, n, dir) {
      for (let i = 0; i < (n || 1); i++) this.emit({ x: x + (Math.random() - 0.5) * 10, y, vx: -(60 + Math.random() * 90) * (dir || 1), vy: -(10 + Math.random() * 30), r: 3 + Math.random() * 4, grow: 10, max: 0.9 + Math.random() * 0.5, color: col, alpha: 0.7, grav: 40 });
    }
    exhaust(x, y) {
      for (let i = 0; i < 8; i++) this.emit({ x, y, vx: -(20 + Math.random() * 40), vy: -(5 + Math.random() * 25), r: 4, grow: 14, max: 1.6, color: '#8a8f96', alpha: 0.55 });
    }
    /** cartoonartige Staubwolke (Game Over in der Luft) */
    puff(x, y, s) {
      s = s || 1;
      for (let i = 0; i < 34; i++) {
        const a = -Math.PI * Math.random(), sp = (40 + Math.random() * 120) * s;
        this.emit({ x: x + (Math.random() - 0.5) * 30 * s, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8, r: (10 + Math.random() * 12) * s, grow: 22 * s, max: 2.6 + Math.random() * 1.4,
          color: ['#e7d8b8', '#f4ecd9', '#d6c29c', '#fbf6ea'][i % 4], drag: 1.6, kind: 'puff', alpha: 0.97 });
      }
    }
  }

  /** eigenständige Cartoon-Pilotenfigur (Bildschirmkoordinaten, Fusspunkt x/y, Höhe h) */
  function drawPilot(ctx, x, y, h, phase, facing) {
    const s = h, sw = Math.sin(phase * 9) * 0.35;
    ctx.save(); ctx.translate(x, y); ctx.scale(facing || 1, 1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Schatten
    ctx.fillStyle = 'rgba(40,40,40,0.25)'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.2, s * 0.04, 0, 0, U.TAU); ctx.fill();
    // Beine
    ctx.strokeStyle = '#2b3a55'; ctx.lineWidth = s * 0.1;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.46); ctx.lineTo(Math.sin(sw) * s * 0.17, -s * 0.03); ctx.moveTo(0, -s * 0.46); ctx.lineTo(-Math.sin(sw) * s * 0.17, -s * 0.03); ctx.stroke();
    ctx.fillStyle = '#1d2433'; [Math.sin(sw), -Math.sin(sw)].forEach((v) => { ctx.beginPath(); ctx.ellipse(v * s * 0.17 + s * 0.03, -s * 0.02, s * 0.06, s * 0.03, 0, 0, U.TAU); ctx.fill(); });
    // Körper (Hemd mit Schulterklappen)
    ctx.fillStyle = '#f4f6f8'; ctx.strokeStyle = '#38404a'; ctx.lineWidth = Math.max(1.2, s * 0.022);
    U.roundRect(ctx, -s * 0.14, -s * 0.86, s * 0.28, s * 0.44, s * 0.09); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1f4fa3'; ctx.fillRect(-s * 0.03, -s * 0.84, s * 0.06, s * 0.2);
    ctx.fillStyle = '#d8302c'; ctx.fillRect(-s * 0.14, -s * 0.84, s * 0.08, s * 0.03); ctx.fillRect(s * 0.06, -s * 0.84, s * 0.08, s * 0.03);
    // Arme
    ctx.strokeStyle = '#f4f6f8'; ctx.lineWidth = s * 0.075;
    ctx.beginPath(); ctx.moveTo(-s * 0.12, -s * 0.78); ctx.lineTo(-s * 0.17 - Math.sin(sw) * s * 0.1, -s * 0.5);
    ctx.moveTo(s * 0.12, -s * 0.78); ctx.lineTo(s * 0.17 + Math.sin(sw) * s * 0.1, -s * 0.5); ctx.stroke();
    ctx.strokeStyle = '#38404a'; ctx.lineWidth = Math.max(1, s * 0.015);
    // Tasche
    ctx.fillStyle = '#6b4a2f'; U.roundRect(ctx, s * 0.14 + Math.sin(sw) * s * 0.1, -s * 0.52, s * 0.14, s * 0.12, s * 0.03); ctx.fill(); ctx.stroke();
    // Kopf, Mütze, Headset
    ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(0, -s * 0.97, s * 0.115, 0, U.TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#26303c'; ctx.beginPath(); ctx.arc(0, -s * 1.0, s * 0.12, Math.PI, U.TAU); ctx.fill();
    ctx.fillRect(0, -s * 1.01, s * 0.2, s * 0.035);
    ctx.strokeStyle = '#111'; ctx.lineWidth = s * 0.03; ctx.beginPath(); ctx.arc(0, -s * 0.98, s * 0.135, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-s * 0.12, -s * 0.95, s * 0.04, 0, U.TAU); ctx.fill();
    ctx.restore();
  }

  BG.anim = { Timeline, Particles, drawPilot };
})();
