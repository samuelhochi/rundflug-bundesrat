/* main.js – Start: Vorladen der Grafiken, Initialisierung aller Module, Fehlerbehandlung */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  function preload(onProgress) {
    const extra = ['flight', 'airfield'].map((n) => new Promise((res) => { const i = new Image(); i.onload = i.onerror = res; i.src = 'assets/images/' + n + '.jpg'; }));
    return Promise.all([BG.assets.load(onProgress)].concat(extra));
  }

  function showError(e) {
    const el = document.getElementById('fatal');
    if (el) { el.hidden = false; el.querySelector('p').textContent = 'Das Spiel konnte nicht gestartet werden: ' + (e && e.message ? e.message : e); }
  }

  window.addEventListener('error', (e) => { if (!BG.started) showError(e.error || e.message); });

  function boot() {
    const bar = document.getElementById('load-fill');
    preload((f) => { bar.style.width = Math.round(f * 100) + '%'; }).then(() => {
      try {
        BG.audio.init();
        BG.ui.init();
        BG.game.init();
        BG.started = true;
        document.getElementById('loading').classList.add('is-done');
        document.getElementById('screen-menu').classList.add('is-open');
        BG.store.set({ screen: 'menu' });
        document.body.dataset.screen = 'menu';
        if (BG.renderMode === '2d' && !BG.U.params.render) setTimeout(() => BG.ui.toast('3D-Grafik auf diesem Gerät nicht verfügbar – 2D-Darstellung aktiv'), 600);
        const cv = document.getElementById('cr-version'); if (cv) cv.textContent += ' · Grafik ' + (BG.renderMode === '2d' ? '2D' : '3D (WebGL)');
        if (BG.U.params.debug && BG.U.params.autostart) BG.ui.startGame();
      } catch (e) { console.error(e); showError(e); }
    });
  }
  // iOS: Doppeltipp-Zoom und Gummiband-Scrollen im Spiel verhindern
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
