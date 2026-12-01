/* hbtdd.js – 3D-Modell der Cessna 172 HB-TDD
 * Proportionen nach Seiten-, Front- und Schrägansichten einer Cessna 172 Skyhawk gemessen (Länge 8.28 m, Spannweite 11.0 m).
 * Körperachsen: +X vorne, +Y oben, +Z rechts (Three.js-Koordinaten). Bodenkontakt der Räder bei y = −1.32.
 * Bemalung der HB-TDD (weiss, roter Bauch, rote Motorhaube, blaue Zierlinie) wird als Textur aus der Rumpfgeometrie berechnet.
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;
  const GROUND = -1.32;

  const C = { white: '#fbfbf8', red: '#e1312a', redDark: '#b9221d', blue: '#1d4fa6', navy: '#16306e', frame: '#2a2e35', silver: 0xdde3ea, tyre: 0x23262b };

  // Rumpfstationen (gemessen): [x, Oberkante, Unterkante, halbe Breite, Exponent der Querschnittsform]
  const ST = [
    [2.68, 0.20, -0.16, 0.30, 2.2], [2.55, 0.27, -0.37, 0.42, 2.4], [2.22, 0.29, -0.54, 0.50, 2.7], [1.57, 0.29, -0.63, 0.52, 3.0],
    [1.11, 0.67, -0.67, 0.54, 3.2], [0.92, 0.75, -0.69, 0.54, 3.3], [0.0, 0.76, -0.72, 0.54, 3.3], [-0.26, 0.71, -0.71, 0.53, 3.2],
    [-0.59, 0.54, -0.70, 0.51, 3.0], [-0.92, 0.31, -0.68, 0.48, 2.8], [-1.18, 0.14, -0.67, 0.45, 2.6], [-1.57, 0.07, -0.65, 0.41, 2.5],
    [-2.88, -0.08, -0.57, 0.30, 2.3], [-4.18, -0.24, -0.47, 0.17, 2.2], [-4.80, -0.35, -0.40, 0.06, 2.1],
  ];
  const X0 = ST[0][0], X1 = ST[ST.length - 1][0];
  function prof(x) {
    if (x >= X0) { const a = ST[0]; return { yT: a[1], yB: a[2], hw: a[3], n: a[4] }; }
    for (let i = 0; i < ST.length - 1; i++) {
      const a = ST[i], b = ST[i + 1];
      if (x <= a[0] && x >= b[0]) {
        const t = (a[0] - x) / (a[0] - b[0]), s = U.smooth(t);
        const tt = i === 3 ? t : s; // Frontscheibe: gerade geneigt
        return { yT: U.lerp(a[1], b[1], tt), yB: U.lerp(a[2], b[2], s), hw: U.lerp(a[3], b[3], s), n: U.lerp(a[4], b[4], s) };
      }
    }
    const z = ST[ST.length - 1]; return { yT: z[1], yB: z[2], hw: z[3], n: z[4] };
  }
  const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  function surfPoint(x, th) {
    const p = prof(x), yc = (p.yT + p.yB) / 2, ry = (p.yT - p.yB) / 2;
    return [x, yc - ry * spow(Math.cos(th), 2 / p.n), p.hw * spow(Math.sin(th), 2 / p.n)];
  }
  function halfWidth(x, y) {
    const p = prof(x), yc = (p.yT + p.yB) / 2, ry = (p.yT - p.yB) / 2;
    const v = Math.min(1, Math.abs((y - yc) / ry));
    return p.hw * Math.pow(Math.max(0, 1 - Math.pow(v, p.n)), 1 / p.n);
  }

  // Bemalungslinien der HB-TDD (Höhe in Abhängigkeit von x)
  const yRed = (x) => (x > -0.6 ? (x > 1.6 ? U.lerp(-0.36, -0.3, (x - 1.6) / 1.1) : -0.36) : U.lerp(-0.36, -0.3, U.smooth((-0.6 - x) / 4.2)));
  const yBlue = (x) => (x > 1.5 ? U.lerp(-0.12, -0.06, (x - 1.5) / 1.2) : x > -0.8 ? U.lerp(-0.12, -0.16, (1.5 - x) / 2.3) : U.lerp(-0.16, -0.18 + 0.0, (-0.8 - x) / 1.2) + (x < -2.0 ? (-2.0 - x) * 0.09 : 0));
  function rr(x, y, x0, x1, y0, y1, r) {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    const cx = U.clamp(x, x0 + r, x1 - r), cy = U.clamp(y, y0 + r, y1 - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  }
  // Seitenfenster (gemessen): vorne (Tür), hinten, und das dreieckige hintere Fenster
  function windowAt(x, y) {
    const top = prof(x).yT - 0.13;
    const W = [[0.08, 0.9, 0.02, 0.45, 0.07], [-0.72, -0.02, 0.0, 0.36, 0.07]];
    for (const w of W) { if (rr(x, y, w[0], w[1] - Math.max(0, y - 0.1) * (w === W[0] ? 0.35 : 0), w[2], Math.min(w[3], top), w[4])) return Math.min(x - w[0], w[1] - x, y - w[2], Math.min(w[3], top) - y); }
    // hinteres Dreiecksfenster folgt der abfallenden Rumpfoberkante
    if (x < -0.8 && x > -1.18 && y > 0.07 && y < top - 0.01) return Math.min(x + 1.18, -0.8 - x, y - 0.07, top - 0.01 - y);
    return null;
  }
  const glass = (t) => { const k = (t * 3.0) % 1; if (k > 0.12 && k < 0.19) return '#cfeaff'; return '#2d4f78'; };
  function liveryColor(x, y, th) {
    const side = Math.abs(Math.sin(th)), topness = -Math.cos(th);
    // Frontscheibe (gerade geneigt zwischen Motorhaube und Dach)
    if (x < 1.56 && x > 1.0 && topness > 0.28) { if (Math.abs(Math.sin(th)) > 0.94) return C.frame; return glass(x * 0.9 + y); }
    if (side > 0.55 && x < 1.0) { const e = windowAt(x, y); if (e != null) return e < 0.022 ? C.frame : glass(x * 0.8 + y * 1.3); }
    // Motorhaube: rote Kappe oben
    if (x > 1.56 && topness > 0.5 - (x - 1.56) * 0.12) return C.red;
    if (y < yRed(x)) return C.red;
    if (y < yRed(x) + 0.015) return C.redDark;
    return C.white;
  }

  function build(S) {
    const T = window.THREE;
    const toon = (col, extra) => new T.MeshToonMaterial(Object.assign({ color: col, gradientMap: S.grad }, extra || {}));
    const root = new T.Group(); root.rotation.order = 'YZX';
    const body = new T.Group(); root.add(body);
    // ---------- Rumpf mit UV-Bemalung ----------
    const N = 120, M = 56, TW = 2048, TH = 1024;
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    const g = cv.getContext('2d'); const img = g.createImageData(TW, TH); const d = img.data; const rgb = {};
    const toRGB = (h) => rgb[h] || (rgb[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
    for (let j = 0; j < TH; j++) {
      const th = ((j + 0.5) / TH) * U.TAU;
      for (let i = 0; i < TW; i++) {
        const x = X0 - ((i + 0.5) / TW) * (X0 - X1), p = surfPoint(x, th), c = toRGB(liveryColor(x, p[1], th)), k = (j * TW + i) * 4;
        d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    // blaue Zierlinien als Vektorflächen
    const thOf = (x, y, side) => { const p = prof(x), yc = (p.yT + p.yB) / 2, ry = (p.yT - p.yB) / 2; const c = U.clamp((yc - y) / ry, -1, 1); const th = Math.acos(spow(c, p.n / 2)); return side > 0 ? th : U.TAU - th; };
    const UVp = (x, y, side) => [((X0 - x) / (X0 - X1)) * TW, (thOf(x, y, side) / U.TAU) * TH];
    const band = (xa, xb, yc, wfn, side) => {
      g.beginPath(); const n = 200;
      for (let k = 0; k <= n; k++) { const x = U.lerp(xa, xb, k / n); const q = UVp(x, yc(x) + wfn(x), side); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }
      for (let k = n; k >= 0; k--) { const x = U.lerp(xa, xb, k / n); const q = UVp(x, yc(x) - wfn(x), side); g.lineTo(q[0], q[1]); }
      g.closePath(); g.fill();
    };
    g.fillStyle = C.blue;
    [1, -1].forEach((sd) => {
      band(2.55, -4.5, yBlue, (x) => 0.04 * U.clamp((2.55 - x) / 0.5, 0.08, 1) * U.clamp((x + 4.5) / 0.8, 0.15, 1), sd);
      band(-0.6, -4.4, (x) => yBlue(x) - 0.1, (x) => 0.016 * U.clamp((-0.6 - x) / 0.6, 0.1, 1) * U.clamp((x + 4.4) / 0.6, 0.1, 1), sd);
    });
    const tex = new T.CanvasTexture(cv); tex.anisotropy = 8;
    {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= N; i++) { const u = i / N, x = X0 - u * (X0 - X1); for (let j = 0; j <= M; j++) { const v = j / M, p = surfPoint(x, v * U.TAU); pos.push(p[0], p[1], p[2]); uv.push(u, 1 - v); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const fus = new T.Mesh(geo, toon(0xffffff, { map: tex })); fus.castShadow = true; fus.receiveShadow = true; S.outline(fus, 0.02); body.add(fus);
      const capN = new T.Mesh(new T.CircleGeometry(0.31, 24), toon(0xf2f2ee)); capN.rotation.y = Math.PI / 2; capN.position.set(X0 + 0.001, 0.02, 0); body.add(capN);
    }
    // Lufteinlässe der Motorhaube (zwei ovale Öffnungen beidseits des Spinners)
    [-1, 1].forEach((s) => { const e = new T.Mesh(new T.SphereGeometry(0.1, 16, 10), toon(0x1c1f24)); e.scale.set(0.3, 0.75, 1.35); e.position.set(2.685, 0.07, s * 0.2); body.add(e); });
    // Auspuff unten links
    { const ex = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.18, 10), toon(0x6b7078)); ex.rotation.z = Math.PI / 2; ex.position.set(2.3, -0.5, -0.2); body.add(ex); }
    // ---------- Kennzeichen «HB-TDD» ----------
    const decal = (x0, x1, y0, y1, side, canvas, nx, ny) => {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const u = i / nx, v = j / ny, x = U.lerp(x1, x0, u), y = U.lerp(y0, y1, v); pos.push(x, y, side * (halfWidth(x, y) + 0.008)); uv.push(side > 0 ? 1 - u : u, v); }
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const tx = new T.CanvasTexture(canvas); tx.anisotropy = 8;
      return new T.Mesh(geo, toon(0xffffff, { map: tx, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    };
    {
      const c = document.createElement('canvas'); c.width = 700; c.height = 140; const q = c.getContext('2d');
      q.font = '900 116px "Arial Rounded MT Bold", "Arial Black", Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = C.navy; q.fillText('HB-TDD', 350, 74);
      body.add(decal(-3.05, -1.45, -0.4, -0.08, 1, c, 24, 6));
      body.add(decal(-3.05, -1.45, -0.4, -0.08, -1, c, 24, 6));
    }
    // ---------- Tür rechts (Drehpunkt an der Vorderkante) ----------
    const DX0 = 0.03, DX1 = 0.88;
    const doorPivot = new T.Group(); doorPivot.position.set(DX1, 0, 0); body.add(doorPivot);
    {
      const pos = [], uv = [], idx = [], nx = 14, ny = 14, y0 = -0.66, y1 = 0.6;
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
        const x = U.lerp(DX1, DX0, i / nx), y = U.lerp(y0, y1, j / ny); const p = prof(x), yc = (p.yT + p.yB) / 2, ry = (p.yT - p.yB) / 2;
        const th = Math.acos(spow(U.clamp((yc - y) / ry, -1, 1), p.n / 2));
        pos.push(x - DX1, y, halfWidth(x, y) + 0.01); uv.push((X0 - x) / (X0 - X1), 1 - th / U.TAU);
      }
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      // Tür: gleiche Normalenrichtung wie der Rumpf und Schattenempfang (Flügelschatten), damit sie nicht heller wirkt
      const doorMesh = new T.Mesh(geo, toon(0xffffff, { map: tex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      doorMesh.receiveShadow = true; doorMesh.castShadow = true; doorPivot.add(doorMesh);
      const seam = new T.LineBasicMaterial({ color: 0x8a9099 });
      const pts = []; for (let k = 0; k <= 20; k++) { const y = U.lerp(y0 + 0.02, y1 - 0.02, k / 20); pts.push(new T.Vector3(DX0 - DX1, y, halfWidth(DX0, y) + 0.014)); }
      pts.push(new T.Vector3(DX0 - DX1, y0 + 0.02, halfWidth(DX0, y0) + 0.014));
      doorPivot.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), seam));
      const hnd = new T.Mesh(new T.BoxGeometry(0.14, 0.03, 0.03), toon(0x7a8089)); hnd.position.set(0.2 - DX1, -0.08, halfWidth(0.2, -0.08) + 0.025); doorPivot.add(hnd);
    }
    // Gepäckklappe (Fuge) rechts hinter der Tür
    { const pts = [[-1.3, -0.15], [-1.3, -0.6], [-1.75, -0.6], [-1.75, -0.15], [-1.3, -0.15]].map((p) => new T.Vector3(p[0], p[1], halfWidth(p[0], p[1]) + 0.01)); body.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0x9aa0a8 }))); }
    // ---------- Tragflächen: Rechteckteil innen, Trapez aussen, 11.0 m Spannweite ----------
    const airfoil = (chord, thick, le) => {
      const s = new T.Shape(), pts = [];
      const yt = (t) => 5 * thick * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1015 * t ** 4) * chord;
      for (let i = 0; i <= 24; i++) { const t = Math.pow(i / 24, 1.7); pts.push([le - t * chord, yt(t) * 1.15 + 0.03 * chord * Math.sin(Math.PI * t)]); }
      for (let i = 24; i >= 0; i--) { const t = Math.pow(i / 24, 1.7); pts.push([le - t * chord, -yt(t) * 0.4]); }
      return pts;
    };
    // Flügel als Loft zwischen Profilschnitten (z, Vorderkante, Sehne, Höhe)
    const loft = (secs, col) => {
      const P0 = airfoil(1, 0.13, 0); const n = P0.length; const pos = [], idx = [];
      secs.forEach((s) => P0.forEach((p) => pos.push(s.le + p[0] * s.c, s.y + p[1] * s.c, s.z)));
      for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; if (secs[i + 1].z > secs[i].z) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new T.Mesh(geo, toon(col, { side: T.DoubleSide })); m.castShadow = true; m.receiveShadow = true; return m;
    };
    const WY = 0.76, dih = Math.tan(U.rad(1.7));
    const sec = (z, le, c) => ({ z, le, c, y: WY + Math.abs(z) * dih });
    [1, -1].forEach((s) => {
      const w = new T.Group(); body.add(w);
      const inner = [sec(s * 0.0, 1.52, 1.63), sec(s * 2.55, 1.52, 1.63)];
      const outer = [sec(s * 2.55, 1.52, 1.63), sec(s * 4.95, 1.42, 1.18)];
      const tip = [sec(s * 4.95, 1.42, 1.18), sec(s * 5.5, 1.40, 1.10)];
      const wi = loft(inner, 0xfbfbf8), wo = loft(outer, 0xfbfbf8), wt = loft(tip, 0xe1312a);
      [wi, wo, wt].forEach((m) => { S.outline(m, 0.018); w.add(m); });
      // Endkappe (abgerundet, rot)
      const cap = new T.Mesh(new T.SphereGeometry(1, 20, 10), toon(0xe1312a)); cap.scale.set(0.55, 0.075, 0.12); cap.position.set(1.4 - 0.52, WY + 5.5 * dih + 0.05, s * 5.5); w.add(cap);
      // Querruder- und Klappenfugen
      const ln = (x, z0, z1) => { const pts = [z0, z1].map((z) => new T.Vector3(x, WY + Math.abs(z) * dih + 0.06, z)); w.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0xa9b0b8 }))); };
      ln(-0.25 + 0.2, s * 0.55, s * 2.5);
      // Strebe vom Rumpfboden zum Flügel (gemessen: Rumpf x 1.15, Flügel bei 2.45 m Spannweite)
      body.add(S.beam([1.15, -0.62, s * 0.45], [1.05, WY + 2.45 * dih + 0.02, s * 2.45], 0.04, 0xf4f4f0));
    });
    // ---------- Höhenleitwerk (Spannweite 3.45 m) ----------
    [1, -1].forEach((s) => {
      const secs = [{ z: s * 0.08, le: -3.46, c: 1.33, y: -0.3 }, { z: s * 1.4, le: -3.62, c: 1.08, y: -0.3 }];
      const tips = [{ z: s * 1.4, le: -3.62, c: 1.08, y: -0.3 }, { z: s * 1.73, le: -3.72, c: 0.9, y: -0.3 }];
      const h = loft(secs, 0xfbfbf8), ht = loft(tips, 0xe1312a); S.outline(h, 0.014); S.outline(ht, 0.014); body.add(h); body.add(ht);
    });
    // ---------- Seitenleitwerk: gepfeilt, rote obere Hälfte, Schweizerkreuz; Rückenflosse ----------
    {
      const fin = (pts, col) => { const sh = new T.Shape(); pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]))); sh.closePath(); const geo = new T.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }); geo.translate(0, 0, -0.05); const m = new T.Mesh(geo, toon(col)); m.castShadow = true; S.outlineScale(m, 0.018); body.add(m); };
      const leAt = (y) => U.lerp(-3.27, -4.62, (y + 0.08) / 1.23), teAt = (y) => U.lerp(-4.77, -5.27, (y + 0.37) / 1.46);
      const ys = 0.42;
      fin([[-3.27, -0.08], [leAt(ys), ys], [teAt(ys), ys], [-4.77, -0.37], [-4.2, -0.27]], 0xfbfbf8);
      fin([[leAt(ys), ys], [-4.62, 1.15], [-4.9, 1.17], [-5.27, 1.085], [teAt(ys), ys]], 0xe1312a);
      // Rückenflosse
      const df = new T.Shape(); df.moveTo(-1.5, 0.07); df.quadraticCurveTo(-2.7, 0.09, -3.4, 0.08); df.lineTo(-3.3, -0.06); df.quadraticCurveTo(-2.5, -0.03, -1.6, 0.04); df.closePath();
      const dg = new T.ExtrudeGeometry(df, { depth: 0.07, bevelEnabled: false }); dg.translate(0, 0, -0.035); body.add(new T.Mesh(dg, toon(0xfbfbf8)));
      const cs = new T.Shape(); const a = 0.2, w = 0.065, cx = -4.72, cy = 0.82;
      [[cx - w, cy - a], [cx + w, cy - a], [cx + w, cy - w], [cx + a, cy - w], [cx + a, cy + w], [cx + w, cy + w], [cx + w, cy + a], [cx - w, cy + a], [cx - w, cy + w], [cx - a, cy + w], [cx - a, cy - w], [cx - w, cy - w]].forEach((p, i) => (i ? cs.lineTo(p[0], p[1]) : cs.moveTo(p[0], p[1])));
      const cg = new T.ShapeGeometry(cs);
      const c1 = new T.Mesh(cg, toon(0xffffff)); c1.position.z = 0.072; body.add(c1);
      const c2 = new T.Mesh(cg, toon(0xffffff, { side: T.BackSide })); c2.position.z = -0.072; body.add(c2);
      // Antennen und Positionslicht
      const ant = (x, y, h, tilt) => { const m = new T.Mesh(new T.BoxGeometry(0.03, h, 0.015), toon(0x3a3f47)); m.position.set(x, y + h / 2, 0); m.rotation.z = tilt; body.add(m); };
      ant(-0.35, 0.93, 0.28, 0.3); ant(-1.7, 0.07, 0.3, 0.45);
      const bea = new T.Mesh(new T.SphereGeometry(0.035, 8, 6), toon(0xe1312a)); bea.position.set(-4.68, 1.19, 0); body.add(bea);
    }
    // ---------- Fahrwerk: Federstahlbeine, Radverkleidungen (rot oben, weiss unten) ----------
    const fairing = (x, z, len, hgt, wid, r) => {
      const grp = new T.Group(); grp.position.set(x, GROUND + r + 0.02, z);
      const prof2 = new T.SphereGeometry(1, 28, 16); const p = prof2.attributes.position;
      for (let i = 0; i < p.count; i++) { const xx = p.getX(i); if (xx < 0) p.setX(i, xx * 1.45); } prof2.computeVertexNormals();
      const lower = new T.Mesh(prof2, toon(0xfbfbf8)); lower.scale.set(len / 2.45 * 1.0, hgt / 2, wid / 2); lower.position.x = len * 0.08; S.outline(lower, 0.06); grp.add(lower);
      const up = new T.SphereGeometry(1.012, 28, 10, 0, U.TAU, 0, Math.PI * 0.42); const p2 = up.attributes.position;
      for (let i = 0; i < p2.count; i++) { const xx = p2.getX(i); if (xx < 0) p2.setX(i, xx * 1.45); } up.computeVertexNormals();
      const upper = new T.Mesh(up, toon(0xe1312a)); upper.scale.copy(lower.scale); upper.position.copy(lower.position); grp.add(upper);
      const tyre = new T.Mesh(new T.CylinderGeometry(r, r, wid * 0.62, 20), toon(C.tyre)); tyre.rotation.x = Math.PI / 2; tyre.position.y = -0.02; grp.add(tyre);
      [lower, upper, tyre].forEach((m) => (m.castShadow = true)); body.add(grp);
    };
    fairing(0.31, 1.27, 0.96, 0.36, 0.28, 0.19); fairing(0.31, -1.27, 0.96, 0.36, 0.28, 0.19); fairing(1.99, 0, 0.8, 0.32, 0.24, 0.16);
    [1, -1].forEach((s) => body.add(S.beam([0.42, -0.69, s * 0.36], [0.31, GROUND + 0.32, s * 1.2], 0.045, 0xe8e8e4)));
    body.add(S.beam([2.12, -0.5, 0], [2.0, GROUND + 0.3, 0], 0.05, 0xb5bbc3));
    body.add(S.beam([2.12, -0.5, 0], [2.0, -0.85, 0], 0.075, 0xb5bbc3));
    // ---------- Spinner und zweiblättriger Propeller (Durchmesser 1.9 m) ----------
    const spinG = new T.SphereGeometry(0.2, 24, 16, 0, U.TAU, 0, Math.PI / 2); const sp = spinG.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i) * 1.7); spinG.computeVertexNormals();
    const spin = new T.Mesh(spinG, toon(C.silver)); spin.rotation.z = -Math.PI / 2; spin.position.set(2.68, 0.06, 0); S.outline(spin, 0.012); body.add(spin);
    const prop = new T.Group(); prop.position.set(2.74, 0.06, 0); body.add(prop);
    const blades = new T.Group(); prop.add(blades);
    for (let b = 0; b < 2; b++) {
      const bg = new T.BoxGeometry(0.04, 0.92, 0.14, 1, 8, 1); bg.translate(0, 0.5, 0); const p = bg.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) * (1.0 - y * 0.35) * (y > 0.88 ? 0.75 : 1)); }
      bg.computeVertexNormals();
      const bl = new T.Mesh(bg, toon(0x2b2f36)); bl.rotation.x = b * Math.PI; bl.castShadow = true; blades.add(bl);
      [0.84, 0.9].forEach((yy, k) => { const tip = new T.Mesh(new T.BoxGeometry(0.045, 0.04, 0.1), toon(k ? 0xffffff : 0xe1312a)); tip.position.y = yy; bl.add(tip); });
    }
    const disc = new T.Mesh(new T.CircleGeometry(0.95, 48), new T.MeshBasicMaterial({ color: 0xf3f7fa, transparent: true, opacity: 0.2, side: T.DoubleSide, depthWrite: false })); disc.rotation.y = Math.PI / 2; prop.add(disc);
    const ring = new T.Mesh(new T.RingGeometry(0.84, 0.95, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, side: T.DoubleSide, depthWrite: false })); ring.rotation.y = Math.PI / 2; prop.add(ring);
    S.scene.add(root);
    return { root, body, prop, blades, disc, ring, doorPivot };
  }

  // Ankerpunkte für Szene und Regie (Körperkoordinaten)
  const anchors = { eye: [0.5, 0.5, -0.27], fuelCap: [1.1, 0.95, 2.3], exhaust: [2.3, -0.55, -0.2], doorFoot: [0.55, GROUND, 1.25], wheelDust: [0.1, GROUND + 0.05, 1.27] };
  BG.hbtdd = { build, prof, halfWidth, anchors };
})();
