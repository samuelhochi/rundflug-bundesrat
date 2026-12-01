/* cockpit.js – dynamische Cockpitansicht der HB-TDD auf Basis der Cockpit-Illustration
 * Animiert: Steuerhorn (Yoke), Fluglageanzeige, Höhenmesser, Fahrtmesser, Kompass/Kurs, Navigationsbildschirm,
 * Motordrehzahl, Propeller und die Landschaft hinter der Frontscheibe (Neigung, Kurs, Annäherung).
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;
  const C = { sky: '#3e8fd8', earth: '#8a5a32', amber: '#f0b429', green: '#4caf50', red: '#d8302c', screen: '#0d1418' };

  let state = { gsY: null, view: null, prevView: null, viewK: 1, headAcc: 0, lastHead: null };

  function layout(W, H, gsTarget, dt) {
    if (state.gsY == null) state.gsY = gsTarget;
    state.gsY = U.approach(state.gsY, gsTarget, 5, dt);
    const s = U.clamp(Math.max(W * 1.04 / 480, state.gsY / 290), 0.6, W * 1.25 / 480);
    const M = BG.assets.meta.cockpit;
    const top = state.gsY - M.glare * s;
    const x0 = (W - 480 * s) / 2;
    return { s, top, x0, gs: state.gsY, X: (u) => x0 + u * s, Y: (v) => top + v * s };
  }

  function drawView(ctx, L, W, key, o, alpha) {
    const img = BG.assets.mirrored(key), raw = BG.assets.img[key]; if (!img) return;
    const vm = BG.assets.meta.views[key], s = L.s;
    const F = (480 * s) / U.rad(72);
    const px = L.X(240), py = L.Y(vm.horizon);
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.translate(px + o.shakeX, py + o.shakeY);
    ctx.rotate(-o.bank);
    ctx.translate(o.pan(key, F), o.pitch * F);
    ctx.scale(o.zoom(key), o.zoom(key));
    const t0 = (vm.row - vm.horizon) * s, th = raw.height * s, tw = raw.width * s;
    // Himmel
    const g = ctx.createLinearGradient(0, t0 - 700, 0, t0 + 2);
    g.addColorStop(0, vm.sky[0]); g.addColorStop(1, vm.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(-3000, t0 - 1600, 6000, 1602);
    // Landschaft (gespiegelt gekachelt)
    const period = tw * 2, start = -240 * s;
    for (let k = -3; k <= 3; k++) ctx.drawImage(img, start + k * period, t0, period, th);
    // Boden unterhalb
    ctx.drawImage(raw, 0, raw.height - 3, raw.width, 3, -3000, t0 + th - 1, 6000, 900);
    ctx.restore(); ctx.globalAlpha = 1;
  }

  /** Propeller aus Cockpitsicht: stehend → langsam drehende Blätter mit Bewegungsunschärfe → halbtransparente Propellerscheibe */
  function drawProp(ctx, L, rpm, ang) {
    const M = BG.assets.meta.cockpit;
    const hx = L.X(M.hub[0]), hy = L.Y(M.hub[1]), len = 250 * L.s;
    const blade = (a, alpha) => {
      ctx.save(); ctx.rotate(a); ctx.globalAlpha = alpha;
      const w0 = 9 * L.s, w1 = 17 * L.s;
      const g = ctx.createLinearGradient(-w1, 0, w1, 0); g.addColorStop(0, '#15171a'); g.addColorStop(0.55, '#33373d'); g.addColorStop(1, '#1d2024');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-w0, 0); ctx.bezierCurveTo(-w1, -len * 0.35, -w1 * 0.9, -len * 0.8, -w0 * 0.7, -len * 0.97);
      ctx.quadraticCurveTo(0, -len * 1.02, w0 * 0.8, -len * 0.97); ctx.bezierCurveTo(w1, -len * 0.78, w1 * 1.05, -len * 0.35, w0, 0); ctx.closePath(); ctx.fill();
      // rot-weisse Blattspitze
      ctx.fillStyle = '#d8302c'; ctx.fillRect(-w0 * 0.85, -len * 0.955, w0 * 1.7, len * 0.035);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-w0 * 0.85, -len * 0.92, w0 * 1.7, len * 0.025);
      ctx.restore();
    };
    ctx.save(); ctx.translate(hx, hy);
    if (rpm < 120) {
      // stehender bzw. eben anlaufender Propeller
      for (let b = 0; b < 2; b++) blade(ang + b * Math.PI, 1);
    } else if (rpm < 900) {
      // Anlassen: Blätter mit zunehmender Bewegungsunschärfe
      const k = U.clamp((rpm - 120) / 780, 0, 1), n = 2 + Math.round(k * 6), spread = 0.06 + k * 0.5;
      for (let b = 0; b < 2; b++) for (let i = 0; i < n; i++) blade(ang + b * Math.PI - (i / n) * spread, (1 - k * 0.75) * (i === 0 ? 1 : 0.55 * (1 - i / n)));
      if (k > 0.4) { ctx.globalAlpha = (k - 0.4) * 0.25; ctx.fillStyle = '#e8eef3'; ctx.beginPath(); ctx.arc(0, 0, len, 0, U.TAU); ctx.fill(); }
    } else {
      // laufender Motor: helle, halbtransparente Scheibe, schwache «stehende» Blattschatten (Stroboskop-Effekt) und Spitzenkreis
      const disc = ctx.createRadialGradient(0, 0, len * 0.1, 0, 0, len);
      disc.addColorStop(0, 'rgba(60,64,70,0.20)'); disc.addColorStop(0.7, 'rgba(90,96,104,0.12)'); disc.addColorStop(1, 'rgba(120,126,134,0.05)');
      ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(0, 0, len, 0, U.TAU); ctx.fill();
      const ghost = (ang * 0.011) % U.TAU, gA = U.clamp(0.22 - (rpm - 900) / 9000, 0.06, 0.22);
      for (let b = 0; b < 2; b++) blade(ghost + b * Math.PI, gA);
      ctx.globalAlpha = 0.35; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3 * L.s;
      ctx.beginPath(); ctx.arc(0, 0, len * 0.94, 0, U.TAU); ctx.stroke();
      ctx.globalAlpha = 0.18; ctx.strokeStyle = '#d8302c'; ctx.lineWidth = 4 * L.s;
      ctx.beginPath(); ctx.arc(0, 0, len * 0.975, 0, U.TAU); ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function rectOf(L, r) { return { x: L.X(r[0]), y: L.Y(r[1]), w: r[2] * L.s, h: r[3] * L.s }; }

  function drawPFD(ctx, r, ac, power, t) {
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.fillStyle = C.screen; ctx.fillRect(r.x, r.y, r.w, r.h);
    if (power === 'off') { ctx.restore(); return; }
    if (power === 'boot') {
      ctx.fillStyle = '#9fd3ff'; ctx.font = 'bold ' + Math.round(r.h * 0.16) + 'px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('HB-TDD', r.x + r.w / 2, r.y + r.h * 0.48);
      ctx.fillStyle = '#4fc3f7'; ctx.fillRect(r.x + r.w * 0.2, r.y + r.h * 0.64, r.w * 0.6 * ((t * 0.7) % 1), 3);
      ctx.restore(); return;
    }
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, ppx = r.h * 2.4;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-ac.bank);
    const py = ac.pitch * ppx;
    ctx.fillStyle = C.sky; ctx.fillRect(-r.w * 2, -r.h * 3 + py, r.w * 4, r.h * 3);
    ctx.fillStyle = C.earth; ctx.fillRect(-r.w * 2, py, r.w * 4, r.h * 3);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r.w * 2, py); ctx.lineTo(r.w * 2, py); ctx.stroke();
    for (let d = -20; d <= 20; d += 10) { if (!d) continue; const y = py - U.rad(d) * ppx; ctx.beginPath(); ctx.moveTo(-r.w * 0.1, y); ctx.lineTo(r.w * 0.1, y); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = C.amber; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - r.w * 0.2, cy); ctx.lineTo(cx - r.w * 0.07, cy); ctx.lineTo(cx, cy + 4); ctx.lineTo(cx + r.w * 0.07, cy); ctx.lineTo(cx + r.w * 0.2, cy); ctx.stroke();
    const kt = ac.speed * 1.944, ft = BG.config.fieldElevationFt + ac.agl * 3.281;
    const tape = (x, w, txt) => {
      ctx.fillStyle = 'rgba(10,16,22,0.6)'; ctx.fillRect(x, r.y + 2, w, r.h - 4);
      ctx.fillStyle = '#000'; ctx.fillRect(x - 1, cy - 7, w + 2, 14); ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; ctx.strokeRect(x - 1, cy - 7, w + 2, 14);
      ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.max(8, Math.round(r.h * 0.17)) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText(txt, x + w / 2, cy + 4);
    };
    tape(r.x + 2, r.w * 0.2, String(Math.round(kt)));
    tape(r.x + r.w * 0.76, r.w * 0.23, String(Math.round(ft / 10) * 10));
    const hdg = (BG.config.runwayHeading - U.deg(ac.heading) + 720) % 360;
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(cx - 14, r.y + r.h - 11, 28, 10);
    ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.max(7, Math.round(r.h * 0.14)) + 'px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(String(Math.round(hdg) || 360).padStart(3, '0'), cx, r.y + r.h - 3);
    ctx.restore();
  }

  function drawMFD(ctx, r, ac, power) {
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.fillStyle = C.screen; ctx.fillRect(r.x, r.y, r.w, r.h);
    if (power === 'on') { ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip(); ctx.fillStyle = '#a9d47a'; ctx.fillRect(r.x, r.y, r.w, r.h); BG.minimap.drawMap(ctx, r.x, r.y, r.w, r.h, ac, { trackUp: true, scale: r.w / 2600, labels: false }); ctx.restore(); }
    else if (power === 'boot') { ctx.fillStyle = '#9fd3ff'; ctx.font = 'bold ' + Math.round(r.h * 0.15) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText('LSZK NAV', r.x + r.w / 2, r.y + r.h * 0.55); }
    ctx.restore();
  }

  function gauge(ctx, g, kind, ac, power) {
    const x = g.x, y = g.y, r = g.r;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#121416'; ctx.beginPath(); ctx.arc(0, 0, r, 0, U.TAU); ctx.fill();
    if (kind === 'ai') {
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.93, 0, U.TAU); ctx.clip(); ctx.rotate(-ac.bank);
      const py = ac.pitch * r * 2.5;
      ctx.fillStyle = '#4aa3e8'; ctx.fillRect(-r, -r * 2 + py, r * 2, r * 2); ctx.fillStyle = '#a86a36'; ctx.fillRect(-r, py, r * 2, r * 2);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r, py); ctx.lineTo(r, py); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = C.amber; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.lineTo(-r * 0.15, 0); ctx.lineTo(0, r * 0.14); ctx.lineTo(r * 0.15, 0); ctx.lineTo(r * 0.5, 0); ctx.stroke();
    } else {
      let frac, arcs = null, label;
      if (kind === 'asi') { frac = U.clamp(ac.speed * 1.944 / 160, 0, 1); arcs = [[0.25, 0.53, '#fff'], [0.31, 0.8, C.green], [0.8, 0.95, C.amber]]; label = 'KT'; }
      else if (kind === 'alt') { frac = ((BG.config.fieldElevationFt + ac.agl * 3.281) % 1000) / 1000; label = 'ALT'; }
      else { frac = U.clamp(ac.rpm / 3000, 0, 1); arcs = [[0.6, 0.9, C.green], [0.9, 0.93, C.red]]; label = 'RPM'; }
      const a0 = kind === 'alt' ? -Math.PI / 2 : U.rad(135), span = kind === 'alt' ? U.TAU : U.rad(270);
      if (arcs) arcs.forEach(([s, e, c]) => { ctx.strokeStyle = c; ctx.lineWidth = r * 0.12; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, a0 + span * s, a0 + span * e); ctx.stroke(); });
      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1;
      for (let i = 0; i <= 10; i++) { const a = a0 + span * (i / 10); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); ctx.stroke(); }
      ctx.fillStyle = '#cfd3d6'; ctx.font = Math.max(6, Math.round(r * 0.28)) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText(label, 0, r * 0.55);
      const a = a0 + span * frac;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); ctx.stroke();
      ctx.fillStyle = '#888'; ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, U.TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.25, r * 0.6, 0, U.TAU); ctx.fill();
    if (power === 'off' && kind === 'ai') { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, U.TAU); ctx.fill(); }
    ctx.restore();
  }

  function drawYoke(ctx, L, key, rot) {
    const im = BG.assets.img[key]; if (!im) return;
    const m = BG.assets.meta.cockpit[key];
    const pvx = L.X(m.pivot[0]), pvy = L.Y(m.pivot[1]);
    ctx.save(); ctx.translate(pvx, pvy); ctx.rotate(rot);
    ctx.drawImage(im, (m.at[0] - m.pivot[0]) * L.s, (m.at[1] - m.pivot[1]) * L.s, im.width * L.s, im.height * L.s);
    ctx.restore();
  }

  /**
   * o: { ac, power, time, dt, gsTarget, view ('viewAir'|'viewRunway'|'viewFinal'), zoom, refHeading, target: [x,z]|null, shakeX, shakeY }
   */
  function draw(ctx, W, H, o) {
    const ac = o.ac, A = BG.assets;
    const frame = A.img.cockpit; if (!frame) return;
    const L = o.view ? layout(W, H, o.gsTarget, o.dt) : state.L || prepare(W, H, H * 0.5, 0);
    if (!o.view) {
      // 3D-Aussicht: Scheibe bleibt durchsichtig, nur der Propellerkreis wird darüber gelegt
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, L.gs + 30 * L.s); ctx.clip();
      drawProp(ctx, L, ac.rpm, ac.prop); ctx.restore();
      return drawFrame(ctx, W, H, o, L);
    }
    // Aussicht wechseln (Überblendung)
    if (state.view !== o.view) { state.prevView = state.view; state.view = o.view; state.viewK = state.prevView ? 0 : 1; }
    state.viewK = Math.min(1, state.viewK + o.dt / 1.3);
    // Kursänderung aufsummieren (Landschaft schwenkt beim Kurven)
    if (state.lastHead == null) state.lastHead = ac.heading;
    state.headAcc += U.wrap(ac.heading - state.lastHead); state.lastHead = ac.heading;
    const viewOpts = {
      bank: ac.bank, pitch: ac.pitch - U.rad(2), shakeX: o.shakeX || 0, shakeY: o.shakeY || 0,
      zoom: (key) => (key === state.view ? o.zoom : 1),
      pan: (key, F) => {
        const off = ((key === 'viewRunway' ? 300 : 240) - 240) * L.s;
        if (o.target) {
          const b = Math.atan2(o.target[1] - ac.z, o.target[0] - ac.x);
          return -U.wrap(b - ac.heading) * F - off;
        }
        return state.headAcc * F - off;
      },
    };
    // Aussicht
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, L.gs + 30 * L.s); ctx.clip();
    if (state.prevView && state.viewK < 1) drawView(ctx, L, W, state.prevView, viewOpts, 1);
    drawView(ctx, L, W, state.view, viewOpts, state.prevView ? U.smooth(state.viewK) : 1);
    drawProp(ctx, L, ac.rpm, ac.prop);
    ctx.restore();
    drawFrame(ctx, W, H, o, L);
  }

  function drawFrame(ctx, W, H, o, L) {
    const ac = o.ac, A = BG.assets, frame = A.img.cockpit;
    // Dachhimmel oberhalb des Bildes
    if (L.top > 0) ctx.drawImage(frame, 0, 0, frame.width, 8, L.x0, 0, frame.width * L.s, L.top + 1);
    ctx.drawImage(frame, L.x0, L.top, frame.width * L.s, frame.height * L.s);
    const bottom = L.top + frame.height * L.s;
    if (bottom < H) ctx.drawImage(frame, 0, frame.height - 6, frame.width, 6, L.x0, bottom - 1, frame.width * L.s, H - bottom + 2);
    // Instrumente
    const M = A.meta.cockpit;
    drawPFD(ctx, rectOf(L, M.pfd), ac, o.power, o.time);
    drawMFD(ctx, rectOf(L, M.mfd), ac, o.power);
    ['asi', 'ai', 'alt'].forEach((k, i) => { const g = M.gauges[i]; gauge(ctx, { x: L.X(g[0]), y: L.Y(g[1]), r: g[2] * L.s }, k, ac, o.power); });
    // Steuerhörner
    const rot = ac.yoke * U.rad(32);
    drawYoke(ctx, L, 'yokeL', rot); drawYoke(ctx, L, 'yokeR', rot);
  }

  /** Layout für die 3D-Kamera vorbereiten; horizonY = Bildschirmzeile des Horizonts im Geradeausflug */
  function prepare(W, H, gsTarget, dt) {
    const L = layout(W, H, gsTarget, dt);
    L.horizonY = L.Y(BG.assets.meta.cockpit.horizon || 250);
    state.L = L; return L;
  }

  function reset() { state = { gsY: null, view: null, prevView: null, viewK: 1, headAcc: 0, lastHead: null }; }

  BG.cockpit = { draw, reset, prepare };
})();
