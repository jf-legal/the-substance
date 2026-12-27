// src/render/worldClayRenderer.js — Passe matière pâte à modeler mate / stop-motion :
// - Sols pré-cachés en textures 256x256 (plaques d'argile irrégulières, empreintes, biseaux, rivets 3D) -> 60 FPS constant
// - Murs & piliers sculptés avec sangles métalliques mates, ombres épaisses et boulons en relief
// - Brèches en vrais cratères arrachés avec fissures rayonnantes, coulées de substance verte & plaques vissées (panneau ! à -68 px)
// - Sas & portes en blocs sculptés épais avec barres de blocage combat & voyants dédiés

import {
  clayHash,
  createOffscreenCanvas,
  drawClayRivet,
  drawClaySausage,
  drawClayThumbprint,
  traceClaySlab,
} from './clayPrimitives.js';

// Cache persistant des motifs de sol pré-calculés par thème (évite de redessiner 240 dalles sculptées à chaque frame)
const floorPatternCache = new Map();

function renderClayFloorBlock(ctx, width, height, tileSize, themePalette) {
  const themeId = themePalette.id ?? 'command_cargo';
  ctx.fillStyle = themePalette.floorBg ?? '#191e27';
  ctx.fillRect(0, 0, width, height);

  for (let y = 0; y < height; y += tileSize) {
    for (let x = 0; x < width; x += tileSize) {
      const col = Math.floor(x / tileSize);
      const row = Math.floor(y / tileSize);
      const seed = col * 31 + row * 97 + themeId.length * 13;
      const h = clayHash(col * 17, row * 29);
      const alt = ((col + row) % 2 === 0);

      // 1. Ombre portée épaisse en bas-droite de la plaque d'argile
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      traceClaySlab(ctx, x + 5, y + 6, tileSize - 6, tileSize - 6, 7, seed, 1.4);
      ctx.fill();

      // 2. Corps de plaque d'argile sculptée aux bords irréguliers
      ctx.fillStyle = alt
        ? (themePalette.floorTileA ?? '#232934')
        : (themePalette.floorTileB ?? '#282f3d');
      traceClaySlab(ctx, x + 3, y + 3, tileSize - 7, tileSize - 7, 7, seed, 1.5);
      ctx.fill();

      // 3. Bord inférieur / droit sombre (épaisseur de la dalle moulée)
      ctx.strokeStyle = themePalette.tileShade ?? 'rgba(8, 10, 15, 0.55)';
      ctx.lineWidth = 2.6;
      traceClaySlab(ctx, x + 3, y + 3, tileSize - 7, tileSize - 7, 7, seed, 1.5);
      ctx.stroke();

      // 4. Biseau clair mat en haut-gauche
      ctx.strokeStyle = themePalette.tileBevel ?? 'rgba(175, 192, 218, 0.22)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x + 7, y + tileSize - 11);
      ctx.quadraticCurveTo(x + 5, y + tileSize * 0.5, x + 7, y + 7);
      ctx.quadraticCurveTo(x + tileSize * 0.5, y + 5, x + tileSize - 11, y + 7);
      ctx.stroke();

      // 5. Micro-bosses / empreintes de pâte mates déterministes
      drawClayThumbprint(
        ctx,
        x + 20 + h * 22,
        y + 22 + clayHash(seed, 3) * 20,
        8 + h * 5,
        4.5 + clayHash(seed, 4) * 3,
        h * 3.14,
        0.13,
      );
      if (h > 0.45) {
        drawClayThumbprint(
          ctx,
          x + 42 - h * 16,
          y + 44 - clayHash(seed, 5) * 14,
          5.5,
          3.4,
          -h * 2.2,
          0.10,
        );
      }

      // 6. Détails de zone thématique sculptés dans la matière
      if (themeId === 'command_cargo' && h > 0.72) {
        ctx.fillStyle = 'rgba(10, 13, 19, 0.48)';
        for (let g = 0; g < 3; g++) {
          traceClaySlab(ctx, x + 15, y + 17 + g * 10, tileSize - 30, 5, 2, seed + g, 0.5);
          ctx.fill();
        }
      } else if (themeId === 'medical_tech' && h > 0.76) {
        ctx.fillStyle = 'rgba(106, 178, 184, 0.16)';
        traceClaySlab(ctx, x + 28, y + 18, 8, 28, 3, seed, 0.5);
        ctx.fill();
        traceClaySlab(ctx, x + 18, y + 28, 28, 8, 3, seed + 1, 0.5);
        ctx.fill();
      } else if (themeId === 'reactor_core' && h > 0.70) {
        ctx.fillStyle = 'rgba(196, 102, 52, 0.22)';
        traceClaySlab(ctx, x + 13, y + 15, tileSize - 26, tileSize - 30, 5, seed, 0.8);
        ctx.fill();
        ctx.fillStyle = 'rgba(18, 10, 8, 0.58)';
        for (let g = 0; g < 3; g++) {
          ctx.fillRect(x + 15, y + 19 + g * 9, tileSize - 30, 4.5);
        }
      } else if (themeId === 'treasure_vault' && (col + row) % 2 === 0) {
        ctx.strokeStyle = 'rgba(216, 173, 74, 0.24)';
        ctx.lineWidth = 1.8;
        traceClaySlab(ctx, x + 11, y + 11, tileSize - 22, tileSize - 22, 4, seed, 0.6);
        ctx.stroke();
      } else if (themeId === 'boss_arena' && h > 0.68) {
        ctx.strokeStyle = 'rgba(72, 145, 72, 0.24)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 9, y + 20);
        ctx.quadraticCurveTo(x + 32, y + 39, x + 54, y + 24);
        ctx.stroke();
      } else if (themeId === 'labo_sanctuary' && (row === 1 || col === 2)) {
        ctx.fillStyle = 'rgba(133, 196, 112, 0.14)';
        ctx.fillRect(x + 26, y + 5, 12, tileSize - 10);
      } else if (themeId === 'command_bridge' && h > 0.72) {
        ctx.strokeStyle = 'rgba(107, 196, 232, 0.18)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x + 32, y + 32, 13, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 7. Rivets en relief dans les coins de certaines dalles
      const rivetCol = themePalette.wallTop ?? '#7a879c';
      drawClayRivet(ctx, x + 10, y + 10, 2.2, rivetCol);
      drawClayRivet(ctx, x + tileSize - 11, y + tileSize - 11, 2.2, rivetCol);
    }
  }
}

export function drawClayMetalFloor(ctx, bounds, tileSize, themePalette) {
  const themeId = themePalette.id ?? 'command_cargo';
  const cacheKey = `${themeId}_${tileSize}`;

  // Chemin rapide (navigateur) : motif 256x256 (4x4 dalles d'argile sculptée) mis en cache 1 seule fois par thème
  if (typeof ctx.createPattern === 'function') {
    let cached = floorPatternCache.get(cacheKey);
    if (!cached) {
      const blockSize = tileSize * 4;
      const off = createOffscreenCanvas(blockSize, blockSize);
      if (off) {
        const octx = off.getContext('2d');
        renderClayFloorBlock(octx, blockSize, blockSize, tileSize, themePalette);
        cached = ctx.createPattern(off, 'repeat');
        floorPatternCache.set(cacheKey, cached);
      }
    }
    if (cached) {
      ctx.fillStyle = cached;
      ctx.fillRect(0, 0, bounds.width, bounds.height);
      return;
    }
  }

  // Repli sans OffscreenCanvas (ex. tests unitaires headless Node)
  renderClayFloorBlock(ctx, bounds.width, bounds.height, tileSize, themePalette);
}

// Utilitaire de diagnostic pour confirmer le fonctionnement du cache
export function getFloorCacheSize() {
  return floorPatternCache.size;
}

// --- 2. Murs & piliers sculptés (argile épaisse, ombre lourde, sangles métalliques mates & rivets 3D) ---

export function drawClayMetalWall(ctx, wall, themePalette) {
  const themeId = themePalette.id ?? 'command_cargo';
  const seed = Math.round(wall.x * 0.3 + wall.y * 0.7 + wall.w);
  const isInteriorPillar = wall.w < 420 && wall.h < 320;
  const wobble = isInteriorPillar ? 2.0 : 1.1;

  // 1. Ombre portée épaisse en bas-droite (double passe maquette)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  traceClaySlab(ctx, wall.x + 8, wall.y + 10, wall.w, wall.h, 9, seed, wobble);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  traceClaySlab(ctx, wall.x + 4, wall.y + 5, wall.w, wall.h, 8, seed, wobble);
  ctx.fill();

  // 2. Corps de bloc d'argile sculptée
  ctx.fillStyle = themePalette.wallBody ?? '#3d4656';
  traceClaySlab(ctx, wall.x, wall.y, wall.w, wall.h, 8, seed, wobble);
  ctx.fill();

  // 3. Rebord inférieur & droit épais (volume 3D mat)
  ctx.fillStyle = themePalette.wallRim ?? 'rgba(14, 17, 24, 0.55)';
  ctx.fillRect(wall.x + 6, wall.y + wall.h - 11, Math.max(0, wall.w - 12), 7);
  ctx.fillRect(wall.x + wall.w - 9, wall.y + 7, 5, Math.max(0, wall.h - 14));

  // 4. Biseau clair mat en haut-gauche
  ctx.fillStyle = themePalette.wallTop ?? '#6e7a8e';
  traceClaySlab(
    ctx,
    wall.x + 5,
    wall.y + 4,
    Math.max(8, wall.w - 11),
    Math.min(13, wall.h * 0.28),
    5,
    seed + 7,
    0.8,
  );
  ctx.fill();

  // 5. Détails sculptés sur les piliers & blocs intérieurs : sangles métalliques mates, empreintes & rivets 3D
  if (isInteriorPillar && wall.w >= 54 && wall.h >= 46) {
    // Empreinte mate centrale
    drawClayThumbprint(ctx, wall.x + wall.w * 0.46, wall.y + wall.h * 0.52, wall.w * 0.22, wall.h * 0.16, 0.2, 0.14);

    // Sangles métalliques mates cerclant le pilier
    const strapColor = themeId === 'reactor_core'
      ? '#945d42'
      : (themeId === 'treasure_vault' ? '#a6873c' : '#576275');
    ctx.fillStyle = strapColor;
    ctx.strokeStyle = '#151920';
    ctx.lineWidth = 1.8;

    if (wall.w >= wall.h) {
      // Deux sangles verticales
      const s1 = wall.x + wall.w * 0.24 - 5;
      const s2 = wall.x + wall.w * 0.76 - 5;
      traceClaySlab(ctx, s1, wall.y + 2, 10, wall.h - 4, 3, seed + 1, 0.6);
      ctx.fill();
      ctx.stroke();
      traceClaySlab(ctx, s2, wall.y + 2, 10, wall.h - 4, 3, seed + 2, 0.6);
      ctx.fill();
      ctx.stroke();
      drawClayRivet(ctx, s1 + 5, wall.y + 11, 2.5, themePalette.wallTop);
      drawClayRivet(ctx, s1 + 5, wall.y + wall.h - 11, 2.5, themePalette.wallTop);
      drawClayRivet(ctx, s2 + 5, wall.y + 11, 2.5, themePalette.wallTop);
      drawClayRivet(ctx, s2 + 5, wall.y + wall.h - 11, 2.5, themePalette.wallTop);
    } else {
      // Deux sangles horizontales
      const s1 = wall.y + wall.h * 0.25 - 5;
      const s2 = wall.y + wall.h * 0.75 - 5;
      traceClaySlab(ctx, wall.x + 2, s1, wall.w - 4, 10, 3, seed + 1, 0.6);
      ctx.fill();
      ctx.stroke();
      traceClaySlab(ctx, wall.x + 2, s2, wall.w - 4, 10, 3, seed + 2, 0.6);
      ctx.fill();
      ctx.stroke();
      drawClayRivet(ctx, wall.x + 11, s1 + 5, 2.5, themePalette.wallTop);
      drawClayRivet(ctx, wall.x + wall.w - 11, s1 + 5, 2.5, themePalette.wallTop);
      drawClayRivet(ctx, wall.x + 11, s2 + 5, 2.5, themePalette.wallTop);
      drawClayRivet(ctx, wall.x + wall.w - 11, s2 + 5, 2.5, themePalette.wallTop);
    }
  } else {
    // Rivets espacés sur les murs périmétriques
    const span = Math.max(wall.w, wall.h);
    const horizontal = wall.w >= wall.h;
    for (let offset = 96; offset < span - 64; offset += 160) {
      const rx = horizontal ? wall.x + offset : wall.x + wall.w * 0.5;
      const ry = horizontal ? wall.y + wall.h * 0.5 : wall.y + offset;
      drawClayRivet(ctx, rx, ry, 2.8, themePalette.wallTop);
    }
  }

  // 6. Contour sombre net
  ctx.strokeStyle = '#14171f';
  ctx.lineWidth = 2.8;
  traceClaySlab(ctx, wall.x, wall.y, wall.w, wall.h, 8, seed, wobble);
  ctx.stroke();
}

// --- 3. Sas & portes en blocs sculptés épais (combat ×N, Trésor, Boss, Commandes <70% vs >=70%, Labo caché) ---

export function drawClayDoor(
  ctx,
  door,
  blockReason,
  remainingEnemies,
  palette,
  frameIndex,
  isHiddenDiscovered = false,
  themePalette = null,
) {
  const isCombatLocked = blockReason === 'combat';
  const isProgLocked = blockReason === 'progression';
  const bumped = door.bumpFlashTimer > 0;
  const blink = (frameIndex % 2 === 0);
  const seed = Math.round(door.x + door.y * 3);

  ctx.save();

  // Passage secret vers le Labo avant découverte (fondu dans l'argile du mur)
  if (door.hidden && !isHiddenDiscovered && !isCombatLocked) {
    ctx.fillStyle = themePalette?.wallBody ?? '#36414f';
    ctx.strokeStyle = 'rgba(18, 22, 28, 0.78)';
    ctx.lineWidth = 1.8;
    traceClaySlab(ctx, door.x + 5, door.y + 5, door.w - 10, door.h - 10, 4, seed, 0.9);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(133, 196, 112, 0.19)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (door.w < door.h) {
      ctx.moveTo(door.x + door.w * 0.5, door.y + 20);
      ctx.lineTo(door.x + door.w * 0.5 - 2.5, door.y + door.h * 0.5);
      ctx.lineTo(door.x + door.w * 0.5 + 1.5, door.y + door.h - 20);
    } else {
      ctx.moveTo(door.x + 20, door.y + door.h * 0.5);
      ctx.lineTo(door.x + door.w * 0.5, door.y + door.h * 0.5 - 2.5);
      ctx.lineTo(door.x + door.w - 20, door.y + door.h * 0.5 + 1.5);
    }
    ctx.stroke();

    drawClayRivet(ctx, door.x + 10, door.y + 13, 1.8, themePalette?.wallTop ?? '#6d7b92');
    drawClayRivet(ctx, door.x + door.w - 10, door.y + door.h - 13, 1.8, themePalette?.wallTop ?? '#6d7b92');
    ctx.restore();
    return;
  }

  let bodyColor = '#315447';
  let topBevel = '#4e7f6d';
  let strokeColor = palette.alienGreenLight;

  if (isCombatLocked) {
    bodyColor = bumped ? '#8c2d35' : '#572228';
    topBevel = '#8a3942';
    strokeColor = bumped ? '#ffffff' : palette.combatLockStroke;
  } else if (isProgLocked && door.targetType === 'command') {
    bodyColor = bumped ? '#4b607a' : '#22354f';
    topBevel = '#3c587d';
    strokeColor = bumped ? '#ffffff' : palette.lockAmber;
  } else if (isProgLocked) {
    bodyColor = bumped ? '#916336' : '#694735';
    topBevel = '#94674d';
    strokeColor = bumped ? '#ffffff' : palette.lockAmber;
  } else if (door.targetType === 'treasure') {
    bodyColor = '#574926';
    topBevel = '#947c3e';
    strokeColor = palette.upgradeGold;
  } else if (door.targetType === 'boss') {
    bodyColor = '#522229';
    topBevel = '#8c3b46';
    strokeColor = palette.alertCritical;
  } else if (door.targetType === 'command') {
    bodyColor = '#254c66';
    topBevel = '#4682a6';
    strokeColor = palette.alienGreenGlow;
  }

  // 1. Gros bloc-cadre blindé en argile sombre avec ombre
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  traceClaySlab(ctx, door.x - 3, door.y - 2, door.w + 9, door.h + 9, 8, seed, 1.0);
  ctx.fill();

  ctx.fillStyle = '#242a36';
  ctx.strokeStyle = '#11141b';
  ctx.lineWidth = 2.6;
  traceClaySlab(ctx, door.x - 5, door.y - 5, door.w + 10, door.h + 10, 8, seed, 1.0);
  ctx.fill();
  ctx.stroke();

  // 2. Vantaux épais sculptés
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = bumped ? 3.8 : 2.6;
  traceClaySlab(ctx, door.x, door.y, door.w, door.h, 6, seed + 2, 1.1);
  ctx.fill();

  // Biseau haut-gauche sur les vantaux
  ctx.fillStyle = topBevel;
  ctx.fillRect(door.x + 3, door.y + 3, Math.max(4, door.w - 6), Math.min(8, door.h * 0.22));
  ctx.stroke();

  // Rainure profonde entre les 2 vantaux
  ctx.strokeStyle = '#11141b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (door.w < door.h) {
    ctx.moveTo(door.x + 3, door.y + door.h * 0.5);
    ctx.lineTo(door.x + door.w - 3, door.y + door.h * 0.5);
  } else {
    ctx.moveTo(door.x + door.w * 0.5, door.y + 3);
    ctx.lineTo(door.x + door.w * 0.5, door.y + door.h - 3);
  }
  ctx.stroke();

  // Rivets sur le cadre
  drawClayRivet(ctx, door.x + 4, door.y + 4, 2, '#8b97ab');
  drawClayRivet(ctx, door.x + door.w - 4, door.y + door.h - 4, 2, '#8b97ab');

  const dcx = door.x + door.w * 0.5;
  const dcy = door.y + door.h * 0.5;

  if (isCombatLocked) {
    // Grosses poutres de condamnation croisées en argile métallique rouge
    ctx.strokeStyle = '#180c0e';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(door.x + 4, door.y + 5);
    ctx.lineTo(door.x + door.w - 4, door.y + door.h - 5);
    ctx.moveTo(door.x + door.w - 4, door.y + 5);
    ctx.lineTo(door.x + 4, door.y + door.h - 5);
    ctx.stroke();

    ctx.strokeStyle = blink ? palette.combatLockStroke : '#a83636';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else {
    // Boîtier voyant moulé au centre
    ctx.fillStyle = '#141820';
    ctx.strokeStyle = '#535e70';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(dcx, dcy, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isProgLocked && door.targetType === 'command') {
      ctx.strokeStyle = blink ? palette.lockAmber : '#8f6a24';
      ctx.fillStyle = blink ? palette.lockAmber : '#8f6a24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(dcx, dcy - 2, 3.3, Math.PI, 0);
      ctx.stroke();
      ctx.fillRect(dcx - 4.4, dcy - 1.5, 8.8, 6.2);
    } else if (!isProgLocked && door.targetType === 'treasure') {
      ctx.fillStyle = palette.upgradeGold;
      ctx.beginPath();
      ctx.moveTo(dcx, dcy - 6);
      ctx.lineTo(dcx + 6, dcy);
      ctx.lineTo(dcx, dcy + 6);
      ctx.lineTo(dcx - 6, dcy);
      ctx.closePath();
      ctx.fill();
    } else if (!isProgLocked && door.targetType === 'boss') {
      ctx.fillStyle = palette.alertCritical;
      ctx.beginPath();
      ctx.moveTo(dcx, dcy - 6);
      ctx.lineTo(dcx + 6, dcy + 5);
      ctx.lineTo(dcx - 6, dcy + 5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = isProgLocked ? (blink ? palette.lockAmber : '#7d5a1c') : strokeColor;
      ctx.beginPath();
      ctx.arc(dcx, dcy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Étiquette ou pastille de condamnation (×2)
  const labelY = door.y < 60 ? door.y + door.h + 18 : door.y - 10;
  const text = isCombatLocked ? `×${remainingEnemies}` : door.label;
  if (text) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#11141b';
    ctx.strokeText(text, dcx, labelY);
    ctx.fillStyle = isCombatLocked ? '#ff9999' : (isProgLocked ? palette.lockAmber : palette.hudText);
    ctx.fillText(text, dcx, labelY);
  }

  ctx.restore();
}

// --- 4. Brèches en cratères de matière arrachée + fissures rayonnantes + coulées vertes + plaques boulonnées ---

export function drawClayBreach(
  ctx,
  breach,
  palette,
  frameIndex,
  { isPrimary = false, hasMultipleOpen = false, warningOffsetY = -68, showPriorityMarker = true, skipBaseBody = false } = {},
) {
  const seed = Math.round(breach.x + breach.y * 5);
  ctx.save();
  ctx.translate(breach.x, breach.y);

  if (breach.repaired) {
    if (!skipBaseBody) {
      // Plaque de réparation épaisse en argile-acier boulonnée par 4 gros écrous 3D
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      traceClaySlab(ctx, -28, -21, 62, 50, 8, seed, 1.4);
      ctx.fill();

      ctx.fillStyle = '#5a6578';
      ctx.strokeStyle = '#151920';
      ctx.lineWidth = 2.8;
      traceClaySlab(ctx, -31, -24, 62, 48, 7, seed, 1.4);
      ctx.fill();
      ctx.stroke();

      // Biseau haut-gauche & rebord bas-droite
      ctx.fillStyle = '#7e8ba3';
      traceClaySlab(ctx, -27, -20, 54, 10, 4, seed + 1, 0.8);
      ctx.fill();
      ctx.fillStyle = '#38404d';
      ctx.fillRect(-26, 16, 52, 5);

      // 4 gros boulons 3D vissés aux coins
      drawClayRivet(ctx, -23, -16, 3.4, '#9aa8bd');
      drawClayRivet(ctx, 23, -16, 3.4, '#9aa8bd');
      drawClayRivet(ctx, -23, 15, 3.4, '#9aa8bd');
      drawClayRivet(ctx, 23, 15, 3.4, '#9aa8bd');

      // Coche de soudure verte mate
      ctx.strokeStyle = palette.alienGreenLight;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, 1);
      ctx.lineTo(-2, 8);
      ctx.lineTo(11, -7);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const reopenFlash = breach.reopenFlashTimer > 0;
  const warn = breach.warningReinforcement;
  const pulse = (frameIndex % 2 === 0) ? 1 : 0.93;
  const isSecondary = hasMultipleOpen && !isPrimary && !warn;
  const outlineColor = reopenFlash
    ? palette.alertCritical
    : (isSecondary ? 'rgba(217, 107, 56, 0.58)' : palette.alertBreach);

  if (!skipBaseBody) {
    // 1. Fissures rayonnantes dans les plaques de sol autour du cratère
    ctx.strokeStyle = 'rgba(10, 13, 19, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const crackAngles = [-2.5, -1.3, -0.35, 0.7, 1.85, 2.75];
    for (let i = 0; i < crackAngles.length; i++) {
      const a = crackAngles[i] + (clayHash(seed, i) - 0.5) * 0.25;
      const len = 36 + clayHash(seed, i + 10) * 16;
      const midA = a + (i % 2 === 0 ? 0.14 : -0.14);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 16);
      ctx.lineTo(Math.cos(midA) * (len * 0.6), Math.sin(midA) * (len * 0.52));
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * (len * 0.85));
      ctx.stroke();
    }

    // 2. Halo d'aspiration d'air
    ctx.strokeStyle = reopenFlash
      ? palette.alertCritical
      : (isSecondary ? 'rgba(217, 107, 56, 0.20)' : 'rgba(217, 107, 56, 0.42)');
    ctx.lineWidth = reopenFlash ? 3.8 : (isPrimary ? 2.4 : 1.5);
    ctx.setLineDash(reopenFlash ? [] : [6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, (reopenFlash ? 54 : 46) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Cratère de matière arrachée (bourrelet d'argile-métal relevé avec ombre)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.moveTo(-33, -10);
    ctx.lineTo(-10, -29);
    ctx.lineTo(24, -20);
    ctx.lineTo(36, 11);
    ctx.lineTo(12, 31);
    ctx.lineTo(-24, 24);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4e586a';
    ctx.strokeStyle = '#141820';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-35, -13);
    ctx.lineTo(-12, -31);
    ctx.lineTo(22, -23);
    ctx.lineTo(34, 8);
    ctx.lineTo(10, 28);
    ctx.lineTo(-25, 21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Biseau arraché clair sur la lèvre supérieure du cratère
    ctx.fillStyle = '#758299';
    ctx.beginPath();
    ctx.moveTo(-30, -13);
    ctx.lineTo(-11, -28);
    ctx.lineTo(18, -21);
    ctx.lineTo(12, -14);
    ctx.lineTo(-9, -20);
    ctx.lineTo(-22, -9);
    ctx.closePath();
    ctx.fill();

    // 4. Vide spatial étoilé au fond du cratère
    ctx.fillStyle = '#05070c';
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = reopenFlash ? 4 : 2.8;
    ctx.beginPath();
    ctx.moveTo(-24, -9);
    ctx.lineTo(-8, -22);
    ctx.lineTo(16, -15);
    ctx.lineTo(25, 5);
    ctx.lineTo(7, 20);
    ctx.lineTo(-16, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(220, 232, 255, 0.78)';
    ctx.fillRect(-10, -8, 2, 2);
    ctx.fillRect(9, 4, 2, 2);
    ctx.fillRect(2, -11, 1.6, 1.6);

    // 5. Coulées de substance verte mate qui débordent sur les bords du cratère !
    const oozeWobble = (frameIndex % 2 === 0) ? 0.6 : -0.6;
    drawClaySausage(ctx, -21, 13 + oozeWobble * 0.4, 9.5, 6.2, -0.35, {
      dark: '#1f4b2a',
      base: '#448a46',
      light: '#74b564',
      outline: '#122918',
      lineWidth: 2,
    });
    drawClaySausage(ctx, 20, -12, 8.2, 5.2, 0.45, {
      dark: '#1f4b2a',
      base: '#448a46',
      light: '#74b564',
      outline: '#122918',
      lineWidth: 2,
    });
    drawClaySausage(ctx, 13, 19, 6.5, 4.4, 0.2, {
      dark: '#1f4b2a',
      base: '#448a46',
      light: '#74b564',
      outline: '#122918',
      lineWidth: 1.8,
    });

    // 6. Bandes de réparation vissées à mesure que des étapes sont validées
    if (breach.completedSteps >= 1) {
      ctx.save();
      ctx.rotate(-0.22);
      ctx.fillStyle = '#737f93';
      ctx.strokeStyle = '#151920';
      ctx.lineWidth = 2;
      traceClaySlab(ctx, -24, -12, 48, 9, 3, seed + 20, 0.7);
      ctx.fill();
      ctx.stroke();
      drawClayRivet(ctx, -18, -7.5, 2.2, '#a8b6cc');
      drawClayRivet(ctx, 18, -7.5, 2.2, '#a8b6cc');
      ctx.restore();
    }
    if (breach.completedSteps >= 2) {
      ctx.save();
      ctx.rotate(0.28);
      ctx.fillStyle = '#8592a8';
      ctx.strokeStyle = '#151920';
      ctx.lineWidth = 2;
      traceClaySlab(ctx, -24, 3, 48, 9, 3, seed + 21, 0.7);
      ctx.fill();
      ctx.stroke();
      drawClayRivet(ctx, -18, 7.5, 2.2, '#b6c4db');
      drawClayRivet(ctx, 18, 7.5, 2.2, '#b6c4db');
      ctx.restore();
    }
  }

  // Barre segmentée multi-étapes (y = -40..-30)
  const totalW = 74;
  const segGap = 4;
  const segW = (totalW - segGap * (breach.stepsTotal - 1)) / breach.stepsTotal;
  const barX = -totalW * 0.5;
  const barY = -40;

  const showBar = breach.beingRepaired || breach.completedSteps > 0 || breach.stepProgress > 0;
  if (showBar) {
    for (let s = 0; s < breach.stepsTotal; s++) {
      const sx = barX + s * (segW + segGap);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.80)';
      ctx.fillRect(sx - 1, barY - 1, segW + 2, 10);

      let fill = 0;
      if (s < breach.completedSteps) fill = 1;
      else if (s === breach.completedSteps) fill = Math.min(1, breach.stepProgress / breach.stepDuration);

      if (fill > 0) {
        ctx.fillStyle = s < breach.completedSteps ? palette.alienGreenLight : palette.oxygenBlue;
        ctx.fillRect(sx, barY, segW * fill, 8);
      }
    }
  } else {
    for (let s = 0; s < breach.stepsTotal; s++) {
      const sx = barX + s * (segW + segGap);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 1.2;
      ctx.fillRect(sx, barY + 2, segW, 5);
      ctx.strokeRect(sx, barY + 2, segW, 5);
    }

    if (!warn) {
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#11141b';
      ctx.strokeText('[E]', 0, barY - 5);
      ctx.fillStyle = outlineColor;
      ctx.fillText('[E]', 0, barY - 5);
    }
  }

  // Panneau d'ATTENTION ROUGE CLIGNOTANT toujours dégagé au-dessus (-68 px)
  if (warn) {
    const blinkOn = (frameIndex % 2 === 0);
    const wy = breach.y < 140 ? -56 : warningOffsetY;
    const urgencyRatio = Math.max(0, Math.min(1, 1 - warn.timer / Math.max(0.01, warn.duration)));

    ctx.save();
    ctx.translate(0, wy);

    ctx.strokeStyle = blinkOn ? '#ff6b6b' : '#9c2323';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, 22);
    ctx.stroke();

    ctx.strokeStyle = '#ff8787';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 21, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * urgencyRatio);
    ctx.stroke();

    ctx.scale(blinkOn ? 1.07 : 0.94, blinkOn ? 1.07 : 0.94);
    ctx.fillStyle = blinkOn ? '#d93232' : '#8c1e1e';
    ctx.strokeStyle = blinkOn ? '#fff2f2' : '#ff9c9c';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(17, 12);
    ctx.lineTo(-17, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, 9);
    ctx.restore();
  } else if (showPriorityMarker && hasMultipleOpen && isPrimary) {
    const bob = (frameIndex % 2 === 0) ? -2 : 1;
    ctx.save();
    ctx.translate(0, -60 + bob);
    ctx.fillStyle = palette.upgradeGold;
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(7, -5);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// --- 5. Coffres sculptés (classique acier vs rare bronze/or) ---

export function drawClayChest(ctx, chest, palette, nearPlayer, isRare = false, frameIndex = 0) {
  const seed = Math.round(chest.x + chest.y);
  ctx.save();
  ctx.translate(chest.x, chest.y);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  traceClaySlab(ctx, -22, -10, 49, 36, 8, seed, 1.0);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  traceClaySlab(ctx, -20, -12, 45, 33, 7, seed, 1.0);
  ctx.fill();

  const closedBody = isRare ? '#5c4a2a' : '#4a5568';
  const closedLid = isRare ? '#876e3d' : '#6b7991';
  const trimColor = isRare ? palette.upgradeGold : palette.armorSteel;

  ctx.fillStyle = chest.opened ? '#272c36' : closedBody;
  ctx.strokeStyle = chest.opened ? '#151920' : trimColor;
  ctx.lineWidth = isRare && !chest.opened ? 3 : 2.5;
  traceClaySlab(ctx, -24, -17, 48, 34, 7, seed, 1.2);
  ctx.fill();
  ctx.stroke();

  if (chest.opened) {
    ctx.fillStyle = '#141820';
    traceClaySlab(ctx, -18, -9, 36, 19, 4, seed + 1, 0.7);
    ctx.fill();
    ctx.fillStyle = isRare ? '#4a3d24' : '#3c4556';
    traceClaySlab(ctx, -22, -23, 44, 10, 4, seed + 2, 0.8);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = closedLid;
    traceClaySlab(ctx, -20, -14, 40, 12, 5, seed + 3, 0.8);
    ctx.fill();

    ctx.fillStyle = isRare ? '#b8923c' : '#2d3440';
    ctx.fillRect(-15, -16, 5.5, 32);
    ctx.fillRect(9.5, -16, 5.5, 32);
    drawClayRivet(ctx, -12.5, -10, 1.8, trimColor);
    drawClayRivet(ctx, 12.5, -10, 1.8, trimColor);

    ctx.fillStyle = trimColor;
    ctx.strokeStyle = '#161410';
    ctx.lineWidth = 1.8;
    if (isRare) {
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (frameIndex % 2 === 0) {
        ctx.fillStyle = '#fff1c2';
        ctx.fillRect(-17, -14, 3, 3);
      }
    } else {
      traceClaySlab(ctx, -6, -5, 12, 10, 3, seed + 4, 0.5);
      ctx.fill();
      ctx.stroke();
    }

    if (nearPlayer) {
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#11141b';
      ctx.strokeText('[E]', 0, -24);
      ctx.fillStyle = trimColor;
      ctx.fillText('[E]', 0, -24);
    }
  }
  ctx.restore();
}

// --- 6. Centrifugeuse du Labo caché (vide / partiel / >= 70 % / plein 100 %) ---

export function drawClayLabConsole(ctx, consoleZone, extractionSystem, player, palette, frameIndex) {
  const ratio = extractionSystem.getSecuredRatio();
  const hasCarried = player.vials > 0;
  const isEmpty = ratio <= 0;
  const lit70 = extractionSystem.isThresholdReached();
  const full100 = extractionSystem.isFullRecordReached();

  ctx.save();
  ctx.translate(consoleZone.x, consoleZone.y);

  if (full100) {
    ctx.fillStyle = frameIndex % 2 === 0 ? 'rgba(216, 173, 74, 0.22)' : 'rgba(169, 232, 140, 0.16)';
    traceClaySlab(ctx, -consoleZone.w * 0.5 - 8, -consoleZone.h * 0.5 - 8, consoleZone.w + 16, consoleZone.h + 16, 18, 91, 1.4);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
  traceClaySlab(ctx, -consoleZone.w * 0.5 + 6, -consoleZone.h * 0.5 + 8, consoleZone.w, consoleZone.h, 14, 92, 1.5);
  ctx.fill();

  const frameStroke = full100
    ? palette.upgradeGold
    : (lit70 ? palette.alienGreenGlow : (isEmpty ? palette.metalLight : palette.alienGreenBase));

  ctx.fillStyle = '#283340';
  ctx.strokeStyle = frameStroke;
  ctx.lineWidth = full100 ? 3.5 : 3;
  traceClaySlab(ctx, -consoleZone.w * 0.5, -consoleZone.h * 0.5, consoleZone.w, consoleZone.h, 12, 92, 1.5);
  ctx.fill();
  ctx.stroke();

  drawClayRivet(ctx, -consoleZone.w * 0.5 + 12, -consoleZone.h * 0.5 + 12, 2.8, '#8d9cb3');
  drawClayRivet(ctx, consoleZone.w * 0.5 - 12, -consoleZone.h * 0.5 + 12, 2.8, '#8d9cb3');
  drawClayRivet(ctx, -consoleZone.w * 0.5 + 12, consoleZone.h * 0.5 - 12, 2.8, '#8d9cb3');
  drawClayRivet(ctx, consoleZone.w * 0.5 - 12, consoleZone.h * 0.5 - 12, 2.8, '#8d9cb3');

  ctx.strokeStyle = '#141a22';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-58, 12);
  ctx.quadraticCurveTo(-48, -18, -28, -12);
  ctx.moveTo(58, 12);
  ctx.quadraticCurveTo(48, -18, 28, -12);
  ctx.stroke();
  ctx.strokeStyle = full100 ? palette.upgradeGold : (lit70 ? palette.alienGreenLight : (isEmpty ? '#353e4a' : '#3e6e48'));
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.fillStyle = '#141a22';
  ctx.strokeStyle = palette.metalBevel;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-50, 22, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = full100 ? palette.upgradeGold : (lit70 ? palette.alienGreenGlow : palette.lockAmber);
  ctx.beginPath();
  ctx.moveTo(-50, 22);
  ctx.lineTo(-50 + Math.cos(-2.2 + ratio * 3.8) * 8, 22 + Math.sin(-2.2 + ratio * 3.8) * 8);
  ctx.stroke();

  ctx.fillStyle = full100
    ? (frameIndex % 2 === 0 ? palette.upgradeGold : palette.alienGreenGlow)
    : (lit70 ? palette.alienGreenGlow : (isEmpty ? '#755726' : palette.alienGreenBase));
  ctx.beginPath();
  ctx.arc(50, 22, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0e141b';
  ctx.strokeStyle = full100 ? palette.upgradeGold : palette.metalBevel;
  ctx.lineWidth = 2.6;
  traceClaySlab(ctx, -30, -38, 60, 76, 12, 95, 0.9);
  ctx.fill();

  if (isEmpty) {
    ctx.strokeStyle = 'rgba(145, 158, 179, 0.28)';
    ctx.lineWidth = 1.4;
    for (let gy = -20; gy <= 20; gy += 14) {
      ctx.beginPath();
      ctx.moveTo(-18, gy);
      ctx.lineTo(18, gy);
      ctx.stroke();
    }
  } else {
    const fillH = Math.round(70 * ratio);
    ctx.fillStyle = palette.alienGreenDark;
    traceClaySlab(ctx, -27, 35 - fillH, 54, fillH, 8, 96, 0.6);
    ctx.fill();
    ctx.fillStyle = lit70 ? palette.alienGreenLight : palette.alienGreenBase;
    traceClaySlab(ctx, -26, 35 - fillH, 46, fillH, 7, 97, 0.6);
    ctx.fill();

    ctx.fillStyle = full100 ? '#fff2b8' : palette.alienGreenGlow;
    const b = (frameIndex % 5) * 6;
    ctx.beginPath();
    ctx.arc(-10, Math.max(35 - fillH + 6, 26 - b), 3.6, 0, Math.PI * 2);
    ctx.arc(12, Math.max(35 - fillH + 8, 20 - b * 0.8), 2.8, 0, Math.PI * 2);
    if (full100) {
      ctx.arc(0, Math.max(35 - fillH + 10, 14 - b * 0.6), 3.2, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.stroke();

  const y70 = 35 - 70 * 0.70;
  ctx.strokeStyle = full100 ? palette.upgradeGold : (lit70 ? palette.alienGreenGlow : palette.upgradeGold);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-34, y70);
  ctx.lineTo(34, y70);
  ctx.stroke();

  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#11141b';
  const idleLabel = full100 ? 'CUVE PLEINE (100 %)' : (isEmpty ? 'CUVE VIDE' : 'CUVE D’ANTIDOTE');
  const prompt = hasCarried
    ? (frameIndex % 2 === 0 ? '[E] DÉPOSER FIOLES' : 'DÉPOSER AU LABO')
    : idleLabel;
  ctx.strokeText(prompt, 0, -consoleZone.h * 0.5 - 12);
  ctx.fillStyle = hasCarried ? palette.alienGreenGlow : (full100 ? palette.upgradeGold : palette.hudText);
  ctx.fillText(prompt, 0, -consoleZone.h * 0.5 - 12);
  ctx.restore();
}

// --- 7. Console de confinement & cap Terre (Salle des commandes) ---

export function drawClayCommandConsole(ctx, zone, extractionSystem, roomCombatLocked, palette, frameIndex) {
  const unlocked = extractionSystem.isCommandRoomUnlocked() && !roomCombatLocked;
  const confining = extractionSystem.holdProgress > 0;
  ctx.save();
  ctx.translate(zone.x, zone.y);

  ctx.fillStyle = unlocked ? 'rgba(85, 166, 84, 0.20)' : 'rgba(212, 163, 69, 0.12)';
  ctx.strokeStyle = unlocked ? palette.alienGreenGlow : palette.lockAmber;
  ctx.lineWidth = 3;
  traceClaySlab(ctx, -zone.w * 0.5, -zone.h * 0.5, zone.w, zone.h, 14, 101, 1.5);
  ctx.fill();
  ctx.stroke();

  if (confining) {
    const pulseR = 62 + (frameIndex % 4) * 14;
    ctx.strokeStyle = 'rgba(169, 232, 140, 0.55)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
  traceClaySlab(ctx, -50, -23, 108, 60, 10, 102, 1.3);
  ctx.fill();

  ctx.fillStyle = unlocked ? '#3b5678' : '#354052';
  ctx.strokeStyle = '#141820';
  ctx.lineWidth = 2.8;
  traceClaySlab(ctx, -54, -28, 108, 56, 10, 102, 1.3);
  ctx.fill();
  ctx.stroke();

  drawClayRivet(ctx, -46, -20, 2.4, '#8fa3bf');
  drawClayRivet(ctx, 46, -20, 2.4, '#8fa3bf');
  drawClayRivet(ctx, -46, 20, 2.4, '#8fa3bf');
  drawClayRivet(ctx, 46, 20, 2.4, '#8fa3bf');

  ctx.fillStyle = '#121c2c';
  traceClaySlab(ctx, -40, -18, 52, 34, 6, 103, 0.6);
  ctx.fill();
  ctx.fillStyle = unlocked ? '#4189cc' : '#38526e';
  ctx.beginPath();
  ctx.arc(-14, -1, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = unlocked ? palette.alienGreenBase : '#486652';
  ctx.beginPath();
  ctx.ellipse(-18, -3, 5, 3.5, 0.3, 0, Math.PI * 2);
  ctx.ellipse(-9, 3, 4.5, 3, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = unlocked && frameIndex % 2 === 0 ? palette.alienGreenGlow : palette.lockAmber;
  ctx.beginPath();
  ctx.arc(28, -8, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = confining ? palette.alienGreenLight : palette.metalBevel;
  traceClaySlab(ctx, 22, 4, 20, 10, 3, 104, 0.5);
  ctx.fill();

  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#11141b';
  const title = roomCombatLocked
    ? 'ÉLIMINEZ LES MONSTRES'
    : (unlocked ? (confining ? 'CONFINEMENT EN COURS...' : 'CONFINER & RENTRER SUR TERRE') : '70 % D’ANTIDOTE REQUIS AU LABO');
  ctx.strokeText(title, 0, -zone.h * 0.5 - 12);
  ctx.fillStyle = unlocked ? palette.alienGreenGlow : palette.lockAmber;
  ctx.fillText(title, 0, -zone.h * 0.5 - 12);

  if (confining) {
    const ratio = extractionSystem.getHoldRatio();
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(-74, zone.h * 0.5 + 10, 148, 12);
    ctx.fillStyle = palette.alienGreenLight;
    ctx.fillRect(-72, zone.h * 0.5 + 12, 144 * ratio, 8);
  }
  ctx.restore();
}
