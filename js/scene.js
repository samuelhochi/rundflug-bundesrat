/* scene.js – echte 3D-Darstellung mit Three.js im Cartoon-Stil (Toon-Shading, Konturen, weiche Schatten)
 * Spielwelt: X = Pistenachse (Startrichtung 30), Z = links der Piste, Y = Höhe.
 * Three.js ist rechtshändig: Weltpunkt (x, y, z) wird als (x, y, -z) dargestellt.
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;
  let T = null;

  const PAL = {
    outline: 0x26303f, white: 0xfbfaf6, red: 0xe23a2e, blue: 0x2556b0, glass: 0x58aee6, dark: 0x30343b, silver: 0xdfe4ea,
    grass: 0x9fd356, field: 0xa8d86c, forest: 0x3f8a3a, tree: [0x6cbf45, 0x5bb03e, 0x7cc94e, 0x8fd05a], conifer: [0x2f7a3f, 0x3a8a44, 0x2c6e3a],
    trunk: 0x8a5a36, wall: [0xfdf8ee, 0xf6ecd8, 0xffffff, 0xf3e6cf], roof: [0xdc5a3c, 0xcf4b36, 0xe2703f, 0xc4553f],
    hill: 0x6fae55, mountain: 0x8aa3c2, snow: 0xffffff, lake: 0x4aa6dc,
  };
  const SKY_TOP = new Float32Array([0.07, 0.45, 0.89]), SKY_HOR = new Float32Array([0.78, 0.91, 0.98]);

  const S = {
    ready: false, W: 1, H: 1, t: 0, top: 120, bottom: 700,
    fromPose: null, lastMode: null, fixedPos: null, overlay: null, octx: null,

    /* ---------- Initialisierung ---------- */
    init(canvas) {
      T = window.THREE;
      if (!T) throw new Error('Die 3D-Bibliothek (Three.js) konnte nicht geladen werden. Bitte Internetverbindung prüfen.');
      this.q = BG.settings.qualityLevel();
      // Mehrere Versuche: manche Geräte/Webansichten lehnen Kantenglättung oder «high-performance» ab
      const tries = [{ antialias: this.q !== 'low', powerPreference: 'default' }, { antialias: false, powerPreference: 'default' }, { antialias: false, powerPreference: 'low-power', precision: 'mediump' }];
      let err = null;
      for (const o of tries) {
        try { this.renderer = new T.WebGLRenderer(Object.assign({ canvas, failIfMajorPerformanceCaveat: false }, o)); break; } catch (e) { err = e; }
      }
      if (!this.renderer) throw err || new Error('WebGL nicht verfügbar');
      this.renderer.setClearColor(0x9fd6fb);
      this.renderer.shadowMap.enabled = this.q !== 'low';
      this.renderer.shadowMap.type = T.PCFSoftShadowMap;
      this.scene = new T.Scene();
      this.scene.fog = new T.Fog(0xcbe7f7, 12000, 90000);
      this.camera = new T.PerspectiveCamera(50, 1, 0.4, 100000);
      this.overlay = document.getElementById('overlay-canvas');
      this.octx = this.overlay.getContext('2d');
      this.makeMaterials();
      this.makeLights();
      this.makeSky();
      this.buildGround();
      this.buildAirfield();
      this.buildNature();
      this.buildVillages();
      this.buildFarLandscape();
      this.buildFlowers();
      this.buildClouds();
      this.plane = this.buildPlane();
      this.pilot = this.buildPilot();
      this.fx = new FX(this.scene, this.mats);
      this.resize();
      window.addEventListener('resize', () => this.resize());
      this.ready = true;
    },
    resize() {
      const pr = { low: 1, medium: 1.5, high: 2 }[BG.settings.qualityLevel()] || 1.5;
      const vs = BG.U.viewSize(); this.W = vs.W; this.H = vs.H;
      this.dpr = Math.min(window.devicePixelRatio || 1, pr);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(this.W, this.H, false);
      this.renderer.domElement.style.width = this.W + 'px'; this.renderer.domElement.style.height = this.H + 'px';
      const od = Math.min(window.devicePixelRatio || 1, 2);
      this.overlay.width = Math.round(this.W * od); this.overlay.height = Math.round(this.H * od);
      this.overlay.style.width = this.W + 'px'; this.overlay.style.height = this.H + 'px';
      this.odpr = od;
    },
    reset() {
      this.fromPose = null; this.lastMode = null; this.fixedPos = null;
      if (this.fx) this.fx.clear();
      if (this.plane) this.plane.root.visible = true;
      BG.cockpit.reset();
    },

    /* ---------- Materialien ---------- */
    makeMaterials() {
      const g = new T.DataTexture(new Uint8Array([168, 168, 168, 255, 218, 218, 218, 255, 255, 255, 255, 255]), 3, 1, T.RGBAFormat);
      g.minFilter = g.magFilter = T.NearestFilter; g.generateMipmaps = false; g.needsUpdate = true;
      this.grad = g;
      const cache = {};
      this.mats = {
        toon: (color, extra) => {
          const key = color + JSON.stringify(extra || {});
          if (!extra && cache[key]) return cache[key];
          const m = new T.MeshToonMaterial(Object.assign({ color, gradientMap: g }, extra || {}));
          if (!extra) cache[key] = m;
          return m;
        },
        outline: (() => {
          const oc = {};
          return (t, color) => {
            const key = t + '|' + (color == null ? PAL.outline : color);
            if (oc[key]) return oc[key];
            const m = new T.ShaderMaterial({
              uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { thick: { value: t }, col: { value: new T.Color(color == null ? PAL.outline : color) } }]),
              vertexShader: [
                'uniform float thick;', '#include <fog_pars_vertex>',
                'void main(){', ' vec3 p = position + normal * thick;', ' vec4 mvPosition;',
                ' #ifdef USE_INSTANCING', '  mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0);', ' #else', '  mvPosition = modelViewMatrix * vec4(p, 1.0);', ' #endif',
                ' gl_Position = projectionMatrix * mvPosition;', ' #include <fog_vertex>', '}',
              ].join('\n'),
              fragmentShader: ['uniform vec3 col;', '#include <fog_pars_fragment>', 'void main(){ gl_FragColor = vec4(col, 1.0);', ' #include <fog_fragment>', '}'].join('\n'),
              side: T.BackSide, fog: true,
            });
            oc[key] = m; return m;
          };
        })(),
      };
    },
    /** Kontur über invertierte Hülle (Normalen-Versatz) */
    outline(mesh, t) {
      const o = new T.Mesh(mesh.geometry, this.mats.outline(t));
      o.castShadow = false; o.receiveShadow = false; o.raycast = () => {};
      mesh.add(o); return o;
    },
    /** Kontur durch Skalierung (für kantige Teile) */
    outlineScale(mesh, t) {
      const gm = mesh.geometry; gm.computeBoundingBox();
      const b = gm.boundingBox, sz = new T.Vector3(), c = new T.Vector3();
      b.getSize(sz); b.getCenter(c);
      const o = new T.Mesh(gm, this.mats.outline(0));
      o.scale.set((sz.x + 2 * t) / Math.max(sz.x, 1e-3), (sz.y + 2 * t) / Math.max(sz.y, 1e-3), (sz.z + 2 * t) / Math.max(sz.z, 1e-3));
      o.position.set(c.x * (1 - o.scale.x), c.y * (1 - o.scale.y), c.z * (1 - o.scale.z));
      mesh.add(o); return o;
    },
    /** Geometrie mit Normalen vom Mittelpunkt aus (für Konturen von Quadern/Prismen) */
    radialNormals(geo) {
      const g = geo.clone(); g.computeBoundingBox(); const c = new T.Vector3(); g.boundingBox.getCenter(c);
      const p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3();
      for (let i = 0; i < p.count; i++) { v.set(p.getX(i) - c.x, p.getY(i) - c.y, p.getZ(i) - c.z).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
      return g;
    },
    mesh(geo, color, opts) {
      opts = opts || {};
      const m = new T.Mesh(geo, opts.mat || this.mats.toon(color));
      m.castShadow = !!opts.cast; m.receiveShadow = !!opts.receive;
      if (opts.outline) opts.scaleOutline ? this.outlineScale(m, opts.outline) : this.outline(m, opts.outline);
      return m;
    },
    V(x, y, z) { return new T.Vector3(x, y, -z); },

    /* ---------- Licht und Himmel ---------- */
    makeLights() {
      this.scene.add(new T.HemisphereLight(0xeef6ff, 0xc9d3c4, 0.58));
      const sun = new T.DirectionalLight(0xfffaf0, 0.55);
      const d = new T.Vector3(-0.32, 0.82, 0.48).normalize(); // aus Südwesten, hoch
      this.sunDir = d;
      sun.castShadow = this.q !== 'low';
      const sm = this.q === 'high' ? 2048 : 1024;
      sun.shadow.mapSize.set(sm, sm);
      const sc = sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 600;
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
      this.scene.add(sun); this.scene.add(sun.target);
      this.sun = sun;
    },
    makeSky() {
      const geo = new T.SphereGeometry(90000, 32, 16);
      const mat = new T.ShaderMaterial({
        uniforms: { top: { value: new T.Color().fromArray(SKY_TOP) }, hor: { value: new T.Color().fromArray(SKY_HOR) } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y, -0.1, 1.0); vec3 mid = vec3(0.24, 0.62, 0.97); float k1 = smoothstep(0.0, 0.16, h); float k2 = smoothstep(0.12, 0.7, h); vec3 c = mix(hor, mid, k1); c = mix(c, top, k2); gl_FragColor = vec4(c, 1.0); }',
        side: T.BackSide, depthWrite: false, fog: false,
      });
      this.sky = new T.Mesh(geo, mat); this.sky.renderOrder = -10; this.sky.frustumCulled = false;
      this.scene.add(this.sky);
    },

    /* ---------- Boden (gemalte Felder) ---------- */
    groundMesh(x0, z0, w, d, canvas, y, order) {
      const tex = new T.CanvasTexture(canvas);
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      const geo = new T.PlaneGeometry(w, d, 1, 1);
      const p = geo.attributes.position, uv = geo.attributes.uv;
      // Ecken direkt in Weltkoordinaten setzen
      const corners = [[x0, z0 + d], [x0 + w, z0 + d], [x0, z0], [x0 + w, z0]];
      for (let i = 0; i < 4; i++) {
        const [wx, wz] = corners[i];
        p.setXYZ(i, wx, y, -wz);
        uv.setXY(i, (wx - x0) / w, 1 - (wz - z0) / d);
      }
      geo.computeVertexNormals(); geo.attributes.normal.array.fill(0); for (let i = 0; i < 4; i++) geo.attributes.normal.setXYZ(i, 0, 1, 0);
      const m = new T.Mesh(geo, new T.MeshToonMaterial({ map: tex, gradientMap: this.grad, depthWrite: false }));
      m.receiveShadow = true; m.renderOrder = order;
      this.scene.add(m); return m;
    },
    buildGround() {
      const md = BG.mapData || BG.world.build();
      // weite Umgebung
      const far = document.createElement('canvas'); far.width = far.height = 8;
      const fx = far.getContext('2d'); fx.fillStyle = '#6aa838'; fx.fillRect(0, 0, 8, 8);
      this.groundMesh(-60000, -60000, 120000, 120000, far, -0.5, -6);
      // Felder um das Flugfeld
      const N = this.q === 'low' ? 1024 : this.q === 'high' ? 3072 : 2048, E = 11000, X0 = 300 - E / 2, Z0 = -700 - E / 2;
      const c = document.createElement('canvas'); c.width = c.height = N;
      const g = c.getContext('2d');
      const P = (x, z) => [((x - X0) / E) * N, ((z - Z0) / E) * N];
      const poly = (pts, fill) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.fillStyle = fill; g.fill(); };
      const grd = g.createRadialGradient(N / 2, N / 2, N * 0.3, N / 2, N / 2, N * 0.72);
      grd.addColorStop(0, '#72b13c'); grd.addColorStop(1, '#6aa838');
      g.fillStyle = grd; g.fillRect(0, 0, N, N);
      const rng = U.rng(77);
      const palette = ['#72b13c', '#67a536', '#82bd44', '#5f9e33', '#8fc24a', '#7ab83f', '#6aab39', '#86be45', '#5c9a34', '#94c64e', '#d2b54a', '#c7a24a', '#b9c95a'];
      const rot = 0.38, cr = Math.cos(rot), sr = Math.sin(rot), cell = 170;
      const Tr = (u, v) => [u * cr - v * sr + 300, u * sr + v * cr - 700];
      const inPoly = BG.world.inPoly;
      for (let u = -E / 2; u < E / 2; u += cell) {
        for (let v = -E / 2; v < E / 2; v += cell) {
          const ctr = Tr(u + cell / 2, v + cell / 2);
          if (ctr[0] > -360 && ctr[0] < 1000 && ctr[1] > -340 && ctr[1] < 180) continue;
          const parts = rng() < 0.55 ? (rng() < 0.5 ? [[0, 0, 0.45, 1], [0.45, 0, 1, 1]] : [[0, 0, 1, 0.55], [0, 0.55, 1, 1]]) : [[0, 0, 1, 1]];
          parts.forEach((r) => {
            const gp = 1.5;
            const a = Tr(u + r[0] * cell + gp, v + r[1] * cell + gp), b = Tr(u + r[2] * cell - gp, v + r[1] * cell + gp), cc = Tr(u + r[2] * cell - gp, v + r[3] * cell - gp), d = Tr(u + r[0] * cell + gp, v + r[3] * cell - gp);
            const col = palette[Math.floor(rng() * palette.length)];
            poly([a, b, cc, d], col);
            // Bewirtschaftungsstreifen
            if (rng() < 0.6) {
              g.strokeStyle = rng() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,40,0,0.10)'; g.lineWidth = Math.max(1, N / E * 4);
              const nn = 6 + Math.floor(rng() * 6);
              for (let k = 1; k < nn; k++) { const t = k / nn; const p1 = P(U.lerp(a[0], d[0], t), U.lerp(a[1], d[1], t)), p2 = P(U.lerp(b[0], cc[0], t), U.lerp(b[1], cc[1], t)); g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke(); }
            }
            // Hecken entlang einzelner Feldränder
            if (rng() < 0.28) {
              g.strokeStyle = '#3f7f34'; g.lineWidth = Math.max(1.5, N / E * 7); g.lineCap = 'round';
              const e = rng() < 0.5 ? [a, b] : [b, cc]; const p1 = P(e[0][0], e[0][1]), p2 = P(e[1][0], e[1][1]);
              g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke();
            }
          });
        }
      }
      md.forests.forEach((f) => {
        poly(f, '#3f8a3a');
        for (let i = 0; i < 40; i++) {
          const p = f[Math.floor(rng() * f.length)]; const q = P(p[0] + (rng() - 0.5) * 300, p[1] + (rng() - 0.5) * 300);
          g.fillStyle = 'rgba(40,90,40,0.35)'; g.beginPath(); g.arc(q[0], q[1], 3 + rng() * 6, 0, U.TAU); g.fill();
        }
      });
      // Seeufer
      const LC = md.lakeCenter; const shore = md.lake.map((p) => [U.lerp(LC[0], p[0], 1.025), U.lerp(LC[1], p[1], 1.06)]);
      poly(shore, '#e6eaa8'); poly(md.lake, '#3d9be0');
      md.villages.forEach((v) => { const q = P(v[0], v[1]); g.fillStyle = 'rgba(214,206,186,0.85)'; g.beginPath(); g.arc(q[0], q[1], (170 / E) * N, 0, U.TAU); g.fill(); });
      g.strokeStyle = '#d2cbb9'; g.lineWidth = Math.max(1.5, (9 / E) * N); g.lineCap = 'round';
      md.roads.forEach((r) => { g.beginPath(); r.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke(); });
      // Flugfeldbereich
      poly([[-360, -340], [1000, -340], [1000, 180], [-360, 180]], '#72b13c');
      this.groundMesh(X0, Z0, E, E, c, 0, -5);
      // feine Grasstruktur (wiederholte Kachel, multiplikativ) für die Nah- und Mittelsicht
      {
        const tc = document.createElement('canvas'); tc.width = tc.height = 256; const tg = tc.getContext('2d');
        tg.fillStyle = '#f4f4f4'; tg.fillRect(0, 0, 256, 256);
        const r2 = U.rng(5);
        for (let i = 0; i < 2600; i++) {
          const x = r2() * 256, y = r2() * 256, l = 3 + r2() * 7, v = Math.round(200 + r2() * 55);
          tg.strokeStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; tg.lineWidth = 1 + r2();
          tg.beginPath(); tg.moveTo(x, y); tg.lineTo(x + (r2() - 0.5) * 3, y - l); tg.stroke();
        }
        for (let i = 0; i < 40; i++) { const x = r2() * 256, y = r2() * 256, rr = 10 + r2() * 30; const gr = tg.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(225,225,225,0.6)'); gr.addColorStop(1, 'rgba(244,244,244,0)'); tg.fillStyle = gr; tg.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
        const tt = new T.CanvasTexture(tc); tt.wrapS = tt.wrapT = T.RepeatWrapping; tt.repeat.set(E / 24, E / 24); tt.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        const dg = new T.PlaneGeometry(E, E); dg.rotateX(-Math.PI / 2);
        const dmesh = new T.Mesh(dg, new T.MeshBasicMaterial({ map: tt, transparent: true, blending: T.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, fog: false }));
        dmesh.position.copy(this.V(X0 + E / 2, 0.08, Z0 + E / 2)); dmesh.renderOrder = -1.5; this.scene.add(dmesh);
      }
      // See als eigene Fläche
      const shape = new T.Shape(md.lake.map((p) => new T.Vector2(p[0], p[1])));
      const lg = new T.ShapeGeometry(shape); lg.rotateX(-Math.PI / 2); // (x, y) → (x, 0, -y)
      const lake = new T.Mesh(lg, new T.MeshToonMaterial({ color: 0x3d9be0, gradientMap: this.grad, depthWrite: false }));
      lake.position.y = 0.2; lake.renderOrder = -4; this.scene.add(lake);
      const inner = new T.Mesh(lg, new T.MeshToonMaterial({ color: 0x4fa8e6, gradientMap: this.grad, depthWrite: false }));
      inner.scale.set(0.8, 1, 0.62); inner.renderOrder = -3;
      inner.position.set(md.lakeCenter[0] * (1 - 0.8), 0.25, -md.lakeCenter[1] * (1 - 0.62)); this.scene.add(inner);
    },

    /* ---------- Flugfeld LSZK ---------- */
    buildAirfield() {
      const cfg = BG.config;
      const AX = -260, AZ = -275, AW = 1160, AD = 380;
      const ppm = this.q === 'low' ? 1.2 : 1.76;
      const c = document.createElement('canvas'); c.width = Math.round(AW * ppm); c.height = Math.round(AD * ppm);
      const g = c.getContext('2d');
      const P = (x, z) => [(x - AX) * ppm, (z - AZ) * ppm];
      const rect = (x0, z0, x1, z1, col) => { const a = P(x0, z0), b = P(x1, z1); g.fillStyle = col; g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); };
      const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w * ppm; g.lineJoin = 'round'; g.lineCap = 'butt'; g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke(); };
      g.fillStyle = '#72b13c'; g.fillRect(0, 0, c.width, c.height);
      // Mähstreifen in der Wiese
      for (let z = AZ; z < AZ + AD; z += 24) rect(AX, z, AX + AW, z + 12, 'rgba(255,255,255,0.05)');
      // Graspiste 30 mit Mähstreifen in Längsrichtung
      const S = cfg.field.runwayStart || 0, L = cfg.field.runwayLength, E = S + L, hw = cfg.field.runwayWidth / 2;
      rect(S - 24, -hw - 3, E + 24, hw + 3, '#5f9c31');
      for (let i = 0; i < 6; i++) rect(S - 20, -hw + i * (hw * 2 / 6), E + 20, -hw + (i + 1) * (hw * 2 / 6), i % 2 ? '#86c44a' : '#9bd35a');
      // Schwellenbalken und Bezeichnung
      for (let z = -hw + 3; z <= hw - 3; z += 4.4) { rect(S + 3, z - 1, S + 9, z + 1, '#ffffff'); rect(E - 9, z - 1, E - 3, z + 1, '#ffffff'); }
      const num = (txt, x, z, flip) => {
        const q = P(x, z); g.save(); g.translate(q[0], q[1]); g.scale(1, -1); g.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
        g.fillStyle = '#ffffff'; g.font = 'bold ' + Math.round(15 * ppm) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(txt, 0, 0); g.restore();
      };
      num('30', S + 22, 0, false); num('12', E - 22, 0, true);
      // Vorfeld, Rollwege, gelbe Linie
      rect(225, -72, 440, -138, '#a39d96');
      line(cfg.taxiPaved, 10, '#9a948d');
      line(cfg.taxiBackPaved, 10, '#9a948d');
      // Asphalt-Struktur
      const rng = U.rng(9);
      for (let i = 0; i < 900; i++) { const x = 225 + rng() * 215, z = -138 + rng() * 66; const q = P(x, z); g.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'; g.fillRect(q[0], q[1], 2, 2); }
      this.groundMesh(AX, AZ, AW, AD, c, 0.05, -2);
      this.buildApronDetail();

      const add = (m) => { this.scene.add(m); return m; };
      const toon = this.mats.toon;
      // Pistenrand-Markierungen (weisse Kegel)
      const mk = new T.InstancedMesh(new T.ConeGeometry(0.5, 0.7, 10), toon(PAL.white), 40);
      let n = 0; const dm = new T.Object3D();
      for (let x = S + 15; x <= E - 5 && n < 40; x += 46) { [-hw - 2, hw + 2].forEach((z) => { if (n >= 40) return; dm.position.copy(this.V(x, 0.35, z)); dm.updateMatrix(); mk.setMatrixAt(n++, dm.matrix); }); }
      mk.count = n; add(mk);
      // ---------- Gebäude im Stil der Illustrationen ----------
      this.buildBuildings(add);
      // Windsack
      const pole = this.mesh(new T.CylinderGeometry(0.09, 0.12, 7.2, 8), 0xe9e9e9, { cast: true }); pole.position.copy(this.V(470, 3.6, -40)); add(pole);
      const sock = new T.Group(); sock.position.copy(this.V(470, 7.0, -40));
      for (let i = 0; i < 5; i++) {
        const r0 = 0.55 - i * 0.065, r1 = 0.55 - (i + 1) * 0.065;
        const seg = this.mesh(new T.CylinderGeometry(r1, r0, 0.8, 14, 1, true), i % 2 ? PAL.white : 0xe24634, { mat: this.mats.toon(i % 2 ? PAL.white : 0xe24634, { side: T.DoubleSide }) });
        seg.rotation.z = -Math.PI / 2; seg.position.x = 0.4 + i * 0.8; sock.add(seg);
      }
      sock.rotation.y = U.rad(210); add(sock); this.sock = sock;
    },
    /** Fassadentextur: Wandfarbe mit Fensterbändern, Türen usw. */
    facade(wPx, hPx, draw) { const c = document.createElement('canvas'); c.width = wPx; c.height = hPx; const g = c.getContext('2d'); draw(g, wPx, hPx); const t = new T.CanvasTexture(c); t.anisotropy = 8; return t; },
    glassPane(g, x, y, w, h, frame) {
      const gr = g.createLinearGradient(x, y, x + w * 0.6, y + h); gr.addColorStop(0, '#9fd8f7'); gr.addColorStop(0.45, '#4fa6e3'); gr.addColorStop(1, '#2f7cc5');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(x + w * 0.15, y); g.lineTo(x + w * 0.35, y); g.lineTo(x + w * 0.1, y + h); g.lineTo(x - w * 0.1 < x ? x : x, y + h); g.closePath(); g.fill();
      if (frame) { g.strokeStyle = frame; g.lineWidth = Math.max(2, w * 0.04); g.strokeRect(x, y, w, h); }
    },
    /** Quader mit eigener Vorderseite (Richtung Vorfeld = Weltrichtung +z) */
    facadeBox(w, h, d, wallCol, frontTex, x, y, z, opt) {
      opt = opt || {};
      const geo = new T.BoxGeometry(w, h, d);
      const wall = this.mats.toon(wallCol);
      const front = frontTex ? new T.MeshToonMaterial({ color: 0xffffff, map: frontTex, gradientMap: this.grad }) : wall;
      const back = opt.backTex ? new T.MeshToonMaterial({ color: 0xffffff, map: opt.backTex, gradientMap: this.grad }) : wall;
      const side = opt.sideTex ? new T.MeshToonMaterial({ color: 0xffffff, map: opt.sideTex, gradientMap: this.grad }) : wall;
      const top = opt.topCol != null ? this.mats.toon(opt.topCol) : wall;
      // Reihenfolge: +x, −x, +y, −y, +z (Three = Welt −z, Rückseite), −z (Three = Welt +z, Vorderseite)
      const m = new T.Mesh(geo, [side, side, top, wall, back, front]);
      m.castShadow = true; m.receiveShadow = true;
      m.position.copy(this.V(x, y + h / 2, z));
      if (opt.outline !== 0) this.outlineGeo(m, opt.outline || 0.08, opt.outlineCol);
      this.scene.add(m); return m;
    },
    buildBuildings() {
      const toon = this.mats.toon, add = (m) => { this.scene.add(m); return m; };
      const OUT = 0x55616f;
      // ===== Hangars: hellgraue Wände, flaches Satteldach, braune Holz-Schiebetore =====
      const hangarFront = this.facade(1024, 256, (g, W, H) => {
        g.fillStyle = '#e2e6ea'; g.fillRect(0, 0, W, H);
        for (let x = 0; x < W; x += 10) { g.fillStyle = x % 20 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.25)'; g.fillRect(x, 0, 3, H); }
        const dx = W * 0.06, dw = W * 0.88, dy = H * 0.14;
        g.fillStyle = '#8e5a33'; g.fillRect(dx - 6, dy - 6, dw + 12, H - dy + 6);
        const panels = 6; for (let i = 0; i < panels; i++) {
          const px = dx + (dw / panels) * i, pw = dw / panels - 4;
          const gr = g.createLinearGradient(0, dy, 0, H); gr.addColorStop(0, '#b9804d'); gr.addColorStop(1, '#9c6a3d');
          g.fillStyle = gr; g.fillRect(px + 2, dy, pw, H - dy);
          g.strokeStyle = 'rgba(70,40,20,0.35)'; g.lineWidth = 2; for (let k = 1; k < 7; k++) { g.beginPath(); g.moveTo(px + 2 + (pw * k) / 7, dy); g.lineTo(px + 2 + (pw * k) / 7, H); g.stroke(); }
          g.strokeStyle = '#6e4424'; g.lineWidth = 4; g.strokeRect(px + 2, dy, pw, H - dy);
        }
        g.fillStyle = '#7b8794'; g.fillRect(dx - 10, dy - 16, dw + 20, 10);
      });
      const hangarSide = this.facade(512, 256, (g, W, H) => { g.fillStyle = '#e2e6ea'; g.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 10) { g.fillStyle = 'rgba(0,0,0,0.035)'; g.fillRect(x, 0, 3, H); } for (let i = 0; i < 3; i++) this.glassPane(g, 60 + i * 150, 60, 90, 50, '#dfe3e7'); });
      [205, 250, 295].forEach((hx) => {
        this.facadeBox(40, 8.6, 28, 0xe2e6ea, hangarFront, hx, 0, -178, { sideTex: hangarSide, outline: 0.1, outlineCol: OUT });
        // flaches Satteldach mit Überstand
        const s = new T.Shape(); s.moveTo(-15.2, 0); s.lineTo(15.2, 0); s.lineTo(0, 2.2); s.closePath();
        const rg = new T.ExtrudeGeometry(s, { depth: 41.6, bevelEnabled: false }); rg.translate(0, 0, -20.8); rg.rotateY(Math.PI / 2);
        const roof = new T.Mesh(rg, toon(0x7c8896)); roof.castShadow = true; roof.position.copy(this.V(hx, 8.6, -178)); this.outlineGeo(roof, 0.12, OUT); add(roof);
        const fasc = new T.Mesh(new T.BoxGeometry(41.8, 0.5, 30.6), toon(0x66717e)); fasc.position.copy(this.V(hx, 8.6, -178)); add(fasc);
      });
      // ===== Flughafengebäude: lang und flach, weisse Wände, blaue Fensterbänder, blaue Dachblende =====
      const termFront = (n) => this.facade(1024, 160, (g, W, H) => {
        g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, W, H);
        const ww = (W - 40) / n;
        for (let i = 0; i < n; i++) this.glassPane(g, 20 + i * ww + 4, H * 0.22, ww - 8, H * 0.5, '#f4f2ec');
        g.fillStyle = '#c9c4b8'; g.fillRect(0, H - 10, W, 10);
      });
      const terminal = (x, z, w, d, n, withDoor) => {
        const tex = termFront(n);
        if (withDoor) { const c = tex.image, g = c.getContext('2d'); const dw = c.width / n; g.fillStyle = '#5a6672'; g.fillRect(c.width / 2 - dw * 0.3, c.height * 0.22, dw * 0.6, c.height * 0.78 - 10); this.glassPane(g, c.width / 2 - dw * 0.26, c.height * 0.26, dw * 0.52, c.height * 0.6, '#5a6672'); tex.needsUpdate = true; }
        this.facadeBox(w, 4.4, d, 0xf4f2ec, tex, x, 0, z, { sideTex: termFront(2), outline: 0.07, outlineCol: OUT });
        // Flachdach mit blauer Blende und Überstand
        const roof = new T.Mesh(new T.BoxGeometry(w + 1.6, 0.7, d + 1.8), [toon(0x4f74b0), toon(0x4f74b0), toon(0x8d97a3), toon(0x4f74b0), toon(0x4f74b0), toon(0x4f74b0)]);
        roof.position.copy(this.V(x, 4.75, z)); roof.castShadow = true; this.outlineGeo(roof, 0.06, 0x2f4a78); add(roof);
      };
      terminal(398, -160, 30, 11, 7, true);
      terminal(318, -160, 14, 10, 3, false);
      // ===== Tower: beiger Sockel, Balkon mit Geländer, schräge Glaskanzel, dunkles Dach, Antennen =====
      const TX = 352, TZ = -158;
      const towerFront = this.facade(256, 512, (g, W, H) => {
        g.fillStyle = '#e9d7b3'; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(0,0,0,0.05)'; for (let y = 0; y < H; y += 32) g.fillRect(0, y, W, 2);
        this.glassPane(g, 40, 70, 176, 90, '#f4ecd9');
        this.glassPane(g, 40, 250, 70, 80, '#f4ecd9'); this.glassPane(g, 146, 250, 70, 80, '#f4ecd9');
        g.fillStyle = '#6b5a48'; g.fillRect(96, 380, 64, 132); this.glassPane(g, 104, 392, 48, 60, null);
      });
      const towerSide = this.facade(256, 512, (g, W, H) => { g.fillStyle = '#e2cfab'; g.fillRect(0, 0, W, H); this.glassPane(g, 50, 80, 156, 80, '#f4ecd9'); this.glassPane(g, 50, 260, 156, 80, '#f4ecd9'); });
      this.facadeBox(8.5, 10.5, 8.5, 0xe9d7b3, towerFront, TX, 0, TZ, { sideTex: towerSide, backTex: towerSide, outline: 0.08, outlineCol: OUT });
      // Balkonplatte
      const bal = new T.Mesh(new T.BoxGeometry(11, 0.45, 11), toon(0xf0ede6)); bal.position.copy(this.V(TX, 10.72, TZ)); bal.castShadow = true; this.outlineGeo(bal, 0.05, OUT); add(bal);
      // Geländer
      const railM = toon(0xffffff);
      for (const [dx, dz, w, d] of [[0, 5.4, 11, 0.08], [0, -5.4, 11, 0.08], [5.4, 0, 0.08, 11], [-5.4, 0, 0.08, 11]]) {
        const r = new T.Mesh(new T.BoxGeometry(w, 0.1, d), railM); r.position.copy(this.V(TX + dx, 11.95, TZ + dz)); add(r);
        const n = 12; for (let k = 0; k <= n; k++) { const t = k / n - 0.5; const p = new T.Mesh(new T.BoxGeometry(0.06, 1.0, 0.06), railM); p.position.copy(this.V(TX + dx + (w > 1 ? t * w : 0), 11.45, TZ + dz + (d > 1 ? t * d : 0))); add(p); }
      }
      // Glaskanzel (achteckig, oben breiter)
      const cabTex = this.facade(1024, 160, (g, W, H) => { const n = 8; for (let i = 0; i < n; i++) this.glassPane(g, (W / n) * i, 0, W / n, H, null); g.fillStyle = '#ffffff'; for (let i = 0; i <= n; i++) g.fillRect((W / n) * i - 5, 0, 10, H); g.fillRect(0, 0, W, 8); g.fillRect(0, H - 10, W, 10); });
      const cabG = new T.CylinderGeometry(4.9, 4.1, 3.4, 8, 1, true); cabG.rotateY(Math.PI / 8);
      const cab = new T.Mesh(cabG, new T.MeshToonMaterial({ map: cabTex, gradientMap: this.grad, side: T.DoubleSide })); cab.position.copy(this.V(TX, 12.65, TZ)); this.outline(cab, 0.05); add(cab);
      const cabFloor = new T.Mesh(new T.CylinderGeometry(4.1, 4.1, 0.2, 8), toon(0x55606c)); cabFloor.rotation.y = Math.PI / 8; cabFloor.position.copy(this.V(TX, 10.95, TZ)); add(cabFloor);
      const roofG = new T.CylinderGeometry(5.5, 5.7, 0.55, 8); roofG.rotateY(Math.PI / 8);
      const troof = new T.Mesh(roofG, toon(0x4a5561)); troof.position.copy(this.V(TX, 14.6, TZ)); troof.castShadow = true; this.outline(troof, 0.05); add(troof);
      const ant = (dx, dz, h) => { const m = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, h, 6), toon(0xd7dce2)); m.position.copy(this.V(TX + dx, 14.9 + h / 2, TZ + dz)); add(m); };
      ant(1.5, -1, 3.2); ant(-1.8, 0.6, 2.2);
      const beacon = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.45, 12), toon(0xf2a21b)); beacon.position.copy(this.V(TX - 0.6, 15.1, TZ - 1.6)); add(beacon);
      // ===== Tankstelle: rotes Dach mit heller Unterseite, weisse Zapfsäule mit rotem Feld =====
      const pumpX = 333.2, pumpZ = -95.8;
      const island = new T.Mesh(new T.BoxGeometry(2.4, 0.18, 1.6), toon(0xc9c6bf)); island.position.copy(this.V(pumpX, 0.09, pumpZ)); island.receiveShadow = true; add(island);
      const pumpTex = this.facade(128, 256, (g, W, H) => { g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, W, H); g.fillStyle = '#2b3138'; g.fillRect(22, 26, 84, 46); g.fillStyle = '#7fd18b'; g.fillRect(28, 32, 72, 16); g.fillStyle = '#e2312a'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, 150); g.lineTo(W, 110); g.lineTo(W, H); g.closePath(); g.fill(); g.fillStyle = '#e2312a'; g.fillRect(30, 84, 22, 22); });
      this.facadeBox(1.0, 2.0, 0.7, 0xf5f5f2, pumpTex, pumpX, 0.18, pumpZ, { backTex: pumpTex, outline: 0.03, outlineCol: OUT });
      const holster = new T.Mesh(new T.BoxGeometry(0.16, 0.3, 0.12), toon(0x2b3138)); holster.position.copy(this.V(pumpX - 0.35, 1.35, pumpZ + 0.42)); add(holster);
      // Poller
      [[-1.5, 0.75], [1.5, 0.75]].forEach(([dx, dz]) => { const p = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.9, 10), toon(0xe2312a)); p.position.copy(this.V(pumpX + dx, 0.45, pumpZ + dz)); p.castShadow = true; add(p); });
      this.pumpNozzle = this.V(pumpX - 0.35, 1.3, pumpZ + 0.45);
    },
    /** Vorfeld in hoher Auflösung: Asphalt, gelbe Rolllinie, weisse Randlinie */
    buildApronDetail() {
      const cfg = BG.config;
      const AX = 10, AZ = -150, AW = 450, AD = 160, ppm = this.q === 'low' ? 4 : 6;
      const c = document.createElement('canvas'); c.width = AW * ppm; c.height = AD * ppm; const g = c.getContext('2d');
      const P = (x, z) => [(x - AX) * ppm, (z - AZ) * ppm];
      const path = (pts) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); };
      g.clearRect(0, 0, c.width, c.height);
      // Asphaltflächen
      g.fillStyle = '#9b958e';
      const a0 = P(225, -138), a1 = P(440, -72); g.fillRect(a0[0], a0[1], a1[0] - a0[0], a1[1] - a0[1]);
      g.lineCap = 'butt'; g.lineJoin = 'round'; g.strokeStyle = '#9b958e'; g.lineWidth = 11 * ppm;
      path(cfg.taxiPaved); g.stroke(); path(cfg.taxiBackPaved); g.stroke();
      // Struktur
      const rng = U.rng(17), id = g.getImageData(0, 0, c.width, c.height), d = id.data;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { const n = (rng() - 0.5) * 6; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      g.putImageData(id, 0, 0);
      // weisse Randlinie entlang der Vorfeldkante zur Wiese
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 0.3 * ppm; g.lineCap = 'butt';
      g.beginPath(); const e0 = P(226, -73.2), e1 = P(439, -73.2); g.moveTo(e0[0], e0[1]); g.lineTo(e1[0], e1[1]); g.stroke();
      // gelbe Rolllinie mit dunklem Rand
      const yl = (pts) => { g.strokeStyle = 'rgba(60,50,20,0.35)'; g.lineWidth = 0.42 * ppm; path(pts); g.stroke(); g.strokeStyle = '#f6c200'; g.lineWidth = 0.28 * ppm; path(pts); g.stroke(); };
      g.lineCap = 'butt'; yl(cfg.taxiPaved); yl(cfg.taxiBackPaved);
      // Abstellposition
      g.strokeStyle = '#f6c200'; g.lineWidth = 0.25 * ppm; const s0 = P(318, -100), s1 = P(342, -100); g.beginPath(); g.moveTo(s0[0], s0[1]); g.lineTo(s1[0], s1[1]); g.stroke();
      const tex = new T.CanvasTexture(c); tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      const geo = new T.PlaneGeometry(AW, AD); geo.rotateX(-Math.PI / 2);
      const m = new T.Mesh(geo, new T.MeshToonMaterial({ map: tex, transparent: true, gradientMap: this.grad, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }));
      // PlaneGeometry nach rotateX: u entlang +x, v entlang −z (Three) = +z (Welt) → Bildzeile 0 bei Welt z = AZ + AD
      tex.flipY = false;
      m.position.copy(this.V(AX + AW / 2, 0.09, AZ + AD / 2)); m.receiveShadow = true; m.renderOrder = -1;
      this.scene.add(m);
    },
    outlineGeo(mesh, t, col) {
      const o = new T.Mesh(this.radialNormals(mesh.geometry), this.mats.outline(t, col));
      mesh.add(o); return o;
    },
    /** Satteldach (Prisma, First entlang X) */
    prism(w, h, d, col) {
      const s = new T.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
      const geo = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); geo.translate(0, 0, -w / 2); geo.rotateY(Math.PI / 2);
      const m = this.mesh(geo, col, { cast: true, receive: true });
      this.outlineGeo(m, 0.16); return m;
    },

    /* ---------- Bäume und Wälder ---------- */
    buildNature() {
      const md = BG.mapData; const rng = U.rng(4242);
      const n = { low: 1400, medium: 2600, high: 4000 }[this.q] || 2600;
      const leaf = [], con = [];
      const inPoly = BG.world.inPoly;
      const ok = (x, z) => !(x > -300 && x < 960 && z > -300 && z < 140) && !inPoly(x, z, md.lake);
      md.forests.forEach((f) => {
        const xs = f.map((p) => p[0]), zs = f.map((p) => p[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
        const cnt = Math.round(n * 0.08);
        for (let i = 0, tries = 0; i < cnt && tries < cnt * 5; tries++) {
          const x = U.lerp(x0, x1, rng()), z = U.lerp(z0, z1, rng());
          if (!inPoly(x, z, f)) continue;
          (rng() < 0.55 ? con : leaf).push([x, z, 0.85 + rng() * 0.5]); i++;
        }
      });
      // Baumreihen rund um das Flugfeld (wie in den Illustrationen)
      for (let x = -280; x < 980; x += 22 + rng() * 26) { leaf.push([x, -318 - rng() * 30, 0.9 + rng() * 0.4]); if (rng() < 0.6) con.push([x + 9, -340 - rng() * 20, 0.9 + rng() * 0.3]); if (rng() < 0.55) leaf.push([x + 5, 165 + rng() * 40, 0.8 + rng() * 0.4]); }
      // Einzelbäume und Hecken an Feldrändern
      while (leaf.length + con.length < n) {
        const x = 300 + (rng() - 0.5) * 10000, z = -700 + (rng() - 0.5) * 10000;
        if (!ok(x, z)) continue;
        const k = 1 + Math.floor(rng() * 5), a = rng() * U.TAU;
        for (let j = 0; j < k; j++) (rng() < 0.3 ? con : leaf).push([x + Math.cos(a) * j * 12, z + Math.sin(a) * j * 12, 0.7 + rng() * 0.5]);
      }
      const dm = new T.Object3D();
      const mkInst = (geo, col, list, yFn, sFn, outline, colors) => {
        const im = new T.InstancedMesh(geo, this.mats.toon(col), list.length);
        list.forEach((t, i) => {
          dm.position.copy(this.V(t[0], yFn(t), t[1])); dm.scale.copy(sFn(t)); dm.rotation.y = (t[0] * 13.37) % U.TAU; dm.updateMatrix();
          im.setMatrixAt(i, dm.matrix);
          if (colors) im.setColorAt(i, new T.Color(colors[Math.floor(Math.abs(t[0] * 7 + t[1] * 3)) % colors.length]));
        });
        if (colors) im.instanceColor.needsUpdate = true;
        im.castShadow = false; im.receiveShadow = false;
        this.scene.add(im);
        if (outline) {
          const om = new T.InstancedMesh(geo, this.mats.outline(outline, 0x2d5e2c), list.length);
          for (let i = 0; i < list.length; i++) { const m4 = new T.Matrix4(); im.getMatrixAt(i, m4); om.setMatrixAt(i, m4); }
          this.scene.add(om);
        }
        return im;
      };
      // Laubbaum: Krone aus fünf Kugelbüscheln (wie in den Illustrationen), zu einer Geometrie verbunden
      const merge = (parts) => {
        const pos = [], nor = [], idx = []; let off = 0;
        parts.forEach(([geo, m]) => { const gg = geo.clone(); gg.applyMatrix4(m); const ng = gg.index ? gg.toNonIndexed() : gg; const pa = ng.attributes.position, na = ng.attributes.normal; for (let i = 0; i < pa.count; i++) { pos.push(pa.getX(i), pa.getY(i), pa.getZ(i)); nor.push(na.getX(i), na.getY(i), na.getZ(i)); idx.push(off + i); } off += pa.count; });
        const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setIndex(idx); return out;
      };
      const ball = new T.IcosahedronGeometry(1, 1), M4 = (x, y, z, sc) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion(), new T.Vector3(sc, sc * 0.92, sc));
      const crown = merge([[ball, M4(0, 0.15, 0, 0.72)], [ball, M4(0.5, -0.12, 0.2, 0.55)], [ball, M4(-0.45, -0.1, 0.3, 0.55)], [ball, M4(0.1, -0.05, -0.5, 0.55)], [ball, M4(0.05, 0.62, 0.05, 0.5)]]);
      crown.computeBoundingSphere();
      mkInst(crown, 0xffffff, leaf, (t) => 6.2 * t[2], (t) => new T.Vector3(4.8 * t[2], 4.6 * t[2], 4.8 * t[2]), 0.05, PAL.tree);
      mkInst(new T.CylinderGeometry(0.22, 0.32, 1, 7), PAL.trunk, leaf, (t) => 1.6 * t[2], (t) => new T.Vector3(t[2], 3.2 * t[2], t[2]));
      // Nadelbaum: drei gestufte Kegel
      const cone = new T.ConeGeometry(1, 1, 9);
      const fir = merge([[cone, new T.Matrix4().compose(new T.Vector3(0, 0.55, 0), new T.Quaternion(), new T.Vector3(1, 1.1, 1))], [cone, new T.Matrix4().compose(new T.Vector3(0, 1.25, 0), new T.Quaternion(), new T.Vector3(0.78, 1.0, 0.78))], [cone, new T.Matrix4().compose(new T.Vector3(0, 1.9, 0), new T.Quaternion(), new T.Vector3(0.55, 0.9, 0.55))]]);
      mkInst(fir, 0xffffff, con, () => 0.8, (t) => new T.Vector3(3.0 * t[2], 5.2 * t[2], 3.0 * t[2]), 0.05, PAL.conifer);
      mkInst(new T.CylinderGeometry(0.2, 0.28, 1, 6), PAL.trunk, con, () => 0.6, (t) => new T.Vector3(t[2], 1.6 * t[2], t[2]));
    },

    /* ---------- Dörfer ---------- */
    buildVillages() {
      const md = BG.mapData; const rng = U.rng(515);
      const houses = [];
      md.villages.forEach((v, vi) => {
        const cnt = 14 + Math.floor(rng() * 8);
        for (let i = 0; i < cnt; i++) {
          const a = rng() * U.TAU, r = 20 + rng() * 150;
          houses.push({ x: v[0] + Math.cos(a) * r, z: v[1] + Math.sin(a) * r, w: 10 + rng() * 8, d: 8 + rng() * 5, h: 5 + rng() * 3, rot: 0.38 + (rng() < 0.5 ? 0 : Math.PI / 2), wc: PAL.wall[i % 4], rc: PAL.roof[Math.floor(rng() * 4)] });
        }
        if (vi % 2 === 0) this.church(v[0] + 30, v[1] - 10);
      });
      const dm = new T.Object3D();
      const boxG = new T.BoxGeometry(1, 1, 1); boxG.translate(0, 0.5, 0);
      const rs = new T.Shape(); rs.moveTo(-0.5, 0); rs.lineTo(0.5, 0); rs.lineTo(0, 1); rs.closePath();
      const roofG = new T.ExtrudeGeometry(rs, { depth: 1, bevelEnabled: false }); roofG.translate(0, 0, -0.5); roofG.rotateY(Math.PI / 2);
      const walls = new T.InstancedMesh(boxG, this.mats.toon(0xffffff), houses.length);
      const roofs = new T.InstancedMesh(roofG, this.mats.toon(0xffffff), houses.length);
      const wo = new T.InstancedMesh(this.radialNormals(boxG), this.mats.outline(0.03, 0x7a5a44), houses.length);
      const ro = new T.InstancedMesh(this.radialNormals(roofG), this.mats.outline(0.04, 0x7a3a2c), houses.length);
      houses.forEach((h, i) => {
        dm.position.copy(this.V(h.x, 0, h.z)); dm.rotation.set(0, h.rot, 0); dm.scale.set(h.w, h.h, h.d); dm.updateMatrix();
        walls.setMatrixAt(i, dm.matrix); wo.setMatrixAt(i, dm.matrix); walls.setColorAt(i, new T.Color(h.wc));
        dm.position.copy(this.V(h.x, h.h, h.z)); dm.scale.set(h.w + 1.2, 3 + (h.w % 2), h.d + 1.2); dm.updateMatrix();
        roofs.setMatrixAt(i, dm.matrix); ro.setMatrixAt(i, dm.matrix); roofs.setColorAt(i, new T.Color(h.rc));
      });
      walls.instanceColor.needsUpdate = true; roofs.instanceColor.needsUpdate = true;
      [walls, roofs, wo, ro].forEach((m) => this.scene.add(m));
    },
    church(x, z) {
      const g = new T.Group(); g.position.copy(this.V(x, 0, z)); g.rotation.y = 0.38;
      const nave = this.mesh(new T.BoxGeometry(22, 9, 11), 0xf8f5ee); nave.position.y = 4.5; this.outlineGeo(nave, 0.2); g.add(nave);
      const roof = this.prism(23, 5, 12.4, 0xa64b39); roof.position.y = 9; g.add(roof);
      const tower = this.mesh(new T.BoxGeometry(5, 22, 5), 0xf8f5ee); tower.position.set(-13, 11, 0); this.outlineGeo(tower, 0.2); g.add(tower);
      const spire = this.mesh(new T.ConeGeometry(3.6, 10, 4), 0x3f6c58); spire.rotation.y = Math.PI / 4; spire.position.set(-13, 27, 0); this.outline(spire, 0.15); g.add(spire);
      this.scene.add(g);
    },

    /* ---------- Hügel des Zürcher Oberlandes und gemaltes Alpenpanorama ---------- */
    buildFarLandscape() {
      const rng = U.rng(31);
      const hills = [[6500, 4200, 2200, 420], [8500, 1200, 2600, 560], [5200, -3800, 2000, 360], [-6500, 3800, 2400, 320], [-7000, -2600, 2600, 380],
        [9500, -2500, 2900, 620], [2500, 8000, 2600, 400], [-2500, -8000, 2800, 440], [11000, 5200, 3000, 680], [-9800, 600, 2600, 300], [3800, -8800, 2900, 520], [-4000, 7600, 2600, 360]];
      const hg = new T.SphereGeometry(1, 36, 12, 0, U.TAU, 0, Math.PI / 2);
      hills.forEach((h, i) => {
        const m = this.mesh(hg, i % 2 ? 0x68a64a : 0x72ae50);
        m.scale.set(h[2], h[3], h[2] * (0.75 + rng() * 0.4)); m.rotation.y = rng() * 3; m.position.copy(this.V(h[0], -2, h[1]));
        this.scene.add(m);
        const cap = this.mesh(hg, 0x3d8040); cap.scale.set(h[2] * 0.5, h[3] * 0.97, h[2] * 0.45); cap.position.copy(this.V(h[0] + h[2] * 0.18, -1, h[1])); this.scene.add(cap);
      });
      // nahe, bewaldete Hügel rund um das Flugfeld (ausserhalb der Platzrunde)
      const near = [[2200, -2400, 1100, 150], [3200, -600, 1000, 130], [2600, 900, 900, 110], [-2600, 1000, 1000, 120], [600, 1700, 1000, 110], [-3100, -1700, 1100, 140], [-900, 2600, 1200, 150]];
      // Wald auf den nahen Hügeln: viele runde Baumkronen und Tannen
      {
        const rng2 = U.rng(4711), crowns = [], firs = [];
        near.forEach((h) => {
          const n = Math.round(h[2] * h[2] / 1600);
          for (let k = 0; k < n; k++) {
            const a = rng2() * U.TAU, r = Math.sqrt(rng2()) * 0.85;
            const lx = Math.cos(a) * r * h[2], lz = -Math.sin(a) * r * h[2] * 0.8;
            if (rng2() < 0.35 && r < 0.55) continue; // Lichtungen/Wiesen
            const y = h[3] * Math.sqrt(Math.max(0, 1 - r * r)) - 3;
            (rng2() < 0.45 ? firs : crowns).push([h[0] + lx, y, h[1] + lz, 0.9 + rng2() * 0.8]);
          }
        });
        const dm = new T.Object3D(), colsL = [0x4f9a3c, 0x5aa642, 0x3f8a37, 0x66b04a], colsF = [0x2c6e38, 0x356f33, 0x2a6532];
        const crownG = new T.IcosahedronGeometry(1, 1), firG = new T.ConeGeometry(1, 2.6, 7); firG.translate(0, 1.3, 0);
        const put = (geo, list, colors, sc) => {
          const im = new T.InstancedMesh(geo, this.mats.toon(0xffffff), list.length);
          list.forEach((t, i) => { dm.position.copy(this.V(t[0], t[1] + sc[1] * t[3] * 0.5, t[2])); dm.scale.set(sc[0] * t[3], sc[1] * t[3], sc[0] * t[3]); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, new T.Color(colors[i % colors.length])); });
          im.instanceColor.needsUpdate = true; this.scene.add(im);
        };
        put(crownG, crowns, colsL, [9, 8]); put(firG, firs, colsF, [5, 7]);
      }
      near.forEach((h, i) => {
        const m = this.mesh(hg, i % 2 ? 0x5f9e3c : 0x67a843); m.scale.set(h[2], h[3], h[2] * 0.8); m.position.copy(this.V(h[0], -3, h[1])); m.receiveShadow = true; this.scene.add(m);
        const cap = this.mesh(hg, i % 2 ? 0x2f7334 : 0x37803a); cap.scale.set(h[2] * 0.62, h[3] * 1.03, h[2] * 0.5); cap.position.copy(this.V(h[0] + h[2] * 0.12, -2, h[1] - h[2] * 0.08)); this.scene.add(cap);
      });
      this.buildPanorama();
    },
    /** 360°-Panorama im Illustrationsstil: Alpen im Süden, bläuliche Hügelzüge, Waldkämme */
    buildPanorama() {
      const PW = { low: 2048, medium: 3072, high: 4096 }[this.q] || 3072, PH = 512;
      const c = document.createElement('canvas'); c.width = PW; c.height = PH;
      const g = c.getContext('2d'); const img = g.createImageData(PW, PH); const d = img.data;
      const TAU = U.TAU;
      // periodische Rauschfunktion (nahtlos über 360°)
      const wave = (u, terms) => terms.reduce((acc, t) => acc + t[1] * Math.sin(TAU * t[0] * u + t[2]), 0);
      const rnd = U.rng(808); const mk = (n, f0, amp) => Array.from({ length: n }, (_, i) => [f0 * (i + 1) + Math.floor(rnd() * 3), amp / (i + 1) * (0.6 + rnd() * 0.6), rnd() * TAU]);
      const tA = mk(7, 9, 1), tA2 = mk(5, 40, 0.35), tB = mk(5, 3, 1), tC = mk(6, 5, 1), tBump = mk(3, 160, 1);
      // Kompassrichtung → u (Zylinder: u = (ψ + 90°)/360°, ψ = 300° − Kurs)
      const uOf = (kurs) => ((((300 - kurs) + 90) % 360) + 360) % 360 / 360;
      const uS = uOf(170);
      const alpsW = (u) => { let du = Math.abs(u - uS); du = Math.min(du, 1 - du); return U.smooth(1 - du / 0.2); };
      const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
      const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const haze = hex(0xcbe7f7);
      const hillB = hex(0x6f9fc0), hillB2 = hex(0x5f93b0), hillC = hex(0x5f9e4c), forC = hex(0x3f7f3e);
      const base = PH * 0.86; // Horizontlinie im Bild
      // Gratfunktion (periodisch über 360°): Summe scharfer Grate → natürliche, nicht kantige Gipfel
      const mkR = (n, f0, seed) => { const r = U.rng(seed); return Array.from({ length: n }, (_, i) => ({ f: Math.round(f0 * Math.pow(2.07, i)) + Math.floor(r() * 2), a: Math.pow(0.38, i), p: r() * TAU })); };
      const ridge = (u, T_, oct) => { let s = 0, n = 0; const m = oct || T_.length; for (let i = 0; i < m; i++) { const t = T_[i]; const v = 1 - Math.abs(Math.sin(Math.PI * t.f * u + t.p)); s += t.a * Math.pow(v, 0.9); n += t.a; } return s / n; };
      const RF = mkR(5, 13, 11), RM = mkR(5, 19, 12), RS = mkR(4, 30, 13);
      // Gebirgsketten: [Gratfunktion, Höhe, Breite der Kette, Grundfarbe hell/dunkel, Schnee, Dunst]
      const ranges = [
        { R: RF, h: PH * 0.4, w: 0.3, lit: hex(0xa9bfe2), dark: hex(0x7d96c8), snow: true, haze: 0.3, slant: 0.22 },
        { R: RM, h: PH * 0.28, w: 0.24, lit: hex(0x93acd6), dark: hex(0x6a84b8), snow: true, haze: 0.18, slant: 0.3 },
        { R: RS, h: PH * 0.18, w: 0.3, lit: hex(0x7fa7c4), dark: hex(0x5f88aa), snow: false, haze: 0.12, slant: 0.4 },
      ];
      const env = (u, w) => { let dd = Math.abs(u - uS); dd = Math.min(dd, 1 - dd); return Math.pow(U.smooth(U.clamp(1 - dd / w, 0, 1)), 0.7); };
      const snowL = hex(0xffffff), snowS = hex(0xd6e2f5);
      for (let x = 0; x < PW; x++) {
        const u = x / PW;
        const tops = ranges.map((r) => { const e = env(u, r.w); return e < 0.01 ? null : base - 6 - r.h * e * (0.25 + 0.75 * ridge(u, r.R)); });
        const yB = base - PH * (0.085 + 0.04 * wave(u, tB));
        const yC = base - PH * (0.055 + 0.03 * wave(u, tC)) - Math.max(0, wave(u, tBump)) * 5;
        const yC0 = base - PH * 0.09;
        for (let y = 0; y < PH; y++) {
          let col = null, a = 0;
          if (y >= yC - 1) { const t = U.clamp((y - yC0) / (PH - yC0), 0, 1); col = mix(y - yC < 4 ? forC : hillC, hex(0x6aa838), U.smooth(Math.min(1, t * 3))); a = U.clamp(y - yC + 1, 0, 1); }
          if (a < 1 && y >= yB - 1) { const t = (y - yB) / Math.max(1, yC - yB); const c2 = mix(mix(hillB, hillB2, t), haze, 0.2); const a2 = U.clamp(y - yB + 1, 0, 1); col = col ? mix(c2, col, a) : c2; a = a + a2 * (1 - a); }
          // Gebirge von vorne (nah) nach hinten (fern)
          for (let k = ranges.length - 1; k >= 0 && a < 1; k--) {
            const top = tops[k]; if (top == null || y < top - 1) continue;
            const r = ranges[k], dy = (y - top) / PH;
            // Licht- und Schattenflanke nach der Steigung der (geglätteten) Gratlinie: Sonne von links
            const e = 2 / PW, sl = ridge(u + e, r.R, 2) - ridge(u - e, r.R, 2);
            const litSide = sl > 0;
            let c3 = litSide ? r.lit : r.dark;
            if (r.snow) {
              const depth = y - top, snowDepth = PH * (0.06 + 0.07 * ridge(u + 0.37, RS, 2)) * env(u, r.w);
              const gully = ridge(u * 1.7 + 0.21, RS, 3);
              if (depth < snowDepth * (0.7 + 0.9 * gully)) c3 = litSide ? snowL : snowS;
            }
            c3 = mix(c3, haze, r.haze + 0.45 * U.smooth(U.clamp((y - top) / (base - top + 1), 0, 1)));
            const a3 = U.clamp(y - top + 1, 0, 1);
            col = col ? mix(c3, col, a) : c3; a = a + a3 * (1 - a);
          }
          const i = (y * PW + x) * 4;
          if (col) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; }
          d[i + 3] = Math.round(a * 255);
        }
      }
      g.putImageData(img, 0, 0); this.panoCanvas = c;
      const tex = new T.CanvasTexture(c); tex.wrapS = T.RepeatWrapping; tex.anisotropy = 4;
      const R = 15000, Hc = 5600;
      const geo = new T.CylinderGeometry(R, R, Hc, 160, 1, true);
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.BackSide, fog: false, depthWrite: false }));
      m.position.set(300, Hc / 2 - Hc * 0.14 - 20, 700); m.renderOrder = -9; m.frustumCulled = false;
      this.scene.add(m); this.panorama = m;
    },
    /** Wiesenblumen am Vorfeld und am Pistenrand (wie im Vordergrund der Illustrationen) */
    buildFlowers() {
      const rng = U.rng(99), pts = [];
      const n = { low: 300, medium: 700, high: 1100 }[this.q] || 700;
      while (pts.length < n) {
        const x = 180 + rng() * 300, z = -150 + rng() * 140;
        const onApron = x > 222 && x < 443 && z > -141 && z < -69;
        const nearTaxi = Math.abs(z + 100) < 8 && x < 225;
        if (onApron || nearTaxi) continue;
        pts.push([x, z, rng() < 0.75 ? 0 : 1]);
      }
      for (let i = 0; i < n * 0.4; i++) { const x = (BG.config.field.runwayStart || 0) + rng() * BG.config.field.runwayLength, z = (rng() < 0.5 ? 1 : -1) * (24 + rng() * 25); pts.push([x, z, rng() < 0.7 ? 0 : 1]); }
      const dm = new T.Object3D();
      const head = new T.CircleGeometry(0.22, 10); head.rotateX(-Math.PI / 2);
      const kinds = [0xffd21f, 0xffffff];
      kinds.forEach((col, k) => {
        const list = pts.filter((p) => p[2] === k);
        const im = new T.InstancedMesh(head, new T.MeshBasicMaterial({ color: col }), list.length);
        list.forEach((p, i) => { dm.position.copy(this.V(p[0], 0.22 + rng() * 0.12, p[1])); dm.scale.setScalar(0.7 + rng() * 0.8); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); });
        this.scene.add(im);
      });
    },

    /* ---------- Wolken: weiche Cumuluswolken aus Kugelbüscheln, flache Unterseite ---------- */
    buildClouds() {
      const rng = U.rng(12); this.clouds = [];
      const n = { low: 16, medium: 26, high: 36 }[this.q] || 26;
      // eigenes Material: weiss oben, leicht bläulich-grau unten (weicher Verlauf, ohne Nebel)
      const mat = new T.ShaderMaterial({
        uniforms: { sun: { value: this.sunDir.clone() } },
        vertexShader: 'varying vec3 vN; varying float vY; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position,1.0); vY = position.y; gl_Position = projectionMatrix * viewMatrix * wp; }',
        fragmentShader: 'uniform vec3 sun; varying vec3 vN; varying float vY; void main(){ float l = dot(normalize(vN), normalize(sun)); float k = smoothstep(-0.35, 0.55, l); vec3 lit = vec3(1.0); vec3 sh = vec3(0.80, 0.86, 0.95); vec3 c = mix(sh, lit, k); c = mix(c, vec3(0.86, 0.9, 0.97), smoothstep(0.1, -0.35, vY) * 0.6); gl_FragColor = vec4(c, 1.0); }',
      });
      const ball = new T.IcosahedronGeometry(1, 2);
      for (let i = 0; i < n; i++) {
        const grp = new T.Group();
        const w = 260 + rng() * 420, puffs = 7 + Math.floor(rng() * 6);
        for (let k = 0; k < puffs; k++) {
          const t = puffs === 1 ? 0.5 : k / (puffs - 1);
          const r = w * (0.22 + 0.22 * Math.sin(Math.PI * t)) * (0.8 + rng() * 0.4);
          const m = new T.Mesh(ball, mat);
          m.scale.set(r, r * 0.85, r);
          m.position.set((t - 0.5) * w * 1.6, r * 0.35 + rng() * r * 0.25, (rng() - 0.5) * w * 0.5);
          grp.add(m);
        }
        // flache Unterseite: alles unterhalb y = 0 abschneiden durch Stauchung der unteren Kugelhälften
        grp.children.forEach((m) => { if (m.position.y - m.scale.y < 0) { const cut = m.scale.y - m.position.y; m.scale.y -= cut * 0.5; m.position.y += cut * 0.25; } });
        const ang = rng() * U.TAU, dist = 1800 + rng() * 8000;
        grp.position.copy(this.V(300 + Math.cos(ang) * dist, 650 + rng() * 700 + dist * 0.02, -700 + Math.sin(ang) * dist));
        grp.rotation.y = rng() * U.TAU;
        this.scene.add(grp); this.clouds.push(grp);
      }
    },
    /* ---------- Die HB-TDD ---------- */
    buildPlane() { return BG.hbtdd.build(this); },
    beam(a, b, r, col) {
      const A = new T.Vector3(...a), B = new T.Vector3(...b), len = A.distanceTo(B);
      const m = this.mesh(new T.CylinderGeometry(r, r, len, 8), col, { cast: true });
      m.position.copy(A).add(B).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize());
      return m;
    },

    /* ---------- Pilot ---------- */
    buildPilot() {
      const g = new T.Group();
      const legL = new T.Group(), legR = new T.Group();
      [legL, legR].forEach((lg, i) => { const l = this.mesh(new T.CylinderGeometry(0.09, 0.08, 0.85, 8), 0x22324f); l.position.y = -0.42; this.outline(l, 0.02); lg.add(l); lg.position.set(0, 0.9, i ? 0.12 : -0.12); g.add(lg); });
      const torso = this.mesh(new T.CylinderGeometry(0.19, 0.23, 0.72, 14), 0xf7f7f4); torso.position.y = 1.25; this.outline(torso, 0.02); g.add(torso);
      const head = this.mesh(new T.SphereGeometry(0.16, 16, 12), 0xf2c9a0); head.position.y = 1.75; this.outline(head, 0.02); g.add(head);
      const cap = this.mesh(new T.SphereGeometry(0.17, 16, 8, 0, U.TAU, 0, Math.PI / 2), 0x22324f); cap.position.y = 1.78; g.add(cap);
      const visor = this.mesh(new T.BoxGeometry(0.16, 0.02, 0.2), 0x22324f); visor.position.set(0.14, 1.79, 0); g.add(visor);
      g.legs = [legL, legR]; g.visible = false;
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(g); return g;
    },

    /* ---------- Kamera ---------- */
    planeWorld(local) { return this.plane.root.localToWorld(new T.Vector3(local[0], local[1], local[2])); },
    targetPose(mode, g, dt) {
      const ac = g.ac, root = this.plane.root;
      const P = root.position;
      const fwd = new T.Vector3(Math.cos(ac.heading), 0, -Math.sin(ac.heading));
      const right = new T.Vector3(Math.sin(ac.heading), 0, Math.cos(ac.heading));
      const up = new T.Vector3(0, 1, 0);
      const look = (eye, tgt, roll, fovH, cy) => {
        // Kamera blickt entlang −Z: Matrix4.lookAt liefert genau diese Ausrichtung
        const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye, tgt, new T.Vector3(0, 1, 0)));
        if (roll) q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), roll));
        return { pos: eye.clone(), quat: q, fovH, cy };
      };
      const mid = (this.top + this.bottom) / 2;
      if (this.debugCam) { const d = this.debugCam; const tg = d.target ? new T.Vector3(d.target[0], d.target[1], -d.target[2]) : d.rel ? this.planeWorld([-1.0, -0.25, 0]) : P.clone().add(new T.Vector3(0, 1, 0)); const ey = d.eye ? new T.Vector3(d.eye[0], d.eye[1], -d.eye[2]) : d.rel ? this.planeWorld(d.rel) : P.clone().add(new T.Vector3(d.off[0], d.off[1], -d.off[2])); return look(ey, tg, 0, d.fov || 50, d.cy || mid); }
      switch (mode) {
        case 'cockpit': {
          const L = BG.cockpit.prepare(this.W, this.H, Math.min(this.H * 0.56, Math.max(this.H * 0.4, this.bottom + 26)), dt);
          const eye = this.planeWorld(BG.hbtdd.anchors.eye);
          const q = root.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(0, -Math.PI / 2, 0)));
          return { pos: eye, quat: q, fovH: 76, cy: L.horizonY };
        }
        case 'side': {
          const eye = P.clone().addScaledVector(right, 10.5).addScaledVector(fwd, 4.5).add(new T.Vector3(0, 2.4 + Math.sin(this.t * 0.2) * 0.3, 0));
          return look(eye, P.clone().addScaledVector(fwd, -0.8).add(new T.Vector3(0, 0.9, 0)), 0, 62, mid);
        }
        case 'boardDolly': {
          const eye = P.clone().addScaledVector(right, 4.2).addScaledVector(fwd, 1.6).add(new T.Vector3(0, 1.9, 0));
          return look(eye, this.planeWorld([0.5, 0.3, -0.2]), 0, 60, mid);
        }
        case 'orbit': {
          const a = ac.heading + 2.4 + this.t * 0.08;
          const eye = P.clone().add(new T.Vector3(Math.cos(a) * 19, 4.5, -Math.sin(a) * 19));
          return look(eye, P.clone().add(new T.Vector3(0, 1.1, 0)), 0, 58, mid);
        }
        case 'fixed': {
          if (!this.fixedPos) this.fixedPos = this.camera.position.clone().add(new T.Vector3(0, 4, 0));
          return look(this.fixedPos, P, 0, 55, mid);
        }
        case 'chase': default: {
          if (this.chaseYaw == null) this.chaseYaw = ac.heading;
          this.chaseYaw = U.lerpAngle(this.chaseYaw, ac.heading, 1 - Math.exp(-2.0 * dt));
          const cf = new T.Vector3(Math.cos(this.chaseYaw), 0, -Math.sin(this.chaseYaw));
          const cr = new T.Vector3(Math.sin(this.chaseYaw), 0, Math.cos(this.chaseYaw));
          const air = !ac.onGround;
          const dist = air ? 14.5 : 12, h = air ? 3.6 : 3.2, side = air ? -3.6 : -3.0;
          const eye = P.clone().addScaledVector(cf, -dist).addScaledVector(cr, side).add(new T.Vector3(0, h, 0));
          if (eye.y < 1.8) eye.y = 1.8;
          const tgt = P.clone().addScaledVector(cf, air ? 12 : 8).add(new T.Vector3(0, air ? 0.3 : 0.9, 0));
          return look(eye, tgt, -ac.bank * 0.28, air ? 62 : 64, mid + (air ? 0 : 10));
        }
      }
    },
    updateCamera(g, dt) {
      const cam = g.cam;
      if (cam.mode !== this.lastMode) {
        this.fromPose = this.curPose ? { pos: this.curPose.pos.clone(), quat: this.curPose.quat.clone(), fovH: this.curPose.fovH, cy: this.curPose.cy } : null;
        if (cam.mode !== 'fixed') this.fixedPos = null;
        if (cam.mode === 'fixed' && this.lastMode === 'cockpit') {
          const ac = g.ac; const P = this.plane.root.position;
          this.fixedPos = P.clone().add(new T.Vector3(-Math.cos(ac.heading) * 34 + Math.sin(ac.heading) * 10, 12, Math.sin(ac.heading) * 34 + Math.cos(ac.heading) * 10));
        }
        if (cam.mode !== 'chase') this.chaseYaw = null;
        this.lastMode = cam.mode;
      }
      let p = this.targetPose(cam.mode, g, dt);
      if (this.fromPose && cam.blendT < 1) {
        const k = cam.k, f = this.fromPose;
        p = { pos: f.pos.clone().lerp(p.pos, k), quat: f.quat.clone().slerp(p.quat, k), fovH: U.lerp(f.fovH, p.fovH, k), cy: U.lerp(f.cy, p.cy, k) };
      }
      this.curPose = p;
      const c = this.camera;
      c.position.copy(p.pos); c.quaternion.copy(p.quat);
      if (cam.shakeX || cam.shakeY) { c.rotateY(cam.shakeX * 0.002); c.rotateX(cam.shakeY * 0.002); }
      const aspect = this.W / this.H;
      c.fov = U.deg(2 * Math.atan(Math.tan(U.rad(p.fovH) / 2) / aspect));
      c.aspect = aspect;
      c.near = cam.mode === 'cockpit' ? 0.3 : 0.6;
      c.setViewOffset(this.W, this.H, 0, this.H / 2 - p.cy, this.W, this.H);
      c.updateProjectionMatrix();
    },

    /* ---------- Bild für Bild ---------- */
    render(g, dt) {
      if (!this.ready) return;
      this.t += dt;
      const ac = g.ac, P = this.plane;
      g.cam.update(ac, dt);
      const b = BG.ui.sceneBounds();
      this.top = U.approach(this.top, b.top, 4, dt); this.bottom = U.approach(this.bottom, b.bottom, 4, dt);
      // Flugzeug
      P.root.position.set(ac.x, ac.y, -ac.z);
      P.root.rotation.set(ac.bank, ac.heading, ac.pitch);
      P.root.visible = ac.visible;
      P.blades.rotation.x = ac.prop;
      const spin = ac.rpm > 420;
      P.disc.visible = spin; P.ring.visible = spin;
      P.disc.material.opacity = U.clamp(0.1 + ac.rpm / 2600 * 0.18, 0.1, 0.28);
      P.blades.children.forEach((bl) => { bl.material.transparent = spin; bl.material.opacity = spin ? 0.25 : 1; });
      P.doorPivot.rotation.y = ac.door * 1.15;
      // Pilot
      const pl = this.pilot, gp = g.pilot;
      pl.visible = !!(gp && gp.visible) && g.cam.mode !== 'cockpit';
      if (pl.visible) {
        const from = this.planeWorld([1.6, -1.32, 7.5]), to = this.planeWorld(BG.hbtdd.anchors.doorFoot);
        pl.position.lerpVectors(from, to, U.clamp(gp.p, 0, 1)); pl.position.y = 0;
        pl.rotation.y = Math.atan2(-(to.z - from.z), to.x - from.x);
        const sw = gp.p < 1 ? Math.sin(gp.phase * 9) * 0.5 : 0;
        pl.legs[0].rotation.z = sw; pl.legs[1].rotation.z = -sw;
      }
      // Tankschlauch
      if (g.hose > 0.02 && !this.hose) {
        const a = this.pumpNozzle, bb = this.planeWorld(BG.hbtdd.anchors.fuelCap);
        const curve = new T.CatmullRomCurve3([a, new T.Vector3(U.lerp(a.x, bb.x, 0.35), 0.4, U.lerp(a.z, bb.z, 0.35)), new T.Vector3(U.lerp(a.x, bb.x, 0.75), 1.1, U.lerp(a.z, bb.z, 0.75)), bb]);
        this.hose = new T.Mesh(new T.TubeGeometry(curve, 30, 0.045, 6), this.mats.toon(0x1f2124)); this.scene.add(this.hose);
      }
      if (this.hose) this.hose.visible = g.hose > 0.5;
      // Windsack flattert
      if (this.sock) { this.sock.rotation.z = -0.12 + Math.sin(this.t * 2.1) * 0.04; this.sock.rotation.y = U.rad(210) + Math.sin(this.t * 0.7) * 0.06; }
      // Wolken ziehen
      this.clouds.forEach((c) => { c.position.x += dt * 2.5; });
      // Kamera, Licht, Himmel
      this.updateCamera(g, dt);
      this.sky.position.copy(this.camera.position);
      const tgt = this.plane.root.position;
      this.sun.target.position.copy(tgt); this.sun.position.copy(tgt).addScaledVector(this.sunDir, 250);
      const nearPlane = this.camera.position.distanceTo(tgt) < 4.5 && g.cam.mode === 'cockpit' && g.cam.blendT > 0.5;
      if (nearPlane) P.root.visible = false;
      this.fx.update(dt);
      this.renderer.render(this.scene, this.camera);
      // Cockpit-Overlay
      const ctx = this.octx, a = g.cam.cockpitAlpha;
      ctx.setTransform(this.odpr, 0, 0, this.odpr, 0, 0);
      ctx.clearRect(0, 0, this.W, this.H);
      this.overlay.style.opacity = a.toFixed(3);
      if (a > 0.01) BG.cockpit.draw(ctx, this.W, this.H, { ac, power: g.power, time: this.t, dt: 0, view: null });
    },
    /* ---------- Effekte für die Spielregie ---------- */
    wheelDust(col) {
      const ac = BG.game.ac;
      const p = this.planeWorld([0.1, -1.25, (Math.random() < 0.5 ? 1 : -1) * 1.27]);
      this.fx.emit(p, new T.Vector3(-Math.cos(ac.heading) * 2 + (Math.random() - 0.5), 0.6 + Math.random(), Math.sin(ac.heading) * 2 + (Math.random() - 0.5)), col, 0.5, 1.4, 1.0);
    },
    exhaust() {
      for (let i = 0; i < 12; i++) { const p = this.planeWorld(BG.hbtdd.anchors.exhaust); this.fx.emit(p, new T.Vector3((Math.random() - 0.5) * 1.5, 0.6 + Math.random(), (Math.random() - 0.5) * 1.5), '#8a8f96', 0.35, 1.2, 1.6); }
    },
    crashPuff(p) {
      const c = new T.Vector3(p.x, 3, -p.z);
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * U.TAU, s = 6 + Math.random() * 16;
        this.fx.emit(c, new T.Vector3(Math.cos(a) * s, 6 + Math.random() * 14, Math.sin(a) * s), ['#d9c7a5', '#e9dcc0', '#c9b48e', '#f3ead6'][i % 4], 9 + Math.random() * 8, 9, 3.6 + Math.random() * 1.4);
      }
    },
  };

  /* ---------- Partikel (Staub, Gras, Abgas, Puff-Wolke) ---------- */
  function FX(scene) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 4, 32, 32, 31); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.65, 'rgba(255,255,255,0.85)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    const tex = new T.CanvasTexture(c);
    this.pool = []; this.live = [];
    for (let i = 0; i < 160; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); this.pool.push(s); }
  }
  FX.prototype.emit = function (pos, vel, color, size, grow, life) {
    const s = this.pool.pop(); if (!s) return;
    s.visible = true; s.position.copy(pos); s.material.color.set(color); s.material.opacity = 0.85;
    this.live.push({ s, v: vel.clone(), size, grow, life, t: 0 });
  };
  FX.prototype.update = function (dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i]; p.t += dt;
      if (p.t >= p.life) { p.s.visible = false; this.pool.push(p.s); this.live.splice(i, 1); continue; }
      p.v.multiplyScalar(Math.exp(-1.2 * dt)); p.v.y -= 0.6 * dt;
      p.s.position.addScaledVector(p.v, dt);
      const sz = p.size + p.grow * p.t; p.s.scale.set(sz, sz, 1);
      p.s.material.opacity = 0.85 * (1 - p.t / p.life);
    }
  };
  FX.prototype.clear = function () { this.live.forEach((p) => { p.s.visible = false; this.pool.push(p.s); }); this.live = []; };

  BG.scene = S;
})();
