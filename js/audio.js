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
      // Propeller- und Windrauschen
      e.n = c.createBufferSource(); e.n.buffer = this.noiseBuf; e.n.loop = true;
      e.bp = c.createBiquadFilter(); e.bp.type = 'bandpass'; e.bp.frequency.value = 800; e.bp.Q.value = 0.7;
      e.ng = c.createGain(); e.ng.gain.value = 0; e.n.connect(e.bp); e.bp.connect(e.ng); e.ng.connect(this.master);
      // Rollgeräusch
      e.r = c.createBufferSource(); e.r.buffer = this.noiseBuf; e.r.loop = true;
      e.rl = c.createBiquadFilter(); e.rl.type = 'lowpass'; e.rl.frequency.value = 350;
      e.rg = c.createGain(); e.rg.gain.value = 0; e.r.connect(e.rl); e.rl.connect(e.rg); e.rg.connect(this.master);
      [e.o1, e.o2, e.lfo, e.n, e.r].forEach((o) => o.start());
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
      e.bp.frequency.setTargetAtTime(500 + rpm * 0.35 + ac.speed * 8, t, 0.2);
      e.ng.gain.setTargetAtTime(on ? U.clamp(rpm / 2700, 0, 1) * 0.06 + (ac.onGround ? 0 : ac.speed / 40 * 0.05) : 0, t, 0.2);
      e.rg.gain.setTargetAtTime(BG.settings.get('sfx') && ac.onGround ? U.clamp(ac.speed / 25, 0, 1) * 0.22 : 0, t, 0.1);
    },
    silenceEngine() {
      if (!this.engine) return; const t = this.ctx.currentTime;
      [this.engine.out.gain, this.engine.ng.gain, this.engine.rg.gain, this.engine.lfoG.gain].forEach((g) => g.setTargetAtTime(0, t, 0.05));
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
      this.staticGain.gain.setTargetAtTime(on && BG.settings.get('radioVoice') ? 0.12 : 0, t, 0.05);
    },
    pickVoice(who) {
      const de = this.voices.filter((v) => /^de/i.test(v.lang));
      if (!de.length) return null;
      const ch = de.filter((v) => /CH/i.test(v.lang));
      const pool = ch.length ? ch.concat(de.filter((v) => !/CH/i.test(v.lang))) : de;
      if (who === 'tower') return pool[0];
      return pool.length > 1 ? pool[1] : pool[0];
    },
    /** ein Funkspruch – Promise wird erfüllt, wenn er beendet ist */
    speak(text, who) {
      const est = 1.2 + text.length * 0.068;
      return new Promise((resolve) => {
        let done = false;
        const finish = () => { if (done) return; done = true; this.staticOn(false); this.play('radio_click', 0.6); this.speaking = false; resolve(); };
        this.play('radio_squelch', 0.55);
        this.staticOn(true);
        this.speaking = true;
        if (!this.speechOK || !BG.settings.get('radioVoice')) { setTimeout(finish, Math.min(est * 1000 * 0.55, 6000)); return; }
        try {
          const u = new SpeechSynthesisUtterance(text);
          u.lang = 'de-CH';
          const v = this.pickVoice(who); if (v) { u.voice = v; u.lang = v.lang; }
          u.pitch = who === 'tower' ? 0.82 : 1.18;
          u.rate = who === 'tower' ? 1.04 : 1.1;
          u.volume = U.clamp(BG.settings.get('volume') * 1.1, 0, 1);
          u.onend = finish; u.onerror = finish;
          setTimeout(() => { window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); }, 260);
          setTimeout(finish, (est * 1.7 + 2) * 1000); // Sicherheitsnetz (Safari)
        } catch (e) { setTimeout(finish, est * 1000); }
      });
    },
    stopSpeech() { if (this.speechOK) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } } this.staticOn(false); },
  };
  BG.audio = A;
})();
