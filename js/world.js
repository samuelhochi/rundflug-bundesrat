/* world.js – Geodaten der Umgebung von LSZK für Übersichtskarte und Navigationsbildschirm
 * (See, Wälder, Dörfer, Strassen im Spielkoordinatensystem; vereinfacht, keine Navigationsdaten)
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;

  function ellipsePts(cx, cz, rx, rz, a, n, rng, jit) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * U.TAU;
      const j = 1 + (rng ? (rng() - 0.5) * (jit || 0.15) : 0);
      const lx = Math.cos(t) * rx * j, lz = Math.sin(t) * rz * j;
      pts.push([cx + lx * Math.cos(a) - lz * Math.sin(a), cz + lx * Math.sin(a) + lz * Math.cos(a)]);
    }
    return pts;
  }

  function build() {
    const rng = U.rng(20260913);
    const LC = [-450, -2350]; // Seezentrum (vom Downwind aus gut sichtbar)
    const lake = ellipsePts(LC[0], LC[1], 1550, 620, 0.12, 30, rng, 0.07);
    const forests = [
      [380, -420, 420, 110, 0.02], [-1500, 800, 500, 300, 0.3], [2300, 600, 600, 260, -0.4], [1700, -2500, 380, 240, 0.8],
      [-2600, -1300, 600, 320, 0.1], [3200, -1000, 500, 450, 0.6], [-600, 2200, 700, 260, -0.2], [2400, 2600, 600, 400, 0.4],
    ].map((f) => ellipsePts(f[0], f[1], f[2], f[3], f[4], 14, rng, 0.25));
    const villages = [[1350, 750], [-1250, -1620], [2700, -1850], [-2600, 950], [300, -3300], [-300, 1900], [3400, 1500]];
    const roads = [
      [[-4200, 1500], [-2600, 900], [-1200, 400], [300, 260], [1300, 700], [2600, 1100], [4300, 1500]],
      [[1300, 700], [1500, -600], [2600, -1900], [3400, -3600]],
      [[300, 260], [600, -300], [700, -1200], [-200, -1560], [-1250, -1620], [-2400, -1640], [-3800, -2300]],
    ];
    BG.mapData = { lake, lakeCenter: LC, forests, villages, roads };
    return BG.mapData;
  }
  BG.world = { build };
})();
(function () {
  const BG = window.BG;
  /** Punkt-in-Polygon (Strahlverfahren), Polygon als [[x,z],...] */
  BG.world.inPoly = function (x, z, poly) {
    let ins = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) ins = !ins;
    }
    return ins;
  };
})();
