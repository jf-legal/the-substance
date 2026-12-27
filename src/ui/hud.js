// src/ui/hud.js — HUD imagé pâte à modeler / stop-motion (plaques d'argile moulées, cœurs argile,
// bouclier EM, éclair Dash, tube à essai dense 70 %/100 %, clé mécanique épaisse & minimap — 0 chevauchement portes).

import { drawClayWeaponSilhouette } from '../render/itemsClayRenderer.js';
import {
  drawClayRivet,
  drawClayThumbprint,
  traceClaySlab,
} from '../render/clayPrimitives.js';

export class Hud {
  constructor(config) {
    this.config = config;
  }

  getPersistentPanelRects() {
    const mm = this.config.hud.minimap;
    const tt = this.config.hud.testTube;
    return [
      { id: 'top_left', x: 16, y: 14, w: 266, h: 98 },
      { id: 'top_right_minimap', x: mm.x, y: mm.y, w: mm.w, h: mm.h },
      { id: 'bottom_left_tube', x: tt.x - 6, y: tt.y - 8, w: tt.w + 12, h: tt.h + 16 },
      { id: 'bottom_left_equip', x: tt.x + tt.w + 16, y: 632, w: 174, h: 68 },
    ];
  }

  draw(ctx, game) {
    const p = this.config.palette;
    const w = this.config.canvas.width;
    const h = this.config.canvas.height;
    const player = game.player;
    const sectorId = game.shipMap.currentSectorId;
    const plaqueEntry = game.assetLoader?.get('ui_hud_plaque');
    this._plaqueImg = (plaqueEntry && plaqueEntry.ready && plaqueEntry.image) ? plaqueEntry.image : null;

    ctx.save();

    // 1. HAUT-GAUCHE : Plaque d'argile moulée (8 cœurs + bouclier EM + éclair Dash + O2 localisé)
    this._drawPanel(ctx, 16, 14, 266, 98, p, 11);
    this._drawHearts(ctx, 28, 22, player.hearts, player.maxHearts, p);

    const reduction = player.getArmorReduction();
    const dmgMult = 1 - reduction;
    const isCapped = reduction >= this.config.combat.armor.maxReductionPercent - 1e-6;
    this._drawShieldIcon(ctx, 36, 61, p, isCapped);
    ctx.fillStyle = isCapped ? p.upgradeGold : p.shieldEm;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`×${dmgMult.toFixed(2)}`, 50, 66);

    const maxShieldLvl = this.config.combat.armor.emShield.maxLevel;
    for (let i = 0; i < maxShieldLvl; i++) {
      ctx.fillStyle = i < player.emShieldLevel
        ? (isCapped ? p.upgradeGold : p.shieldEm)
        : 'rgba(162, 174, 192, 0.20)';
      ctx.strokeStyle = '#12161d';
      ctx.lineWidth = 1.2;
      ctx.fillRect(96 + i * 7, 56.5, 5, 9.5);
      ctx.strokeRect(96 + i * 7, 56.5, 5, 9.5);
    }

    const dashReady = player.dashCooldownTimer <= 0;
    const dashColor = player.hasIFrames()
      ? p.alienGreenGlow
      : (dashReady ? '#e6c547' : p.hudMuted);
    this._drawLightningDashIcon(ctx, 148, 61, dashColor);

    const dashFill = player.hasIFrames()
      ? 1
      : (dashReady ? 1 : 1 - player.dashCooldownTimer / this.config.player.dash.cooldownSec);
    this._drawClayBar(ctx, 164, 56, 102, 10, dashFill, dashColor);

    // Oxygène localisé (bonbonne O2 sculptée + jauge creusée + flèche de tendance)
    const roomO2 = game.breachSystem.getRoomOxygen(sectorId);
    const ratioO2 = Math.max(0, Math.min(1, roomO2 / this.config.oxygen.maxOxygen));
    const trend = game.breachSystem.getRoomOxygenTrend(sectorId);
    const lowO2 = roomO2 <= this.config.oxygen.warningThreshold;

    this._drawOxygenTankIcon(ctx, 36, 91, lowO2 ? p.alertCritical : p.oxygenBlue);
    const o2Color = lowO2
      ? p.alertCritical
      : (trend === 'recovering' ? p.alienGreenBase : p.oxygenBlue);
    this._drawClayBar(ctx, 50, 84, 188, 13, ratioO2, o2Color);

    if (trend === 'draining' || trend === 'recovering') {
      ctx.fillStyle = trend === 'draining' ? p.alertBreach : p.alienGreenLight;
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(trend === 'draining' ? '▼' : '▲', 246, 95);
    }

    // 2. HAUT-DROITE : Minimap panoramique + pastille verrou combat
    this._drawMinimap(ctx, game, p);

    const combatLocked = game.shipMap.isRoomCombatLocked(game, sectorId);
    const bypassed = game.shipMap.isCombatLockBypassed(sectorId);
    const activeEnemies = game.shipMap.getActiveEnemyCount(game, sectorId);
    const mm = this.config.hud.minimap;

    if (combatLocked) {
      const pw = 88;
      const px = mm.x + mm.w - pw;
      const py = mm.y + mm.h + 8;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      traceClaySlab(ctx, px + 2, py + 3, pw, 26, 12, 41, 0.7);
      ctx.fill();

      ctx.fillStyle = '#5c2429';
      ctx.strokeStyle = p.combatLockStroke;
      ctx.lineWidth = 2.4;
      traceClaySlab(ctx, px, py, pw, 26, 12, 41, 0.7);
      ctx.fill();
      ctx.stroke();

      this._drawLockIcon(ctx, px + 22, py + 13, p.combatLockStroke, true);
      ctx.fillStyle = '#ffd7d7';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`×${activeEnemies}`, px + 40, py + 18);
    } else if (this.config.debug.enabled && bypassed && activeEnemies > 0) {
      const pw = 96;
      const px = mm.x + mm.w - pw;
      const py = mm.y + mm.h + 8;
      ctx.fillStyle = 'rgba(35, 58, 48, 0.94)';
      ctx.strokeStyle = p.lockAmber;
      ctx.lineWidth = 2.2;
      traceClaySlab(ctx, px, py, pw, 24, 11, 43, 0.6);
      ctx.fill();
      ctx.stroke();
      this._drawLockIcon(ctx, px + 18, py + 12, p.lockAmber, false);
      ctx.fillStyle = p.lockAmber;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('DBG 0', px + 34, py + 16);
    }

    // 2b. Puce(s) discrète(s) de quête PNJ active sous la minimap (zéro chevauchement avec les portes !)
    this._drawActiveQuestPills(ctx, game, p, mm, combatLocked || (this.config.debug.enabled && bypassed && activeEnemies > 0));

    // 3. BAS-GAUCHE : Tube à essai moulé (70 % -> 100 %) + 2 slots équipement en plaques argile
    this._drawTestTube(ctx, game, p);
    this._drawEquipmentSlots(ctx, player, p, game.assetLoader);

    // 4. Barre de Boss (engagé uniquement)
    const activeBoss = game.enemies.find(
      (e) => e.isBoss && e.alive && e.engaged && e.sectorId === sectorId,
    );
    if (activeBoss) {
      this._drawBossBar(ctx, activeBoss, w, h, p);
    }

    // 5. Toast discret bas-droite
    if (game.toastTimer > 0 && game.toastMessage) {
      const tw = Math.min(440, Math.max(180, game.toastMessage.length * 7.8 + 32));
      const tx = w - tw - 16;
      const ty = h - 48;
      this._drawPanel(ctx, tx, ty, tw, 32, p, 89);
      ctx.fillStyle = p.hudText;
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(game.toastMessage, tx + tw * 0.5, ty + 20);
    }

    ctx.restore();
  }

  // Plaque d'argile moulée : utilise la vraie photo argile PNG si chargée (ombre rapide 1 passe), sinon fallback procédural
  _drawPanel(ctx, x, y, w, h, p, seed = 1) {
    if (this._plaqueImg && w >= h * 1.15) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 4, w, h, 11);
      ctx.fill();
      ctx.drawImage(this._plaqueImg, x - 2, y - 2, w + 4, h + 4);
      return;
    }

    // Ombre portée double épaisse (fallback sans PNG)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    traceClaySlab(ctx, x + 5, y + 6, w, h, 11, seed, 0.9);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
    traceClaySlab(ctx, x + 2.5, y + 3.5, w, h, 11, seed, 0.9);
    ctx.fill();

    // Corps principal de la plaque d'argile mate (fallback si PNG absent)
    ctx.fillStyle = '#202633';
    ctx.strokeStyle = '#10141c';
    ctx.lineWidth = 3.2;
    traceClaySlab(ctx, x, y, w, h, 11, seed, 0.9);
    ctx.fill();
    ctx.stroke();

    // Rebords moulés internes (bourrelet d'argile)
    ctx.strokeStyle = p.hudBorder;
    ctx.lineWidth = 1.6;
    traceClaySlab(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 9.5, seed, 0.7);
    ctx.stroke();

    // Biseau mat haut-gauche
    ctx.strokeStyle = 'rgba(220, 232, 248, 0.22)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x + 11, y + 3.2);
    ctx.lineTo(x + w - 11, y + 3.2);
    ctx.moveTo(x + 3.2, y + 11);
    ctx.lineTo(x + 3.2, y + h - 12);
    ctx.stroke();

    // Lèvre sombre bas-droite
    ctx.strokeStyle = 'rgba(7, 9, 14, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + h - 3);
    ctx.lineTo(x + w - 10, y + h - 3);
    ctx.moveTo(x + w - 3, y + 11);
    ctx.lineTo(x + w - 3, y + h - 10);
    ctx.stroke();

    // Micro-empreinte de modelage discrète
    drawClayThumbprint(ctx, x + w * 0.62, y + h * 0.54, Math.min(18, w * 0.14), Math.min(10, h * 0.16), -0.25, 0.08);

    // 4 rivets en relief dans les coins
    drawClayRivet(ctx, x + 7.5, y + 7.5, 2.0, '#7c889c');
    drawClayRivet(ctx, x + w - 7.5, y + 7.5, 2.0, '#7c889c');
    drawClayRivet(ctx, x + 7.5, y + h - 7.5, 2.0, '#7c889c');
    drawClayRivet(ctx, x + w - 7.5, y + h - 7.5, 2.0, '#7c889c');
  }

  _drawClayBar(ctx, x, y, w, h, ratio, fillColor) {
    const clamped = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = '#0c1017';
    ctx.strokeStyle = '#333d4e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4.5);
    ctx.fill();
    ctx.stroke();

    if (clamped > 0) {
      const fw = Math.max(4, (w - 4) * clamped);
      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, fw, h - 4, 3);
      ctx.fill();

      // Reflet mat supérieur bombé sur le boudin de jauge
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(x + 3.5, y + 2.5, Math.max(0, fw - 3), Math.max(1.8, (h - 4) * 0.36));

      // Ombre inférieure de la jauge
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(x + 3, y + h - 3.6, Math.max(0, fw - 2), 1.4);
    }
  }

  _drawTestTube(ctx, game, p) {
    const tt = this.config.hud.testTube;
    const ext = game.extractionSystem;
    const securedRatio = ext.getSecuredRatio();
    const totalRatio = ext.getTotalRatio();
    const threshold = this.config.antidote.extractionThresholdRatio;
    const lit70 = ext.isThresholdReached();
    const full100 = ext.isFullRecordReached();
    const frame = game.renderer.stopMotionFrame;

    ctx.save();

    // Socle / berceau en plaque d'argile moulée (exactement dans bottom_left_tube : tt.x - 6, tt.y - 8, tt.w + 12, tt.h + 16)
    this._drawPanel(ctx, tt.x - 6, tt.y - 8, tt.w + 12, tt.h + 16, p, 23);

    // Lueur d'état douce et mate sur le berceau dès 70 % (dorée à 100 %)
    if (lit70) {
      ctx.strokeStyle = full100
        ? p.upgradeGold
        : (frame % 2 === 0 ? p.alienGreenGlow : p.alienGreenLight);
      ctx.lineWidth = 2.6;
      traceClaySlab(ctx, tt.x - 5, tt.y - 7, tt.w + 10, tt.h + 14, 11, 23, 0.8);
      ctx.stroke();
    }

    const innerX = tt.x + 5;
    const innerY = tt.y + 15;
    const innerW = tt.w - 10;
    const innerH = tt.h - 22;

    // Cavité creusée derrière le tube en verre
    ctx.fillStyle = '#0d1318';
    ctx.beginPath();
    ctx.roundRect(innerX, innerY, innerW, innerH, [5, 5, 16, 16]);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(innerX + 2, innerY + 2, innerW - 4, innerH - 4, [3, 3, 14, 14]);
    ctx.clip();

    // Substance portée non encore déposée au Labo (pâte vert clair pulsant doucement)
    if (totalRatio > securedRatio) {
      const totH = (innerH - 4) * totalRatio;
      ctx.fillStyle = frame % 2 === 0 ? 'rgba(138, 214, 116, 0.56)' : 'rgba(116, 186, 98, 0.34)';
      ctx.fillRect(innerX + 2, innerY + innerH - 2 - totH, innerW - 4, totH);
    }

    // Substance alien sécurisée au Labo : pâte verte PLUS DENSE & LUMINEUSE (3 couches mates + ménisque épais)
    if (securedRatio > 0) {
      const secH = (innerH - 4) * securedRatio;
      const topY = innerY + innerH - 2 - secH;

      // Couche profonde sur les bords
      ctx.fillStyle = lit70 ? '#2b7d38' : '#235e2e';
      ctx.fillRect(innerX + 2, topY, innerW - 4, secH);

      // Corps dense vert organique lumineux
      ctx.fillStyle = lit70 ? '#74d65e' : '#52b44b';
      ctx.fillRect(innerX + 3, topY, innerW - 9, secH);

      // Cœur lumineux mat interne (donne une forte densité organique)
      ctx.fillStyle = lit70 ? '#b8f796' : '#8ce077';
      ctx.fillRect(innerX + 6, topY + 2, Math.max(5, innerW * 0.34), Math.max(0, secH - 4));

      // Bourrelet de ménisque ondulé stop-motion
      const wave = (frame % 2 === 0) ? 1.4 : -1.4;
      ctx.fillStyle = lit70 ? '#d2ffba' : '#a9eb8f';
      ctx.strokeStyle = '#1b4724';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(innerX + innerW * 0.5, topY + wave * 0.4, innerW * 0.46, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bulles denses sculptées qui montent dans la substance
      const bShift = (frame % 6) * 5.2;
      const bubbles = lit70
        ? [
          [innerX + 10, Math.max(topY + 6, innerY + innerH - 12 - bShift), 3.4],
          [innerX + 22, Math.max(topY + 8, innerY + innerH - 26 - bShift * 0.75), 2.8],
          [innerX + 15, Math.max(topY + 12, innerY + innerH - 40 - bShift * 0.55), 2.2],
        ]
        : [
          [innerX + 12, Math.max(topY + 7, innerY + innerH - 14 - bShift * 0.6), 2.5],
        ];
      for (const [bx, by, br] of bubbles) {
        if (by <= innerY + innerH - 5 && by >= topY + 4) {
          ctx.fillStyle = lit70 ? '#e6ffd6' : '#bdf2a2';
          ctx.strokeStyle = '#1c4f26';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Graduations noires de laboratoire gravées sur le verre (comme la référence)
    ctx.strokeStyle = 'rgba(14, 22, 18, 0.72)';
    ctx.lineWidth = 1.4;
    for (let g = 1; g <= 5; g++) {
      const gy = innerY + innerH - (innerH * g) / 6;
      const tickLen = (g % 2 === 0) ? 10 : 6.5;
      ctx.beginPath();
      ctx.moveTo(innerX + innerW - 4, gy);
      ctx.lineTo(innerX + innerW - 4 - tickLen, gy);
      ctx.stroke();
    }

    // Reflet vertical mat épais du verre (à gauche)
    ctx.fillStyle = 'rgba(232, 244, 255, 0.22)';
    ctx.fillRect(innerX + 4, innerY + 6, 4.5, innerH - 16);
    ctx.restore();

    // Double contour épais du tube en verre moulé
    ctx.strokeStyle = '#11151d';
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.roundRect(innerX, innerY, innerW, innerH, [5, 5, 16, 16]);
    ctx.stroke();

    ctx.strokeStyle = full100 ? p.upgradeGold : (lit70 ? p.alienGreenGlow : '#9aa8bd');
    ctx.lineWidth = lit70 ? 2.6 : 2.0;
    ctx.stroke();

    // Bouchon métallique lourd nervuré + 2 mini rivets
    ctx.fillStyle = full100 ? p.upgradeGold : '#8693a8';
    ctx.strokeStyle = '#12161e';
    ctx.lineWidth = 2.2;
    traceClaySlab(ctx, tt.x + 2, tt.y + 3, tt.w - 4, 13, 4.5, 29, 0.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(20, 24, 30, 0.36)';
    ctx.fillRect(tt.x + 10, tt.y + 5.5, 3, 8);
    ctx.fillRect(tt.x + tt.w - 13, tt.y + 5.5, 3, 8);
    drawClayRivet(ctx, tt.x + 6, tt.y + 9.5, 1.5, '#c2cde0');
    drawClayRivet(ctx, tt.x + tt.w - 6, tt.y + 9.5, 1.5, '#c2cde0');

    // Collier gravé du seuil 70 % (pince en laiton/argile serrant le tube)
    const y70 = innerY + innerH - innerH * threshold;
    ctx.fillStyle = full100 ? p.upgradeGold : (lit70 ? p.alienGreenGlow : p.upgradeGold);
    ctx.strokeStyle = '#12161e';
    ctx.lineWidth = 1.6;
    ctx.fillRect(innerX - 5, y70 - 2.2, innerW + 10, 4.4);
    ctx.strokeRect(innerX - 5, y70 - 2.2, innerW + 10, 4.4);

    // Témoin lumineux de record/extraction intégré en haut du bouchon
    if (lit70) {
      ctx.fillStyle = full100 ? p.upgradeGold : p.alienGreenGlow;
      ctx.strokeStyle = '#12161e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tt.x + tt.w * 0.5, tt.y - 1.5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawEquipmentSlots(ctx, player, p, assetLoader = null) {
    const tt = this.config.hud.testTube;
    const x = tt.x + tt.w + 16;
    const y = 632;
    this._drawPanel(ctx, x, y, 174, 68, p, 33);

    // Slot 1 : Clé mécanique permanente (vrai sprite PNG argile si chargé, sinon fallback sculpté)
    const s1x = x + 10;
    const s1y = y + 10;
    ctx.fillStyle = '#11161f';
    ctx.strokeStyle = !player.rangedWeapon ? p.alienGreenLight : '#4b566a';
    ctx.lineWidth = !player.rangedWeapon ? 2.5 : 1.8;
    traceClaySlab(ctx, s1x, s1y, 70, 48, 7, 35, 0.55);
    ctx.fill();
    ctx.stroke();

    // Ombre intérieure haut-gauche de l'alvéole
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(s1x + 6, s1y + 2.5);
    ctx.lineTo(s1x + 64, s1y + 2.5);
    ctx.stroke();

    const wrenchEntry = assetLoader?.get('weapon_wrench');
    if (wrenchEntry && wrenchEntry.ready && wrenchEntry.image) {
      ctx.save();
      ctx.translate(s1x + 35, s1y + 20);
      ctx.rotate(-0.34);
      ctx.drawImage(wrenchEntry.image, -23, -11.5, 46, 23);
      if (player.wrenchLevel >= 2) {
        ctx.fillStyle = player.wrenchLevel >= 4
          ? p.alienGreenGlow
          : (player.wrenchLevel >= 3 ? p.upgradeGold : p.shieldEm);
        ctx.beginPath();
        ctx.arc(13, 0, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      this._drawWrenchIcon(ctx, s1x + 35, s1y + 19, p, player.wrenchLevel);
    }

    const maxWrench = this.config.weapons.wrench.maxLevel;
    for (let i = 0; i < maxWrench; i++) {
      ctx.fillStyle = i < player.wrenchLevel ? p.upgradeGold : 'rgba(162,174,192,0.20)';
      ctx.strokeStyle = '#10141c';
      ctx.lineWidth = 1;
      ctx.fillRect(s1x + 15 + i * 11, s1y + 38, 7.5, 5);
      ctx.strokeRect(s1x + 15 + i * 11, s1y + 38, 7.5, 5);
    }

    // Slot 2 : Arme à distance temporaire (vrai sprite PNG argile si chargé, sinon silhouette exacte)
    const s2x = x + 92;
    const s2y = y + 10;
    const ranged = player.rangedWeapon;
    const rangedTierTrim = ranged
      ? (this.config.weapons.tiers?.[ranged.tier ?? 'classic']?.trimColor ?? ranged.color ?? p.oxygenBlue)
      : 'rgba(87, 98, 117, 0.55)';
    ctx.fillStyle = '#11161f';
    ctx.strokeStyle = rangedTierTrim;
    ctx.lineWidth = ranged ? (ranged.tier === 'rare' ? 2.8 : 2.2) : 1.8;
    traceClaySlab(ctx, s2x, s2y, 72, 48, 7, 39, 0.55);
    ctx.fill();
    ctx.stroke();

    if (ranged) {
      const gunEntry = assetLoader?.get(`weapon_${ranged.id}`);
      if (gunEntry && gunEntry.ready && gunEntry.image) {
        ctx.drawImage(gunEntry.image, s2x + 9, s2y + 4, 54, 27);
      } else {
        ctx.save();
        ctx.translate(s2x + 36, s2y + 19);
        drawClayWeaponSilhouette(ctx, ranged.id, ranged.color, 1.08);
        ctx.restore();
      }

      const ratio = Math.max(0, Math.min(1, ranged.ammo / ranged.maxAmmo));
      this._drawClayBar(ctx, s2x + 8, s2y + 34, 56, 8.5, ratio, ranged.color ?? p.oxygenBlue);
    } else {
      ctx.strokeStyle = 'rgba(162, 174, 192, 0.25)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(s2x + 20, s2y + 15, 32, 16);
      ctx.setLineDash([]);
    }
  }

  _drawMinimap(ctx, game, p) {
    const mm = this.config.hud.minimap;
    this._drawPanel(ctx, mm.x, mm.y, mm.w, mm.h, p, 51);

    const sectors = game.shipMap.sectors;
    const visited = game.shipMap.visitedSectors;
    const currentId = game.shipMap.currentSectorId;
    const currentSec = sectors[currentId];
    if (!currentSec) return;

    const centerX = mm.x + mm.w * 0.5;
    const centerY = mm.y + mm.h * 0.5;
    const stepX = mm.roomW + mm.gapX;
    const stepY = mm.roomH + mm.gapY;

    const getCenter = (sec) => ({
      x: centerX + (sec.gridPos.x - currentSec.gridPos.x) * stepX,
      y: centerY + (sec.gridPos.y - currentSec.gridPos.y) * stepY,
    });

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mm.x + 5, mm.y + 5, mm.w - 10, mm.h - 10, 6);
    ctx.clip();

    ctx.strokeStyle = 'rgba(145, 158, 179, 0.45)';
    ctx.lineWidth = 2;
    for (const sec of Object.values(sectors)) {
      if (!visited.has(sec.id)) continue;
      const a = getCenter(sec);
      for (const door of sec.doors) {
        const target = sectors[door.targetSector];
        if (!target) continue;
        if (door.hidden && !visited.has(target.id) && !game.shipMap.discoveredHiddenDoors.has(target.id)) {
          continue;
        }
        const b = getCenter(target);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    for (const sec of Object.values(sectors)) {
      const isVisited = visited.has(sec.id);
      const isAdjacentKnown = !isVisited && !sec.hiddenRoom && Object.values(sectors).some(
        (s) => visited.has(s.id) && s.doors.some((d) => d.targetSector === sec.id && !d.hidden),
      );
      if (!isVisited && !isAdjacentKnown) continue;

      const c = getCenter(sec);
      const rx = c.x - mm.roomW * 0.5;
      const ry = c.y - mm.roomH * 0.5;
      const isCurrent = sec.id === currentId;

      if (isVisited) {
        const tp = sec.themePalette ?? this.config.themes.command_cargo;
        ctx.fillStyle = isCurrent ? '#435570' : tp.minimapFill;
        ctx.strokeStyle = isCurrent ? p.alienGreenGlow : tp.minimapStroke;
        ctx.lineWidth = isCurrent ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.roundRect(rx, ry, mm.roomW, mm.roomH, 3);
        ctx.fill();
        ctx.stroke();

        if (isCurrent) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(c.x, c.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (sec.type === 'labo') {
          ctx.fillStyle = p.alienGreenGlow;
          ctx.beginPath();
          ctx.arc(c.x, c.y, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (sec.type === 'command') {
          ctx.fillStyle = game.extractionSystem.isCommandRoomUnlocked() ? p.shieldEm : p.lockAmber;
          ctx.beginPath();
          ctx.arc(c.x, c.y, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (sec.type === 'treasure') {
          ctx.fillStyle = p.upgradeGold;
          ctx.fillRect(c.x - 2.5, c.y - 2.5, 5, 5);
        }

        if (game.breachSystem.getOpenSectorBreachCount(sec.id) > 0) {
          ctx.fillStyle = p.alertBreach;
          ctx.fillRect(rx + 2, ry + 2, 3.5, 3.5);
        }
        if (game.enemies.some((e) => e.isBoss && e.alive && e.sectorId === sec.id)) {
          ctx.fillStyle = p.alertCritical;
          ctx.fillRect(rx + mm.roomW - 5.5, ry + 2, 3.5, 3.5);
        }
        // Marqueur discret de PNJ / trappe cachée active sur la salle visitée
        const roomNpc = game.npcQuestSystem?.getSectorNpcs(sec.id)?.[0];
        if (roomNpc && roomNpc.state !== 'completed') {
          const prog = game.npcQuestSystem.getQuestProgress(roomNpc);
          ctx.fillStyle = (roomNpc.state === 'piece_given' || prog.ready) ? p.upgradeGold : roomNpc.accentColor;
          ctx.beginPath();
          ctx.arc(c.x, ry + 4.5, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (mm.showResourceMarkers) {
          const res = game.shipMap.getRoomUncollectedResources(sec.id, game);
          if (res.hasVials) {
            ctx.fillStyle = p.alienGreenLight;
            ctx.beginPath();
            ctx.arc(rx + 4, ry + mm.roomH - 4, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          if (res.hasChests) {
            ctx.fillStyle = p.upgradeGold;
            ctx.fillRect(c.x - 2, ry + mm.roomH - 5.5, 4, 3.5);
          }
          if (res.hasGear) {
            ctx.fillStyle = p.shieldEm;
            ctx.beginPath();
            ctx.arc(rx + mm.roomW - 4, ry + mm.roomH - 4, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        ctx.strokeStyle = 'rgba(145, 158, 179, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([2, 2]);
        ctx.strokeRect(rx, ry, mm.roomW, mm.roomH);
        ctx.setLineDash([]);
      }
    }

    ctx.restore();
  }

  _drawActiveQuestPills(ctx, game, p, mm, hasLockPill) {
    const activeQuests = game.npcQuestSystem?.getActiveQuests?.() ?? [];
    if (activeQuests.length === 0) return;

    let py = mm.y + mm.h + (hasLockPill ? 40 : 8);
    const pw = mm.w;
    const ph = 24;

    for (const npc of activeQuests.slice(0, 3)) {
      const prog = game.npcQuestSystem.getQuestProgress(npc);
      const isPiece = npc.state === 'piece_given';
      const ready = isPiece || prog.ready;

      ctx.save();
      ctx.fillStyle = 'rgba(18, 22, 31, 0.88)';
      ctx.strokeStyle = ready ? p.upgradeGold : npc.accentColor;
      ctx.lineWidth = 1.8;
      traceClaySlab(ctx, mm.x, py, pw, ph, 8, 53, 0.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ready ? p.upgradeGold : npc.accentColor;
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      const badge = isPiece ? '★' : (prog.ready ? '!' : '•');
      ctx.fillText(`${badge} ${npc.name}`, mm.x + 8, py + 15.5);

      ctx.fillStyle = ready ? '#fff2b8' : p.hudText;
      ctx.textAlign = 'right';
      const statusText = isPiece
        ? 'OUVRIR TRAPPE'
        : (prog.ready ? 'PARLER [E]' : `${prog.current}/${prog.target}`);
      ctx.fillText(statusText, mm.x + pw - 8, py + 15.5);
      ctx.restore();

      py += ph + 5;
    }
  }

  // 8 Cœurs bombés en pâte à modeler (extensible proprement jusqu'à 10 cœurs avec le boost de GLORP)
  _drawHearts(ctx, startX, y, currentHearts, maxHearts, p) {
    const compact = maxHearts > 8;
    const size = compact ? 18 : 21;
    const gap = compact ? 5.6 : 8;
    const baseX = compact ? startX - 4 : startX;
    const baseY = compact ? y + 1.5 : y;

    for (let i = 0; i < maxHearts; i++) {
      const hx = baseX + i * (size + gap);
      const fill = Math.max(0, Math.min(1, currentHearts - i));
      const cx = hx + size * 0.5;
      const cy = baseY + size * 0.5;
      const isBonusHeart = i >= 8;

      // Empreinte sombre du cœur
      this._heartPath(ctx, cx + 1.2, cy + 1.8, size * 0.49);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
      ctx.fill();

      this._heartPath(ctx, cx, cy, size * 0.48);
      ctx.fillStyle = p.heartEmpty;
      ctx.fill();

      if (fill > 0) {
        ctx.save();
        this._heartPath(ctx, cx, cy, size * 0.48);
        ctx.clip();
        ctx.fillStyle = isBonusHeart ? '#2d7a4a' : '#992c2c';
        ctx.fillRect(hx, baseY, size * fill, size);
        ctx.fillStyle = isBonusHeart ? '#63db8a' : p.heartFull;
        ctx.fillRect(hx, baseY, size * fill, size * 0.80);

        // Relief mat pâte à modeler sur le lobe gauche
        ctx.fillStyle = 'rgba(255, 224, 224, 0.42)';
        ctx.beginPath();
        ctx.ellipse(cx - size * 0.19, cy - size * 0.16, size * 0.15, size * 0.10, -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      this._heartPath(ctx, cx, cy, size * 0.48);
      ctx.strokeStyle = isBonusHeart ? p.upgradeGold : '#12151d';
      ctx.lineWidth = compact ? 1.8 : 2.2;
      ctx.stroke();
    }
  }

  _heartPath(ctx, cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.85);
    ctx.bezierCurveTo(cx - r * 1.25, cy + r * 0.1, cx - r * 1.15, cy - r * 0.95, cx, cy - r * 0.35);
    ctx.bezierCurveTo(cx + r * 1.15, cy - r * 0.95, cx + r * 1.25, cy + r * 0.1, cx, cy + r * 0.85);
    ctx.closePath();
  }

  // Bouclier EM sculpté à facettes
  _drawShieldIcon(ctx, cx, cy, p, capped) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = capped ? p.upgradeGold : p.shieldEm;
    ctx.strokeStyle = '#12161e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -10.2);
    ctx.lineTo(8.8, -6);
    ctx.lineTo(7.8, 3.5);
    ctx.lineTo(0, 10.6);
    ctx.lineTo(-7.8, 3.5);
    ctx.lineTo(-8.8, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Facette interne claire
    ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(-5.6, -4.5);
    ctx.lineTo(-4.8, 2);
    ctx.lineTo(0, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawLightningDashIcon(ctx, cx, cy, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#11141b';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(2, -10);
    ctx.lineTo(-7, 1);
    ctx.lineTo(-1, 1);
    ctx.lineTo(-3, 10);
    ctx.lineTo(7, -2);
    ctx.lineTo(1, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Icône Clé mécanique ÉPAISSE & SCULPTÉE alignée sur les 4 niveaux (1: acier, 2: collier cyan, 3: tête or, 4: noyau émeraude)
  _drawWrenchIcon(ctx, cx, cy, p, level = 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.42);

    // Ombre portée de la clé dans l'alvéole
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.roundRect(-15, -3, 24, 9, 3.5);
    ctx.fill();

    // Manche épais moulé en argile métal
    ctx.fillStyle = level >= 2 ? '#a2b0c6' : '#8592a6';
    ctx.strokeStyle = '#10141c';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(-16, -4.4, 23, 8.8, 3.6);
    ctx.fill();
    ctx.stroke();

    // Arête supérieure claire (volume pâte à modeler) + trou d'accroche au talon
    ctx.fillStyle = 'rgba(235, 244, 255, 0.34)';
    ctx.fillRect(-13.5, -3.1, 18, 2.2);
    ctx.fillStyle = '#151a24';
    ctx.beginPath();
    ctx.arc(-12.2, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Collier de renfort épais dès le niveau 2
    if (level >= 2) {
      ctx.fillStyle = level >= 3 ? p.upgradeGold : p.shieldEm;
      ctx.strokeStyle = '#10141c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(0.5, -5.2, 5.2, 10.4, 2);
      ctx.fill();
      ctx.stroke();
    }

    // Mâchoire U épaisse & lourde
    const jawR = level >= 4 ? 8.8 : 8.1;
    ctx.fillStyle = level >= 3 ? p.upgradeGold : (level >= 2 ? '#c6d1e3' : '#aeb9cc');
    ctx.strokeStyle = '#10141c';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(10, 0, jawR, 0.56, Math.PI * 2 - 0.56);
    ctx.lineTo(13.5, -3.2);
    ctx.lineTo(7.2, -3.2);
    ctx.lineTo(7.2, 3.2);
    ctx.lineTo(13.5, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Reflet mat sur le haut de la mâchoire
    ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.beginPath();
    ctx.arc(8.5, -4.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Noyau énergétique émeraude au niveau 4
    if (level >= 4) {
      ctx.fillStyle = p.alienGreenGlow;
      ctx.strokeStyle = '#122618';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(7.8, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bonbonne O2 sculptée
  _drawOxygenTankIcon(ctx, cx, cy, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#12161e';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.roundRect(-5.8, -6.2, 11.6, 14.4, 4.5);
    ctx.fill();
    ctx.stroke();

    // Valve métallique en haut
    ctx.fillStyle = '#9aa8bd';
    ctx.fillRect(-3.2, -9.8, 6.4, 3.8);
    ctx.strokeRect(-3.2, -9.8, 6.4, 3.8);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.fillRect(-3.4, -3.6, 2.4, 8.2);
    ctx.restore();
  }

  _drawLockIcon(ctx, cx, cy, color, locked) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -4, 4.5, Math.PI, locked ? 0 : -0.35 * Math.PI);
    ctx.stroke();
    ctx.fillRect(-6, -3, 12, 9);
    ctx.restore();
  }

  _drawBossBar(ctx, boss, canvasWidth, canvasHeight, p) {
    const bw = 400;
    const bx = canvasWidth * 0.5 - bw * 0.5;
    const by = canvasHeight - 44;
    this._drawPanel(ctx, bx - 14, by - 22, bw + 28, 42, p, 77);

    ctx.fillStyle = p.hudText;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(boss.name.toUpperCase(), canvasWidth * 0.5, by - 6);

    this._drawClayBar(ctx, bx, by, bw, 11, Math.max(0, boss.hp / boss.maxHp), p.alertCritical);
  }
}
