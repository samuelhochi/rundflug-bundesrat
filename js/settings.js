/* settings.js – Einstellungen (lokal gespeichert) */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const KEY = 'bg3.settings.v1';

  const defaults = {
    engineSound: true,
    radioVoice: true,
    sfx: true,
    volume: 0.8,
    sensitivity: 1.0, // 0.5 – 1.5
    quality: 'auto', // auto | low | medium | high
    vibration: true,
    difficulty: 'leicht', // leicht | mittel | schwer (Grenze zum Freischalten von Level 2)
  };

  const listeners = [];
  const Settings = {
    values: Object.assign({}, defaults, BG.U.storage.get(KEY, {})),
    vibrationSupported: typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function',
    get(k) { return this.values[k]; },
    set(k, v) {
      this.values[k] = v;
      BG.U.storage.set(KEY, this.values);
      listeners.forEach((fn) => fn(k, v));
    },
    reset() {
      this.values = Object.assign({}, defaults);
      BG.U.storage.set(KEY, this.values);
      Object.keys(defaults).forEach((k) => listeners.forEach((fn) => fn(k, this.values[k])));
    },
    onChange(fn) { listeners.push(fn); },
    /** effektive Grafikstufe */
    qualityLevel() {
      if (BG.U && BG.U.params.quality) return BG.U.params.quality;
      const q = this.values.quality;
      if (q !== 'auto') return q;
      const dpr = window.devicePixelRatio || 1;
      const cores = navigator.hardwareConcurrency || 4;
      if (cores <= 2) return 'low';
      return dpr >= 2 ? 'high' : 'medium';
    },
    vibrate(pattern) {
      if (this.values.vibration && this.vibrationSupported) {
        try { navigator.vibrate(pattern); } catch (e) { /* ignore */ }
      }
    },
  };
  BG.settings = Settings;
})();
