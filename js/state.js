/* state.js – zentrale Zustandsverwaltung und Ereignisbus
 * Alle Module lesen den Spielzustand aus BG.store.state und melden Änderungen über BG.store.set().
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});

  const handlers = {};
  const store = {
    state: {
      screen: 'loading', // loading | menu | game | gameover | success | page
      step: null, // aktueller Spielschritt (siehe game.js)
      phase: null, // Schlüssel aus BG.config.phases
      questionIndex: -1, // 0..8
      answered: 0,
      radio: 'idle', // idle | tower | waiting | answered
      autopilot: false,
      controlsEnabled: false,
      camera: 'chase',
      paused: false,
      warning: null,
      failReason: null,
      runTime: 0,
    },
    set(patch) {
      const changed = {};
      for (const k in patch) {
        if (this.state[k] !== patch[k]) { changed[k] = patch[k]; this.state[k] = patch[k]; }
      }
      if (Object.keys(changed).length) this.emit('change', changed);
    },
    on(evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); return () => this.off(evt, fn); },
    off(evt, fn) { const h = handlers[evt]; if (h) { const i = h.indexOf(fn); if (i >= 0) h.splice(i, 1); } },
    emit(evt, data) { (handlers[evt] || []).slice().forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } }); },
  };
  BG.store = store;
})();
