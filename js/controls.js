/* controls.js – Flugzeugsteuerung: Touch-Pfeiltasten (beide Daumen) und Tastatur */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});

  const C = {
    left: false, right: false, enabled: false,
    get steer() { return this.enabled ? (this.right ? 1 : 0) - (this.left ? 1 : 0) : 0; },
    init(btnL, btnR) {
      const bind = (el, key) => {
        const on = (e) => { e.preventDefault(); if (!this.enabled) return; this[key] = true; el.classList.add('is-pressed'); try { el.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } BG.settings.vibrate(8); };
        const off = (e) => { if (e) e.preventDefault(); this[key] = false; el.classList.remove('is-pressed'); };
        el.addEventListener('pointerdown', on);
        el.addEventListener('pointerup', off);
        el.addEventListener('pointercancel', off);
        el.addEventListener('lostpointercapture', () => off());
        el.addEventListener('contextmenu', (e) => e.preventDefault());
      };
      bind(btnL, 'left'); bind(btnR, 'right');
      this.btnL = btnL; this.btnR = btnR;
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        if (['ArrowLeft', 'a', 'A'].includes(e.key) && this.enabled) { this.left = true; btnL.classList.add('is-pressed'); e.preventDefault(); }
        if (['ArrowRight', 'd', 'D'].includes(e.key) && this.enabled) { this.right = true; btnR.classList.add('is-pressed'); e.preventDefault(); }
        if (['1', '2', '3'].includes(e.key)) BG.store.emit('answerKey', parseInt(e.key, 10) - 1);
      });
      window.addEventListener('keyup', (e) => {
        if (['ArrowLeft', 'a', 'A'].includes(e.key)) { this.left = false; btnL.classList.remove('is-pressed'); }
        if (['ArrowRight', 'd', 'D'].includes(e.key)) { this.right = false; btnR.classList.remove('is-pressed'); }
      });
      window.addEventListener('blur', () => this.release());
    },
    setEnabled(on) {
      this.enabled = on;
      if (!on) this.release();
      [this.btnL, this.btnR].forEach((b) => { if (b) { b.disabled = !on; b.classList.toggle('is-disabled', !on); } });
    },
    release() { this.left = this.right = false; if (this.btnL) { this.btnL.classList.remove('is-pressed'); this.btnR.classList.remove('is-pressed'); } },
  };
  BG.controls = C;
})();
