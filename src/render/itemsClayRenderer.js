// src/render/itemsClayRenderer.js — Visuels pâte à modeler sculptée des Fioles, 4 Armes à distance distinctes & Améliorations

import { LOOT_CATEGORIES } from '../config.js';
import { drawClayRivet, traceClaySlab } from './clayPrimitives.js';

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

// Silhouette sculptée distincte pour chacune des 4 armes (réutilisée au sol ET dans le HUD !)
export function drawClayWeaponSilhouette(ctx, weaponId, color, scale = 1.0) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#12161e';
  ctx.lineWidth = 2.0;

  if (weaponId === 'plasma_pistol') {
    // Pistolet compact sculpté à noyau bleu mat
    ctx.fillStyle = '#4c5769';
    drawRoundedRect(ctx, -11, -6.2, 20.5, 8.4, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#313947';
    drawRoundedRect(ctx, -9, 1, 7.2, 9.2, 2.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color ?? '#5fa4c7';
    ctx.fillRect(-5, -4, 11, 4.2);
    ctx.fillStyle = 'rgba(235, 248, 255, 0.35)';
    ctx.fillRect(-4, -3.5, 9, 1.5);
  } else if (weaponId === 'pulse_rifle') {
    // Fusil tactique allongé avec cellules d'énergie
    ctx.fillStyle = '#455163';
    drawRoundedRect(ctx, -16, -5.2, 31.5, 8.4, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2d3440';
    drawRoundedRect(ctx, -14, 2, 7, 7.2, 2);
    drawRoundedRect(ctx, -1, 2, 6, 6.2, 1.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color ?? '#7da5c4';
    ctx.fillRect(-8, -3.5, 5, 4.2);
    ctx.fillRect(-1, -3.5, 5, 4.2);
    ctx.fillRect(6, -3.5, 5, 4.2);
  } else if (weaponId === 'scatter_blaster') {
    // Disperseur trapu à bouche évasée or/bronze
    ctx.fillStyle = '#5e4c36';
    drawRoundedRect(ctx, -14, -6.2, 22, 10.4, 3.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color ?? '#d8ad4a';
    ctx.beginPath();
    ctx.moveTo(6, -6);
    ctx.lineTo(15.5, -9.2);
    ctx.lineTo(15.5, 7.2);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2f2820';
    drawRoundedRect(ctx, -12, 3, 7.2, 7.2, 2);
    ctx.fill();
    ctx.stroke();
  } else if (weaponId === 'heavy_rail') {
    // Canon magnétique lourd à double rail + bobines émeraude
    ctx.fillStyle = '#384352';
    drawRoundedRect(ctx, -16, -7.2, 18, 13.4, 3.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#738094';
    drawRoundedRect(ctx, 1, -7.6, 16.5, 4.6, 1.6);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 1, 2, 16.5, 4.6, 1.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color ?? '#a9e88c';
    ctx.fillRect(-11, -3, 25, 5.2);
    ctx.fillStyle = 'rgba(244, 255, 236, 0.40)';
    ctx.fillRect(-10, -2.5, 22, 1.8);
  } else {
    ctx.fillStyle = color ?? '#5fa4c7';
    drawRoundedRect(ctx, -12, -5, 24, 8, 3);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

// Fiole de sang alien sculptée (flacon épais + bouchon métal nervuré + pâte verte dense mate)
export function drawClayAlienVial(ctx, x, y, palette, frameIndex, scale = 1.0) {
  const wobble = (frameIndex % 2 === 0) ? 0.08 : -0.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ombre douce au sol
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(2.2, 12.5, 11.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(wobble);

  // Corps du flacon en verre épais
  ctx.fillStyle = 'rgba(16, 26, 22, 0.90)';
  ctx.strokeStyle = '#9aa8bd';
  ctx.lineWidth = 2.2;
  drawRoundedRect(ctx, -8.8, -8, 17.6, 20.5, 6);
  ctx.fill();

  // Pâte verte organique dense et lumineuse à l'intérieur
  ctx.fillStyle = '#255a30';
  drawRoundedRect(ctx, -6.6, -2.5, 13.2, 12.8, 4.5);
  ctx.fill();

  ctx.fillStyle = palette.alienGreenBase;
  drawRoundedRect(ctx, -6.6, -4, 12.2, 10.6, 4);
  ctx.fill();

  ctx.fillStyle = palette.alienGreenGlow;
  ctx.beginPath();
  ctx.ellipse(-2.2, -1.6, 3.6, 2.2, -0.25, 0, Math.PI * 2);
  ctx.arc(2.5, 3.5, 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Contour sombre + bord verre mat
  ctx.strokeStyle = '#121820';
  ctx.lineWidth = 3.2;
  drawRoundedRect(ctx, -8.8, -8, 17.6, 20.5, 6);
  ctx.stroke();
  ctx.strokeStyle = '#a4b2c6';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Bouchon en métal sculpté
  ctx.fillStyle = '#7b879b';
  ctx.strokeStyle = '#141820';
  ctx.lineWidth = 2.0;
  traceClaySlab(ctx, -6.5, -13.5, 13, 6, 2.4, 19, 0.5);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// Amélioration dédiée (Clé renforcée, Noyau Bouclier EM ou Pochette Gel Médical) sur socle argile moulé
function drawClayUpgrade(ctx, pickup, palette, frameIndex) {
  const type = pickup.upgradeDef?.type;
  const bob = (frameIndex % 2 === 0) ? -1.5 : 1.5;

  ctx.save();
  ctx.translate(pickup.x, pickup.y + bob);

  // Ombre douce
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(2.2, 15.5 - bob, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (type === 'wrench_upgrade') {
    // Kit Clé mécanique dorée/acier moulé
    ctx.fillStyle = '#384152';
    ctx.strokeStyle = palette.upgradeGold;
    ctx.lineWidth = 2.6;
    traceClaySlab(ctx, -16.5, -14.5, 33, 29, 7, 37, 0.9);
    ctx.fill();
    ctx.stroke();
    drawClayRivet(ctx, -12, -10, 1.6, '#b0bacb');
    drawClayRivet(ctx, 12, 10, 1.6, '#b0bacb');

    ctx.rotate(-0.52);
    ctx.fillStyle = '#a2aec0';
    ctx.strokeStyle = '#14171f';
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, -11.5, -3.8, 17.5, 7.6, 2.4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.upgradeGold;
    ctx.beginPath();
    ctx.arc(8.5, 0, 6.4, 0.52, Math.PI * 2 - 0.52);
    ctx.lineTo(6.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (type === 'em_shield_upgrade') {
    // Générateur de Bouclier Électromagnétique hexagonal sculpté
    ctx.fillStyle = '#253547';
    ctx.strokeStyle = palette.shieldEm;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI * 0.5;
      const px = Math.cos(a) * 16.5;
      const py = Math.sin(a) * 16.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.shieldEm;
    ctx.strokeStyle = '#121820';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e6f8ff';
    ctx.beginPath();
    ctx.arc(-2.2, -2.2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'med_gel') {
    // Trousse de Gel Médical moulée (blanc argile + croix rouge épaisse)
    ctx.fillStyle = '#d9dfe8';
    ctx.strokeStyle = '#1b2029';
    ctx.lineWidth = 2.6;
    traceClaySlab(ctx, -15.5, -13.5, 31, 27, 6.5, 43, 0.8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.heartFull;
    ctx.strokeStyle = '#5a1b1b';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-3.8, -8.5, 7.6, 17);
    ctx.fillRect(-8.5, -3.8, 17, 7.6);
  } else {
    ctx.fillStyle = palette.metalMid;
    ctx.strokeStyle = palette.upgradeGold;
    ctx.lineWidth = 2.5;
    traceClaySlab(ctx, -14.5, -14.5, 29, 29, 6, 47, 0.8);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

// --- Point d'entrée principal Pickups ---

export function drawClayPickup(ctx, pickup, palette, frameIndex, playerHasRanged = false, nearPlayer = false, weaponTiers = null) {
  const bob = (frameIndex % 2 === 0) ? -1.5 : 1.5;

  if (pickup.category === LOOT_CATEGORIES.BOSS_VIAL) {
    drawClayAlienVial(ctx, pickup.x, pickup.y + bob, palette, frameIndex, 1.0);
    return;
  }

  if (pickup.category === LOOT_CATEGORIES.RANGED_WEAPON) {
    ctx.save();
    ctx.translate(pickup.x, pickup.y + bob);

    const tierKey = pickup.weaponDef?.tier ?? 'classic';
    const trimColor = weaponTiers?.[tierKey]?.trimColor ?? pickup.weaponDef?.color ?? palette.oxygenBlue;
    const gunCol = pickup.weaponDef?.color ?? palette.oxygenBlue;

    // Ombre + plaque socle moulée (bordure acier classique vs or rare)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(2.2, 16.5 - bob, 20, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#242b37';
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = tierKey === 'rare' ? 3.2 : 2.4;
    traceClaySlab(ctx, -22.5, -14.5, 45, 29, 7.5, 61, 0.9);
    ctx.fill();
    ctx.stroke();
    drawClayRivet(ctx, -18, -10, 1.6, trimColor);
    drawClayRivet(ctx, 18, 10, 1.6, trimColor);

    drawClayWeaponSilhouette(ctx, pickup.weaponDef?.id, gunCol, 1.0);

    // Mini barre de munitions restantes
    const maxAmmo = pickup.weaponDef?.maxAmmo ?? 1;
    const ratio = Math.max(0, Math.min(1, pickup.ammo / maxAmmo));
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(-16, 17, 32, 4.8);
    ctx.fillStyle = gunCol;
    ctx.fillRect(-15, 18, 30 * ratio, 2.8);

    if (nearPlayer && playerHasRanged) {
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#11141b';
      ctx.strokeText('[E] ÉCHANGER', 0, -21);
      ctx.fillStyle = palette.upgradeGold;
      ctx.fillText('[E] ÉCHANGER', 0, -21);
    }
    ctx.restore();
    return;
  }

  drawClayUpgrade(ctx, pickup, palette, frameIndex);
}
