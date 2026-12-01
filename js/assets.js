/* assets.js – Grafiken aus den Illustrationen (assets/images) laden und beschreiben
 * Alle Koordinaten beziehen sich auf die Pixel der jeweiligen Bilddatei.
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});

  const FILES = {
    // Titel- und Menübilder
    start: 'start.jpg', fueling: 'fueling.jpg', flight: 'flight.jpg', apron: 'apron.jpg', airfield: 'airfield.jpg',
    // Szenen-Karten (Flugzeug ist Teil des Bildes)
    cardRoll: 'card_roll.jpg', cardTaxi: 'card_taxi.jpg',
    // Cockpit
    cockpit: 'cockpit_frame.png', yokeL: 'yoke_L.png', yokeR: 'yoke_R.png',
    viewAir: 'view_air.jpg', viewRunway: 'view_runway.jpg', viewFinal: 'view_final.jpg',
    // Flugzeug (freigestellt)
    planeFly: 'plane_fly.png', planeClimb: 'plane_climb.png', planeBank: 'plane_bank.png', planePark: 'plane_park.png',
    // Landschaften
    landUp: 'land_up.jpg', landCross: 'land_cross.jpg', landAirfield: 'land_airfield.jpg', landBase: 'land_base.jpg',
    apronBg: 'apron_bg.jpg', apronGround: 'apron_ground.jpg',
    cloud1: 'cloud1.png', cloud2: 'cloud2.png', cloud3: 'cloud3.png',
  };

  const META = {
    // Karten: Motiv-Rechteck [x, y, w, h], Fokus für Kamerafahrten
    cards: {
      fueling: { subject: [0, 236, 480, 210], door: [300, 318], walkFrom: [470, 478], walkTo: [300, 446], pilotH: 96 },
      start: { subject: [0, 280, 470, 212] },
      cardRoll: { subject: [16, 70, 560, 216] },
      cardTaxi: { subject: [0, 262, 480, 230] },
      apron: { subject: [0, 280, 470, 212] },
    },
    // Freigestellte Flugzeuge: Nabe des Propellers (Sprite-Koordinaten) und Bildbreite der Spannweite
    planes: {
      planeFly: { hub: [403, 92], prop: 'disc', r: 64 },
      planeClimb: { hub: [418, 66], prop: 'disc', r: 50 },
      planeBank: { hub: [252, 124], prop: 'disc', r: 34 },
      planePark: { hub: [426, 88], prop: 'blades', r: 60, wheelsY: 196 },
    },
    // Cockpit (Bild 480×640)
    cockpit: {
      glare: 330, horizon: 205, pfd: [118, 371, 81, 61], mfd: [295, 371, 93, 61],
      gauges: [[72, 401, 21], [74, 453, 20], [243, 395, 21]],
      yokeL: { at: [41, 472], pivot: [125, 548] }, yokeR: { at: [286, 472], pivot: [369, 548] },
      hub: [240, 330],
    },
    // Aussicht durch die Frontscheibe: Bildzeile, an der die Textur im Cockpitbild beginnt, und Horizont
    views: {
      viewAir: { row: 188, horizon: 250, sky: ['#1f8ff7', '#7fc4f8'], bottomFill: '#6aa63e' },
      viewRunway: { row: 128, horizon: 200, sky: ['#2b9af5', '#a8dcf8'], bottomFill: '#8bc43a', target: [640, 0] },
      viewFinal: { row: 186, horizon: 214, sky: ['#2b9af5', '#a9dcf6'], bottomFill: '#7cb747', target: [0, 0] },
    },
    lands: {
      landUp: { horizon: 0.08 }, landCross: { horizon: 0.12 }, landAirfield: { horizon: 0.02 }, landBase: { horizon: 0.05 },
    },
    sky: ['#0a86f9', '#3aa6fd', '#9fd6fb'],
  };

  const A = {
    img: {}, meta: META, loaded: 0, total: Object.keys(FILES).length,
    load(onProgress) {
      return Promise.all(Object.keys(FILES).map((k) => new Promise((res) => {
        const im = new Image();
        im.onload = () => { this.img[k] = im; this.loaded++; onProgress && onProgress(this.loaded / this.total); res(); };
        im.onerror = () => { console.warn('Bild fehlt:', FILES[k]); this.loaded++; onProgress && onProgress(this.loaded / this.total); res(); };
        im.src = 'assets/images/' + FILES[k];
      })));
    },
    /** gespiegelte Kachel (Bild + horizontal gespiegeltes Bild) für nahtloses Scrollen */
    mirrored(key) {
      this._mir = this._mir || {};
      if (this._mir[key]) return this._mir[key];
      const im = this.img[key]; if (!im) return null;
      const c = document.createElement('canvas'); c.width = im.width * 2; c.height = im.height;
      const x = c.getContext('2d');
      x.drawImage(im, 0, 0);
      x.save(); x.translate(im.width * 2, 0); x.scale(-1, 1); x.drawImage(im, 0, 0); x.restore();
      this._mir[key] = c; return c;
    },
  };
  BG.assets = A;
})();
