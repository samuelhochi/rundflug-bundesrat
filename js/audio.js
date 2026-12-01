/* audio.js – Motor-Synthese (phasenabhängig, ohne Neustart), Soundeffekte (WAV aus assets/audio mit Synthese-Fallback),
 * Funkrauschen und Sprachausgabe (Web Speech API) mit unterschiedlichen Stimmen für Tower und Pilot.
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;
  const FILES = ['radio_squelch', 'radio_click', 'radio_static', 'warning', 'tick', 'success', 'correct', 'wrong', 'touchdown', 'door', 'fuel', 'starter', 'engine_off', 'fail', 'puff'];

  const A = {
    ctx: null, master: null, buffers: {}, ready: false, unlocked: false,
    engine: null, roll: null, staticSrc: null, staticGain: null,
    voices: [], speaking: false, queue: Promise.resolve(), speechOK: 'speechSynthesis' in window,

    init() {
      if (this.speechOK) {
        const load = () => { this.voices = window.speechSynthesis.getVoices() || []; };
        load();
        try { window.speechSynthesis.onvoiceschanged = load; } catch (e) { /* ignore */ }
      }
      BG.settings.onChange((k) => { if (k === 'volume' && this.master) this.master.gain.value = BG.settings.get('volume'); });
    },
    /** muss in einer Benutzeraktion aufgerufen werden (iOS) */
    unlock() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          this.ctx = new AC();
          this.master = this.ctx.createGain(); this.master.gain.value = BG.settings.get('volume');
          this.master.connect(this.ctx.destination);
          this.noiseBuf = this.makeNoise(2);
          this.loadAll();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        // kurzer stiller Ton für iOS
        const b = this.ctx.createBuffer(1, 1, 22050); const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.master); s.start(0);
      } catch (e) { console.warn('Audio nicht verfügbar', e); }
      if (this.speechOK && !this.unlocked) {
        try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } catch (e) { /* ignore */ }
      }
      this.unlocked = true;
    },
    makeNoise(sec) {
      const n = Math.floor(this.ctx.sampleRate * sec); const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate); const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b;
    },
    loadAll() {
      FILES.forEach((name) => {
        fetch('assets/audio/' + name + '.wav').then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then((ab) => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)))
          .then((buf) => { this.buffers[name] = buf; })
          .catch(() => { /* Fallback: Synthese */ });
      });
    },
    /** Soundeffekt abspielen */
    play(name, vol) {
      if (!this.ctx || !BG.settings.get('sfx')) return null;
      if (name.indexOf('radio') === 0 && !BG.settings.get('radioVoice') && name !== 'radio_static') { /* Funkgeräusche gehören zum Funk */ }
      const now = this.ctx.currentTime; const g = this.ctx.createGain(); g.gain.value = vol == null ? 0.8 : vol; g.connect(this.master);
      const buf = this.buffers[name];
      if (buf) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.connect(g); s.start(now); return s; }
      return this.synth(name, g, now);
    },
    synth(name, out, t) {
      const c = this.ctx;
      const tone = (f, d, type, v, f2) => { const o = c.createOscillator(); const g = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.linearRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v || 0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02); return o; };
      const noise = (d, f, v) => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f || 1500; const g = c.createGain(); g.gain.setValueAtTime(v || 0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(bp); bp.connect(g); g.connect(out); s.start(t); s.stop(t + d); return s; };
      switch (name) {
        case 'radio_squelch': return noise(0.25, 1800, 0.25);
        case 'radio_click': return noise(0.08, 2000, 0.25);
        case 'warning': tone(880, 0.2, 'square', 0.15); return tone(660, 0.25, 'square', 0.15);
        case 'tick': return tone(1200, 0.07, 'sine', 0.2);
        case 'success': [523, 659, 784, 1046].forEach((f, i) => { const o = c.createOscillator(); const g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + i * 0.13); g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.13 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.13 + 0.9); o.connect(g); g.connect(out); o.start(t + i * 0.13); o.stop(t + i * 0.13 + 1); }); return null;
        case 'correct': return tone(880, 0.3, 'sine', 0.25, 1320);
        case 'wrong': return tone(220, 0.45, 'square', 0.12, 110);
        case 'touchdown': noise(0.4, 600, 0.3); return tone(70, 0.4, 'sine', 0.5, 40);
        case 'door': return tone(120, 0.25, 'sine', 0.5, 60);
        case 'fuel': return noise(2, 500, 0.15);
        case 'starter': return noise(1.4, 700, 0.25);
        case 'engine_off': return tone(55, 0.5, 'sine', 0.4, 30);
        case 'fail': return tone(900, 1.3, 'sine', 0.25, 300);
        case 'puff': return noise(1.1, 400, 0.5);
        default: return null;
      }
    },
    /** kontinuierlicher Motor- und Rollklang */
    startEngineSynth() {
      if (!this.ctx || this.engine) return;
      const c = this.ctx;
      const e = {};
      e.out = c.createGain(); e.out.gain.value = 0; e.out.connect(this.master);
      e.lp = c.createBiquadFilter(); e.lp.type = 'lowpass'; e.lp.frequency.value = 400; e.lp.Q.value = 1.2; e.lp.connect(e.out);
      e.o1 = c.createOscillator(); e.o1.type = 'sawtooth'; e.o2 = c.createOscillator(); e.o2.type = 'square';
      e.g1 = c.createGain(); e.g1.gain.value = 0.5; e.g2 = c.createGain(); e.g2.gain.value = 0.35;
      e.o1.connect(e.g1); e.g1.connect(e.lp); e.o2.connect(e.g2); e.g2.connect(e.lp);
      // Puls-Modulation (Zylinder-Charakter)
      e.lfo = c.createOscillator(); e.lfo.type = 'sine'; e.lfoG = c.createGain(); e.lfoG.gain.value = 0.15; e.lfo.connect(e.lfoG); e.lfoG.connect(e.out.gain);
      // Flugklang: Propeller-Brummen (Blattfrequenz) und Auspuff-Obertöne, kein Windrauschen
      e.o3 = c.createOscillator(); e.o3.type = 'triangle'; e.g3 = c.createGain(); e.g3.gain.value = 0;
      e.o3.connect(e.g3); e.g3.connect(e.lp);
      e.o4 = c.createOscillator(); e.o4.type = 'sawtooth';
      e.hp = c.createBiquadFilter(); e.hp.type = 'bandpass'; e.hp.frequency.value = 600; e.hp.Q.value = 1.4;
      e.g4 = c.createGain(); e.g4.gain.value = 0; e.o4.connect(e.hp); e.hp.connect(e.g4); e.g4.connect(this.master);
      // langsames Schwanken der Drehzahl (lebendiger Reiseflugklang)
      e.wob = c.createOscillator(); e.wob.type = 'sine'; e.wob.frequency.value = 0.35; e.wobG = c.createGain(); e.wobG.gain.value = 0;
      e.wob.connect(e.wobG); e.wobG.connect(e.o1.frequency); e.wobG.connect(e.o3.frequency);
      e.ng = { gain: c.createGain().gain }; // Platzhalter (früheres Windrauschen)
      // Rollgeräusch
      e.r = c.createBufferSource(); e.r.buffer = this.noiseBuf; e.r.loop = true;
      e.rl = c.createBiquadFilter(); e.rl.type = 'lowpass'; e.rl.frequency.value = 350;
      e.rg = c.createGain(); e.rg.gain.value = 0; e.r.connect(e.rl); e.rl.connect(e.rg); e.rg.connect(this.master);
      [e.o1, e.o2, e.o3, e.o4, e.wob, e.lfo, e.r].forEach((o) => o.start());
      this.engine = e;
    },
    updateEngine(ac) {
      if (!this.ctx) return;
      if (!this.engine) this.startEngineSynth();
      const e = this.engine, t = this.ctx.currentTime;
      const on = BG.settings.get('engineSound');
      const rpm = ac.rpm;
      const f = Math.max(8, (rpm / 60) * 2);
      e.o1.frequency.setTargetAtTime(f, t, 0.08); e.o2.frequency.setTargetAtTime(f / 2, t, 0.08);
      e.lfo.frequency.setTargetAtTime(f / 4, t, 0.1);
      e.lp.frequency.setTargetAtTime(220 + rpm * 0.32, t, 0.1);
      const lvl = rpm < 30 ? 0 : 0.06 + U.clamp(rpm / 2700, 0, 1) * 0.14;
      e.out.gain.setTargetAtTime(on ? lvl : 0, t, 0.12);
      e.lfoG.gain.setTargetAtTime(on && rpm > 30 ? lvl * 0.5 : 0, t, 0.12);
      // im Flug: volleres, gleichmässiges Dröhnen mit Propeller-Brummen
      const air = !ac.onGround && rpm > 1500 ? 1 : 0, k = U.clamp((rpm - 900) / 1800, 0, 1);
      e.o3.frequency.setTargetAtTime(f * 2, t, 0.08); e.o4.frequency.setTargetAtTime(f * 3, t, 0.08);
      e.hp.frequency.setTargetAtTime(380 + rpm * 0.18, t, 0.2);
      e.g3.gain.setTargetAtTime(on ? 0.12 * k + 0.1 * air : 0, t, 0.3);
      e.g4.gain.setTargetAtTime(on ? (0.012 * k + 0.014 * air) : 0, t, 0.3);
      e.wobG.gain.setTargetAtTime(on && rpm > 900 ? f * (0.006 + 0.008 * air) : 0, t, 0.5);
      if (air) e.lp.frequency.setTargetAtTime(320 + rpm * 0.36, t, 0.3);
      e.rg.gain.setTargetAtTime(BG.settings.get('sfx') && ac.onGround ? U.clamp(ac.speed / 25, 0, 1) * 0.22 : 0, t, 0.1);
    },
    silenceEngine() {
      if (!this.engine) return; const t = this.ctx.currentTime;
      [this.engine.out.gain, this.engine.g3.gain, this.engine.g4.gain, this.engine.rg.gain, this.engine.lfoG.gain].forEach((g) => g.setTargetAtTime(0, t, 0.05));
    },
    staticOn(on) {
      if (!this.ctx || !this.buffers.radio_static && !this.noiseBuf) return;
      const t = this.ctx.currentTime;
      if (!this.staticSrc) {
        this.staticGain = this.ctx.createGain(); this.staticGain.gain.value = 0; this.staticGain.connect(this.master);
        const s = this.ctx.createBufferSource(); s.buffer = this.buffers.radio_static || this.noiseBuf; s.loop = true;
        const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2000; bp.Q.value = 0.6;
        s.connect(bp); bp.connect(this.staticGain); s.start(); this.staticSrc = s;
      }
      this.staticGain.gain.setTargetAtTime(on && BG.settings.get('radioVoice') ? 0.084 : 0, t, 0.05); // Funkrauschen (−30 %)
    },
    /** Stimme wählen: Tower weiblich, Pilot männlich (bekannte Stimmnamen auf iOS, macOS, Windows, Android) */
    pickVoice(who, langRe) {
      try { const v = window.speechSynthesis.getVoices(); if (v && v.length) this.voices = v; } catch (e) { /* ignore */ }
      const list = this.voices.filter((v) => langRe.test(v.lang));
      if (!list.length) return { voice: null, male: false };
      const MALE = ['markus', 'yannick', 'martin', 'stefan', 'conrad', 'killian', 'florian', 'jonas', 'ralf', 'bernd', 'klaus', 'hans',
        'daniel', 'alex', 'aaron', 'arthur', 'oliver', 'tom', 'fred', 'gordon', 'rishi', 'david', 'mark', 'george', 'guy', 'ryan', 'christopher', 'eric', 'brian',
        'reed', 'eddy', 'rocko', 'grandpa', 'male', 'männlich'];
      const FEMALE = ['anna', 'helena', 'petra', 'katja', 'hedda', 'vicki', 'marlene', 'amala', 'seraina', 'leni', 'ingrid', 'louisa', 'google deutsch',
        'samantha', 'karen', 'moira', 'tessa', 'kate', 'serena', 'martha', 'catherine', 'zira', 'hazel', 'susan', 'libby', 'sonia', 'jenny', 'aria', 'google us english', 'google uk english female',
        'sandy', 'shelley', 'grandma', 'female', 'weiblich'];
      const rank = (names, v) => { const n = v.name.toLowerCase(); const i = names.findIndex((k) => n.indexOf(k) >= 0); return i < 0 ? 999 : i; };
      const pref = (v) => (/CH/i.test(v.lang) ? 0 : 1) + (v.localService ? 0 : 0.5);
      if (who === 'tower') {
        const f = list.filter((v) => rank(FEMALE, v) < 999).sort((x, y) => rank(FEMALE, x) - rank(FEMALE, y) || pref(x) - pref(y));
        return { voice: f[0] || list.find((v) => rank(MALE, v) === 999) || list[0], male: false };
      }
      const m = list.filter((v) => rank(MALE, v) < 999 && rank(FEMALE, v) === 999).sort((x, y) => rank(MALE, x) - rank(MALE, y) || pref(x) - pref(y));
      if (m.length) return { voice: m[0], male: true };
      return { voice: list[0], male: false };
    },
    /** Text in deutsche und englische Abschnitte zerlegen (Platzrunden-Begriffe und Pistenbezeichnung englisch) */
    segments(text) {
      const t = text.replace(/Piste\s*30\b/g, 'Piste [three zero]').replace(/Piste\s*12\b/g, 'Piste [one two]')
        .replace(/\b(Upwind|Crosswind|Downwind|Base|Final)\b/gi, (m) => '[' + m.toLowerCase() + ']');
      const out = []; const re = /\[([^\]]+)\]/g; let last = 0, m;
      while ((m = re.exec(t))) { if (m.index > last) out.push({ en: false, s: t.slice(last, m.index) }); out.push({ en: true, s: m[1] }); last = re.lastIndex; }
      if (last < t.length) out.push({ en: false, s: t.slice(last) });
      return out;
    },
    /** ein Funkspruch – Promise wird erfüllt, wenn er beendet ist */
    speak(text, who) {
      const est = 1.2 + text.length * 0.068;
      return new Promise((resolve) => {
        let done = false;
        const finish = () => { if (done) return; done = true; this.staticOn(false); this.play('radio_click', 0.6); this.speaking = false; resolve(); };
        this.play('radio_squelch', 0.385); // Rauschstoss beim Senden (−30 %)
        this.staticOn(true);
        this.speaking = true;
        if (!this.speechOK || !BG.settings.get('radioVoice')) { setTimeout(finish, Math.min(est * 1000 * 0.55, 6000)); return; }
        try {
          const de = this.pickVoice(who, /^de/i);
          // englische Fachbegriffe liest die deutsche Stimme in angepasster Lautschrift (keine englische Stimme)
          const DE_EN = { 'three zero': 'Srie Siero', 'one two': 'Wann Tu', upwind: 'Apwind', crosswind: 'Krosswind', downwind: 'Daunwind', base: 'Beis', final: 'Fainel' };
          const spoken = this.segments(text).map((sg) => (sg.en ? (DE_EN[sg.s] || sg.s) : sg.s)).join('');
          const u = new SpeechSynthesisUtterance(spoken);
          if (de.voice) { u.voice = de.voice; u.lang = de.voice.lang; } else u.lang = 'de-CH';
          // Tower: weibliche Stimme wie bisher; Pilot: männliche Stimme (ohne männliche Stimme deutlich tiefer gestimmt)
          u.pitch = who === 'tower' ? 1.05 : de.male ? 0.9 : 0.35;
          u.rate = who === 'tower' ? 1.02 : 1.0;
          u.volume = U.clamp(BG.settings.get('volume') * 1.1, 0, 1);
          u.onerror = finish;
          const utts = [u];
          if (!utts.length) { setTimeout(finish, 300); return; }
          utts[utts.length - 1].onend = finish;
          setTimeout(() => { window.speechSynthesis.cancel(); utts.forEach((u) => window.speechSynthesis.speak(u)); }, 260);
          setTimeout(finish, (est * 1.8 + 2.5) * 1000); // Sicherheitsnetz (Safari)
        } catch (e) { setTimeout(finish, est * 1000); }
      });
    },
    stopSpeech() { if (this.speechOK) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } } this.staticOn(false); },
  };
  BG.audio = A;
})();
