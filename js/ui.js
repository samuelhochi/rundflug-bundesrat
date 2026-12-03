/* ui.js – Benutzeroberfläche: Menüs, HUD, Funkfenster, Countdown, Seiten, Game Over, Landung */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U, S = BG.store, cfg = BG.config;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const UI = {
    current: null, answerHandler: null, lastNav: '', miniTimer: 0,

    init() {
      // Menü
      $('btn-start').addEventListener('click', () => this.startGame());
      document.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => this.openPage(b.dataset.page)));
      document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => this.backToMenu()));
      $('btn-sound').addEventListener('click', () => this.toggleSound());
      $('btn-hw').addEventListener('click', () => this.openLink(cfg.credits.website));
      // Game Over
      $('go-restart').addEventListener('click', () => this.startGame());
      $('go-menu').addEventListener('click', () => this.backToMenu());
      $('go-source').addEventListener('click', () => this.openSource(this.goPage));
      // Erfolg
      $('ok-restart').addEventListener('click', () => this.startGame());
      $('ok-review').addEventListener('click', () => this.openPage('review'));
      $('ok-letter').addEventListener('click', () => this.openSource(1));
      $('ok-share').addEventListener('click', () => this.share());
      $('ok-menu').addEventListener('click', () => this.backToMenu());
      $('lu-next').addEventListener('click', () => { $('screen-levelup').classList.remove('is-open'); BG.game.continueLevel2(); });
      $('lu-end').addEventListener('click', () => { $('screen-levelup').classList.remove('is-open'); BG.game.endAfterLevel1(); });
      $('btn-quit').addEventListener('click', () => this.confirmQuit());
      BG.controls.init($('btn-left'), $('btn-right'));
      this.updateSoundBtn();
      this.buildStaticPages();
      S.on('change', (c) => { if ('screen' in c) { document.body.dataset.screen = c.screen; if (c.screen === 'menu') requestAnimationFrame(() => this.fitMenuBg()); } });
      window.addEventListener('resize', () => this.fitMenuBg());
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.fitMenuBg());
      requestAnimationFrame(() => this.fitMenuBg());
    },
    /**
     * Desktop (Spielfläche im festen Format): Menübild so skalieren und verschieben, dass Tower und Flugzeug
     * zwischen Titel und Knöpfen vollständig sichtbar bleiben. Auf dem iPhone übernimmt das CSS.
     */
    fitMenuBg() {
      const img = document.querySelector('.menu-bg img');
      if (!img) return;
      const framed = window.matchMedia && window.matchMedia('(min-aspect-ratio: 4/5)').matches;
      if (!framed || !$('screen-menu').classList.contains('is-open')) { if (!framed) img.removeAttribute('style'); return; }
      const app = $('app').getBoundingClientRect();
      const W = app.width, H = app.height, IW = 851, IH = 1847, TOWER_TOP = 583, PLANE_BOTTOM = 1240;
      const kids = [...document.querySelectorAll('.menu-title h1 span, .menu-title h1 small, .menu-title .tagline')].filter((e) => e.offsetParent);
      const tb = kids.length ? Math.max(...kids.map((e) => e.getBoundingClientRect().bottom)) - app.top : 0;
      const pt = $('btn-start').getBoundingClientRect().top - app.top;
      const avail = pt - tb - 18;
      let sc = Math.max(W / IW, H / IH);
      if ((PLANE_BOTTOM - TOWER_TOP) * sc > avail) sc = Math.max(0.1, avail / (PLANE_BOTTOM - TOWER_TOP));
      const dw = IW * sc, dh = IH * sc;
      let oy = pt - 8 - PLANE_BOTTOM * sc; // Flugzeug knapp über den Knöpfen
      oy = Math.max(oy, tb + 8 - TOWER_TOP * sc > oy ? tb + 8 - TOWER_TOP * sc : oy);
      if (dh >= H) oy = Math.min(0, Math.max(H - dh, oy));
      Object.assign(img.style, { objectFit: 'fill', inset: 'auto', left: ((W - dw) / 2) + 'px', top: oy + 'px', width: dw + 'px', height: dh + 'px' });
    },
    startGame() {
      BG.audio.unlock();
      this.closeAllScreens();
      BG.game.start();
    },
    backToMenu() {
      this.closeAllScreens();
      if (['game', 'gameover', 'success', 'levelup'].includes(S.state.screen)) BG.game.toMenu();
      this.hudVisible(false);
      $('screen-menu').classList.add('is-open');
      S.set({ screen: 'menu' });
    },
    confirmQuit() {
      const m = $('quit-confirm'); m.hidden = false;
      $('quit-yes').onclick = () => { m.hidden = true; this.backToMenu(); };
      $('quit-no').onclick = () => { m.hidden = true; };
    },
    closeAllScreens() { document.querySelectorAll('.screen').forEach((s) => s.classList.remove('is-open')); },
    openPage(name) {
      if (name === 'stats') this.renderStats();
      if (name === 'settings') this.renderSettings();
      if (name === 'review') this.renderReview();
      const fromResult = S.state.screen === 'success' || S.state.screen === 'gameover';
      this.closeAllScreens();
      const el = $('screen-' + name); el.classList.add('is-open'); el.scrollTop = 0;
      const body = el.querySelector('.page-body'); if (body) body.scrollTop = 0;
      if (fromResult) { this.hudVisible(false); BG.game.toMenu(); }
      S.set({ screen: 'page' });
    },
    openSource(page) {
      this.openLink(cfg.document.file + (page ? '#page=' + page : ''));
    },
    openLink(url) {
      const a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
    },
    toggleSound() {
      const on = !(BG.settings.get('sfx') || BG.settings.get('engineSound') || BG.settings.get('radioVoice'));
      ['sfx', 'engineSound', 'radioVoice'].forEach((k) => BG.settings.set(k, on));
      BG.audio.unlock();
      this.updateSoundBtn();
    },
    updateSoundBtn() {
      const on = BG.settings.get('sfx') || BG.settings.get('engineSound') || BG.settings.get('radioVoice');
      $('btn-sound').classList.toggle('is-off', !on);
      $('btn-sound').setAttribute('aria-label', on ? 'Ton ausschalten' : 'Ton einschalten');
      $('sound-label').textContent = on ? 'Ton ein' : 'Ton aus';
    },

    /* ---------- Spiel-HUD ---------- */
    enterGame() {
      this.closeAllScreens();
      this.hudVisible(true);
      $('radio').classList.remove('is-open');
      this.setProgress(1);
      this.warning(null); this.progress(null); this.radioMini(null);
      this.controlsState();
    },
    hudVisible(on) {
      $('hud').classList.toggle('is-open', on);
      $('controls').classList.toggle('is-open', on);
    },
    sceneBounds() {
      const H = BG.U.viewSize().H;
      const vis = (id) => { const el = document.getElementById(id); const r = el.getBoundingClientRect(); return r.height > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' ? r : null; };
      let top = 0, bottom = H;
      const hud = document.getElementById('hud').classList.contains('is-open') ? vis('hud-topbox') : null;
      if (hud) top = hud.bottom + 46;
      const radio = vis('radio'), ctr = vis('controls');
      const sheet = document.querySelector('.screen.overlay.is-open .sheet');
      if (sheet) bottom = sheet.getBoundingClientRect().top + 30;
      else if (radio) bottom = radio.top;
      else if (ctr) bottom = ctr.top + 20;
      if (bottom - top < 220) top = Math.max(0, bottom - 220);
      return { top, bottom };
    },
    controlsTop() {
      const r = document.getElementById('controls').getBoundingClientRect();
      return r.height ? r.top : window.innerHeight - 130;
    },
    visibleBottom() {
      const el = $('radio').classList.contains('is-open') ? $('radio') : $('controls');
      const r = el.getBoundingClientRect();
      return r.height ? r.top : window.innerHeight;
    },
    setPhase(label) { $('hud-phase').textContent = label; },
    qTotal() { return (BG.game && BG.game.qs ? BG.game.qs.length : 9); },
    setProgress(n) {
      const N = this.qTotal();
      $('hud-q').textContent = (S.state.level === 2 ? 'L2 · ' : '') + 'Frage ' + Math.min(N, Math.max(1, n)) + '/' + N;
      const dots = $('hud-dots'); if (dots.children.length !== N) { dots.innerHTML = ''; for (let i = 0; i < N; i++) dots.appendChild(document.createElement('i')); }
      const answered = S.state.answered;
      [...dots.children].forEach((d, i) => { d.className = i < answered ? 'done' : i === answered ? 'now' : ''; });
    },
    setFlightData(aglM, kmh, hdg) {
      $('hud-alt').textContent = U.fmtInt(Math.max(0, aglM)) + ' m';
      $('hud-spd').textContent = U.fmtInt(kmh) + ' km/h';
      $('hud-hdg').textContent = String(Math.round(hdg) % 360 || 360).padStart(3, '0') + '°';
      this.setProgress(S.state.answered + 1);
    },
    setNav(n) {
      const el = $('nav-hint');
      if (!n) { el.classList.remove('is-open'); return; }
      el.classList.add('is-open');
      const deg = U.deg(n.rel);
      $('nav-arrow').style.transform = 'rotate(' + (-deg).toFixed(1) + 'deg)';
      const dir = Math.abs(deg) < 12 ? 'Geradeaus' : deg > 0 ? '◀ Links steuern' : 'Rechts steuern ▶';
      el.classList.toggle('turn', Math.abs(deg) >= 12);
      const key = n.text + '|' + n.sub + '|' + dir;
      if (key !== this.lastNav) { this.lastNav = key; $('nav-title').textContent = n.text; $('nav-sub').textContent = n.sub; $('nav-dir').textContent = dir; }
    },
    warning(msg) {
      const el = $('warn-banner');
      if (!msg) { el.classList.remove('is-open'); return; }
      $('warn-text').textContent = msg; el.classList.add('is-open');
    },
    progress(label, frac) {
      const el = $('progress-pill');
      if (!label) { el.classList.remove('is-open'); return; }
      el.classList.add('is-open');
      $('progress-label').textContent = label + ' ' + Math.round((frac || 0) * 100) + ' %';
      $('progress-fill').style.width = Math.round((frac || 0) * 100) + '%';
    },
    radioMini(who, text, dur, kind) {
      const el = $('radio-mini');
      clearTimeout(this.miniTimer);
      if (!who) { el.classList.remove('is-open'); return; }
      $('radio-mini-who').textContent = who;
      $('radio-mini-text').textContent = text;
      el.dataset.who = kind || (who.indexOf('Tower') === 0 ? 'tower' : 'pilot');
      el.classList.add('is-open');
      if (dur) this.miniTimer = setTimeout(() => el.classList.remove('is-open'), dur * 1000);
    },
    controlsState() {
      const st = S.state;
      const radioBusy = ['tower', 'waiting', 'queued', 'answered'].includes(st.radio);
      let hint;
      if (radioBusy && st.controlsEnabled) hint = 'Autopilot hält den Kurs';
      else if (st.controlsEnabled) hint = BG.game && BG.game.step === 'taxi' ? 'Rollen: links / rechts lenken' : 'Halten zum Kurven';
      else hint = 'Steuerung folgt';
      $('ctrl-hint').textContent = hint;
      $('controls').classList.toggle('is-locked', !st.controlsEnabled || radioBusy);
    },

    /* ---------- Funkfenster ---------- */
    showQuestion(q, answers, onAnswer) {
      this.answerHandler = onAnswer;
      const r = $('radio');
      r.classList.remove('is-done');
      $('radio-text').textContent = (cfg.tower || 'LSZK') + ': ' + q.tower;
      $('radio-phase').textContent = (q.level === 2 ? 'Level 2 · ' : '') + 'Frage ' + (q.num || q.id) + '/' + this.qTotal() + ' · ' + cfg.phases[q.phase].label;
      const box = $('answers'); box.innerHTML = '';
      box.classList.toggle('two', answers.length === 2);
      answers.forEach((a, i) => {
        const b = document.createElement('button');
        b.className = 'answer is-waiting'; b.type = 'button'; b.disabled = true; // erst nach dem Funkspruch wählbar
        b.innerHTML = '<span class="key">' + 'ABC'[i] + '</span><span class="txt">' + esc(a.text) + '</span>';
        b.addEventListener('click', () => this.pressAnswer(i));
        box.appendChild(b);
      });
      this.timer(q.timeLimit || cfg.timeLimit, q.timeLimit || cfg.timeLimit);
      this.radioSpeaking(true);
      r.classList.add('is-open');
      $('controls').classList.add('is-hidden');
      this.controlsState();
    },
    pressAnswer(i) {
      const btns = $('answers').children; if (!btns[i] || btns[i].disabled) return;
      btns[i].classList.add('is-pressed');
      if (this.answerHandler) this.answerHandler(i);
    },
    radioSpeaking(on) {
      $('radio').classList.toggle('is-speaking', on);
      if (!on) [...$('answers').children].forEach((b) => { if (b.classList.contains('is-waiting')) { b.classList.remove('is-waiting'); b.disabled = false; } });
      $('timer-state').textContent = on ? 'Tower spricht …' : 'Antworten!';
    },
    timer(left, limit) {
      const t = Math.ceil(left);
      $('timer-num').textContent = t;
      const frac = U.clamp(left / limit, 0, 1);
      $('timer-fill').style.transform = 'scaleX(' + frac.toFixed(3) + ')';
      $('timer-ring').style.strokeDashoffset = (113.1 * (1 - frac)).toFixed(1);
      $('radio').classList.toggle('is-urgent', left < cfg.warnBelow && left > 0 && !$('radio').classList.contains('is-speaking'));
    },
    markAnswer(idx, ok, correctIdx) {
      const btns = [...$('answers').children];
      btns.forEach((b, i) => {
        b.disabled = true; b.classList.remove('is-waiting'); b.classList.add('is-disabled');
        if (i === idx) b.classList.add(ok ? 'is-success' : 'is-error');
        if (!ok && i === correctIdx) b.classList.add('is-correct');
      });
      $('radio').classList.add('is-done'); $('radio').classList.remove('is-urgent');
      $('timer-state').textContent = idx < 0 ? 'Zeit abgelaufen' : ok ? 'Richtig!' : 'Falsch!';
      this.controlsState();
    },
    hideQuestion() {
      $('radio').classList.remove('is-open');
      $('controls').classList.remove('is-hidden');
      this.controlsState();
    },

    /* ---------- Ergebnis-Bildschirme ---------- */
    showGameOver(info) {
      this.hudVisible(false);
      $('radio').classList.remove('is-open'); $('controls').classList.remove('is-hidden');
      this.radioMini(null); this.warning(null); this.progress(null);
      const reasons = {
        wrong: 'Falsche Antwort auf den Funkspruch.', timeout: 'Zeit abgelaufen – keine Antwort innerhalb von 20 Sekunden.',
        corridor: 'Die Platzrunde wurde dauerhaft verlassen.', taxi: 'Das Flugzeug ist vom Rollweg abgekommen.',
        runway: 'Das Flugzeug ist von der Pistenachse abgekommen.', nolanding: 'Keine Landefreigabe erhalten.',
      };
      $('go-reason').textContent = reasons[info.kind] || 'Rundflug abgebrochen.';
      $('go-phase').textContent = info.phase;
      $('go-correct').textContent = info.correct + ' von ' + this.qTotal() + (S.state.level === 2 ? ' (Level 2)' : '');
      const qbox = $('go-question');
      if (info.q) {
        const q = info.q;
        const correct = q.answers.find((a) => a.correct);
        qbox.hidden = false;
        $('go-q').textContent = (q.level === 2 ? 'Level 2, ' : '') + 'Frage ' + (q.num || q.id) + ': ' + q.tower;
        $('go-chosen').textContent = info.chosen ? info.chosen : '– (keine Antwort)';
        $('go-right').textContent = correct.text;
        $('go-expl').textContent = q.explanation;
        $('go-src').textContent = q.source.text;
        $('go-cat').textContent = BG.categories[q.category].label;
        $('go-cat').style.background = BG.categories[q.category].color;
        this.goPage = q.source.page;
      } else { qbox.hidden = true; this.goPage = 1; }
      $('screen-gameover').classList.add('is-open');
      $('screen-gameover').querySelector('.sheet').scrollTop = 0;
    },
    /** Hinweis zum Freischalten von Level 2 */
    unlockText(u) {
      if (!u) return null;
      const lab = cfg.difficulties[u.difficulty].label, lim = u.limit;
      const slow = u.slowest ? ' Deine langsamste Antwort: Frage ' + u.slowest.qid + ' mit ' + U.fmtTime(u.slowest.seconds) + '.' : '';
      if (u.newlyUnlocked) return { ok: true, text: '🔓 Level 2 freigeschaltet (' + lab + ': jede Antwort unter ' + lim + ' s).' };
      if (u.unlocked) return { ok: true, text: 'Level 2 ist freigeschaltet (' + lab + ').' };
      return { ok: false, text: 'Für Level 2 (' + lab + '): jede Antwort unter ' + lim + ' Sekunden.' + slow };
    },
    showLevelUp(res, u) {
      this.hudVisible(false);
      $('radio').classList.remove('is-open'); this.radioMini(null); this.warning(null); this.progress(null);
      $('lu-total').textContent = U.fmtTime(res ? res.total : 0);
      $('lu-slow').textContent = res && res.slowest ? U.fmtTime(res.slowest.seconds) : '–';
      $('lu-diff').textContent = cfg.difficulties[u.difficulty].label + ' (< ' + u.limit + ' s)';
      $('lu-text').textContent = 'Gelandet auf Piste 30. Die HB-TDD wendet am Pistenende und startet auf Piste 12 zur Linksplatzrunde.';
      $('lu-new').hidden = !u.newlyUnlocked;
      $('lu-new').textContent = '🔓 Level 2 freigeschaltet – Schwierigkeit ' + cfg.difficulties[u.difficulty].label + '!';
      $('screen-levelup').classList.add('is-open');
      this.confetti();
    },
    showSuccess(res, runTime, level, unlock) {
      this.hudVisible(false);
      $('radio').classList.remove('is-open'); this.radioMini(null); this.warning(null);
      const d = BG.stats.data, L2 = level === 2;
      res = res || { total: 0, avg: 0, newBest: false };
      $('screen-success').querySelector('h2').textContent = L2 ? 'Level 2 geschafft!' : 'Landung erfolgreich!';
      $('screen-success').querySelector('.reason').textContent = L2 ? 'Sechs Funksprüche richtig beantwortet. Linksplatzrunde Piste 12 abgeschlossen.' : 'Neun Funksprüche richtig beantwortet. Platzrunde abgeschlossen.';
      const n = L2 ? 6 : 9;
      $('ok-correct').textContent = n + '/' + n;
      $('ok-total').textContent = U.fmtTime(res.total);
      $('ok-avg').textContent = U.fmtTime(res.avg);
      $('ok-best').textContent = U.fmtTime(L2 ? d.bestTotal2 : d.bestTotal) + (res.newBest ? ' ★' : '');
      const ut = L2 ? null : this.unlockText(unlock);
      $('ok-unlock').hidden = !ut;
      if (ut) { $('ok-unlock').textContent = ut.text; $('ok-unlock').classList.toggle('ok', ut.ok); }
      this.lastLevel = level || 1;
      $('ok-runs').textContent = d.runs;
      $('ok-landings').textContent = d.landings;
      $('ok-flight').textContent = U.fmtTime(runTime);
      $('ok-newbest').hidden = !res.newBest;
      this.lastResult = res;
      $('screen-success').classList.add('is-open');
      this.confetti();
    },
    confetti() {
      const box = $('confetti'); box.innerHTML = '';
      const cols = ['#d8302c', '#ffffff', '#1f4fa3', '#ffc400', '#4caf50'];
      for (let i = 0; i < 46; i++) {
        const c = document.createElement('i');
        c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length];
        c.style.animationDelay = (Math.random() * 1.2).toFixed(2) + 's'; c.style.animationDuration = (2.4 + Math.random() * 1.6).toFixed(2) + 's';
        c.style.transform = 'rotate(' + Math.round(Math.random() * 360) + 'deg)';
        box.appendChild(c);
      }
    },
    share() {
      const r = this.lastResult;
      const text = this.lastLevel === 2
        ? 'Ich habe Level 2 (Linksplatzrunde Piste 12) mit der HB-TDD in LSZK geschafft: 6/6 Funksprüche richtig, Antwortzeit ' + U.fmtTime(r ? r.total : 0) + '. "Bilaterale III" – Rundflug mit Bundesrat'
        : 'Ich habe die Platzrunde mit der HB-TDD in LSZK gelandet: 9/9 Funksprüche richtig, Antwortzeit ' + U.fmtTime(r ? r.total : 0) + '. "Bilaterale III" – Rundflug mit Bundesrat';
      const url = window.location.href.split('?')[0].split('#')[0];
      if (navigator.share) { navigator.share({ title: cfg.title, text, url }).catch(() => { /* abgebrochen */ }); return; }
      const done = () => this.toast('Ergebnis in die Zwischenablage kopiert');
      if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(done, () => this.toast(text));
      else this.toast(text);
    },
    toast(msg) {
      const t = $('toast'); t.textContent = msg; t.classList.add('is-open');
      clearTimeout(this.toastT); this.toastT = setTimeout(() => t.classList.remove('is-open'), 2600);
    },

    /* ---------- Seiteninhalte ---------- */
    buildStaticPages() {
      // Quellen
      const src = $('sources-list'); let h = '';
      ['bv', 'protocol', 'quote', 'author'].forEach((k) => {
        const cat = BG.categories[k];
        h += '<div class="src-cat"><h3><span class="dot" style="background:' + cat.color + '"></span>' + esc(cat.label) + '</h3>';
        BG.sourceItems[k].forEach((it) => {
          h += '<button class="src-item" data-src-page="' + it.page + '"><b>' + esc(it.ref) + '</b><span>' + esc(it.text) + '</span><em>Schreiben S. ' + it.page + ' ↗</em></button>';
        });
        h += '</div>';
      });
      src.innerHTML = h;
      src.querySelectorAll('[data-src-page]').forEach((b) => b.addEventListener('click', () => this.openSource(parseInt(b.dataset.srcPage, 10))));
      $('doc-title').textContent = cfg.document.title;
      $('doc-meta').textContent = cfg.document.subtitle + ' von ' + cfg.document.author + ', ' + cfg.document.date + ', ' + cfg.document.version;
      document.querySelectorAll('[data-open-doc]').forEach((b) => b.addEventListener('click', () => this.openSource(1)));
      // Credits
      $('cr-version').textContent = 'Version ' + cfg.version;
      $('cr-publisher').textContent = cfg.credits.publisher;
      $('cr-concept').textContent = cfg.credits.concept;
      $('cr-software').textContent = cfg.credits.software;
      $('cr-illu').textContent = cfg.credits.illustrations;
      document.querySelectorAll('[data-hw]').forEach((a) => { a.href = cfg.credits.website; });
    },
    renderStats() {
      const d = BG.stats.data;
      const rate = d.runs ? Math.round((d.landings / d.runs) * 100) : 0;
      const acc = d.answeredTotal ? Math.round((d.correctTotal / d.answeredTotal) * 100) : 0;
      let h = '<div class="stat-grid">' +
        this.statTile('Rundflüge', d.runs) + this.statTile('Landungen', d.landings) +
        this.statTile('Erfolgsquote', rate + ' %') + this.statTile('Trefferquote', acc + ' %') +
        this.statTile('Bestzeit (Antworten)', U.fmtTime(d.bestTotal)) + this.statTile('Bester Schnitt', U.fmtTime(d.bestAvg)) + '</div>';
      h += '<h3 class="sub">Letzte Rundflüge</h3>';
      if (!d.lastRuns.length) h += '<p class="muted">Noch keine Rundflüge. Zeit für den ersten Start!</p>';
      else {
        h += '<ul class="runs">' + d.lastRuns.map((r) => '<li class="' + (r.success ? 'ok' : 'ko') + '"><b>' + (r.success ? 'Gelandet' : 'Abgebrochen') + '</b><span>' + r.correct + '/9 · ' + esc(r.phase || '') + '</span><em>' + new Date(r.date).toLocaleDateString('de-CH') + '</em></li>').join('') + '</ul>';
      }
      const wq = Object.keys(d.wrongByQuestion);
      if (wq.length) {
        h += '<h3 class="sub">Knifflige Funksprüche</h3><ul class="runs">' + wq.sort((a, b) => d.wrongByQuestion[b] - d.wrongByQuestion[a]).slice(0, 3).map((id) => {
          const q = BG.questions.find((x) => String(x.id) === id); return '<li class="ko"><b>Frage ' + id + '</b><span>' + esc(cfg.phases[q.phase].label) + '</span><em>' + d.wrongByQuestion[id] + '× falsch</em></li>';
        }).join('') + '</ul>';
      }
      h += '<button class="btn btn-ghost danger" id="stats-reset">Statistik zurücksetzen</button>';
      $('stats-body').innerHTML = h;
      $('stats-reset').addEventListener('click', (e) => {
        const b = e.currentTarget;
        if (b.dataset.armed) { BG.stats.reset(); this.renderStats(); this.toast('Statistik zurückgesetzt'); }
        else { b.dataset.armed = '1'; b.textContent = 'Nochmals tippen zum Löschen'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Statistik zurücksetzen'; } }, 3000); }
      });
    },
    statTile(l, v) { return '<div class="stat"><span>' + esc(l) + '</span><b>' + esc(v) + '</b></div>'; },
    renderSettings() {
      const s = BG.settings;
      const toggle = (key, label, desc, disabled) => '<label class="set-row' + (disabled ? ' is-disabled' : '') + '"><span><b>' + label + '</b><small>' + desc + '</small></span><input type="checkbox" data-set="' + key + '"' + (s.get(key) && !disabled ? ' checked' : '') + (disabled ? ' disabled' : '') + '><i class="switch"></i></label>';
      let h = '<div class="set-group"><h3 class="sub">Ton</h3>' +
        toggle('engineSound', 'Motorgeräusche', 'Motor, Propeller und Wind') +
        toggle('radioVoice', 'Funksprüche', 'Sprachausgabe von Tower und Pilot') +
        toggle('sfx', 'Soundeffekte', 'Funkrauschen, Signale, Aufsetzen') +
        '<label class="set-row col"><span><b>Lautstärke</b><small id="vol-val">' + Math.round(s.get('volume') * 100) + ' %</small></span><input type="range" min="0" max="1" step="0.05" value="' + s.get('volume') + '" data-range="volume"></label></div>';
      h += '<div class="set-group"><h3 class="sub">Steuerung</h3>' +
        '<label class="set-row col"><span><b>Steuerungsempfindlichkeit</b><small id="sens-val">' + this.sensLabel(s.get('sensitivity')) + '</small></span><input type="range" min="0.5" max="1.5" step="0.1" value="' + s.get('sensitivity') + '" data-range="sensitivity"></label>' +
        toggle('vibration', 'Vibration', s.vibrationSupported ? 'Haptisches Feedback' : 'Von diesem Gerät nicht unterstützt', !s.vibrationSupported) + '</div>';
      const dl = cfg.difficulties, cur = BG.progress.difficulty();
      h += '<div class="set-group"><h3 class="sub">Schwierigkeit</h3><div class="seg" role="radiogroup" aria-label="Schwierigkeit">' +
        cfg.difficultyOrder.map((k) => '<button class="seg-btn' + (cur === k ? ' is-active' : '') + '" data-diff="' + k + '" role="radio" aria-checked="' + (cur === k) + '">' + dl[k].label + (BG.progress.isUnlocked(k) ? ' 🔓' : '') + '</button>').join('') +
        '</div><p class="muted small">Level 2 wird freigeschaltet, wenn du in Level 1 jede Antwort schneller gibst als: <b>Leicht 10 s · Mittel 6 s · Schwer 3 s</b>. 🔓 = Level 2 auf dieser Stufe bereits freigeschaltet.</p></div>';
      h += '<div class="set-group"><h3 class="sub">Grafik</h3><div class="seg" role="radiogroup">' +
        ['auto', 'low', 'medium', 'high'].map((q) => '<button class="seg-btn' + (s.get('quality') === q ? ' is-active' : '') + '" data-quality="' + q + '">' + { auto: 'Auto', low: 'Niedrig', medium: 'Mittel', high: 'Hoch' }[q] + '</button>').join('') + '</div><p class="muted small">Niedrig spart Akku und erhöht die Bildrate auf älteren Geräten.</p></div>';
      h += '<button class="btn btn-ghost" id="set-reset">Standardwerte wiederherstellen</button>';
      $('settings-body').innerHTML = h;
      $('settings-body').querySelectorAll('[data-set]').forEach((i) => i.addEventListener('change', () => { s.set(i.dataset.set, i.checked); this.updateSoundBtn(); if (i.checked) BG.audio.unlock(); }));
      $('settings-body').querySelectorAll('[data-range]').forEach((i) => i.addEventListener('input', () => {
        const v = parseFloat(i.value); s.set(i.dataset.range, v);
        if (i.dataset.range === 'volume') $('vol-val').textContent = Math.round(v * 100) + ' %';
        else $('sens-val').textContent = this.sensLabel(v);
      }));
      $('settings-body').querySelectorAll('[data-quality]').forEach((b) => b.addEventListener('click', () => { s.set('quality', b.dataset.quality); this.renderSettings(); }));
      $('settings-body').querySelectorAll('[data-diff]').forEach((b) => b.addEventListener('click', () => { s.set('difficulty', b.dataset.diff); this.renderSettings(); }));
      $('set-reset').addEventListener('click', () => { s.reset(); this.updateSoundBtn(); this.renderSettings(); });
    },
    sensLabel(v) { return v < 0.8 ? 'Sanft' : v > 1.2 ? 'Direkt' : 'Normal'; },
    renderReview() {
      let h = '<h3 class="sub">Level 1 – Platzrunde Piste 30</h3>';
      BG.questions.concat(BG.questions2 || []).forEach((q) => {
        const cat = BG.categories[q.category];
        if (q.level === 2 && q.num === 1) h += '<h3 class="sub">Level 2 – Linksplatzrunde Piste 12</h3>';
        h += '<article class="rv"><header><span class="rv-n">' + (q.num || q.id) + '</span><span class="rv-ph">' + esc(cfg.phases[q.phase].label) + '</span><span class="chip" style="background:' + cat.color + '">' + esc(cat.label) + '</span></header>' +
          '<p class="rv-q">' + esc(q.tower) + '</p><ul>' + q.answers.map((a) => '<li class="' + (a.correct ? 'ok' : '') + '">' + (a.correct ? '✔ ' : '') + esc(a.text) + '</li>').join('') + '</ul>' +
          '<p class="rv-e">' + esc(q.explanation) + '</p><button class="src-link" data-src-page="' + q.source.page + '">Quelle: ' + esc(q.source.text) + ' ↗</button></article>';
      });
      $('review-body').innerHTML = h;
      $('review-body').querySelectorAll('[data-src-page]').forEach((b) => b.addEventListener('click', () => this.openSource(parseInt(b.dataset.srcPage, 10))));
    },
  };
  BG.ui = UI;
})();
