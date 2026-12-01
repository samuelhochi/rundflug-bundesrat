/* aircraft.js – Darstellung der HB-TDD aus den freigestellten Illustrationen
 * Posen: Geradeausflug, Steigflug, Kurvenflug, am Boden. Animierter Propeller.
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const U = BG.U;

  /** Propeller zeichnen (in Sprite-Koordinaten, bereits transformiert) */
  function drawProp(ctx, m, rpm, ang, t) {
    const [hx, hy] = m.hub, r = m.r;
    if (m.prop === 'blades' && rpm < 420) {
      // stehender / langsam drehender Propeller: Blätter in der Bildebene verkürzt
      ctx.save(); ctx.translate(hx, hy);
      for (let b = 0; b < 2; b++) {
        const a = ang + b * Math.PI;
        const len = r * Math.cos(a), w = r * 0.13;
        ctx.fillStyle = '#2b2e33'; ctx.strokeStyle = '#121316'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-w * 0.35, 0); ctx.quadraticCurveTo(-w * 0.9, len * 0.55, -w * 0.25, len); ctx.lineTo(w * 0.3, len * 0.98); ctx.quadraticCurveTo(w * 0.8, len * 0.5, w * 0.35, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f2f2f2'; ctx.beginPath(); ctx.ellipse(0, len * 0.93, w * 0.32, Math.abs(len) * 0.06 + 1, 0, 0, U.TAU); ctx.fill();
      }
      ctx.restore();
      return;
    }
    // drehender Propeller: Scheibe mit Bewegungsunschärfe (wie in den Illustrationen)
    const k = U.clamp(rpm / 2500, 0.2, 1);
    ctx.save(); ctx.translate(hx, hy);
    ctx.globalAlpha = 0.22 + 0.12 * k;
    ctx.fillStyle = '#eef3f7'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.2, r, 0, 0, U.TAU); ctx.fill();
    ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.2, r, 0, -1.4, 1.4); ctx.stroke();
    ctx.globalAlpha = 0.35; ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = r * 0.12; ctx.lineCap = 'round';
    const a = ang * (rpm > 900 ? 0.07 : 1);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * r * 0.2, -Math.cos(a) * r * 0.95); ctx.stroke();
    ctx.globalAlpha = 0.18;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-Math.sin(a + 0.4) * r * 0.2, Math.cos(a + 0.4) * r * 0.95); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1;
  }

  /**
   * Flugzeug zeichnen.
   * o: { x, y (Bildschirm, Mitte), width (px), rot (rad), pose: 'fly'|'climb'|'bank'|'park', blend: {pose2, k}, rpm, prop, alpha }
   */
  function draw(ctx, o) {
    const poses = o.blend && o.blend.k > 0.01 ? [[o.pose, 1 - o.blend.k], [o.blend.pose, o.blend.k]] : [[o.pose, 1]];
    for (const [pose, a] of poses) {
      const key = { fly: 'planeFly', climb: 'planeClimb', bank: 'planeBank', park: 'planePark' }[pose];
      const im = BG.assets.img[key]; if (!im) continue;
      const m = BG.assets.meta.planes[key];
      const s = o.width / im.width;
      ctx.save();
      ctx.globalAlpha = a * (o.alpha == null ? 1 : o.alpha);
      ctx.translate(o.x, o.y); ctx.rotate(o.rot || 0); ctx.scale(s * (o.flip ? -1 : 1), s * (o.squash || 1));
      ctx.translate(-im.width / 2, -im.height / 2);
      ctx.drawImage(im, 0, 0);
      drawProp(ctx, m, o.rpm, o.prop, o.time || 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /** Bildschirmposition der Räder (für Staubpartikel) */
  function wheelPoint(o) {
    return { x: o.x - o.width * 0.05, y: o.y + o.width * 0.2 };
  }

  BG.aircraftModel = { draw, wheelPoint };
})();
