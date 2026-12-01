/* engine.js – Game Loop mit requestAnimationFrame, festem Physik-Zeitschritt und frame-unabhängiger Bewegung */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});

  const STEP = 1 / 60;
  const Engine = {
    running: false, last: 0, acc: 0, raf: 0, fps: 60, timescale: 1,
    update: null, render: null,
    start(update, render) {
      this.update = update; this.render = render;
      if (this.running) return;
      this.running = true; this.last = performance.now(); this.acc = 0;
      const loop = (now) => {
        if (!this.running) return;
        this.raf = requestAnimationFrame(loop);
        let dt = (now - this.last) / 1000; this.last = now;
        if (dt > 0.25) dt = 0.25; // nach Pausen keine Sprünge
        if (dt > 0) this.fps = this.fps * 0.95 + (1 / dt) * 0.05;
        if (!BG.store.state.paused) {
          this.acc += dt * this.timescale;
          let n = 0;
          while (this.acc >= STEP && n < 8) { try { this.update(STEP); } catch (e) { console.error(e); } this.acc -= STEP; n++; }
          if (n >= 8) this.acc = 0;
        }
        try { this.render(dt); } catch (e) { console.error(e); }
      };
      this.raf = requestAnimationFrame(loop);
    },
    stop() { this.running = false; cancelAnimationFrame(this.raf); },
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { BG.store.set({ paused: true }); }
    else { Engine.last = performance.now(); BG.store.set({ paused: false }); }
  });
  BG.engine = Engine;
})();
