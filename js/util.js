/* "Bilaterale III" – Rundflug mit Bundesrat
 * util.js – Mathe-, Farb- und Hilfsfunktionen (keine Abhängigkeiten)
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});

  const U = {
    /** Sichtbare App-Fläche (iOS-Home-Bildschirm-Apps melden innerHeight teils zu klein) */
    viewSize() {
      const el = document.getElementById('app');
      const r = el ? el.getBoundingClientRect() : null;
      return { W: (r && r.width) || window.innerWidth, H: Math.max((r && r.height) || 0, window.innerHeight) };
    },
    TAU: Math.PI * 2,
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    smooth: (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); },
    easeInOut: (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    easeOut: (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return 1 - Math.pow(1 - t, 3); },
    /** Winkel auf -PI..PI normalisieren */
    wrap: (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; },
    lerpAngle: (a, b, t) => a + U.wrap(b - a) * t,
    /** Näherung an Zielwert, frame-unabhängig (rate = 1/s) */
    approach: (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt)),
    approachLinear: (cur, target, maxDelta) => {
      const d = target - cur; return Math.abs(d) <= maxDelta ? target : cur + Math.sign(d) * maxDelta;
    },
    deg: (r) => (r * 180) / Math.PI,
    rad: (d) => (d * Math.PI) / 180,
    /** deterministischer Zufallsgenerator */
    rng(seed) {
      let a = seed >>> 0;
      const f = function () {
        a |= 0; a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      f.range = (lo, hi) => lo + (hi - lo) * f();
      f.pick = (arr) => arr[Math.floor(f() * arr.length) % arr.length];
      return f;
    },
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    },
    hex(h) {
      h = h.replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const n = parseInt(h, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    },
    rgb(c, a) {
      const r = c[0] | 0, g = c[1] | 0, b = c[2] | 0;
      return a === undefined || a >= 1 ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(3) + ')';
    },
    mix(c1, c2, t) { return [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t]; },
    scale(c, s) { return [Math.min(255, c[0] * s), Math.min(255, c[1] * s), Math.min(255, c[2] * s)]; },
    fmtTime(sec) {
      if (sec == null || !isFinite(sec)) return '–';
      const m = Math.floor(sec / 60), s = sec - m * 60;
      return m > 0 ? m + ':' + s.toFixed(1).padStart(4, '0') + ' min' : s.toFixed(1) + ' s';
    },
    fmtInt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '’'); },
    storage: {
      get(key, fallback) {
        try { const v = window.localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
      },
      set(key, value) {
        try { window.localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
      },
    },
    roundRect(ctx, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    },
    params: (function () {
      const p = {};
      try { new URLSearchParams(window.location.search).forEach((v, k) => (p[k] = v)); } catch (e) { /* ignore */ }
      return p;
    })(),
  };

  BG.U = U;
})();
