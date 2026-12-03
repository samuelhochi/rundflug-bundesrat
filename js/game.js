/* game.js – Spielregie: Ablauf der Platzrunde, Funksprüche, Autopilot, Game Over und Landung
 * Ablauf Level 1: q1 → refuel → q2 → engineStart → q3 → taxi → lineup → q4 → takeoff → flight (q5–q9) → rollout → shutdown
 * Level 2 (nach Landung in Level 1, wenn freigeschaltet): rollout (Halt auf der Piste) → levelup → backtrack (Wende am Pistenende)
 *   → lineup2 → l2q1 → takeoff → flight (Fragen 2–6, Linksplatzrunde Piste 12) → rollout → shutdown
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U, S = BG.store, cfg = BG.config;

  const GROUND_STEPS = ['menu', 'q1', 'refuel', 'q2', 'engineStart', 'q3', 'taxi', 'lineup', 'q4', 'rollout', 'shutdown', 'done', 'levelup', 'backtrack', 'lineup2', 'l2q1'];

  const G = {
    ac: null, cam: null, R: null, W: null, particles: null, tl: null,
    step: 'menu', stepT: 0, time: 0, runId: 0, power: 'off', hose: 0, fuel: 0, level: 1, qs: null, unlock: null,
    qIdx: -1, q: null, answers: null, timeLeft: 0, timerOn: false, countdownStart: 0, lastTick: 0,
    triggers: {}, flags: {}, waypoint: null, warnT: 0, failInfo: null, radioQueue: Promise.resolve(),
    debug: { autopilot: false },

    /** 3D-Darstellung starten; ohne WebGL automatisch auf die 2D-Darstellung ausweichen */
    initScene() {
      const cv = document.getElementById('game-canvas');
      const force2d = U.params.render === '2d';
      try {
        if (force2d) throw new Error('2D-Darstellung gewählt');
        BG.scene.init(cv);
        BG.renderMode = '3d';
      } catch (e) {
        console.warn('3D nicht verfügbar – 2D-Darstellung wird verwendet:', e && e.message);
        if (!BG.scene2d) throw e;
        const fresh = cv.cloneNode(false); cv.replaceWith(fresh);
        BG.scene = BG.scene2d; BG.scene.init(fresh);
        BG.renderMode = '2d'; BG.renderError = e && e.message;
        document.body.dataset.render = '2d';
      }
    },
    init() {
      this.initScene();
      BG.world.build();
      this.ac = new BG.Aircraft();
      this.cam = new BG.CameraRig();
      this.pilot = { visible: false, p: 0, phase: 0 };
      BG.minimap.init(document.getElementById('minimap'));
      BG.settings.onChange((k) => { if (k === 'quality') BG.scene.resize(); });
      S.on('touchdown', () => this.onTouchdown());
      S.on('crashGround', (p) => this.onCrashGround(p));
      S.on('answerKey', (i) => { if (S.state.radio === 'tower' || S.state.radio === 'waiting') BG.ui.pressAnswer(i); });
      if (U.params.debug) {
        this.debug.autopilot = U.params.ap === '1';
        BG.engine.timescale = parseFloat(U.params.ts || '1') || 1;
        window.BG_DEBUG = this;
      }
      this.resetScene();
      this.cam.setMode('orbit', 0);
      BG.engine.start((dt) => this.update(dt), (dt) => this.render(dt));
    },

    resetScene() {
      this.ac.reset();
      BG.scene.reset();
      this.power = 'off'; this.hose = 0; this.fuel = 0;
      this.pilot.visible = false; this.pilot.p = 0;
      this.flags = {}; this.triggers = {}; this.sLift = 0; this.pending = []; this.qIdx = -1; this.q = null; this.timerOn = false; this.waypoint = null;
      BG.nav.route = null;
    },

    /* ---------- Spielstart ---------- */
    start() {
      this.runId++;
      BG.audio.unlock();
      BG.audio.stopSpeech();
      this.radioQueue = Promise.resolve();
      this.resetScene();
      this.time = 0; this.failInfo = null;
      this.setLevel(1); this.unlock = null;
      BG.stats.startRun(1);
      S.set({ screen: 'game', answered: 0, radio: 'idle', warning: null, failReason: null, runTime: 0 });
      BG.ui.enterGame();
      this.pilot.visible = false; this.pilot.p = 0; this.pilot.phase = 0;
      this.cam.mode = null; this.cam.setMode('side', 0);
      this.setStep('q1');
    },
    toMenu() {
      this.runId++;
      BG.audio.stopSpeech(); BG.audio.silenceEngine();
      this.resetScene();
      this.step = 'menu';
      BG.controls.setEnabled(false);
      this.cam.setMode('orbit', 0.8, this.ac);
      S.set({ screen: 'menu', radio: 'idle', warning: null });
    },

    setLevel(n) {
      this.level = n;
      this.qs = n === 2 ? BG.questions2 : BG.questions;
      S.set({ level: n });
    },
    /** Level-abhängige Routen und Bezeichnungen */
    lv() {
      if (this.level === 2) { const L = cfg.level2; return { pattern: L.patternRoute, triggers: L.triggers, turnNames: L.turnNames, taxiBack: L.taxiBackRoute, landing: 'landing12', firstFlightQ: 1, turn: 'links' }; }
      return { pattern: cfg.patternRoute, triggers: cfg.patternTriggers, turnNames: cfg.turnNames, taxiBack: cfg.taxiBackRoute, landing: 'landing', firstFlightQ: 4, turn: 'rechts' };
    },

    setStep(step) {
      this.step = step; this.stepT = 0; this.tl = null;
      const ac = this.ac, run = this.runId;
      S.set({ step });
      switch (step) {
        case 'q1':
          this.setPhase('fuel');
          this.later(1.4, run, () => this.ask(0));
          break;
        case 'refuel': this.startRefuel(); break;
        case 'q2': this.setPhase('engine'); this.later(0.6, run, () => this.ask(1)); break;
        case 'engineStart': this.startEngineSeq(); break;
        case 'q3': this.setPhase('taxi'); this.later(0.4, run, () => this.ask(2)); break;
        case 'taxi':
          BG.nav.setRoute(cfg.taxiRoute, 'taxi', 0);
          ac.mode = 'taxi'; ac.brakes = false; ac.targetRpm = 1150; ac.targetSpeed = cfg.flight.taxiSpeed;
          this.setControls(true);
          BG.ui.radioMini('Tower LSZK', 'Folgen Sie der gelben Linie zum Rollhalt Piste 30.', 5);
          break;
        case 'lineup':
          this.setControls(false);
          ac.targetSpeed = 0; ac.brakes = true; ac.targetRpm = 1000;
          this.cam.setMode('cockpit', 1.8, ac);
          break;
        case 'q4': this.setPhase('takeoff'); this.later(0.3, run, () => this.ask(3)); break;
        case 'takeoff': {
          const LV = this.lv();
          BG.nav.setRoute(LV.pattern, 'pattern', 0);
          const pr = BG.nav.route; this.triggers = {};
          Object.keys(LV.triggers).forEach((k, i) => { const t = LV.triggers[k]; this.triggers[k] = { s: pr.sAtSegment(t.seg, t.at), name: t.name, done: false, q: LV.firstFlightQ + i }; });
          this.sThreshold = pr.cum[5];
          ac.mode = 'takeoff'; ac.brakes = false; ac.targetRpm = 2550; ac.targetSpeed = cfg.flight.climbSpeed; ac.flaps = 0.3;
          this.setControls(true);
          break;
        }
        case 'flight': break;
        case 'rollout': {
          this.setControls(false);
          // Level 1 mit freigeschaltetem Level 2: auf der Piste anhalten und Level 2 anbieten
          this.flags.stopOnRunway = this.level === 1 && this.unlock && this.unlock.unlocked;
          BG.nav.setRoute(this.flags.stopOnRunway ? cfg.level2.stopRoute : this.lv().taxiBack, 'taxiback', 0);
          ac.targetSpeed = 8; ac.brakes = true; ac.targetRpm = 900; ac.flaps = 0;
          this.setPhase(this.lv().landing);
          break;
        }
        case 'levelup': {
          ac.targetSpeed = 0; ac.brakes = true; ac.targetRpm = 800;
          this.cam.setMode('chase', 1.5, ac);
          const res = BG.stats.finishRun(true, cfg.phases.landing.label);
          this.lastLevelResult = res;
          BG.audio.play('success', 0.6);
          S.set({ screen: 'levelup' });
          BG.ui.showLevelUp(res, this.unlock);
          break;
        }
        case 'backtrack':
          BG.nav.setRoute(cfg.level2.backtrackRoute, 'taxi', 0);
          ac.mode = 'taxi'; ac.brakes = false; ac.targetRpm = 1100; ac.targetSpeed = 6; ac.flaps = 0;
          this.setPhase('turnaround');
          this.cam.setMode('chase', 1.8, ac);
          this.radioSay('tower', cfg.towerSpoken + '. ' + cfg.callsignSpoken + ', rollen Sie zum Ende der Piste, wenden Sie und melden Sie startbereit Piste 12.');
          break;
        case 'lineup2':
          ac.targetSpeed = 0; ac.brakes = true; ac.targetRpm = 1000;
          this.cam.setMode('cockpit', 1.8, ac);
          break;
        case 'l2q1': this.setPhase('takeoff12'); this.later(0.3, run, () => this.ask(0)); break;
        case 'shutdown':
          ac.targetSpeed = 0; ac.brakes = true;
          this.later(1.2, run, () => { ac.engineOn = false; BG.audio.play('engine_off', 0.6); });
          this.later(2.0, run, () => { this.power = 'off'; this.cam.setMode('orbit', 2.5, ac); });
          this.later(5.2, run, () => this.finishSuccess());
          break;
      }
    },
    setPhase(key) { S.set({ phase: key }); BG.ui.setPhase(cfg.phases[key].label); },
    setControls(on) { BG.controls.setEnabled(on && S.state.radio !== 'tower' && S.state.radio !== 'waiting'); S.set({ controlsEnabled: on }); BG.ui.controlsState(); },
    later(sec, run, fn) {
      const due = this.time + sec;
      (this.pending = this.pending || []).push({ due, run, fn });
    },

    /* ---------- Filmische Sequenzen ---------- */
    startRefuel() {
      const ac = this.ac, run = this.runId, P = this.pilot;
      const tl = (this.tl = new BG.anim.Timeline());
      let fuelSnd = 0;
      tl.at(0.2, () => { this.flags.hoseOut = true; BG.ui.progress('Betankung', 0); });
      for (let i = 0; i < 4; i++) tl.at(0.8 + i * 2.2, () => { if (run === this.runId) BG.audio.play('fuel', 0.5); fuelSnd++; });
      tl.at(9.2, () => { this.flags.hoseOut = false; BG.ui.progress(null); });
      // ohne einsteigenden Piloten und ohne Türanimation: Kamera fährt direkt ins Cockpit
      tl.at(9.8, () => { this.cam.setMode('boardDolly', 2.0, ac); });
      tl.at(12.0, () => this.cam.setMode('cockpit', 1.8, ac));
      tl.at(14.2, () => this.setStep('q2'));
      void P;
      void fuelSnd;
    },
    startEngineSeq() {
      const ac = this.ac;
      const tl = (this.tl = new BG.anim.Timeline());
      tl.at(0.1, () => { this.power = 'boot'; BG.ui.radioMini('Pilot HB-TDD', 'Hauptschalter ein – Avionik startet.', 2.5); });
      tl.at(2.4, () => { this.power = 'on'; });
      tl.at(2.8, () => { BG.audio.play('starter', 0.7); ac.engineOn = true; ac.targetRpm = 280; BG.ui.radioMini('Pilot HB-TDD', 'Frei Propeller! Anlasser.', 2.5); });
      tl.at(4.3, () => {
        ac.targetRpm = 950;
        BG.settings.vibrate([20, 40, 20]);
        // kein Rauch beim Motorstart
      });
      tl.at(7.0, () => this.cam.setMode('chase', 2.0, ac));
      tl.at(9.0, () => this.setStep('q3'));
    },

    /* ---------- Funksprüche und Fragen ---------- */
    radioSay(who, text, label) {
      const run = this.runId;
      this.radioQueue = this.radioQueue.then(() => {
        if (run !== this.runId) return null;
        BG.ui.radioMini(label || (who === 'tower' ? 'Tower LSZK' : 'Pilot HB-TDD'), text.split(BG.config.callsignSpoken + '.').join(BG.config.callsign + ':').split(BG.config.towerSpoken + '.').join(BG.config.tower + ':'), null, who);
        return BG.audio.speak(text, who).then(() => BG.ui.radioMini(null));
      });
      return this.radioQueue;
    },
    ask(i) {
      const run = this.runId;
      const q = this.qs[i];
      this.qIdx = i; this.q = q;
      this.answers = U.shuffle(q.answers.map((a, k) => Object.assign({ k }, a)));
      S.set({ radio: 'queued', questionIndex: i });
      BG.controls.setEnabled(false);
      this.radioQueue = this.radioQueue.then(() => {
        if (run !== this.runId || this.qIdx !== i) return null;
        S.set({ radio: 'tower', autopilot: true });
        BG.ui.controlsState();
        BG.ui.showQuestion(q, this.answers, (idx) => this.answer(idx));
        BG.ui.setProgress(i + 1);
        BG.settings.vibrate(15);
        return BG.audio.speak(cfg.towerSpoken + '. ' + q.tower, 'tower').then(() => {
          if (run !== this.runId || this.qIdx !== i || S.state.radio !== 'tower') return;
          this.timeLeft = q.timeLimit || cfg.timeLimit; this.timerOn = true; this.countdownStart = this.time; this.lastTick = Math.ceil(this.timeLeft);
          S.set({ radio: 'waiting' });
          BG.ui.radioSpeaking(false);
        });
      });
    },
    answer(idx) {
      if (S.state.radio !== 'waiting') return; // Antworten erst, wenn die Frage fertig gesprochen ist
      const q = this.q, a = this.answers[idx];
      const secs = this.timerOn ? (q.timeLimit || cfg.timeLimit) - this.timeLeft : 0;
      this.timerOn = false;
      BG.audio.stopSpeech();
      S.set({ radio: 'answered' });
      const correctIdx = this.answers.findIndex((x) => x.correct);
      BG.ui.markAnswer(idx, !!a.correct, correctIdx);
      BG.stats.recordAnswer(q.id, !!a.correct, Math.max(0, secs));
      const readback = cfg.callsignSpoken + '. ' + a.text;
      if (a.correct) {
        BG.audio.play('correct', 0.5);
        S.set({ answered: S.state.answered + 1 });
        const run = this.runId;
        this.radioQueue = Promise.resolve();
        this.later(0.9, run, () => {
          BG.ui.hideQuestion();
          S.set({ radio: 'idle', autopilot: false });
          this.radioSay('pilot', readback);
          this.radioSay('tower', cfg.towerSpoken + '. ' + q.clearance);
          this.onCorrect(q);
        });
      } else {
        BG.audio.play('wrong', 0.6);
        BG.settings.vibrate([60, 60, 120]);
        this.radioQueue = Promise.resolve();
        this.radioSay('pilot', readback);
        this.fail({ kind: 'wrong', q, chosen: a.text });
      }
    },
    onCorrect(q) {
      const ac = this.ac;
      if (this.level === 2) {
        switch (q.num) {
          case 1: this.setStep('takeoff'); break;
          case 2: case 3: case 4: this.setControls(true); break;
          case 5: this.setControls(true); this.flags.q8done = true; break;
          case 6: this.setControls(true); this.flags.landing = true; ac.mode = 'landing'; this.setPhase('landing12'); break;
        }
        return;
      }
      switch (q.id) {
        case 1: this.setStep('refuel'); break;
        case 2: this.setStep('engineStart'); break;
        case 3: this.setStep('taxi'); break;
        case 4: this.setStep('takeoff'); break;
        case 5: case 6: case 7: this.setControls(true); break;
        case 8: this.setControls(true); this.flags.q8done = true; break;
        case 9: this.setControls(true); this.flags.landing = true; ac.mode = 'landing'; this.setPhase('landing'); break;
      }
    },

    /* ---------- Spiel-Update ---------- */
    update(dt) {
      this.time += dt;
      // verzögerte Aufrufe
      if (this.pending && this.pending.length) {
        const due = this.pending.filter((p) => p.due <= this.time);
        this.pending = this.pending.filter((p) => p.due > this.time);
        due.forEach((p) => { if (p.run === this.runId) p.fn(); });
      }
      const ac = this.ac, st = S.state;
      if (st.screen === 'game') S.state.runTime += dt;
      this.stepT += dt;
      if (this.tl) this.tl.update(dt);

      // Countdown
      if (this.timerOn && st.radio === 'waiting') {
        this.timeLeft -= dt;
        const lim = this.q.timeLimit || cfg.timeLimit;
        const c = Math.ceil(this.timeLeft);
        if (c < this.lastTick) { this.lastTick = c; if (c <= cfg.warnBelow && c > 0) BG.audio.play('tick', 0.5); if (c === cfg.warnBelow) BG.audio.play('warning', 0.35); }
        BG.ui.timer(Math.max(0, this.timeLeft), lim);
        if (this.timeLeft <= 0) {
          this.timerOn = false; S.set({ radio: 'answered' });
          BG.ui.markAnswer(-1, false, this.answers.findIndex((x) => x.correct));
          BG.stats.recordAnswer(this.q.id, false, lim);
          this.fail({ kind: 'timeout', q: this.q });
        }
      }

      // Steuerung: Spieler oder Autopilot
      let steer = 0;
      const apActive = ['tower', 'waiting', 'queued', 'answered'].includes(st.radio);
      const nav = BG.nav;
      const navStep = ['taxi', 'takeoff', 'flight', 'rollout', 'backtrack'].includes(this.step);
      if (nav.route && navStep) nav.update(ac, dt);
      if (this.flags.failed) steer = 0;
      else if (this.step === 'rollout' || this.step === 'backtrack') steer = nav.apSteer(ac);
      else if (navStep && nav.route && (apActive || this.debug.autopilot)) steer = nav.apSteer(ac); // Autopilot während Funkspruch
      else if (st.controlsEnabled && navStep) {
        steer = BG.controls.steer;
        // sanfte Hilfe auf der Piste, am Rollhalt und im kurzen Endanflug
        if (this.step === 'takeoff' && ac.onGround) steer = U.clamp(steer + nav.apSteer(ac) * 0.35, -1, 1);
        if (this.flags.landing) { const w = U.clamp(1 - (this.sThreshold - nav.s) / 900, 0, 0.75); steer = U.clamp(steer * (1 - w * 0.5) + nav.apSteer(ac) * w, -1, 1); }
        if (this.step === 'taxi' && nav.remaining < 35) { const w = U.clamp(1 - nav.remaining / 35, 0, 0.8); steer = U.clamp(steer * (1 - w) + nav.apSteer(ac) * w, -1, 1); }
      }

      // Schritt-spezifische Logik
      switch (this.step) {
        case 'refuel': this.updateRefuel(dt); break;
        case 'taxi': this.updateTaxi(dt); break;
        case 'lineup': this.updateLineup(dt); break;
        case 'takeoff': case 'flight': this.updateFlight(dt); break;
        case 'rollout': this.updateRollout(dt); break;
        case 'backtrack': this.updateBacktrack(dt); break;
        case 'lineup2': this.updateLineup2(dt); break;
      }

      ac.update(dt, steer);
      ac.door = U.approach(ac.door, this.flags.doorOpen ? 1 : 0, 3, dt);
      this.hose = U.approach(this.hose, this.flags.hoseOut ? 1 : 0, 2.2, dt);
      this.updateEffects(dt);
      BG.audio.updateEngine(ac);
      this.hudT = (this.hudT || 0) + dt;
      if (st.screen === 'game' && this.hudT > 0.066) { this.hudT = 0; this.updateHud(dt); }
    },

    updateRefuel(dt) {
      if (this.flags.hoseOut) { this.fuel = Math.min(1, this.fuel + dt / 8); BG.ui.progress('Betankung', this.fuel); }
      const P = this.pilot;
      if (this.flags.walk && P.visible) { P.p = Math.min(1, P.p + dt / 5.2); P.phase += dt; }
    },
    updateTaxi(dt) {
      const ac = this.ac, nav = BG.nav;
      const turn = Math.abs(nav.relAngle);
      const want = nav.remaining < 3 ? 0 : cfg.flight.taxiSpeed * U.clamp(1 - turn * 0.6, 0.45, 1) * U.clamp(nav.remaining / 30, 0.3, 1);
      ac.targetSpeed = want; ac.brakes = want < ac.speed - 0.5;
      if (ac.speed > 3 && Math.random() < dt * 4 && ac.x < 300) this.emitWheelDust(ac, '#c9c2b2');
      const st = nav.corridor(cfg.flight.taxiCorridor, dt, ac);
      this.handleCorridor(st, 'taxi');
      if (nav.remaining < 3 && ac.speed < 0.4) this.setStep('lineup');
    },
    updateLineup(dt) {
      const ac = this.ac;
      ac.heading = U.approach(ac.heading, 0, 2.5, dt);
      ac.z = U.approach(ac.z, 0, 2.5, dt);
      if (this.stepT > 2.2) this.setStep('q4');
    },
    updateBacktrack() {
      const ac = this.ac, nav = BG.nav;
      const turn = Math.abs(nav.relAngle);
      const want = nav.remaining < 2 ? 0 : (nav.s < 150 ? 6 : 3.2) * U.clamp(1 - turn * 0.5, 0.55, 1) * U.clamp(nav.remaining / 14, 0.35, 1);
      ac.targetSpeed = want; ac.brakes = want < ac.speed - 0.5;
      if (nav.remaining < 2 && ac.speed < 0.4) this.setStep('lineup2');
    },
    updateLineup2(dt) {
      const ac = this.ac;
      ac.heading = U.wrap(ac.heading + U.wrap(Math.PI - ac.heading) * Math.min(1, 2.5 * dt));
      ac.z = U.approach(ac.z, 0, 2.5, dt);
      if (this.stepT > 2.2) this.setStep('l2q1');
    },
    /** Level 2 starten (aus dem Zwischenbildschirm nach der Landung in Level 1) */
    continueLevel2() {
      this.setLevel(2);
      this.flags = {}; this.sLift = 0; this.triggers = {}; this.qIdx = -1; this.q = null; this.timerOn = false; this.failInfo = null;
      this.radioQueue = Promise.resolve();
      BG.stats.startRun(2);
      S.set({ screen: 'game', answered: 0, radio: 'idle', warning: null, failReason: null, runTime: 0 });
      BG.ui.enterGame();
      this.setStep('backtrack');
    },
    /** Nach Level 1 nicht weiterfliegen: zum Vorfeld rollen und beenden */
    endAfterLevel1() {
      S.set({ screen: 'game' });
      BG.ui.enterGame();
      this.flags.stopOnRunway = false; this.flags.shutdown = false; this.flags.noStatsOnFinish = true;
      BG.nav.setRoute([[this.ac.x, 0]].concat(cfg.taxiBackRoute.filter((p) => p[0] > this.ac.x + 5 || p[1] !== 0)), 'taxiback', 0);
      this.step = 'rollout'; this.stepT = 0.3; S.set({ step: 'rollout' });
      this.setPhase('taxiback');
    },
    profile(s) {
      const r = BG.nav.route, c = r.cum, f = cfg.flight, GH = BG.GEAR_H;
      let alt, spd, rpm;
      if (s < c[2]) { alt = Math.min(f.patternAlt, Math.max(0, s - (this.sLift || 300)) * 0.118); spd = s < c[1] ? f.climbSpeed : f.climbSpeed + 1; rpm = 2450; }
      else if (s < c[3]) { const t = (s - c[2]) / (c[3] - c[2]); alt = t < 0.72 ? f.patternAlt : U.lerp(f.patternAlt, 235, (t - 0.72) / 0.28); spd = t < 0.75 ? f.downwindSpeed : U.lerp(f.downwindSpeed, f.baseSpeed, (t - 0.75) / 0.25); rpm = t < 0.72 ? 2300 : 1850; }
      else if (s < c[4]) { const t = (s - c[3]) / (c[4] - c[3]); alt = U.lerp(235, 160, t); spd = f.baseSpeed; rpm = 1750; }
      else if (s < c[5]) { const t = (s - c[4]) / (c[5] - c[4]); alt = U.lerp(160, 7, t); spd = U.lerp(f.baseSpeed, f.finalSpeed, Math.min(1, t * 2)); rpm = 1550; }
      else { alt = -4; spd = 25; rpm = 1100; }
      return { y: GH + alt, spd, rpm };
    },
    updateFlight(dt) {
      const ac = this.ac, nav = BG.nav, st = S.state, r = nav.route;
      if (ac.onGround && ac.mode === 'takeoff') {
        if (Math.random() < dt * 12 && ac.speed > 6) this.emitWheelDust(ac, '#7fbf4f');
        const c = nav.corridor(cfg.flight.runwayCorridor, dt, ac);
        this.handleCorridor(c, 'runway');
        return;
      }
      if (this.step === 'takeoff') {
        if (!this.sLift) { this.sLift = nav.s; this.setPhase('upwind'); BG.ui.radioMini('Pilot HB-TDD', 'Abgehoben – Steigflug im Upwind.', 3); }
        if (ac.agl > 40 && this.stepT > 1) { this.cam.setMode('chase', 2.4, ac); this.setStep('flight'); }
      }
      const p = this.profile(nav.s);
      if (!this.flags.landing && nav.s > this.sThreshold - 60 && p.y < BG.GEAR_H + 12) p.y = BG.GEAR_H + 12;
      ac.targetAlt = p.y; ac.targetSpeed = p.spd; ac.targetRpm = p.rpm;
      ac.flaps = nav.seg >= 3 ? (nav.seg === 4 ? 1 : 0.5) : nav.seg === 0 ? 0.3 : 0;
      // Phasenanzeige
      const seg = nav.seg;
      if (!this.flags.landing) {
        const key = ['upwind', 'crosswind', 'downwind', 'base', 'final', 'final'][seg];
        if (st.phase !== key && (seg > 0 || st.phase !== 'upwind')) this.setPhase(key);
      }
      // Fragepunkte
      Object.keys(this.triggers).forEach((k) => {
        const t = this.triggers[k];
        if (!t.done && nav.s >= t.s && st.radio === 'idle' && S.state.answered === t.q) { t.done = true; this.ask(t.q); }
      });
      // Cockpit im Endanflug
      if (this.flags.q8done && !this.flags.finalCockpit && seg >= 4 && nav.trackAngle < U.rad(22)) {
        this.flags.finalCockpit = true; this.cam.setMode('cockpit', 2.0, ac);
      }
      // Korridor
      const corr = seg >= 4 ? cfg.flight.finalCorridor : cfg.flight.corridor;
      const c = nav.corridor(corr, dt, ac);
      this.handleCorridor(c, seg >= 4 ? 'final' : 'pattern');
      // Pistenschwelle
      if (this.flags.landing && !this.flags.thrChecked && nav.s >= this.sThreshold) {
        this.flags.thrChecked = true;
        if (Math.abs(nav.lat) > 42) this.fail({ kind: 'runway' });
      }
      if (nav.s > r.length - 5 && !this.flags.landing && !this.flags.failed) this.fail({ kind: 'nolanding' });
    },
    updateRollout(dt) {
      const ac = this.ac, nav = BG.nav;
      if (this.stepT < 0.2) return;
      if (ac.speed > 12 && Math.random() < dt * 14) this.emitWheelDust(ac, '#7fbf4f');
      if (!this.flags.rollCam && ac.speed < 17) { this.flags.rollCam = true; this.cam.setMode('chase', 2.2, ac); if (!this.flags.stopOnRunway) this.setPhase('taxiback'); }
      const want = nav.remaining < 2.5 ? 0 : 8 * U.clamp(nav.remaining / 25, 0.35, 1) * U.clamp(1 - Math.abs(nav.relAngle) * 0.5, 0.5, 1);
      ac.targetSpeed = want; ac.brakes = ac.speed > want + 0.8;
      if (nav.remaining < 2.5 && ac.speed < 0.3 && !this.flags.shutdown) {
        this.flags.shutdown = true;
        this.setStep(this.flags.stopOnRunway ? 'levelup' : 'shutdown');
      }
    },
    handleCorridor(c, where) {
      if (this.flags.failed) return;
      const msg = { taxi: 'Zurück auf den Rollweg – folgen Sie der gelben Linie!', runway: 'Pistenmitte halten!', final: 'Auf die Pistenachse ausrichten!', pattern: 'Zurück zur Platzrunde – folgen Sie dem Pfeil!' }[where];
      if (c === 'warn') {
        if (S.state.warning !== msg) { S.set({ warning: msg }); BG.ui.warning(msg); }
        this.warnT -= 1 / 60; if (this.warnT <= 0) { this.warnT = 2.2; BG.audio.play('warning', 0.3); BG.settings.vibrate(30); }
      } else if (c === 'ok') {
        if (S.state.warning) { S.set({ warning: null }); BG.ui.warning(null); }
      } else if (c === 'fail') {
        BG.ui.warning(null);
        this.fail({ kind: where === 'taxi' ? 'taxi' : where === 'runway' ? 'runway' : 'corridor' });
      }
    },
    emitWheelDust(ac, col) {
      if (this.cam.mode === 'chase' && ac.onGround) BG.scene.wheelDust(col);
    },
    updateEffects() { /* Platzhalter für künftige Umgebungsanimationen */ },

    /* ---------- Landung ---------- */
    onTouchdown() {
      if (this.level === 1 && BG.stats.current) this.unlock = BG.progress.evaluate(BG.stats.current.answers);
      BG.audio.play('touchdown', 0.9);
      this.cam.shake = 2.5;
      BG.settings.vibrate([40, 30, 40]);
      for (let i = 0; i < 16; i++) this.emitWheelDust(this.ac, i % 2 ? '#7fbf4f' : '#b8d98a');
      this.setStep('rollout');
    },

    /* ---------- Game Over ---------- */
    fail(info) {
      if (this.flags.failed) return;
      this.flags.failed = true;
      const ac = this.ac, run = this.runId;
      this.timerOn = false;
      BG.controls.setEnabled(false); S.set({ controlsEnabled: false, autopilot: false });
      BG.ui.warning(null);
      const phaseKey = S.state.phase;
      info.phase = cfg.phases[phaseKey] ? cfg.phases[phaseKey].label : '–';
      info.correct = S.state.answered;
      this.failInfo = info;
      BG.audio.play('warning', 0.6);
      const inAir = !ac.onGround;
      this.later(1.4, run, () => BG.ui.hideQuestion());
      info.inAir = inAir;
      if (inAir) {
        BG.audio.play('fail', 0.5);
        // Kamera wechselt in die Aussenansicht und beobachtet das Flugzeug
        this.cam.setMode('fixed', this.cam.mode === 'cockpit' ? 0.8 : 0.01);
        this.later(0.6, run, () => { ac.startCrash(); this.flags.crashed = true; });
        this.later(8, run, () => { if (!this.flags.overShown) this.showGameOver(); });
      } else {
        // Abbruch am Boden: Motor aus, Flugzeug hält an
        ac.targetSpeed = 0; ac.brakes = true;
        if (ac.engineOn) this.later(0.8, run, () => { ac.engineOn = false; BG.audio.play('engine_off', 0.6); });
        if (this.cam.mode === 'cockpit') this.later(1.0, run, () => this.cam.setMode('chase', 1.6, ac));
        BG.ui.radioMini('Tower LSZK', info.kind === 'wrong' || info.kind === 'timeout' ? 'Start abgebrochen. Motor abstellen.' : 'Halt! Rollvorgang abbrechen.', 3, 'tower');
        this.later(3.6, run, () => this.showGameOver());
      }
    },
    onCrashGround(p) {
      BG.scene.crashPuff(p);
      BG.audio.play('puff', 0.9);
      BG.settings.vibrate([80, 40, 120]);
      this.cam.shake = 1.5;
      const run = this.runId;
      this.later(2.6, run, () => this.showGameOver());
    },
    showGameOver() {
      if (this.flags.overShown) return;
      this.flags.overShown = true;
      BG.audio.silenceEngine();
      BG.stats.finishRun(false, this.failInfo.phase);
      S.set({ screen: 'gameover', radio: 'idle' });
      BG.ui.showGameOver(this.failInfo);
    },
    finishSuccess() {
      // nach «Zum Vorfeld rollen» ist Level 1 bereits gewertet
      const res = this.flags.noStatsOnFinish ? this.lastLevelResult : BG.stats.finishRun(true, cfg.phases.taxiback.label);
      BG.audio.play('success', 0.7);
      this.step = 'done';
      S.set({ screen: 'success' });
      BG.ui.showSuccess(res, S.state.runTime, this.level, this.level === 1 ? (this.unlock || BG.progress.evaluate([])) : null);
    },

    /* ---------- HUD / Navigation ---------- */
    isGroundPhase() { return GROUND_STEPS.includes(this.step) || (this.step === 'takeoff' && this.ac.onGround); },
    activeRoutePoints() { return BG.nav.route ? BG.nav.route.p.map((p) => [p.x, p.z]) : (this.step === 'menu' ? null : cfg.taxiRoute); },
    nextWaypoint() { return this.waypoint; },
    updateHud(dt) {
      const ac = this.ac, nav = BG.nav;
      let wp = null, text = '', sub = '';
      if (nav.route && (this.step === 'taxi')) {
        const end = nav.route.p[nav.route.p.length - 1];
        wp = { x: end.x, z: end.z };
        text = 'Rollhalt Piste 30'; sub = Math.round(nav.remaining) + ' m · gelbe Linie folgen';
      } else if (nav.route && (this.step === 'flight' || this.step === 'takeoff')) {
        const r = nav.route, seg = nav.seg;
        const cornerS = r.cum[Math.min(seg + 1, r.cum.length - 1)];
        const LV = this.lv();
        let target = { s: cornerS, name: LV.turnNames[seg] };
        Object.keys(this.triggers).forEach((k) => { const t = this.triggers[k]; if (!t.done && t.s > nav.s && t.s < target.s) target = { s: t.s, name: t.name }; });
        const pt = r.pointAt(target.s);
        wp = { x: pt.x, z: pt.z };
        text = target.name; sub = Math.max(0, Math.round(target.s - nav.s)) + ' m' + (target.name.indexOf('Kurve') >= 0 && seg < 4 ? ' · danach ' + LV.turn : '');
      } else if (this.step === 'rollout') { text = this.flags.stopOnRunway ? 'Ausrollen auf der Piste' : 'Rollen zum Vorfeld'; sub = 'automatisch'; }
      else if (this.step === 'backtrack') { text = 'Wenden am Pistenende'; sub = 'automatisch'; }
      this.waypoint = wp;
      const showArrow = !this.flags.failed && (this.step === 'taxi' || this.step === 'flight' || this.step === 'takeoff') && nav.route;
      BG.ui.setNav(showArrow ? { rel: nav.relAngle, text, sub } : null);
      BG.ui.setFlightData(ac.agl, ac.speed * 3.6, (cfg.runwayHeading - U.deg(ac.heading) + 720) % 360);
      BG.minimap.draw(ac);
    },

    /* ---------- Darstellung ---------- */
    render(dt) {
      const st = S.state;
      if (st.screen === 'menu' || st.screen === 'page' || st.screen === 'loading') return;
      BG.scene.render(this, dt);
    },
  };

  BG.game = G;
})();
