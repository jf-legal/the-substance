// src/render/heroClayRenderer.js — Rendu procédural pâte à modeler / stop-motion du Héros (Variation B : Substance Corroded)
// Combinaison orange de mécanicien usée, rustines, pièces de rechange, duct tape, sac à dos lourd,
// casque à visière sombre fissurée, coulées/taches de substance alien vert mat, orientation 360°/8 directions,
// animation de clé mécanique, fantômes dash stop-motion & hit-flash argile.

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function getHeroPalette(palette) {
  return palette.heroVariationB ?? {
    suitDark: '#8c3914',
    suitBase: '#c85a20',
    suitLight: '#e27b3c',
    grime: 'rgba(26, 20, 16, 0.36)',
    patchCloth: '#6a5d46',
    patchMetal: '#596373',
    ductTape: '#b5bec9',
    ductTapeShade: '#7d8694',
    packBase: '#495244',
    packDark: '#2f362c',
    packStrap: '#2b2520',
    packCanister: '#8d6245',
    bootDark: '#302a26',
    bootSteel: '#6d7787',
    helmetBase: '#bd521d',
    helmetRim: '#5c6675',
    visorDark: '#161c24',
    visorTint: '#2a3647',
    visorCrack: '#9cb4cc',
    outline: '#1a1412',
  };
}

// Petite tache / coulée de substance alien vert mat collée sur la combinaison
function drawAlienStain(ctx, x, y, rx, ry, rot, palette, dripLen = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  ctx.fillStyle = palette.alienGreenDark;
  ctx.beginPath();
  ctx.ellipse(0, 0.8, rx * 1.06, ry * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.alienGreenBase;
  ctx.beginPath();
  ctx.ellipse(-0.3, -0.2, rx * 0.88, ry * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  if (dripLen > 0) {
    ctx.fillStyle = palette.alienGreenBase;
    ctx.beginPath();
    ctx.ellipse(0.5, ry * 0.7 + dripLen * 0.45, rx * 0.38, dripLen * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = palette.alienGreenLight;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.28, -ry * 0.25, rx * 0.30, ry * 0.22, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Bande de ruban adhésif de secours (duct tape mat avec extrémités légèrement irrégulières)
function drawDuctTapeStrip(ctx, x, y, w, h, angle, hp) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = hp.ductTape;
  ctx.strokeStyle = hp.ductTapeShade;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, -h * 0.46);
  ctx.lineTo(w * 0.48, -h * 0.5);
  ctx.lineTo(w * 0.52, h * 0.46);
  ctx.lineTo(-w * 0.47, h * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Légère strie mate au centre du scotch
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, -h * 0.12);
  ctx.lineTo(w * 0.36, -h * 0.12);
  ctx.stroke();
  ctx.restore();
}

// Rustine cousue sur la combinaison
function drawPatch(ctx, x, y, w, h, color, hp) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = hp.outline;
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, -w * 0.5, -h * 0.5, w, h, 2.2);
  ctx.fill();
  ctx.stroke();

  // Petits points de couture
  ctx.strokeStyle = 'rgba(230, 224, 210, 0.55)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-w * 0.35, -h * 0.5 - 1);
  ctx.lineTo(-w * 0.35, -h * 0.5 + 2);
  ctx.moveTo(w * 0.35, -h * 0.5 - 1);
  ctx.lineTo(w * 0.35, -h * 0.5 + 2);
  ctx.moveTo(-w * 0.35, h * 0.5 - 2);
  ctx.lineTo(-w * 0.35, h * 0.5 + 1);
  ctx.moveTo(w * 0.35, h * 0.5 - 2);
  ctx.lineTo(w * 0.35, h * 0.5 + 1);
  ctx.stroke();
  ctx.restore();
}

// Sac à dos de survie lourd (profil, partiel face ou vue complète de dos)
function drawHeavyBackpack(ctx, viewMode, flipX, bounceY, hp, palette) {
  ctx.save();
  ctx.translate(0, bounceY);

  if (viewMode === 'back') {
    // Vue complète du sac à dos lourd quand le héros regarde vers le nord
    ctx.fillStyle = hp.packDark;
    ctx.strokeStyle = hp.outline;
    ctx.lineWidth = 2.4;
    drawRoundedRect(ctx, -17, -11, 34, 29, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hp.packBase;
    drawRoundedRect(ctx, -14.5, -9, 29, 23, 5);
    ctx.fill();

    // Rouleau de survie / bonbonne métallique sanglée en haut du sac
    ctx.fillStyle = hp.packCanister;
    ctx.strokeStyle = hp.outline;
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, -15, -15, 22, 8, 4);
    ctx.fill();
    ctx.stroke();

    // Pièce de rechange métallique sur le côté
    ctx.fillStyle = hp.patchMetal;
    drawRoundedRect(ctx, 8, -14, 7, 13, 2.5);
    ctx.fill();
    ctx.stroke();

    // Sangles lourdes
    ctx.fillStyle = hp.packStrap;
    ctx.fillRect(-10, -10, 4, 26);
    ctx.fillRect(6, -10, 4, 26);

    // Croix de duct tape réparant une déchirure sur le sac
    drawDuctTapeStrip(ctx, -2, 6, 15, 4.5, 0.25, hp);
    drawDuctTapeStrip(ctx, -2, 6, 13, 4.2, -0.35, hp);

    // Éclaboussure de substance alien vert mat sur le coin du sac
    drawAlienStain(ctx, 9, -4, 5.5, 4.2, 0.3, palette, 4);
  } else if (viewMode === 'side') {
    // Profil : le gros sac dépasse nettement dans le dos (opposé au sens flipX)
    const bx = -flipX * 13;
    ctx.fillStyle = hp.packDark;
    ctx.strokeStyle = hp.outline;
    ctx.lineWidth = 2.2;
    drawRoundedRect(ctx, bx - 9, -11, 18, 27, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hp.packBase;
    drawRoundedRect(ctx, bx - 7, -9, 14, 22, 4);
    ctx.fill();

    // Bonbonne de rechange au sommet
    ctx.fillStyle = hp.packCanister;
    ctx.beginPath();
    ctx.arc(bx, -12, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawDuctTapeStrip(ctx, bx, 4, 12, 4, flipX * 0.2, hp);
    drawAlienStain(ctx, bx - flipX * 2, -4, 4.2, 3.2, 0.2, palette, 3);
  } else {
    // Vue de face : le haut du sac à dos lourd & la bonbonne dépassent derrière les épaules
    ctx.fillStyle = hp.packDark;
    ctx.strokeStyle = hp.outline;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -18, -14, 36, 16, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hp.packCanister;
    drawRoundedRect(ctx, -17, -17, 13, 7, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hp.patchMetal;
    drawRoundedRect(ctx, 8, -16, 8, 9, 2.5);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

// Clé mécanique détaillée (ou arme à distance temporaire) + arc de balayage stop-motion
function drawHeroHeldWeapon(ctx, player, hp, palette, frameIndex) {
  const isSwinging = player.wrenchSwingTimer > 0;

  // Arc de balayage stop-motion pendant le coup de clé mécanique
  if (isSwinging) {
    const stats = player.getWrenchStats();
    const halfArc = stats.arcRadians * 0.5;
    const progress = 1 - Math.max(0, player.wrenchSwingTimer / 0.18);

    ctx.save();
    ctx.translate(player.x, player.y);

    // Traînée argile/métal mat à deux couches
    ctx.fillStyle = 'rgba(214, 222, 232, 0.20)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, stats.range, player.wrenchSwingAngle - halfArc, player.wrenchSwingAngle + halfArc);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = player.wrenchLevel >= 3 ? palette.upgradeGold : '#cfd8e6';
    ctx.lineWidth = 4 - progress * 1.5;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      stats.range * 0.92,
      player.wrenchSwingAngle - halfArc * 0.92,
      player.wrenchSwingAngle + halfArc * 0.92,
    );
    ctx.stroke();

    // Petites étincelles de pâte/métal sur le bord du swing
    if (frameIndex % 2 === 0) {
      const tipA = player.wrenchSwingAngle + player.wrenchSwingDir * halfArc * 0.5;
      ctx.fillStyle = palette.upgradeGold;
      ctx.beginPath();
      ctx.arc(Math.cos(tipA) * stats.range * 0.85, Math.sin(tipA) * stats.range * 0.85, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(player.x, player.y + 2);

  if (isSwinging || !player.rangedWeapon) {
    const t = isSwinging ? (1 - player.wrenchSwingTimer / 0.18) : 0;
    const swingAngle = isSwinging
      ? player.aimAngle + player.wrenchSwingDir * (-0.95 + t * 1.95)
      : player.aimAngle;

    ctx.rotate(swingAngle);

    // Avant-bras orange + manchette en duct tape + gant sombre
    ctx.fillStyle = hp.suitBase;
    ctx.strokeStyle = hp.outline;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 2, -5.5, 13, 11, 4);
    ctx.fill();
    ctx.stroke();
    drawDuctTapeStrip(ctx, 9, 0, 5, 10, 0, hp);

    ctx.fillStyle = hp.bootDark;
    ctx.beginPath();
    ctx.arc(15, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Clé mécanique sculptée (évolution visuelle nette sur les 4 niveaux 1 -> 2 -> 3 -> 4)
    const lvl = player.wrenchLevel;
    const len = 23 + lvl * 2.5;
    ctx.fillStyle = lvl >= 2 ? '#98a6bc' : '#7a8699';
    ctx.strokeStyle = hp.outline;
    ctx.lineWidth = 2.1;
    drawRoundedRect(ctx, 13, -3.6, len, 7.2, 2.5);
    ctx.fill();
    ctx.stroke();

    // Rainure centrale & grip
    ctx.fillStyle = '#505a6b';
    ctx.fillRect(17, -1.3, len - 8, 2.6);
    ctx.fillStyle = hp.suitDark;
    ctx.fillRect(15, -3.4, 5, 6.8);

    // Niv. 2+ : collier renforcé cyan-acier sous la mâchoire
    if (lvl >= 2) {
      ctx.fillStyle = lvl >= 3 ? palette.upgradeGold : palette.shieldEm;
      ctx.fillRect(13 + len - 7, -4.4, 4.5, 8.8);
    }

    // Mâchoire en U (Niv.1-2 acier, Niv.3-4 alliage doré élargi)
    const jawX = 13 + len;
    const jawR = 7.2 + (lvl >= 3 ? 1.0 : 0) + (lvl >= 4 ? 1.2 : 0);
    ctx.fillStyle = lvl >= 3 ? palette.upgradeGold : (lvl >= 2 ? '#bcc7d9' : '#9ca7b8');
    ctx.beginPath();
    ctx.arc(jawX, 0, jawR, 0.55, Math.PI * 2 - 0.55);
    ctx.lineTo(jawX - 3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Niv. 4 : noyau/bobine émeraude surchargée au cœur de la tête de clé
    if (lvl >= 4) {
      ctx.fillStyle = palette.alienGreenGlow;
      ctx.beginPath();
      ctx.arc(jawX - 2, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Petite goutte de sang alien vert mat collée sur la mâchoire
    drawAlienStain(ctx, jawX + 2, -4, 3.0, 2.2, 0.2, palette, 0);
  } else {
    // Arme à distance temporaire
    ctx.rotate(player.aimAngle);

    ctx.fillStyle = hp.suitBase;
    ctx.strokeStyle = hp.outline;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 3, -5, 11, 10, 4);
    ctx.fill();
    ctx.stroke();
    drawDuctTapeStrip(ctx, 8, 0, 4.5, 9, 0, hp);

    const gunColor = player.rangedWeapon.color ?? palette.oxygenBlue;
    const isRare = player.rangedWeapon.tier === 'rare';
    ctx.fillStyle = '#313946';
    ctx.strokeStyle = isRare ? palette.upgradeGold : hp.outline;
    ctx.lineWidth = 2.1;
    drawRoundedRect(ctx, 11, -5.5, 24, 11, 3.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = gunColor;
    ctx.fillRect(16, -2.5, 15, 5);
  }

  ctx.restore();
}

// --- Rendu principal du Héros Variation B (Substance Corroded) ---

export function drawHeroVariationB(ctx, player, palette, frameIndex) {
  const hp = getHeroPalette(palette);
  const w = player.spriteSize.w;
  const h = player.spriteSize.h;
  const hitFlash = player.hitFlashTimer > 0;
  const isDashing = player.isDashing();
  const isWalking = player.isMoving && !isDashing;

  // Orientation 360° / 8 directions propre sans jamais retourner le personnage tête en bas
  const cosA = Math.cos(player.aimAngle);
  const sinA = Math.sin(player.aimAngle);
  const viewMode = sinA < -0.52 ? 'back' : (sinA > 0.48 ? 'front' : 'side');
  const flipX = cosA < -0.08 ? -1 : 1;

  // Cadence stop-motion (pas de marche, respiration idle, inclinaison dash)
  const stepPhase = frameIndex % 4;
  const walkStride = isWalking ? [4.5, 0, -4.5, 0][stepPhase] : 0;
  const bodyBob = isWalking
    ? [0, -2.2, 0, -2.2][stepPhase]
    : (stepPhase % 2 === 0 ? 0 : -1.0);
  const idleSquash = (!isWalking && !isDashing && stepPhase % 2 === 1) ? 0.025 : 0;
  const slimeWobble = (frameIndex % 2 === 0) ? 0.5 : -0.5;

  // Si le héros regarde vers le nord (dos), on dessine l'arme devant lui AVANT le corps
  if (viewMode === 'back') {
    drawHeroHeldWeapon(ctx, player, hp, palette, frameIndex);
  }

  ctx.save();
  ctx.translate(player.x, player.y);

  // Effet i-frames pendant le dash ou post-coup (sauf pendant le pic de hit-flash)
  if (player.hasIFrames() && !hitFlash) {
    ctx.globalAlpha = (frameIndex % 2 === 0) ? 0.52 : 0.84;
  }

  // 1. Ombre douce double couche au sol
  const shadowScaleX = isDashing ? 1.25 : 1.0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
  ctx.beginPath();
  ctx.ellipse(3, h * 0.37, w * 0.37 * shadowScaleX, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(2, h * 0.34, w * 0.30 * shadowScaleX, h * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Légère inclinaison dynamique pendant le dash
  if (isDashing) {
    ctx.rotate(player.dashDir.x * 0.18);
    ctx.scale(1.08, 0.92);
  } else {
    ctx.scale(1 + idleSquash, 1 - idleSquash);
  }

  // 2. Sac à dos lourd derrière (si face ou profil)
  if (viewMode !== 'back') {
    drawHeavyBackpack(ctx, viewMode, flipX, bodyBob, hp, palette);
  }

  // 3. Jambes & bottes sculptées (combinaison orange + rustine + duct tape + tache verte)
  const leftFootY = 17 + (isDashing ? -2 : walkStride * 0.7);
  const rightFootY = 17 + (isDashing ? 2 : -walkStride * 0.7);
  const leftFootX = viewMode === 'side' ? -5 + walkStride : -8;
  const rightFootX = viewMode === 'side' ? 5 - walkStride : 8;

  // Jambe gauche
  ctx.fillStyle = hp.suitDark;
  ctx.strokeStyle = hp.outline;
  ctx.lineWidth = 2.2;
  drawRoundedRect(ctx, leftFootX - 5.5, 5 + bodyBob * 0.4, 11, leftFootY - 3, 4);
  ctx.fill();
  ctx.stroke();

  // Botte gauche (embout acier)
  ctx.fillStyle = hp.bootDark;
  drawRoundedRect(ctx, leftFootX - 6, leftFootY - 2, 12, 8.5, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hp.bootSteel;
  ctx.fillRect(leftFootX - 4, leftFootY + 2, 8, 2.5);

  // Jambe droite
  ctx.fillStyle = hp.suitBase;
  drawRoundedRect(ctx, rightFootX - 5.5, 5 + bodyBob * 0.4, 11, rightFootY - 3, 4);
  ctx.fill();
  ctx.stroke();

  // Rustine cousue sur la cuisse + bande de duct tape sur le tibia + tache alien vert mat sur la jambe
  drawPatch(ctx, rightFootX, 10 + bodyBob * 0.4, 7.5, 6, hp.patchCloth, hp);
  drawDuctTapeStrip(ctx, leftFootX, 12 + bodyBob * 0.4, 10, 3.8, -0.15, hp);
  drawAlienStain(ctx, rightFootX + 2, 15, 4.2, 3.0, 0.25, palette, 2.5);

  // Botte droite
  ctx.fillStyle = hp.bootDark;
  drawRoundedRect(ctx, rightFootX - 6, rightFootY - 2, 12, 8.5, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hp.bootSteel;
  ctx.fillRect(rightFootX - 4, rightFootY + 2, 8, 2.5);

  // 4. Torse de combinaison orange de mécanicien usée & abîmée
  ctx.save();
  ctx.translate(0, bodyBob);

  ctx.fillStyle = hp.suitBase;
  ctx.strokeStyle = hp.outline;
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, -16, -9, 32, 22, 8);
  ctx.fill();
  ctx.stroke();

  // Volume haut-gauche mat + ombre bas-droite + salissures d'huile
  ctx.fillStyle = hp.suitLight;
  drawRoundedRect(ctx, -13, -7, 17, 8, 4);
  ctx.fill();

  ctx.fillStyle = hp.suitDark;
  drawRoundedRect(ctx, -14, 7, 28, 5, 3);
  ctx.fill();

  ctx.fillStyle = hp.grime;
  ctx.beginPath();
  ctx.ellipse(6, 2, 7, 4.5, 0.3, 0, Math.PI * 2);
  ctx.ellipse(-8, 6, 5, 3, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Ceinture d'outillage & boucle métallique
  ctx.fillStyle = hp.packStrap;
  ctx.fillRect(-15, 7, 30, 4.5);
  ctx.fillStyle = hp.patchMetal;
  ctx.fillRect(-4, 6.5, 8, 5.5);

  // Épaulières arrondies en pâte à modeler orange
  ctx.fillStyle = hp.suitBase;
  ctx.strokeStyle = hp.outline;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(-15, -3, 6.5, 0, Math.PI * 2);
  ctx.arc(15, -3, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rustine + pièce de rechange + ruban adhésif (duct tape) sur le torse
  if (viewMode !== 'back') {
    drawPatch(ctx, -7, 2, 9, 7, hp.patchMetal, hp);
    drawDuctTapeStrip(ctx, 5, -2, 16, 4.6, -0.42, hp);
    // Coulées et taches de substance alien vert mat sur épaules & torse
    drawAlienStain(ctx, -14, -5 + slimeWobble * 0.4, 5.5, 4.2, -0.2, palette, 5);
    drawAlienStain(ctx, 13, -4, 4.4, 3.4, 0.35, palette, 3.5);
    drawAlienStain(ctx, 2, 3, 5.0, 3.6, 0.15, palette, 3.5);
  } else {
    // Taches sur les épaules visibles même de dos
    drawAlienStain(ctx, -14, -5, 5.2, 4.0, -0.2, palette, 4);
    drawAlienStain(ctx, 14, -5, 4.8, 3.8, 0.2, palette, 3);
  }

  // Sac à dos lourd en premier plan du torse quand vu de dos
  if (viewMode === 'back') {
    drawHeavyBackpack(ctx, 'back', flipX, 0, hp, palette);
  }

  // 5. Casque de mécanicien à visière sombre & fissurée
  const headY = -17;
  ctx.fillStyle = hp.helmetBase;
  ctx.strokeStyle = hp.outline;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, headY, 15.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Reflet mat haut-gauche & arête métal sur le casque
  ctx.fillStyle = hp.suitLight;
  ctx.beginPath();
  ctx.ellipse(-5, headY - 7, 6.5, 3.6, -0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = hp.helmetRim;
  drawRoundedRect(ctx, -16.5, headY - 3, 4.5, 7, 2);
  drawRoundedRect(ctx, 12, headY - 3, 4.5, 7, 2);
  ctx.fill();

  // Petite bande de duct tape sur le côté du casque
  drawDuctTapeStrip(ctx, -8 * flipX, headY - 9, 9, 3.6, -0.35 * flipX, hp);

  if (viewMode !== 'back') {
    // Visière sombre orientée selon la direction de visée
    const visorOffsetX = viewMode === 'side' ? flipX * 5.2 : cosA * 4.5;
    const visorOffsetY = viewMode === 'front' ? 2.5 : sinA * 2.5 + 1.2;
    const vx = visorOffsetX;
    const vy = headY + visorOffsetY;
    const vRx = viewMode === 'side' ? 9.5 : 11.2;
    const vRy = 7.2;

    ctx.fillStyle = hp.visorDark;
    ctx.strokeStyle = '#0d1016';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(vx, vy, vRx, vRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Teinte interne mate de la visière sombre
    ctx.fillStyle = hp.visorTint;
    ctx.beginPath();
    ctx.ellipse(vx - 1.5, vy - 1.6, vRx * 0.58, vRy * 0.42, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Fissure bien lisible sur la visière sombre !
    ctx.strokeStyle = hp.visorCrack;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(vx + vRx * 0.45, vy - vRy * 0.55);
    ctx.lineTo(vx + vRx * 0.10, vy - vRy * 0.05);
    ctx.lineTo(vx + vRx * 0.30, vy + vRy * 0.35);
    ctx.moveTo(vx + vRx * 0.10, vy - vRy * 0.05);
    ctx.lineTo(vx - vRx * 0.25, vy + vRy * 0.20);
    ctx.stroke();
  }

  // Petite coulée alien vert mat sur le rebord du casque
  drawAlienStain(ctx, 10 * flipX, headY - 7, 3.8, 2.8, 0.3, palette, 2.5);

  // 6. Hit-flash pâte à modeler (alternance blanchiment argile / rougeoiement chaud)
  if (hitFlash) {
    const whitePhase = (frameIndex % 2 === 0);
    ctx.fillStyle = whitePhase
      ? 'rgba(255, 246, 236, 0.72)'
      : 'rgba(224, 68, 52, 0.58)';
    ctx.beginPath();
    ctx.arc(0, headY, 16, 0, Math.PI * 2);
    ctx.fill();
    drawRoundedRect(ctx, -17, -10, 34, 24, 9);
    ctx.fill();
  }

  ctx.restore(); // fin bodyBob

  // 7. Bouclier électromagnétique évolutif (préservé à 100 %)
  if (player.emShieldLevel > 0) {
    const segs = player.emShieldLevel;
    ctx.strokeStyle = player.emShieldLevel >= 4 ? palette.upgradeGold : palette.shieldEm;
    ctx.lineWidth = 1.6 + segs * 0.4;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();

  // Si vue de face ou de profil, on dessine l'arme par-dessus le corps
  if (viewMode !== 'back') {
    drawHeroHeldWeapon(ctx, player, hp, palette, frameIndex);
  }
}

// --- Fantôme stop-motion fidèle à la silhouette du Héros Variation B pendant le Dash ---

export function drawHeroDashGhost(ctx, ghost, palette) {
  const hp = getHeroPalette(palette);
  const ratio = Math.max(0, ghost.life / ghost.maxLife);
  const alpha = ratio * 0.46;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(ghost.x, ghost.y);

  const flipX = Math.cos(ghost.aimAngle ?? 0) < -0.08 ? -1 : 1;
  ctx.rotate((ghost.dashDirX ?? 0) * 0.16);

  // Silhouette du sac à dos lourd + torse orange + casque en argile translucide
  ctx.fillStyle = ratio > 0.5 ? hp.suitLight : palette.oxygenBlue;
  ctx.strokeStyle = palette.oxygenBlue;
  ctx.lineWidth = 1.6;

  // Sac
  drawRoundedRect(ctx, -flipX * 13 - 8, -10, 16, 24, 5);
  ctx.fill();
  // Torse
  drawRoundedRect(ctx, -15, -8, 30, 22, 7);
  ctx.fill();
  ctx.stroke();
  // Casque
  ctx.beginPath();
  ctx.arc(0, -17, 14.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}
