/* camera.js – Kamerasteuerung (Perspektiven) mit fliessender Überblendung
 * Modi: side (Tankstelle), boardDolly (Kamerafahrt zum Cockpit), cockpit, chase (Aussenansicht),
 *       orbit (Vorfeld, Abschluss), fixed (Absturz-Beobachtung)
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;

  class CameraRig {
    constructor() {
      this.mode = 'orbit'; this.prev = null; this.blendT = 1; this.blendDur = 1;
      this.modeT = 0; this.cockpitAlpha = 0; this.shake = 0; this.shakeX = 0; this.shakeY = 0;
    }
    setMode(mode, dur) {
      if (mode === this.mode) return;
      this.prev = this.mode; this.mode = mode; this.modeT = 0;
      this.blendDur = dur == null ? 1.4 : dur; this.blendT = this.blendDur <= 0.02 ? 1 : 0;
    }
    /** Überblendfaktor 0..1 zur neuen Perspektive */
    get k() { return U.easeInOut(this.blendT); }
    update(ac, dt) {
      this.modeT += dt;
      if (this.blendT < 1) this.blendT = Math.min(1, this.blendT + dt / this.blendDur);
      this.cockpitAlpha = this.mode === 'cockpit' ? this.k : this.prev === 'cockpit' && this.blendT < 1 ? 1 - this.k : 0;
      if (this.shake > 0) {
        this.shakeX = (Math.random() - 0.5) * this.shake * 3; this.shakeY = (Math.random() - 0.5) * this.shake * 3;
        this.shake = Math.max(0, this.shake - dt * 2);
      } else { this.shakeX = this.shakeY = 0; }
    }
  }
  BG.CameraRig = CameraRig;
})();
