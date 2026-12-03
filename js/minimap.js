/* minimap.js – Übersichtskarte der Platzrunde (HUD) und Navigationsbildschirm (Cockpit) */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;

  function drawMap(ctx, x, y, w, h, ac, opts) {
    opts = opts || {};
    const nav = BG.nav, game = BG.game;
    const cx = x + w / 2, cy = y + h / 2;
    let toMap;
    if (opts.trackUp) {
      const k = opts.scale || w / 2400, ch = Math.cos(ac.heading), sh = Math.sin(ac.heading);
      const oy = cy + h * 0.22;
      toMap = (X, Z) => { const dx = X - ac.x, dz = Z - ac.z; const f = dx * ch + dz * sh, r = dx * sh - dz * ch; return [cx + r * k, oy - f * k]; };
    } else if (opts.follow) {
      const k = opts.scale;
      toMap = (X, Z) => [cx - (Z - ac.z) * k, cy - (X - ac.x) * k];
    } else {
      // feste Ansicht der Platzrunde, Piste 30 zeigt nach oben
      const k = Math.min(w / 1700, h / 4100);
      const mx = -100, mz = -625;
      toMap = (X, Z) => [cx - (Z - mz) * k, cy - (X - mx) * k];
    }
    const poly = (pts, close) => { ctx.beginPath(); pts.forEach((p, i) => { const m = toMap(p[0], p[1]); i ? ctx.lineTo(m[0], m[1]) : ctx.moveTo(m[0], m[1]); }); if (close) ctx.closePath(); };
    // vorgezeichnete, detaillierte Kartenbilder (Landschaft und Flugfeld) affin auf die Karte legen
    const layer = (L) => {
      const o = toMap(L.x0, L.z0), ex = toMap(L.x0 + L.mpp, L.z0), ez = toMap(L.x0, L.z0 + L.mpp);
      ctx.save(); ctx.transform(ex[0] - o[0], ex[1] - o[1], ez[0] - o[0], ez[1] - o[1], o[0], o[1]);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(L.cv, 0, 0); ctx.restore();
    };
    const layers = mapLayers();
    const zoom = Math.hypot(toMap(1, 0)[0] - toMap(0, 0)[0], toMap(1, 0)[1] - toMap(0, 0)[1]); // Pixel pro Meter
    layer(layers.land);
    if (zoom > 0.04) layer(layers.field);
    // Route
    const route = game && game.activeRoutePoints ? game.activeRoutePoints() : null;
    if (route) {
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.6, w * 0.018);
      poly(route, false); ctx.stroke(); ctx.setLineDash([]);
    }
    // nächster Wegpunkt
    const wp = game && game.nextWaypoint ? game.nextWaypoint() : null;
    if (wp) {
      const m = toMap(wp.x, wp.z);
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 260);
      ctx.fillStyle = 'rgba(255,196,0,' + (0.35 + pulse * 0.4).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(m[0], m[1], Math.max(4, w * 0.05), 0, U.TAU); ctx.fill();
      ctx.fillStyle = '#ffc400'; ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(m[0], m[1], Math.max(2.5, w * 0.025), 0, U.TAU); ctx.fill(); ctx.stroke();
    }
    // Flugzeug
    const pm = toMap(ac.x, ac.z);
    let ang;
    if (opts.trackUp) ang = 0;
    else { const ah = toMap(ac.x + Math.cos(ac.heading) * 10, ac.z + Math.sin(ac.heading) * 10); ang = Math.atan2(ah[1] - pm[1], ah[0] - pm[0]) + Math.PI / 2; }
    ctx.save(); ctx.translate(pm[0], pm[1]); ctx.rotate(ang);
    // HB-TDD in Draufsicht (Nase zeigt nach oben): Rumpf, Hochdecker-Flügel mit roten Enden, Höhenleitwerk, Propellerkreis
    const s = Math.max(7, w * 0.085);
    const lw = Math.max(0.8, s * 0.07);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // Schatten
    ctx.save(); ctx.translate(s * 0.12, s * 0.16); ctx.globalAlpha = 0.25; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.95, s * 0.2, 0, 0, U.TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, s * 0.15, s * 0.12, s * 0.75, 0, 0, U.TAU); ctx.fill(); ctx.restore();
    const shape = (pts) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0] * s, p[1] * s) : ctx.moveTo(p[0] * s, p[1] * s))); ctx.closePath(); };
    ctx.strokeStyle = '#1f2833'; ctx.lineWidth = lw;
    // Höhenleitwerk (weiss, rote Enden)
    shape([[-0.36, 0.72], [0.36, 0.72], [0.36, 0.86], [-0.36, 0.86]]); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e1312a'; ctx.fillRect(-0.36 * s, 0.72 * s, 0.09 * s, 0.14 * s); ctx.fillRect(0.27 * s, 0.72 * s, 0.09 * s, 0.14 * s);
    // Rumpf (weiss, verjüngt zum Heck)
    ctx.beginPath(); ctx.moveTo(0, -0.62 * s); ctx.bezierCurveTo(0.14 * s, -0.6 * s, 0.15 * s, -0.25 * s, 0.14 * s, 0.05 * s); ctx.lineTo(0.05 * s, 0.86 * s); ctx.lineTo(-0.05 * s, 0.86 * s); ctx.lineTo(-0.14 * s, 0.05 * s); ctx.bezierCurveTo(-0.15 * s, -0.25 * s, -0.14 * s, -0.6 * s, 0, -0.62 * s); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
    // rote Motorhaube
    ctx.beginPath(); ctx.moveTo(0, -0.62 * s); ctx.bezierCurveTo(0.13 * s, -0.6 * s, 0.14 * s, -0.48 * s, 0.14 * s, -0.4 * s); ctx.lineTo(-0.14 * s, -0.4 * s); ctx.bezierCurveTo(-0.14 * s, -0.48 * s, -0.13 * s, -0.6 * s, 0, -0.62 * s); ctx.fillStyle = '#e1312a'; ctx.fill();
    // Flügel (weiss, rote abgerundete Enden), liegt über dem Rumpf
    shape([[-1, -0.24], [1, -0.24], [1, -0.02], [-1, -0.02]]); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.fillStyle = '#e1312a';
    [-1, 1].forEach((d) => { ctx.beginPath(); ctx.moveTo(d * 0.82 * s, -0.24 * s); ctx.lineTo(d * 0.95 * s, -0.24 * s); ctx.quadraticCurveTo(d * 1.03 * s, -0.13 * s, d * 0.95 * s, -0.02 * s); ctx.lineTo(d * 0.82 * s, -0.02 * s); ctx.closePath(); ctx.fill(); });
    ctx.beginPath(); ctx.moveTo(-0.95 * s, -0.24 * s); ctx.lineTo(0.95 * s, -0.24 * s); ctx.quadraticCurveTo(1.03 * s, -0.13 * s, 0.95 * s, -0.02 * s); ctx.lineTo(-0.95 * s, -0.02 * s); ctx.quadraticCurveTo(-1.03 * s, -0.13 * s, -0.95 * s, -0.24 * s); ctx.closePath(); ctx.stroke();
    // blaue Zierlinie auf dem Rumpf und Schweizerkreuz-Andeutung am Heck
    ctx.strokeStyle = '#1d4fa6'; ctx.lineWidth = Math.max(0.6, s * 0.035); ctx.beginPath(); ctx.moveTo(0, 0.05 * s); ctx.lineTo(0, 0.68 * s); ctx.stroke();
    // Frontscheibe
    ctx.fillStyle = '#3f8fd6'; ctx.beginPath(); ctx.moveTo(-0.11 * s, -0.36 * s); ctx.lineTo(0.11 * s, -0.36 * s); ctx.lineTo(0.12 * s, -0.25 * s); ctx.lineTo(-0.12 * s, -0.25 * s); ctx.closePath(); ctx.fill();
    // Propellerkreis
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(0.6, s * 0.04); ctx.beginPath(); ctx.moveTo(-0.32 * s, -0.68 * s); ctx.lineTo(0.32 * s, -0.68 * s); ctx.stroke();
    ctx.fillStyle = '#cfd6de'; ctx.beginPath(); ctx.arc(0, -0.65 * s, Math.max(0.8, s * 0.05), 0, U.TAU); ctx.fill();
    ctx.restore();
    void nav;
  }

  let LAYERS = null;
  /** Erzeugt einmalig die Kartenbilder: Landschaft (gross) und Flugfeld (fein) */
  function mapLayers() {
    if (LAYERS) return LAYERS;
    const md = BG.mapData || (BG.world && BG.world.build && BG.world.build());
    const cfg = BG.config;
    const mk = (x0, z0, wM, hM, mpp, draw) => {
      const cv = document.createElement('canvas'); cv.width = Math.round(wM / mpp); cv.height = Math.round(hM / mpp);
      const g = cv.getContext('2d'); const P = (X, Z) => [(X - x0) / mpp, (Z - z0) / mpp];
      const poly = (pts, close) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); if (close) g.closePath(); };
      draw(g, P, poly, cv, mpp);
      return { cv, x0, z0, mpp };
    };
    // ---------- Landschaft: 10 × 10 km, 4 m pro Pixel ----------
    const land = mk(-4700, -5700, 10000, 10000, 4, (g, P, poly, cv, mpp) => {
      g.fillStyle = '#a9d47a'; g.fillRect(0, 0, cv.width, cv.height);
      const rng = U.rng(77), pal = ['#b0d67e', '#a6d175', '#badb86', '#a0cc70', '#c8df92', '#dcd896', '#b5d77f', '#a9d47a', '#c2dd8c'];
      const rot = 0.38, cr = Math.cos(rot), sr = Math.sin(rot), cell = 170;
      const Tr = (u, v) => [u * cr - v * sr + 300, u * sr + v * cr - 700];
      for (let u = -5600; u < 5600; u += cell) for (let v = -5600; v < 5600; v += cell) {
        const c = Tr(u + cell / 2, v + cell / 2); if (c[0] > -360 && c[0] < 1000 && c[1] > -340 && c[1] < 180) continue;
        const parts = rng() < 0.55 ? (rng() < 0.5 ? [[0, 0, 0.45, 1], [0.45, 0, 1, 1]] : [[0, 0, 1, 0.55], [0, 0.55, 1, 1]]) : [[0, 0, 1, 1]];
        parts.forEach((r) => { const gp = 3; poly([Tr(u + r[0] * cell + gp, v + r[1] * cell + gp), Tr(u + r[2] * cell - gp, v + r[1] * cell + gp), Tr(u + r[2] * cell - gp, v + r[3] * cell - gp), Tr(u + r[0] * cell + gp, v + r[3] * cell - gp)], true); g.fillStyle = pal[Math.floor(rng() * pal.length)]; g.fill(); });
      }
      // Wälder mit Baumkronen-Struktur
      md.forests.forEach((f) => {
        poly(f, true); g.fillStyle = '#4f9a48'; g.fill(); g.strokeStyle = '#3d7f38'; g.lineWidth = 1.2; g.stroke();
        const xs = f.map((p) => p[0]), zs = f.map((p) => p[1]);
        g.save(); poly(f, true); g.clip();
        for (let i = 0; i < 260; i++) { const q = P(U.lerp(Math.min(...xs), Math.max(...xs), rng()), U.lerp(Math.min(...zs), Math.max(...zs), rng())); g.fillStyle = rng() < 0.5 ? '#5aa752' : '#3f8a3d'; g.beginPath(); g.arc(q[0], q[1], 2 + rng() * 3, 0, U.TAU); g.fill(); }
        g.restore();
      });
      // See mit Ufer
      poly(md.lake.map((p) => [U.lerp(md.lakeCenter[0], p[0], 1.06), U.lerp(md.lakeCenter[1], p[1], 1.12)]), true); g.fillStyle = '#e6e6b8'; g.fill();
      poly(md.lake, true); g.fillStyle = '#62b4ea'; g.fill(); g.strokeStyle = '#3f8fcf'; g.lineWidth = 1.5; g.stroke();
      // Strassen (Hauptstrassen gelb mit Rand)
      g.lineCap = 'round'; g.lineJoin = 'round';
      md.roads.forEach((r, i) => { poly(r, false); g.strokeStyle = '#b79a5a'; g.lineWidth = i < 2 ? 5 : 3.5; g.stroke(); poly(r, false); g.strokeStyle = i < 2 ? '#f6d36b' : '#ffffff'; g.lineWidth = i < 2 ? 3.2 : 2; g.stroke(); });
      // Dörfer: Siedlungsfläche, Häuser, Kirche
      md.villages.forEach((v, vi) => {
        const c = P(v[0], v[1]); g.fillStyle = 'rgba(236,224,206,0.95)'; g.beginPath(); g.arc(c[0], c[1], 190 / mpp, 0, U.TAU); g.fill();
        const r2 = U.rng(500 + vi);
        for (let k = 0; k < 26; k++) { const a = r2() * U.TAU, rr = (20 + r2() * 160) / mpp; g.save(); g.translate(c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr); g.rotate(0.38); g.fillStyle = r2() < 0.75 ? '#d4634a' : '#b9a58e'; g.fillRect(-2, -1.6, 4, 3.2); g.restore(); }
        if (vi % 2 === 0) { g.fillStyle = '#7a5c8a'; g.beginPath(); g.arc(c[0] + 30 / mpp, c[1] - 10 / mpp, 2.2, 0, U.TAU); g.fill(); }
      });
    });
    // ---------- Flugfeld LSZK: 1.4 × 0.6 km, 0.5 m pro Pixel ----------
    const field = mk(-300, -320, 1400, 560, 0.5, (g, P, poly, cv, mpp) => {
      const rect = (x0, z0, x1, z1, col) => { const a = P(x0, z0), b = P(x1, z1); g.fillStyle = col; g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); };
      g.clearRect(0, 0, cv.width, cv.height);
      // Flugplatzgelände
      g.fillStyle = '#9fd067'; poly([[-260, -275], [900, -275], [900, 105], [-260, 105]], true); g.fill();
      const S = cfg.field.runwayStart || 0, L = cfg.field.runwayLength, E = S + L, hw = cfg.field.runwayWidth / 2;
      // Graspiste mit Mähstreifen und weissen Randmarkierungen
      rect(S - 20, -hw, E + 20, hw, '#7fbd4a');
      for (let i = 0; i < 6; i++) rect(S - 20, -hw + i * (hw / 3), E + 20, -hw + (i + 1) * (hw / 3), i % 2 ? '#78b744' : '#8bc853');
      for (let x = S + 15; x <= E - 5; x += 46) { rect(x - 3, -hw - 2.6, x + 3, -hw - 1.4, '#ffffff'); rect(x - 3, hw + 1.4, x + 3, hw + 2.6, '#ffffff'); }
      for (let z = -hw + 3; z <= hw - 3; z += 4.4) { rect(S + 3, z - 1, S + 9, z + 1, '#ffffff'); rect(E - 9, z - 1, E - 3, z + 1, '#ffffff'); }
      const num = (t, x, flip) => { const q = P(x, 0); g.save(); g.translate(q[0], q[1]); g.rotate(flip ? -Math.PI / 2 : Math.PI / 2); g.scale(1, 1); g.fillStyle = '#ffffff'; g.font = 'bold ' + Math.round(13 / mpp) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore(); };
      num('30', S + 22, false); num('12', E - 22, true);
      // Rollwege und Vorfeld
      g.lineCap = 'butt'; g.lineJoin = 'round';
      const path = (pts) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); };
      g.strokeStyle = '#a8a39b'; g.lineWidth = 11 / mpp; path(cfg.taxiPaved); g.stroke(); path(cfg.taxiBackPaved); g.stroke();
      rect(225, -138, 440, -72, '#a8a39b');
      g.strokeStyle = '#f6c200'; g.lineWidth = 0.9 / mpp; path(cfg.taxiPaved); g.stroke(); path(cfg.taxiBackPaved); g.stroke();
      // Gebäude (Dachaufsicht)
      const bld = (x, z, w, d, roof, edge) => { rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2, roof); const a = P(x - w / 2, z - d / 2), b = P(x + w / 2, z + d / 2); g.strokeStyle = edge; g.lineWidth = 2; g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); };
      [205, 250, 295].forEach((hx) => { bld(hx, -178, 41, 30, '#8d9aa8', '#5e6a77'); const a = P(hx, -193), b = P(hx, -163); g.strokeStyle = '#6f7b88'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); });
      bld(398, -160, 31, 12.5, '#5f82bd', '#3c5a8c'); bld(318, -160, 15, 11.5, '#5f82bd', '#3c5a8c');
      bld(352, -158, 11, 11, '#4a5561', '#2f3740'); const tc = P(352, -158); g.fillStyle = '#7fc6f0'; g.beginPath(); g.arc(tc[0], tc[1], 3.6 / mpp, 0, U.TAU); g.fill();
      bld(333.2, -95.8, 1.4, 1.0, '#f5f5f2', '#9b2f1b');
      // Windsack
      const ws = P(470, -40); g.fillStyle = '#e2312a'; g.beginPath(); g.arc(ws[0], ws[1], 2.4 / mpp, 0, U.TAU); g.fill();
      // Bäume am Platzrand
      const rr = U.rng(3); for (let x = -260; x < 900; x += 18 + rr() * 22) { const q = P(x, -300 - rr() * 18); g.fillStyle = rr() < 0.5 ? '#4f9a48' : '#3f8a3d'; g.beginPath(); g.arc(q[0], q[1], (4 + rr() * 3) / mpp, 0, U.TAU); g.fill(); }
    });
    LAYERS = { land, field };
    return LAYERS;
  }

  /** HUD-Karte in eigenem Canvas */
  const Mini = {
    cv: null, ctx: null,
    init(cv) { this.cv = cv; this.ctx = cv.getContext('2d'); },
    draw(ac) {
      if (!this.cv) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = this.cv.clientWidth, h = this.cv.clientHeight;
      if (!w) return;
      if (this.cv.width !== Math.round(w * dpr)) { this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); }
      const ctx = this.ctx; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save(); U.roundRect(ctx, 0, 0, w, h, 14); ctx.clip();
      ctx.fillStyle = '#a9d47a'; ctx.fillRect(0, 0, w, h);
      const ground = BG.game && BG.game.isGroundPhase && BG.game.isGroundPhase();
      drawMap(ctx, 0, 0, w, h, ac, ground ? { follow: true, scale: w / 520 } : {});
      ctx.restore();
    },
  };
  BG.minimap = Object.assign(Mini, { drawMap });
})();
