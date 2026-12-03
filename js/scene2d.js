/* scene2d.js – Ersatzdarstellung (2D, bildbasiert), falls das Gerät kein WebGL anbietet. Ursprünglich scene.js – Darstellung aller Spielszenen mit den Cartoon-Illustrationen
 * Aussenansicht am Boden (Vorfeld/Rollweg), Aussenansicht im Flug (Landschaft der Platzrunde),
 * Cockpit, filmische Szenen (Tankstelle, Ausrollen, Vorfeld) und fliessende Überblendungen.
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;

  const S = {
    cv: null, ctx: null, W: 1, H: 1, dpr: 1, off: null, offCtx: null,
    t: 0, dist: 0, headAcc: 0, lastHead: null, top: 120, bottom: 700,
    strip_: null, prevStrip: null, stripK: 1, curCard: null, prevCard: null, cardK: 1,
    fx: null, plane: null, crash: null,

    init(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
      this.off = document.createElement('canvas'); this.offCtx = this.off.getContext('2d');
      this.fx = new BG.anim.Particles();
      this.resize();
      window.addEventListener('resize', () => this.resize());
    },
    resize() {
      const q = BG.settings.qualityLevel();
      const pr = { low: 1, medium: 1.5, high: 2 }[q] || 2;
      this.dpr = Math.min(window.devicePixelRatio || 1, pr);
      const vs = BG.U.viewSize(); this.W = vs.W; this.H = vs.H;
      [this.cv, this.off].forEach((c) => { c.width = Math.round(this.W * this.dpr); c.height = Math.round(this.H * this.dpr); });
      this.cv.style.width = this.W + 'px'; this.cv.style.height = this.H + 'px';
    },
    reset() {
      this.dist = 0; this.headAcc = 0; this.lastHead = null; this.strip_ = null; this.prevStrip = null; this.curCard = null; this.prevCard = null;
      this.crash = null; this.fx.clear(); BG.cockpit.reset();
    },

    /* ---------- Hilfsfunktionen ---------- */
    sky(ctx, y0, y1) {
      const c = BG.assets.meta.sky;
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, c[0]); g.addColorStop(0.55, c[1]); g.addColorStop(1, c[2]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, this.W, this.H);
    },
    /** Bild mit Motiv so platzieren, dass das Motiv im sichtbaren Bereich liegt; Ränder werden ergänzt */
    card(ctx, key, opt) {
      const im = BG.assets.img[key]; if (!im) return null;
      const m = (BG.assets.meta.cards[key] || {}).subject || [0, 0, im.width, im.height];
      const W = this.W;
      let s = Math.max(W / im.width, (W * (opt.fill || 1.0)) / m[2]) * (opt.zoom || 1);
      const cx = m[0] + m[2] / 2, cy = m[1] + m[3] / 2;
      const fx = opt.focus ? opt.focus[0] : cx, fy = opt.focus ? opt.focus[1] : cy;
      let x = W / 2 - fx * s + (opt.panX || 0);
      x = Math.min(0, Math.max(W - im.width * s, x));
      if (opt.targetY + (im.height - fy) * s < this.H) { s = (this.H - opt.targetY + 2) / (im.height - fy); x = W / 2 - fx * s + (opt.panX || 0); x = Math.min(0, Math.max(W - im.width * s, x)); }
      const y = opt.targetY - fy * s;
      // Himmel oben ergänzen, Boden unten strecken
      if (y > 0) { const c = BG.assets.meta.sky; const gr = ctx.createLinearGradient(0, 0, 0, y + 2); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); ctx.fillStyle = gr; ctx.fillRect(0, 0, this.W, y + 2); }
      ctx.drawImage(im, x, y, im.width * s, im.height * s);
      const b = y + im.height * s;
      if (b < this.H) ctx.drawImage(im, 0, im.height - 4, im.width, 4, x, b - 1, im.width * s, this.H - b + 2);
      return { x, y, s };
    },
    /** gespiegelte, horizontal laufende Landschaft */
    strip(ctx, key, y, scaleW, scroll, alpha) {
      const im = BG.assets.img[key], mir = BG.assets.mirrored(key); if (!im) return null;
      const s = Math.max((this.W * scaleW) / im.width, (this.H - y + 2) / im.height), period = im.width * 2 * s, h = im.height * s;
      let x0 = -((scroll % period) + period) % period;
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      const fade = Math.min(30, h * 0.12);
      for (let x = x0 - period; x < this.W; x += period) ctx.drawImage(mir, x, y, period, h);
      ctx.globalAlpha = 1;
      void fade;
      return { s, h, period, x0 };
    },

    /* ---------- Hauptdarstellung ---------- */
    render(g, dt) {
      const ctx = this.ctx, cam = g.cam, ac = g.ac;
      this.t += dt;
      cam.update(ac, dt);
      // Fahrt- und Kursintegration für Bewegung der Landschaft
      this.dist += ac.speed * dt;
      if (this.lastHead == null) this.lastHead = ac.heading;
      this.headAcc += U.wrap(ac.heading - this.lastHead); this.lastHead = ac.heading;
      const b = BG.ui.sceneBounds();
      this.top = U.approach(this.top, b.top, 4, dt); this.bottom = U.approach(this.bottom, b.bottom, 4, dt);
      this.fx.update(dt);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (cam.blendT < 1 && cam.prev) {
        this.drawMode(ctx, g, cam.prev, dt, true);
        const o = this.offCtx; o.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.drawMode(o, g, cam.mode, dt, false);
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = cam.k; ctx.drawImage(this.off, 0, 0); ctx.globalAlpha = 1;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      } else this.drawMode(ctx, g, cam.mode, dt, false);
      this.fx.draw(ctx, 'front');
    },
    drawMode(ctx, g, mode, dt, isPrev) {
      switch (mode) {
        case 'side': case 'boardDolly': return this.drawFuel(ctx, g, mode);
        case 'cockpit': return this.drawCockpit(ctx, g, dt, isPrev);
        case 'chase': return g.ac.onGround ? this.drawGround(ctx, g) : this.drawAir(ctx, g);
        case 'fixed': return this.drawAir(ctx, g);
        case 'orbit': default: return this.drawCards(ctx, g, ['start']);
      }
    },
    visY(f) { return this.top + (this.bottom - this.top) * f; },

    /* Tankstelle, Einsteigen, Kamerafahrt zur Kabine */
    drawFuel(ctx, g, mode) {
      const meta = BG.assets.meta.cards.fueling;
      let zoom = 1, focus = null;
      if (mode === 'boardDolly') { const k = U.easeInOut(Math.min(1, g.cam.modeT / 2.2)); zoom = 1 + k * 1.6; focus = [U.lerp(240, meta.door[0], k), U.lerp(341, meta.door[1], k)]; }
      const ty = this.visY(0.52);
      const p = this.card(ctx, 'fueling', { targetY: ty, zoom, focus, fill: 1.02 }); if (!p) return;
      // Pilot läuft zur Tür
      const P = g.pilot;
      if (P && P.visible) {
        const fx = U.lerp(meta.walkFrom[0], meta.walkTo[0], P.p), fy = U.lerp(meta.walkFrom[1], meta.walkTo[1], P.p);
        BG.anim.drawPilot(ctx, p.x + fx * p.s, p.y + fy * p.s, meta.pilotH * p.s * (1 - P.p * 0.12), P.phase, -1);
      }
    },

    /* Cockpit */
    drawCockpit(ctx, g, dt, isPrev) {
      const ac = g.ac;
      let view = 'viewAir', zoom = 1, target = null;
      const thr = [BG.config.field.runwayStart || 0, 0];
      if (g.flags.finalCockpit && !ac.onGround) {
        view = 'viewFinal';
        const d = Math.hypot(ac.x - thr[0], ac.z - thr[1]);
        zoom = U.clamp(1.9 - d / 1300, 0.72, 2.2); target = thr;
      } else if (ac.onGround) {
        view = 'viewRunway';
        if (['takeoff', 'q4', 'lineup', 'rollout'].includes(g.step)) {
          target = [700, 0];
          const along = U.clamp((ac.x - 40) / 600, 0, 1);
          zoom = 1 + along * 0.55 + (g.step === 'rollout' ? 0.3 : 0);
        }
      } else if (g.step === 'takeoff' || (g.step === 'flight' && ac.agl < 40)) {
        view = ac.agl < 12 ? 'viewRunway' : 'viewAir'; target = ac.agl < 12 ? [900, 0] : null; zoom = 1.25;
      }
      if (isPrev && view === 'viewAir' && g.cam.mode !== 'cockpit') { /* vorheriger Modus */ }
      const gsTarget = Math.min(this.H * 0.56, Math.max(this.H * 0.4, this.bottom + 26));
      ctx.fillStyle = '#1b1d20'; ctx.fillRect(0, 0, this.W, this.H);
      BG.cockpit.draw(ctx, this.W, this.H, { ac, power: g.power, time: this.t, dt: isPrev ? 0 : dt, gsTarget, view, zoom, target, shakeX: g.cam.shakeX, shakeY: g.cam.shakeY });
    },

    /* Aussenansicht am Boden: Vorfeld, Rollweg, Piste */
    drawGround(ctx, g) {
      const ac = g.ac, W = this.W;
      if (g.step === 'rollout' || g.step === 'shutdown' || g.step === 'done') {
        const slow = g.step !== 'rollout' || ac.speed < 9;
        return this.drawCards(ctx, g, [slow ? (g.step === 'rollout' || ac.engineOn || ac.rpm > 300 ? 'cardTaxi' : 'start') : 'cardRoll']);
      }
      const planeW = Math.min(W * 0.94, (this.bottom - this.top) * 1.5);
      const im = BG.assets.img.planePark; const planeH = planeW * (im ? im.height / im.width : 0.44);
      const cy = this.visY(0.5);
      const wheelsY = cy + planeH * 0.48;
      // Hintergrund: Flugfeldgebäude (läuft beim Rollen und Kurven mit)
      const bgIm = BG.assets.img.apronBg, gIm = BG.assets.img.apronGround;
      const sc = (W * 1.3) / bgIm.width;
      const horizon = wheelsY - planeH * 0.42;
      const scroll = this.dist * 1.6 + this.headAcc * W * 0.9;
      this.sky(ctx, 0, horizon);
      this.strip(ctx, 'apronBg', horizon - bgIm.height * sc, 1.3, scroll * 0.35);
      const tg = ctx.createLinearGradient(0, horizon, 0, wheelsY + 40);
      tg.addColorStop(0, '#a49b90'); tg.addColorStop(1, '#8f877d');
      ctx.fillStyle = tg; ctx.fillRect(0, horizon - 1, W, wheelsY + 40 - horizon);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, wheelsY + 30); ctx.lineTo(W, wheelsY + 30); ctx.stroke();
      this.strip(ctx, 'apronGround', wheelsY + 38, 1.3, scroll * 1.3);
      void gIm;
      // gelbe Rollweg-Linie (zeigt Ablage und kommende Kurve)
      const nav = BG.nav;
      const px = W * 0.5;
      const showLine = nav.route && nav.kind === 'taxi';
      const lat = showLine ? U.clamp(nav.lat, -30, 30) : 0, rel = showLine ? U.clamp(nav.relAngle, -1.2, 1.2) : 0;
      const ly = wheelsY - 4 - lat * 2.2;
      ctx.strokeStyle = '#f2c12e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-10, ly);
      for (let x = 0; x <= W + 10; x += 12) {
        const ahead = Math.max(0, x - px);
        ctx.lineTo(x, ly + rel * ahead * ahead * 0.006 + rel * ahead * 0.25);
      }
      ctx.stroke();
      // Flugzeug
      const shake = ac.speed > 0.5 ? Math.sin(this.t * 31) * 0.6 : 0;
      const o = { x: px + g.cam.shakeX, y: wheelsY - planeH / 2 + shake + g.cam.shakeY, width: planeW, rot: 0, pose: 'park', rpm: ac.rpm, prop: ac.prop, time: this.t, squash: 1 - Math.abs(ac.yoke) * 0.03 };
      ctx.fillStyle = 'rgba(40,46,40,0.28)'; ctx.beginPath(); ctx.ellipse(px, wheelsY + 2, planeW * 0.42, planeH * 0.06, 0, 0, U.TAU); ctx.fill();
      BG.aircraftModel.draw(ctx, o);
      this.plane = o;
      if (ac.speed > 2 && Math.random() < 0.25) this.fx.dust(px - planeW * 0.1, wheelsY, '#cfc6b3', 1);
    },

    /* Szenen-Karten (Flugzeug ist Teil der Illustration) */
    drawCards(ctx, g, keys) {
      const key = keys[0];
      if (this.curCard !== key) { this.prevCard = this.curCard; this.curCard = key; this.cardK = this.prevCard ? 0 : 1; }
      this.cardK = Math.min(1, this.cardK + 1 / 70);
      const ty = this.visY(0.5);
      const kb = Math.sin(this.t * 0.15) * 0.03;
      if (this.prevCard && this.cardK < 1) this.card_(ctx, this.prevCard, ty, kb, 1);
      this.card_(ctx, this.curCard, ty, kb, this.prevCard ? U.smooth(this.cardK) : 1);
      if (key === 'cardRoll' && g.ac.speed > 6 && Math.random() < 0.5) this.fx.dust(this.W * 0.35, ty + 60, '#d9c8a0', 1);
    },
    card_(ctx, key, ty, kb, a) {
      ctx.globalAlpha = a;
      this.card(ctx, key, { targetY: ty, zoom: 1.04 + kb, fill: 1.0, panX: Math.sin(this.t * 0.11) * 10 });
      ctx.globalAlpha = 1;
    },

    /* Aussenansicht im Flug */
    stripFor(g) {
      const seg = BG.nav.route && BG.nav.kind === 'pattern' ? BG.nav.seg : 0;
      return ['landUp', 'landCross', 'landAirfield', 'landBase', 'landUp', 'landUp'][seg] || 'landUp';
    },
    drawAir(ctx, g) {
      const ac = g.ac, W = this.W, H = this.H;
      const key = this.stripFor(g);
      if (this.strip_ !== key) { this.prevStrip = this.strip_; this.strip_ = key; this.stripK = this.prevStrip ? 0 : 1; }
      this.stripK = Math.min(1, this.stripK + 1 / 90);
      const planeW = Math.min(W * 0.9, (this.bottom - this.top) * 1.45);
      let py = this.visY(0.36);
      const landY = py + planeW * 0.2;
      // Absturz: Flugzeug sinkt hinter die Landschaft
      let crashK = 0;
      if (ac.mode === 'crash') {
        if (!this.crash) this.crash = { agl0: Math.max(ac.agl, 20) };
        crashK = U.clamp(1 - ac.agl / this.crash.agl0, 0, 1);
      }
      this.sky(ctx, 0, landY + 40);
      // Wolken
      const scrollBase = this.dist * 0.55 + this.headAcc * W * 1.1;
      const clouds = [['cloud1', 0.05, 0.12, 1.0], ['cloud2', 0.55, 0.05, 0.8], ['cloud3', 0.85, 0.22, 0.9], ['cloud1', 1.35, 0.3, 0.7], ['cloud2', 1.7, 0.16, 1.1]];
      const period = W * 2.2;
      clouds.forEach(([k, fx, fy, sz], i) => {
        const im = BG.assets.img[k]; if (!im) return;
        const w = W * 0.42 * sz, h = w * im.height / im.width;
        let x = (fx * W - scrollBase * (0.25 + i * 0.04)) % period; if (x < -w) x += period;
        ctx.drawImage(im, x - w / 2, this.top - 30 + (landY - this.top) * fy, w, h);
      });
      // Landschaft
      const sc = key === 'landAirfield' ? 1.7 : 1.35;
      let scroll = this.dist * 0.9 + this.headAcc * W * 1.1;
      if (key === 'landAirfield') {
        // Flugfeld zieht während des Downwind seitlich vorbei
        const t = U.clamp((1650 - ac.x) / 3500, 0, 1);
        scroll = (t - 0.3) * W * 1.1 + this.headAcc * W * 0.3;
      }
      const drawLand = (k, a) => this.strip(ctx, k, landY, k === 'landAirfield' ? 1.7 : 1.35, k === 'landAirfield' ? scroll : this.dist * 0.9 + this.headAcc * W * 1.1, a);
      if (this.prevStrip && this.stripK < 1) drawLand(this.prevStrip, 1);
      const st = drawLand(key, this.prevStrip ? U.smooth(this.stripK) : 1);
      void sc;
      // Flugzeug
      const pose = ac.mode === 'crash' ? 'fly' : ac.vs > 1.8 ? 'climb' : 'fly';
      const bankK = U.clamp((Math.abs(ac.bank) - U.rad(8)) / U.rad(14), 0, 1);
      py += Math.sin(this.t * 1.3) * 3 + crashK * (st ? st.h * 0.55 + (landY - py) : 200);
      const o = {
        x: W * 0.5 + g.cam.shakeX, y: py, width: planeW * (1 - crashK * 0.45), pose,
        blend: null, squash: 1 - bankK * 0.12,
        rot: -ac.pitch * 0.8 + ac.bank * 0.35 + crashK * 0.6, rpm: ac.rpm, prop: ac.prop, time: this.t,
      };
      if (ac.visible) BG.aircraftModel.draw(ctx, o);
      this.plane = o;
      // Vordergrund vor dem abstürzenden Flugzeug
      if (crashK > 0 && st) {
        const fgY = landY + st.h * 0.42;
        ctx.save(); ctx.beginPath(); ctx.rect(0, fgY, W, H); ctx.clip();
        drawLand(key, 1); ctx.restore();
        this.crashFg = fgY;
      }
    },
    /** Puff-Wolke beim Verschwinden hinter der Landschaft */
    crashPuff() {
      const o = this.plane; const y = this.crashFg || (o ? o.y : this.H * 0.6);
      this.fx.puff(o ? o.x : this.W / 2, y, 1.3);
    },
    wheelDust(col) {
      const o = this.plane; if (!o) return;
      this.fx.dust(o.x - o.width * 0.05, o.y + o.width * 0.2, col, 1);
    },
    exhaust() { const o = this.plane; this.fx.exhaust(o ? o.x + o.width * 0.35 : this.W * 0.8, o ? o.y + o.width * 0.05 : this.H * 0.5); },
  };
  BG.scene2d = S;
})();
