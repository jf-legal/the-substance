// src/render/enemiesClayRenderer.js — Monstres CaC, Distance, 3 Boss uniques & Projectiles en pâte à modeler boudinée / stop-motion

import { ENEMY_STATES } from '../config.js';
import {
  drawClayRivet,
  drawClaySausage,
  drawClayThumbprint,
  traceClaySlab,
} from './clayPrimitives.js';

function drawDualShadow(ctx, rx, ry, yOffset = 6) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(3.5, yOffset + 3.5, rx * 1.14, ry * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(1.8, yOffset, rx * 1.0, ry * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Patte ou tentacule boudiné en argile sculptée (contour sombre net + volume mat + rotule en relief)
function drawSculptedLimb(ctx, x1, y1, x2, y2, x3, y3, {
  base,
  light,
  outline = '#0c170f',
  width = 5.4,
  jointRadius = 3.2,
}) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Contour sombre extérieur net
  ctx.strokeStyle = outline;
  ctx.lineWidth = width + 3.4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.stroke();

  // Boudin d'argile mat
  ctx.strokeStyle = base;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.stroke();

  // Articulation / rotule modelée
  if (jointRadius > 0) {
    ctx.fillStyle = base;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x2, y2, jointRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(x2 - jointRadius * 0.32, y2 - jointRadius * 0.32, Math.max(1, jointRadius * 0.38), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSculptedEye(ctx, x, y, r, irisColor) {
  ctx.fillStyle = '#0e1711';
  ctx.beginPath();
  ctx.arc(x, y, r + 1.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = irisColor;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.32, Math.max(0.9, r * 0.34), 0, Math.PI * 2);
  ctx.fill();
}

// --- 1. Ennemi CaC : Crawler (Rampant Xénomorphe boudiné à 6 pattes sculptées & mandibules épaisses) ---

function drawCrawlerBody(ctx, enemy, palette, frameIndex, hitFlash, isTelegraphing, isStriking, progress) {
  const step = frameIndex % 4;
  const legWiggle = [4.5, 0, -4.5, 0][step];
  const angle = enemy.facingAngle ?? enemy.telegraphAngle ?? 0;

  drawDualShadow(ctx, 22, 16, 8);

  ctx.save();
  ctx.rotate(angle);

  // 6 pattes boudinées articulées en pâte sombre
  const legBase = hitFlash ? '#e4f0e1' : '#1d4026';
  const legLight = hitFlash ? '#ffffff' : '#3a6c44';
  const legPairs = [-11, -1, 9];
  legPairs.forEach((lx, idx) => {
    const swing = (idx % 2 === 0 ? 1 : -1) * legWiggle;
    drawSculptedLimb(ctx, lx, -8, lx + swing * 0.55, -19, lx + 4.5 + swing, -24.5, {
      base: legBase,
      light: legLight,
      outline: '#0b160e',
      width: 4.4,
      jointRadius: 2.6,
    });
    drawSculptedLimb(ctx, lx, 8, lx - swing * 0.55, 19, lx + 4.5 - swing, 24.5, {
      base: legBase,
      light: legLight,
      outline: '#0b160e',
      width: 4.4,
      jointRadius: 2.6,
    });
  });

  // Abdomen arrière boudiné (3 tons mats + contour sombre net)
  drawClaySausage(ctx, -13, 0, 12.5, 10.5, 0, {
    dark: hitFlash ? '#d8e8d5' : '#1c4226',
    base: hitFlash ? '#ebf6e8' : palette.alienGreenDark,
    light: hitFlash ? '#ffffff' : '#4a8a4b',
    outline: '#0b160e',
    lineWidth: 3.0,
  });

  // Thorax principal boudiné
  drawClaySausage(ctx, 1, 0, 15.8, 13.4, 0, {
    dark: hitFlash ? '#e2f1df' : palette.alienGreenDark,
    base: hitFlash ? '#f5fbf3' : palette.alienGreenBase,
    light: hitFlash ? '#ffffff' : palette.alienGreenLight,
    outline: '#0b160e',
    lineWidth: 3.0,
  });

  // Plaques dorsales de chitine sculptées (relief épais posé sur le dos)
  ctx.fillStyle = hitFlash ? '#ffffff' : '#245230';
  ctx.strokeStyle = '#0c1810';
  ctx.lineWidth = 2.0;
  traceClaySlab(ctx, -12, -7.5, 9, 15, 4, 11, 0.9);
  ctx.fill();
  ctx.stroke();
  traceClaySlab(ctx, -1.5, -8.5, 9.5, 17, 4.5, 17, 0.9);
  ctx.fill();
  ctx.stroke();

  // Crête mate sur les plaques dorsales
  ctx.fillStyle = hitFlash ? '#ffffff' : palette.alienGreenLight;
  ctx.beginPath();
  ctx.ellipse(-7.5, -2.5, 2.2, 4.5, 0, 0, Math.PI * 2);
  ctx.ellipse(2.5, -2.8, 2.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  drawClayThumbprint(ctx, -4, 3.5, 3.2, 2.1, 0.4, 0.14);

  // Mandibules avant épaisses qui s'écartent pendant la télégraphie et claquent à la frappe
  const jawSpread = isTelegraphing ? (0.46 + progress * 0.46) : (isStriking ? 0.04 : 0.24);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(14, side * 5.2);
    ctx.rotate(side * jawSpread);
    ctx.fillStyle = hitFlash ? '#ffffff' : '#cfd8be';
    ctx.strokeStyle = '#0d1610';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-1, -side * 1.5);
    ctx.quadraticCurveTo(9, side * 5.5, 13.5, -side * 2.5);
    ctx.quadraticCurveTo(7, -side * 1.0, 2.5, -side * 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Facette claire mate sur la mandibule
    ctx.fillStyle = 'rgba(255, 255, 250, 0.42)';
    ctx.beginPath();
    ctx.ellipse(5.5, side * 0.8, 3.2, 1.3, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3 yeux organiques bombés en pâte
  const eyeCol = isTelegraphing ? palette.telegraphCritical : '#f1f6dd';
  drawSculptedEye(ctx, 10.5, -5.2, 2.8, eyeCol);
  drawSculptedEye(ctx, 10.5, 5.2, 2.8, eyeCol);
  drawSculptedEye(ctx, 14.2, 0, 2.3, eyeCol);

  ctx.restore();
}

// --- 2. Ennemi Distance : Spitter (Cracheur boudiné à poche acide dorsale gonflable) ---

function drawSpitterBody(ctx, enemy, palette, frameIndex, hitFlash, isTelegraphing, progress) {
  const step = frameIndex % 4;
  const bob = [0, -1.6, 0, -1.6][step];
  const angle = enemy.facingAngle ?? enemy.telegraphAngle ?? 0;

  drawDualShadow(ctx, 23, 17, 9);

  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(angle);

  // 4 pattes trapues boudinées
  const shift = (step % 2 === 0) ? 2.2 : -2.2;
  const legBase = hitFlash ? '#e6f2e2' : '#1b3a23';
  const legLight = hitFlash ? '#ffffff' : '#35663e';
  drawSculptedLimb(ctx, -6, -9, -9 + shift * 0.6, -16, -11 + shift, -22, {
    base: legBase, light: legLight, width: 5.0, jointRadius: 2.8,
  });
  drawSculptedLimb(ctx, -6, 9, -9 - shift * 0.6, 16, -11 - shift, 22, {
    base: legBase, light: legLight, width: 5.0, jointRadius: 2.8,
  });
  drawSculptedLimb(ctx, 8, -9, 10 - shift * 0.5, -15, 13 - shift, -20, {
    base: legBase, light: legLight, width: 4.6, jointRadius: 2.6,
  });
  drawSculptedLimb(ctx, 8, 9, 10 + shift * 0.5, 15, 13 + shift, 20, {
    base: legBase, light: legLight, width: 4.6, jointRadius: 2.6,
  });

  // Poche dorsale d'acide boudinée qui gonfle nettement pendant la charge
  const sacScale = isTelegraphing ? (1.0 + progress * 0.35) : (1.0 + (step % 2) * 0.045);
  ctx.save();
  ctx.translate(-9.5, 0);
  ctx.scale(sacScale, sacScale);

  drawClaySausage(ctx, 0, 0, 14.8, 13.8, 0, {
    dark: hitFlash ? '#dcecd8' : '#2a6632',
    base: hitFlash ? '#f3fff0' : '#4fa64d',
    light: isTelegraphing ? palette.alienGreenGlow : palette.alienGreenLight,
    outline: '#0d1d11',
    lineWidth: 2.8,
  });

  // Pustules acides en dômes sculptés (chacune avec base sombre + dôme mat)
  const pustules = [[-4.5, -5.2, 4.3], [3.5, 4.2, 3.8], [-5.2, 4.5, 2.8]];
  for (const [px, py, pr] of pustules) {
    ctx.fillStyle = '#183a1f';
    ctx.beginPath();
    ctx.arc(px + 0.6, py + 0.8, pr + 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isTelegraphing ? palette.alienGreenGlow : palette.alienGreenLight;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 255, 224, 0.45)';
    ctx.beginPath();
    ctx.arc(px - pr * 0.3, py - pr * 0.3, pr * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Tête boudinée + collier + museau cracheur sculpté
  drawClaySausage(ctx, 8, 0, 12.2, 10.6, 0, {
    dark: hitFlash ? '#d7e6d4' : '#1b3e24',
    base: hitFlash ? '#ebf6e8' : '#2d613b',
    light: hitFlash ? '#ffffff' : '#4d8a55',
    outline: '#0c1810',
    lineWidth: 2.8,
  });

  // Trompe cracheuse modelée
  ctx.fillStyle = hitFlash ? '#ffffff' : palette.alienGreenDark;
  ctx.strokeStyle = '#0c1810';
  ctx.lineWidth = 2.4;
  traceClaySlab(ctx, 13, -5.4, 11.5, 10.8, 4, 29, 0.8);
  ctx.fill();
  ctx.stroke();

  // Bourrelet d'embouchure + acide prêt à jaillir
  ctx.fillStyle = '#152e1b';
  ctx.beginPath();
  ctx.ellipse(23.5, 0, 3.6, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isTelegraphing ? palette.telegraphCritical : palette.alienGreenLight;
  ctx.beginPath();
  ctx.arc(23.8, 0, isTelegraphing ? 3.6 + progress * 2.8 : 2.7, 0, Math.PI * 2);
  ctx.fill();

  // Deux gros yeux latéraux proéminents
  const eyeCol = isTelegraphing ? palette.telegraphCritical : '#eaf2d4';
  drawSculptedEye(ctx, 9, -6.8, 3.3, eyeCol);
  drawSculptedEye(ctx, 9, 6.8, 3.3, eyeCol);

  ctx.restore();
}

// --- 3. Boss Palier 1 : Parasite de la Soute (Larve blindée boudinée + plaques de coque rivetées) ---

function drawBossTier1(ctx, boss, palette, frameIndex, hitFlash, isDormant, isTelegraphing, progress) {
  const pulse = (frameIndex % 2 === 0) ? 1.035 : 0.968;
  drawDualShadow(ctx, 50, 38, 15);

  // 6 tentacules latéraux boudinés
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + (frameIndex % 4) * 0.08;
    const midX = Math.cos(a + 0.12) * 38;
    const midY = Math.sin(a + 0.12) * 30;
    const tipX = Math.cos(a) * 51;
    const tipY = Math.sin(a) * 41;
    drawSculptedLimb(ctx, Math.cos(a) * 26, Math.sin(a) * 20, midX, midY, tipX, tipY, {
      base: hitFlash ? '#eaf5e7' : '#234f2f',
      light: hitFlash ? '#ffffff' : palette.alienGreenBase,
      outline: '#0c1810',
      width: 8.2,
      jointRadius: 4.5,
    });
  }

  // Corps larvaire massif en pâte verte mate (double boudin superposé)
  drawClaySausage(ctx, 0, 0, 45 * pulse, 37 / pulse, 0, {
    dark: hitFlash ? '#dfeedc' : '#1b4025',
    base: hitFlash ? '#f2faf0' : palette.alienGreenBase,
    light: hitFlash ? '#ffffff' : palette.alienGreenLight,
    outline: '#0b160e',
    lineWidth: 3.6,
  });

  drawClayThumbprint(ctx, -12, 16, 7, 4.5, -0.3, 0.15);
  drawClayThumbprint(ctx, 16, -2, 6, 4, 0.5, 0.14);

  // Plaques de métal arrachées de la Soute collées & vissées sur sa carapace
  const plates = [
    { x: -30, y: -26, w: 26, h: 19, seed: 41 },
    { x: 5, y: -20, w: 24, h: 17, seed: 53 },
  ];
  for (const pl of plates) {
    // Ombre de la plaque sur la chair verte
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    traceClaySlab(ctx, pl.x + 2.5, pl.y + 3, pl.w, pl.h, 5, pl.seed, 1.0);
    ctx.fill();

    ctx.fillStyle = hitFlash ? '#ffffff' : '#525f73';
    ctx.strokeStyle = '#151b23';
    ctx.lineWidth = 2.5;
    traceClaySlab(ctx, pl.x, pl.y, pl.w, pl.h, 5, pl.seed, 1.0);
    ctx.fill();
    ctx.stroke();

    // Biseau mat haut-gauche
    ctx.strokeStyle = 'rgba(220, 232, 248, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pl.x + 5, pl.y + 2.5);
    ctx.lineTo(pl.x + pl.w - 5, pl.y + 2.5);
    ctx.stroke();

    drawClayRivet(ctx, pl.x + 5.5, pl.y + 5.5, 2.3, '#8391a6');
    drawClayRivet(ctx, pl.x + pl.w - 5.5, pl.y + 5.5, 2.3, '#8391a6');
    drawClayRivet(ctx, pl.x + 5.5, pl.y + pl.h - 5.5, 2.1, '#8391a6');
  }

  // Pustules vert clair en relief
  const pustules = [[-19, 13, 7.2], [19, 11, 6.2], [0, -10, 5.8]];
  for (const [px, py, pr] of pustules) {
    drawClaySausage(ctx, px, py, pr, pr * 0.88, -0.2, {
      dark: '#1f4a2a',
      base: isTelegraphing ? palette.telegraphCritical : palette.alienGreenLight,
      light: '#e8fad6',
      outline: '#0d1a11',
      lineWidth: 1.8,
    });
  }

  // Gueule béante sculptée & dents en argile pâle (fermées si dormant)
  if (!isDormant) {
    const mawRx = 16 + (isTelegraphing ? progress * 5.5 : 0);
    ctx.fillStyle = '#180f14';
    ctx.strokeStyle = '#0c160f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 14, mawRx, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e6d0';
    ctx.strokeStyle = '#181416';
    ctx.lineWidth = 1.4;
    for (let t = -10; t <= 10; t += 5) {
      ctx.beginPath();
      ctx.moveTo(t - 2.4, 6.5);
      ctx.lineTo(t, 14);
      ctx.lineTo(t + 2.4, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const eyeCol = isTelegraphing ? palette.telegraphCritical : '#f1f7dc';
    drawSculptedEye(ctx, -14.5, -1.5, 5.6, eyeCol);
    drawSculptedEye(ctx, 14.5, -1.5, 5.6, eyeCol);
  }
}

// --- 4. Boss Palier 2 : Matriarche Technique (Reine arachnide boudinée + grappe d'œufs verts + cuivre) ---

function drawBossTier2(ctx, boss, palette, frameIndex, hitFlash, isDormant, isTelegraphing) {
  const step = frameIndex % 4;
  drawDualShadow(ctx, 58, 44, 17);

  // 6 pattes arachnides biomécaniques boudinées (cuivre + rotules métal)
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const idx = i % 3;
    const baseY = -18 + idx * 18;
    const wobble = ((step + idx) % 2 === 0 ? 4.5 : -4.5) * side;

    drawSculptedLimb(
      ctx,
      side * 24, baseY,
      side * 46, baseY - 12 + wobble,
      side * 59, baseY + 13 + wobble,
      {
        base: hitFlash ? '#f5ede6' : '#7d543d',
        light: hitFlash ? '#ffffff' : '#b28164',
        outline: '#121814',
        width: 6.8,
        jointRadius: 4.2,
      },
    );
  }

  // Abdomen / poche d'œufs alien à l'arrière
  drawClaySausage(ctx, 0, -14, 35, 29, 0, {
    dark: hitFlash ? '#dfeedc' : '#193c22',
    base: hitFlash ? '#eef8eb' : '#285a35',
    light: hitFlash ? '#ffffff' : '#4a854d',
    outline: '#0d1a11',
    lineWidth: 3.4,
  });

  // Grappe d'œufs boudinés en pâte verte mate
  const eggs = [[-14, -18, 9.5], [14, -16, 9], [0, -24, 10], [-6, -8, 8], [9, -6, 7.5]];
  for (const [ex, ey, er] of eggs) {
    drawClaySausage(ctx, ex, ey, er, er * 0.92, -0.2, {
      dark: '#1f4c2a',
      base: hitFlash ? '#ffffff' : palette.alienGreenBase,
      light: palette.alienGreenLight,
      outline: '#0e1e12',
      lineWidth: 2.2,
    });
  }

  // Céphalothorax blindé sculpté + rivets
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  traceClaySlab(ctx, -25, -2, 54, 36, 14, 71, 1.2);
  ctx.fill();

  ctx.fillStyle = hitFlash ? '#f5fbf3' : '#3a4f52';
  ctx.strokeStyle = '#11181c';
  ctx.lineWidth = 3.2;
  traceClaySlab(ctx, -27, -5, 54, 35, 14, 71, 1.2);
  ctx.fill();
  ctx.stroke();

  // Biseau haut-gauche & rivets biomécaniques
  ctx.strokeStyle = 'rgba(205, 224, 228, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, -2);
  ctx.lineTo(16, -2);
  ctx.stroke();
  drawClayRivet(ctx, -18, 4, 2.5, '#8a9ba0');
  drawClayRivet(ctx, 18, 4, 2.5, '#8a9ba0');
  drawClayRivet(ctx, 0, 2, 2.4, '#b07b5a');

  // 4 yeux perçants en dômes
  if (!isDormant) {
    const eyeCol = isTelegraphing ? palette.telegraphCritical : palette.alienGreenGlow;
    drawSculptedEye(ctx, -13.5, 12.5, 5.5, eyeCol);
    drawSculptedEye(ctx, 13.5, 12.5, 5.5, eyeCol);
    drawSculptedEye(ctx, -5, 18, 3.8, eyeCol);
    drawSculptedEye(ctx, 5, 18, 3.8, eyeCol);
  }
}

// --- 5. Boss Palier 3 : Cœur Xénomorphe (Noyau organique boudiné + côtes de réacteur en cuivre) ---

function drawBossTier3(ctx, boss, palette, frameIndex, hitFlash, isDormant, isTelegraphing, progress) {
  const beat = isDormant ? 1.0 : ((frameIndex % 2 === 0) ? 1.05 : 0.96);
  drawDualShadow(ctx, 66, 52, 19);

  // Spores orbitales boudinées en pâte verte mate
  if (!isDormant) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + frameIndex * 0.22;
      const ox = Math.cos(a) * 63;
      const oy = Math.sin(a) * 51;
      drawClaySausage(ctx, ox, oy, 8.2, 7.2, a, {
        dark: '#1c4426',
        base: palette.alienGreenBase,
        light: palette.alienGreenLight,
        outline: '#0d1c11',
        lineWidth: 2.2,
      });
    }
  }

  // 8 tentacules lourds rayonnants boudinés
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + (frameIndex % 4) * 0.06;
    drawSculptedLimb(
      ctx,
      Math.cos(a) * 30, Math.sin(a) * 26,
      Math.cos(a + 0.1) * 46, Math.sin(a + 0.1) * 39,
      Math.cos(a) * 58, Math.sin(a) * 49,
      {
        base: hitFlash ? '#eef8eb' : '#1e4629',
        light: hitFlash ? '#ffffff' : palette.alienGreenBase,
        outline: '#0b160e',
        width: 9.2,
        jointRadius: 4.8,
      },
    );
  }

  // Cœur organique boudiné pulsant
  ctx.save();
  ctx.scale(beat, beat);

  drawClaySausage(ctx, 0, 0, 49, 46, 0, {
    dark: hitFlash ? '#dfeedc' : '#173820',
    base: hitFlash ? '#f4fff0' : palette.alienGreenDark,
    light: hitFlash ? '#ffffff' : palette.alienGreenBase,
    outline: '#0b160e',
    lineWidth: 3.8,
  });

  drawClaySausage(ctx, -1.5, -1.5, 35, 33, -0.2, {
    dark: hitFlash ? '#eaf7e8' : '#2f6f3c',
    base: hitFlash ? '#ffffff' : palette.alienGreenBase,
    light: palette.alienGreenLight,
    outline: '#14311c',
    lineWidth: 2.4,
  });

  // Noyau central mat sculpté (dense, sans halo néon plat)
  drawClaySausage(ctx, 0, 0, 17 + (isTelegraphing ? progress * 7 : 0), 16 + (isTelegraphing ? progress * 6 : 0), 0, {
    dark: isTelegraphing ? '#c95c34' : '#4a9e48',
    base: isTelegraphing ? palette.telegraphCritical : palette.alienGreenLight,
    light: isTelegraphing ? '#ffe6b8' : palette.alienGreenGlow,
    outline: '#132a18',
    lineWidth: 2.2,
  });

  // Côtes de réacteur en cuivre tordu (contour sombre + corps cuivre + arête claire + rivets)
  for (const [startA, endA] of [[-0.85, 0.85], [Math.PI - 0.85, Math.PI + 0.85]]) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#14100d';
    ctx.lineWidth = 10.5;
    ctx.beginPath();
    ctx.arc(0, 0, 43, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = hitFlash ? '#f0e3dc' : '#8f5d47';
    ctx.lineWidth = 6.8;
    ctx.beginPath();
    ctx.arc(0, 0, 43, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(242, 206, 178, 0.35)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, 41.2, startA + 0.12, endA - 0.12);
    ctx.stroke();

    drawClayRivet(ctx, Math.cos(startA) * 43, Math.sin(startA) * 43, 3.0, '#b58468');
    drawClayRivet(ctx, Math.cos(endA) * 43, Math.sin(endA) * 43, 3.0, '#b58468');
  }

  // Œil central fendu (ouvert une fois engagé)
  if (!isDormant) {
    ctx.fillStyle = '#0e1410';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(235, 252, 224, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-2.2, -4.5, 1.8, 3.2, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// --- Point d'entrée principal Ennemis & Boss ---

export function drawClayEnemy(ctx, enemy, palette, frameIndex, isBoss = false, telegraphCfg = null) {
  const w = enemy.spriteSize.w;
  const h = enemy.spriteSize.h;
  const isDormantBoss = isBoss && !enemy.engaged;
  const isEmerging = enemy.spawnGraceTimer > 0;
  const isTelegraphing = enemy.aiState === ENEMY_STATES.TELEGRAPH;
  const isStriking = enemy.aiState === ENEMY_STATES.STRIKE;
  const progress = enemy.getTelegraphProgress();
  const finalFlash = isTelegraphing && progress >= (telegraphCfg?.finalFlashThreshold ?? 0.76);

  // Halo de portée d'engagement pour un boss non encore engagé
  if (isDormantBoss) {
    ctx.save();
    ctx.strokeStyle = 'rgba(145, 158, 179, 0.24)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, enemy.engageRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Télégraphie AVANT frappe (mêlée/boss vs distance)
  if (isTelegraphing) {
    ctx.save();
    const strokeColor = finalFlash ? palette.telegraphCritical : palette.telegraphStroke;

    if (enemy.archetype === 'spitter') {
      const lineLen = Math.min(enemy.attackRange + 70, 340);
      const tx = enemy.x + Math.cos(enemy.telegraphAngle) * lineLen;
      const ty = enemy.y + Math.sin(enemy.telegraphAngle) * lineLen;

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = finalFlash ? 3.5 : 2.2;
      ctx.setLineDash(enemy.telegraphLocked ? [] : [8, 6]);
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const outerR = enemy.attackRange;
      ctx.fillStyle = palette.telegraphFill;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = finalFlash ? 4 : 2.6;
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, outerR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = finalFlash ? 'rgba(244, 192, 109, 0.34)' : 'rgba(232, 120, 70, 0.28)';
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, outerR * progress, 0, Math.PI * 2);
      ctx.fill();

      if (telegraphCfg?.showDirectionLine ?? true) {
        const ax = enemy.x + Math.cos(enemy.telegraphAngle) * (outerR * 0.85);
        const ay = enemy.y + Math.sin(enemy.telegraphAngle) * (outerR * 0.85);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(enemy.x, enemy.y);
        ctx.lineTo(ax, ay);
        ctx.stroke();
      }
    }

    ctx.font = `bold ${finalFlash ? 24 : 20}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#11141b';
    ctx.strokeText('!', enemy.x, enemy.y - h * 0.66);
    ctx.fillStyle = strokeColor;
    ctx.fillText('!', enemy.x, enemy.y - h * 0.66);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  if (isEmerging) ctx.globalAlpha = 0.72;
  if (isDormantBoss) {
    ctx.globalAlpha = 0.84;
    ctx.scale(0.92, 0.92);
  } else if (isTelegraphing) {
    const squeeze = 0.07 + progress * 0.10;
    ctx.scale(1 + squeeze, 1 - squeeze);
  } else if (isStriking) {
    ctx.scale(0.90, 1.15);
  }

  const hitFlash = enemy.hitFlashTimer > 0 || finalFlash;

  if (isBoss) {
    if (enemy.tierKey === 'tier1') {
      drawBossTier1(ctx, enemy, palette, frameIndex, hitFlash, isDormantBoss, isTelegraphing, progress);
    } else if (enemy.tierKey === 'tier2') {
      drawBossTier2(ctx, enemy, palette, frameIndex, hitFlash, isDormantBoss, isTelegraphing);
    } else {
      drawBossTier3(ctx, enemy, palette, frameIndex, hitFlash, isDormantBoss, isTelegraphing, progress);
    }

    if (isDormantBoss) {
      // Carapace protectrice tant que le boss n'est pas engagé
      ctx.strokeStyle = palette.metalBevel;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  } else if (enemy.archetype === 'spitter') {
    drawSpitterBody(ctx, enemy, palette, frameIndex, hitFlash, isTelegraphing, progress);
  } else {
    drawCrawlerBody(ctx, enemy, palette, frameIndex, hitFlash, isTelegraphing, isStriking, progress);
  }

  ctx.restore();

  // Barre de PV en mini plaque d'argile au-dessus des ennemis blessés
  if (enemy.hp < enemy.maxHp && (!isBoss || enemy.engaged)) {
    const barW = isBoss ? 102 : 46;
    const barH = isBoss ? 9 : 6;
    const bx = enemy.x - barW * 0.5;
    const by = enemy.y - h * 0.62;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.82)';
    ctx.strokeStyle = '#141820';
    ctx.lineWidth = 1.6;
    traceClaySlab(ctx, bx - 1.5, by - 1.5, barW + 3, barH + 3, 3, 97, 0.4);
    ctx.fill();
    ctx.stroke();
    const fillW = Math.max(2, barW * Math.max(0, enemy.hp / enemy.maxHp));
    ctx.fillStyle = isBoss ? palette.alertCritical : palette.alienGreenBase;
    ctx.fillRect(bx, by, fillW, barH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(bx, by, fillW, Math.max(1.5, barH * 0.32));
  }
}

// --- Projectiles pâte à modeler DISTINCTS par arme (contour sombre épais + relief mat, zéro néon) ---

export function drawClayProjectile(ctx, proj, palette) {
  const angle = Math.atan2(proj.vy, proj.vx);
  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.rotate(angle);

  if (proj.owner === 'player') {
    const col = proj.color ?? palette.oxygenBlue;
    const wid = proj.weaponId ?? 'plasma_pistol';

    if (wid === 'heavy_rail') {
      // Obus magnétique long en argile métallique + cœur émeraude mat + billes de sillage
      for (const [sx, sy, sr] of [[-17, -2.5, 2.2], [-15, 2.5, 1.9], [-22, 0, 1.6]]) {
        ctx.fillStyle = '#85c470';
        ctx.strokeStyle = '#111914';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#2d3948';
      ctx.strokeStyle = '#10151c';
      ctx.lineWidth = 2.4;
      traceClaySlab(ctx, -11, -4.2, 24, 8.4, 3.8, 31, 0.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.fillRect(-7.5, -2.2, 16, 4.4);
      ctx.fillStyle = '#e8fce0';
      ctx.fillRect(-5, -1.6, 11, 1.8);
    } else if (wid === 'scatter_blaster') {
      // Éclat trapu doré/bronze sculpté + miette d'argile dans le sillage
      ctx.fillStyle = '#b58734';
      ctx.strokeStyle = '#1a140c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-10, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.strokeStyle = '#1a130b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(1, -5.8);
      ctx.lineTo(-6.5, -2.8);
      ctx.lineTo(-6.5, 2.8);
      ctx.lineTo(1, 5.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f5dea4';
      ctx.beginPath();
      ctx.ellipse(1.5, -1.6, 3.2, 1.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (wid === 'pulse_rifle') {
      // Dard d'impulsion boudiné bleu-acier mat
      ctx.fillStyle = '#5c85a6';
      ctx.strokeStyle = '#11161f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(-11.5, 0, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawClaySausage(ctx, 1, 0, 9.2, 4.0, 0, {
        dark: '#3b5c78',
        base: col,
        light: '#dceeff',
        outline: '#11161f',
        lineWidth: 2.2,
      });
    } else {
      // Pistolet plasma : bille d'argile bleu mat dodue + gouttelette arrière
      ctx.fillStyle = '#477e9c';
      ctx.strokeStyle = '#121820';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-8.5, 0.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawClaySausage(ctx, 0.5, 0, 6.4, 5.6, 0, {
        dark: '#386b87',
        base: col,
        light: '#e2f4ff',
        outline: '#111720',
        lineWidth: 2.3,
      });
    }
  } else {
    // Boulette d'acide vert mat épaisse du Spitter (boudin + 2 gouttes d'argile)
    for (const [gx, gy, gr] of [[-10.5, 1.8, 2.7], [-14.5, -1.2, 1.8]]) {
      ctx.fillStyle = palette.alienGreenBase;
      ctx.strokeStyle = '#0d1e12';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    drawClaySausage(ctx, 0.5, 0, 9.0, 6.8, 0, {
      dark: '#1f4a2a',
      base: palette.alienGreenBase,
      light: palette.alienGreenLight,
      outline: '#0c1c10',
      lineWidth: 2.5,
    });
  }

  ctx.restore();
}
