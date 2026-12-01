/* physics.js – vereinfachte, glaubwürdige Flugphysik der HB-TDD
 * Der Spieler steuert nur seitlich (Steuerhorn links/rechts). Leistung, Geschwindigkeit,
 * Steig-/Sinkflug, Klappen, Abheben und Aufsetzen übernimmt das Spiel.
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;
  const G = 9.81;
  const GEAR_H = 1.32; // Höhe des Bezugspunkts über Grund bei stehendem Flugzeug

  class Aircraft {
    constructor() { this.reset(); }
    reset() {
      const p = BG.config.field.parking;
      this.x = p.x; this.z = p.z; this.y = GEAR_H; this.heading = p.heading;
      this.bank = 0; this.pitch = 0; this.speed = 0; this.vs = 0;
      this.yoke = 0; this.steerInput = 0;
      this.onGround = true; this.rpm = 0; this.targetRpm = 0; this.engineOn = false;
      this.prop = 0; this.flaps = 0; this.door = 0; this.visible = true;
      this.mode = 'parked'; // parked | taxi | takeoff | air | landing | rollout | crash | brake
      this.targetSpeed = 0; this.targetAlt = GEAR_H; this.brakes = true;
      this.crashT = 0; this.bump = 0; this.turnRate = 0;
    }
    get agl() { return this.y - GEAR_H; }
    /** Gesamte Steuerung pro Zeitschritt */
    update(dt, steer) {
      const cfg = BG.config.flight;
      const sens = BG.settings.get('sensitivity');
      // Steuerhorn folgt der Eingabe sanft und kehrt beim Loslassen zurück
      this.yoke = U.approach(this.yoke, U.clamp(steer, -1, 1), steer === 0 ? 3.2 : 4.5 * sens, dt);

      // Motor
      this.rpm = U.approach(this.rpm, this.engineOn ? this.targetRpm : 0, this.engineOn ? 1.6 : 0.9, dt);
      if (!this.engineOn && this.rpm < 25) this.rpm = 0;
      this.prop += (this.rpm / 60) * U.TAU * dt;

      // Geschwindigkeit
      const accUp = this.mode === 'takeoff' ? 2.6 : 1.6;
      const accDn = this.onGround ? (this.brakes ? 3.4 : 1.3) : 1.2;
      const dv = this.targetSpeed - this.speed;
      this.speed += U.clamp(dv, -accDn * dt, accUp * dt);
      if (this.speed < 0.02 && this.targetSpeed === 0) this.speed = 0;

      if (this.mode === 'crash') return this.updateCrash(dt);

      // Seitliche Steuerung
      if (this.onGround) {
        this.bank = U.approach(this.bank, 0, 6, dt);
        const k = U.clamp(this.speed / 3, 0, 1) * (this.speed > 12 ? U.clamp(10 / this.speed, 0.25, 1) : 1);
        this.turnRate = this.yoke * cfg.groundSteerRate * k * (0.75 + 0.25 * sens);
        this.heading = U.wrap(this.heading - this.turnRate * dt);
      } else {
        const maxBank = U.rad(cfg.maxBankDeg) * (0.8 + 0.2 * sens);
        const targetBank = this.yoke * maxBank;
        this.bank = U.approach(this.bank, targetBank, 2.0, dt);
        this.turnRate = (G * Math.tan(this.bank)) / Math.max(this.speed, 15);
        this.heading = U.wrap(this.heading - this.turnRate * dt);
      }

      // Vertikal
      if (this.mode === 'takeoff' && this.onGround) {
        const rot = U.clamp((this.speed - cfg.rotateSpeed) / 3, 0, 1);
        this.pitch = U.approach(this.pitch, rot * U.rad(8), 3, dt);
        if (this.speed >= cfg.liftoffSpeed) { this.onGround = false; this.mode = 'air'; this.vs = 1.5; }
      } else if (!this.onGround) {
        const err = this.targetAlt - this.y;
        const vsMax = this.mode === 'landing' ? 3.2 : 4.2;
        let wantVs = U.clamp(err * 0.32, -vsMax, vsMax);
        if (this.mode === 'landing' && this.agl < 9) wantVs = Math.max(wantVs, -0.6 - this.agl * 0.12); // Abfangen
        this.vs = U.approach(this.vs, wantVs, 1.4, dt);
        this.y += this.vs * dt;
        const aoa = U.rad(3) + (this.mode === 'landing' ? U.rad(2) : 0);
        this.pitch = U.approach(this.pitch, Math.atan2(this.vs, Math.max(this.speed, 10)) + aoa, 3, dt);
        if (this.y <= GEAR_H) {
          this.y = GEAR_H;
          if (this.mode === 'landing' || this.mode === 'rollout') {
            this.onGround = true; this.mode = 'rollout'; this.vs = 0; this.bump = 1;
            BG.store.emit('touchdown');
          }
        }
      } else {
        this.y = GEAR_H; this.vs = 0;
        this.pitch = U.approach(this.pitch, 0, 4, dt);
      }
      this.bump = U.approach(this.bump, 0, 5, dt);

      // Bewegung
      this.x += Math.cos(this.heading) * this.speed * dt;
      this.z += Math.sin(this.heading) * this.speed * dt;
    }
    startCrash() {
      this.mode = 'crash'; this.crashT = 0; this.engineOn = false;
      this.crashBank = this.bank + (this.bank >= 0 ? 0.6 : -0.6);
    }
    updateCrash(dt) {
      this.crashT += dt;
      this.bank = U.approach(this.bank, this.crashBank, 1.2, dt);
      this.vs = Math.max(-26, this.vs - 5.5 * dt);
      this.pitch = U.approach(this.pitch, U.rad(-22), 1.2, dt);
      this.speed = Math.max(this.speed, 28);
      this.heading = U.wrap(this.heading - ((G * Math.tan(this.bank * 0.5)) / this.speed) * dt);
      this.y += this.vs * dt;
      this.x += Math.cos(this.heading) * this.speed * dt;
      this.z += Math.sin(this.heading) * this.speed * dt;
      if (this.y < 2.2 && this.visible) { this.visible = false; BG.store.emit('crashGround', { x: this.x, z: this.z }); }
    }
  }

  BG.GEAR_H = GEAR_H;
  BG.Aircraft = Aircraft;
})();
