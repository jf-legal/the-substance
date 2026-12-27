// src/render/clayPrimitives.js — Primitives pâte à modeler mate / stop-motion & cache de textures offscreen
// Zéro asset externe requis, déterministe (aucun scintillement) et optimisé 60 FPS.

export function clayHash(a, b = 0) {
  let n = Math.imul((a | 0) + 374761393, 668265263) ^ Math.imul((b | 0) + 1274126177, 2246822519);
  n = (n ^ (n >>> 13)) >>> 0;
  return (Math.imul(n, 3266489917) >>> 0) / 4294967296;
}

// Trace une plaque d'argile aux bords légèrement irréguliers (modelée à la main, jamais trop géométrique)
export function traceClaySlab(ctx, x, y, w, h, r = 6, seed = 1, wobble = 1.4) {
  const rad = Math.min(r, w * 0.45, h * 0.45);
  const wb = (idx) => (clayHash(seed, idx) - 0.5) * 2 * wobble;

  const mxTop = x + w * 0.5 + wb(1);
  const myTop = y + wb(2);
  const mxRight = x + w + wb(3);
  const myRight = y + h * 0.5 + wb(4);
  const mxBot = x + w * 0.5 + wb(5);
  const myBot = y + h + wb(6);
  const mxLeft = x + wb(7);
  const myLeft = y + h * 0.5 + wb(8);

  ctx.beginPath();
  ctx.moveTo(x + rad, y + wb(9) * 0.4);
  ctx.quadraticCurveTo(mxTop, myTop, x + w - rad, y + wb(10) * 0.4);
  ctx.quadraticCurveTo(x + w, y, x + w + wb(11) * 0.4, y + rad);
  ctx.quadraticCurveTo(mxRight, myRight, x + w + wb(12) * 0.4, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h + wb(13) * 0.4);
  ctx.quadraticCurveTo(mxBot, myBot, x + rad, y + h + wb(14) * 0.4);
  ctx.quadraticCurveTo(x, y + h, x + wb(15) * 0.4, y + h - rad);
  ctx.quadraticCurveTo(mxLeft, myLeft, x + wb(16) * 0.4, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y + wb(9) * 0.4);
  ctx.closePath();
}

// Rivet / boulon 3D sculpté en relief (ombre bas-droite + dôme métal mat + point lumière haut-gauche)
export function drawClayRivet(ctx, x, y, radius = 2.6, metalColor = '#7d889c') {
  ctx.fillStyle = 'rgba(8, 10, 14, 0.58)';
  ctx.beginPath();
  ctx.arc(x + 1.1, y + 1.3, radius * 1.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = metalColor;
  ctx.strokeStyle = '#14171f';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(235, 242, 252, 0.42)';
  ctx.beginPath();
  ctx.arc(x - radius * 0.34, y - radius * 0.34, Math.max(0.8, radius * 0.36), 0, Math.PI * 2);
  ctx.fill();
}

// Micro-empreinte de pouce / bosse mate sur une surface d'argile
export function drawClayThumbprint(ctx, x, y, rx, ry, rot, alpha = 0.13) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(0.8, 1.0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 248, 238, ${alpha * 0.45})`;
  ctx.beginPath();
  ctx.ellipse(-0.8, -0.9, rx * 0.72, ry * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Segment boudiné d'argile organique (volume épais 3 tons : ombre interne + corps + coussin lumière mat + contour sombre)
export function drawClaySausage(ctx, x, y, rx, ry, rot, {
  dark,
  base,
  light,
  outline = '#0d1910',
  lineWidth = 2.8,
}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  ctx.fillStyle = dark;
  ctx.strokeStyle = outline;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Volume principal légèrement décalé haut-gauche pour laisser un bourrelet d'ombre en bas-droite
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.08, -ry * 0.10, rx * 0.84, ry * 0.80, 0, 0, Math.PI * 2);
  ctx.fill();

  // Coussin mat de lumière haut-gauche (zéro brillance plastique)
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.28, -ry * 0.28, rx * 0.36, ry * 0.24, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Crée un Canvas offscreen (navigateur) pour pré-calculer les textures répétables 1 seule fois par thème
export function createOffscreenCanvas(width, height) {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    return c;
  }
  return null;
}
