/* navigation.js – Routen, Wegpunkte, Führung (Richtungspfeil) und Flugkorridor */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;

  class Route {
    constructor(points) {
      this.p = points.map((q) => ({ x: q[0], z: q[1] }));
      this.cum = [0];
      this.segLen = [];
      this.dir = [];
      for (let i = 0; i < this.p.length - 1; i++) {
        const dx = this.p[i + 1].x - this.p[i].x, dz = this.p[i + 1].z - this.p[i].z;
        const L = Math.hypot(dx, dz);
        this.segLen.push(L);
        this.dir.push({ x: dx / L, z: dz / L, h: Math.atan2(dz, dx) });
        this.cum.push(this.cum[i] + L);
      }
      this.length = this.cum[this.cum.length - 1];
    }
    segAt(s) {
      for (let i = 0; i < this.segLen.length; i++) if (s <= this.cum[i + 1]) return i;
      return this.segLen.length - 1;
    }
    pointAt(s) {
      s = U.clamp(s, 0, this.length);
      const i = this.segAt(s); const t = (s - this.cum[i]) / this.segLen[i];
      return { x: U.lerp(this.p[i].x, this.p[i + 1].x, t), z: U.lerp(this.p[i].z, this.p[i + 1].z, t), seg: i };
    }
    headingAt(s) { return this.dir[this.segAt(U.clamp(s, 0, this.length))].h; }
    sAtSegment(seg, frac) { return this.cum[seg] + this.segLen[seg] * frac; }
    /** Projektion auf die Route; sucht nur in einem Fenster um sHint (verhindert Sprünge an Kreuzungen) */
    project(x, z, sHint, back, ahead) {
      const sMin = Math.max(0, sHint - back), sMax = Math.min(this.length, sHint + ahead);
      let best = null;
      for (let i = 0; i < this.segLen.length; i++) {
        if (this.cum[i + 1] < sMin || this.cum[i] > sMax) continue;
        const a = this.p[i], d = this.dir[i];
        let t = (x - a.x) * d.x + (z - a.z) * d.z;
        const s0 = this.cum[i];
        t = U.clamp(t, Math.max(0, sMin - s0), Math.min(this.segLen[i], sMax - s0));
        const px = a.x + d.x * t, pz = a.z + d.z * t;
        const dist = Math.hypot(x - px, z - pz);
        if (!best || dist < best.dist) {
          // seitliche Ablage: positiv = links der Route
          const lat = -(x - px) * d.z + (z - pz) * d.x;
          best = { s: s0 + t, dist, lat, seg: i, x: px, z: pz };
        }
      }
      return best;
    }
  }

  /** Führungsrechner für die aktuell aktive Route */
  class Navigator {
    constructor() { this.route = null; this.s = 0; this.kind = 'none'; }
    setRoute(points, kind, s0) {
      this.route = new Route(points);
      this.kind = kind; // taxi | pattern | taxiback
      this.s = s0 || 0;
      this.dev = 0; this.lat = 0; this.outTime = 0; this.wrongTime = 0;
      this.desired = this.route.dir[0].h;
      this.relAngle = 0;
    }
    lookahead(speed) {
      if (this.kind === 'pattern') return U.clamp(speed * 11, 220, 520);
      return 18;
    }
    update(ac, dt) {
      if (!this.route) return;
      const pr = this.route.project(ac.x, ac.z, this.s, this.kind === 'pattern' ? 250 : 20, this.kind === 'pattern' ? 900 : 60);
      if (pr && pr.s >= this.s - 5) this.s = Math.max(this.s, pr.s);
      this.dev = pr ? pr.dist : 0;
      this.lat = pr ? pr.lat : 0;
      const L = this.lookahead(ac.speed);
      const tgt = this.route.pointAt(this.s + L);
      // Bei grosser Ablage zuerst zurück zur Route führen
      this.desired = Math.atan2(tgt.z - ac.z, tgt.x - ac.x);
      this.relAngle = U.wrap(this.desired - ac.heading);
      this.trackAngle = Math.abs(U.wrap(ac.heading - this.route.headingAt(this.s)));
      this.remaining = this.route.length - this.s;
      this.seg = this.route.segAt(this.s);
    }
    /** Korridorprüfung – liefert 'ok' | 'warn' | 'fail' */
    corridor(c, dt, ac) {
      const d = this.dev;
      let st = 'ok';
      if (d > c.warn) st = 'warn';
      if (d > c.fail) { this.outTime += dt; } else { this.outTime = Math.max(0, this.outTime - dt * 2); }
      if (d > c.hard || this.outTime > c.failTime) st = 'fail';
      const wrongLim = U.rad(BG.config.flight.wrongWayDeg);
      if (this.trackAngle > wrongLim && ac.speed > 3) {
        this.wrongTime += dt; if (this.wrongTime > 2) st = st === 'fail' ? st : 'warn';
        if (this.wrongTime > BG.config.flight.wrongWayTime) st = 'fail';
      } else this.wrongTime = Math.max(0, this.wrongTime - dt);
      return st;
    }
    /** Steuerausgabe für den Autopiloten (-1..1, rechts positiv) */
    apSteer(ac) {
      // rechts = Kurs abnehmend (relAngle negativ)
      if (ac.onGround) return U.clamp(-this.relAngle * 2.6, -1, 1);
      const wantBank = U.clamp(-this.relAngle * 1.6, -1, 1) * U.rad(BG.config.flight.maxBankDeg);
      return U.clamp((wantBank / U.rad(BG.config.flight.maxBankDeg)), -1, 1);
    }
  }

  BG.Route = Route;
  BG.nav = new Navigator();
})();
