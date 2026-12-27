// src/render/renderer.js — Pipeline PNG pâte à modeler / stop-motion complet (maquette studio + animations dynamiques + fallback argile 100 %)

import { ENEMY_STATES, GAME_STATES } from '../config.js';
import { distanceBetween } from '../core/collision.js';
import {
  drawBreachFallback,
  drawChestFallback,
  drawCommandConsoleFallback,
  drawDoor,
  drawEnemyFallback,
  drawEntryFreezeReadout,
  drawLabConsoleFallback,
  drawMetalFloor,
  drawMetalWall,
  drawPickupFallback,
  drawPlayerFallback,
} from './clayFallback.js';
import { drawClayWeaponSilhouette } from './itemsClayRenderer.js';
import { createOffscreenCanvas, traceClaySlab } from './clayPrimitives.js';

export class Renderer {
  constructor(canvas, config, assetLoader) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.config = config;
    this.assetLoader = assetLoader;
    this.stopMotionTime = 0;
    this.stopMotionFrame = 0;
    this._patterns = new Map();
    this._roomStaticCache = new Map(); // Cache hors-écran par salle (sol + murs + piliers + ombres -> 1 seul drawImage/frame !)
  }

  clearRoomCache() {
    this._roomStaticCache.clear();
  }

  updateStopMotion(dt) {
    this.stopMotionTime += dt;
    this.stopMotionFrame = Math.floor(this.stopMotionTime * this.config.loop.stopMotionFps);
  }

  _getReadyEntry(assetId) {
    if (!assetId || !this.assetLoader) return null;
    const entry = this.assetLoader.get(assetId);
    if (!entry || !entry.ready || !entry.image) return null;
    return entry;
  }

  _tryDrawSprite(assetId, x, y, w, h, frameIndex) {
    const entry = this._getReadyEntry(assetId);
    if (!entry) return false;
    const frames = Math.max(1, entry.meta.frames ?? 1);
    const frame = frameIndex % frames;
    const fw = entry.image.width / frames;
    const fh = entry.image.height;

    this.ctx.drawImage(
      entry.image,
      frame * fw, 0, fw, fh,
      Math.round(x - w * 0.5),
      Math.round(y - h * 0.5),
      w, h,
    );
    return true;
  }

  _getTilePattern(assetId, targetCtx = null) {
    if (!assetId) return null;
    const entry = this._getReadyEntry(assetId);
    if (!entry) return null;
    const c = targetCtx ?? this.ctx;
    if (!targetCtx && this._patterns.has(assetId)) return this._patterns.get(assetId);
    if (typeof c.createPattern !== 'function') return null;
    const pattern = c.createPattern(entry.image, 'repeat');
    if (!targetCtx) this._patterns.set(assetId, pattern);
    return pattern;
  }

  _drawCachedWalls(ctx, sector, themePalette) {
    const wallReady = this._getReadyEntry(themePalette.wallAssetId) ? 1 : 0;
    const pillarReady = this._getReadyEntry('prop_pillar') ? 1 : 0;
    const cacheKey = `${sector.id}_${wallReady}_${pillarReady}`;

    if (typeof ctx.drawImage === 'function') {
      const cached = this._roomStaticCache.get(sector.id);
      if (cached && cached.key === cacheKey) {
        ctx.drawImage(cached.canvas, 0, 0);
        return;
      }

      const off = createOffscreenCanvas(sector.bounds.width, sector.bounds.height);
      if (off) {
        const octx = off.getContext('2d');
        octx.clearRect(0, 0, sector.bounds.width, sector.bounds.height);
        for (const wall of sector.walls) {
          this._drawWall(octx, wall, themePalette);
        }
        this._roomStaticCache.set(sector.id, { key: cacheKey, canvas: off });
        ctx.drawImage(off, 0, 0);
        return;
      }
    }

    // Repli sans OffscreenCanvas (tests headless)
    for (const wall of sector.walls) {
      this._drawWall(ctx, wall, themePalette);
    }
  }

  _drawFloor(ctx, bounds, tileSize, themePalette) {
    const pattern = this._getTilePattern(themePalette.floorAssetId, ctx);
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, bounds.width, bounds.height);
      return;
    }
    drawMetalFloor(ctx, bounds, tileSize, themePalette);
  }

  _drawWall(ctx, wall, themePalette) {
    const isInteriorPillar = wall.w < 420 && wall.h < 320;

    // Piliers intérieurs : utilise la figurine pilier en argile sanglée (avec vraie ombre de studio)
    if (isInteriorPillar) {
      const pillarEntry = this._getReadyEntry('prop_pillar');
      if (pillarEntry) {
        const cx = wall.x + wall.w * 0.5;
        const cy = wall.y + wall.h * 0.5;
        const isHorizontal = wall.w > wall.h * 1.15;

        ctx.save();
        // Double ombre portée douce de studio vers bas-droite
        ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
        traceClaySlab(ctx, wall.x + 9, wall.y + 12, wall.w, wall.h, 12, Math.round(wall.x + wall.y), 1.4);
        ctx.fill();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        traceClaySlab(ctx, wall.x + 4, wall.y + 6, wall.w, wall.h, 10, Math.round(wall.x + wall.y), 1.2);
        ctx.fill();

        ctx.translate(cx, cy);
        if (isHorizontal) {
          ctx.rotate(Math.PI * 0.5);
          ctx.drawImage(pillarEntry.image, -wall.h * 0.54, -wall.w * 0.53, wall.h * 1.08, wall.w * 1.06);
        } else {
          ctx.drawImage(pillarEntry.image, -wall.w * 0.54, -wall.h * 0.53, wall.w * 1.08, wall.h * 1.06);
        }
        ctx.restore();
        return;
      }
    }

    // Murs périphériques : motif d'argile sculptée + profonde ombre intérieure sur le sol
    const pattern = this._getTilePattern(themePalette.wallAssetId, ctx);
    if (pattern) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fillRect(wall.x + 6, wall.y + 8, wall.w, wall.h);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
      ctx.fillRect(wall.x + 3, wall.y + 4, wall.w, wall.h);

      ctx.fillStyle = pattern;
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);

      // Lèvre d'ombre portée & biseau mat sur les bords du mur
      ctx.strokeStyle = 'rgba(220, 232, 248, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(wall.x + 2, wall.y + wall.h - 2);
      ctx.lineTo(wall.x + 2, wall.y + 2);
      ctx.lineTo(wall.x + wall.w - 2, wall.y + 2);
      ctx.stroke();

      ctx.strokeStyle = '#11151d';
      ctx.lineWidth = 3;
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
      ctx.restore();
      return;
    }
    drawMetalWall(ctx, wall, themePalette);
  }

  _drawDoorWithAssets(ctx, door, blockReason, remainingEnemies, palette, discovered, themePalette) {
    // Porte condamnée par combat : utilise la barricade rouge en argile sculptée (X-bar) avec ×N au-dessus
    if (blockReason === 'combat') {
      const redDoor = this._getReadyEntry('door_locked_red');
      if (redDoor) {
        const dcx = door.x + door.w * 0.5;
        const dcy = door.y + door.h * 0.5;
        const isVertical = door.h > door.w;
        const drawW = isVertical ? door.h + 14 : door.w + 14;
        const drawH = isVertical ? Math.max(38, door.w + 10) : Math.max(38, door.h + 10);

        ctx.save();
        ctx.translate(dcx, dcy);
        if (isVertical) ctx.rotate(Math.PI * 0.5);

        // Ombre portée studio
        ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
        traceClaySlab(ctx, -drawW * 0.5 + 4, -drawH * 0.5 + 5, drawW, drawH, 7, 17, 0.8);
        ctx.fill();

        ctx.drawImage(redDoor.image, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();

        // Compteur ×N bien lisible (comme dans la référence)
        const labelY = door.y < 60 ? door.y + door.h + 18 : door.y - 10;
        const text = `×${remainingEnemies}`;
        ctx.save();
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#11141b';
        ctx.strokeText(text, dcx, labelY);
        ctx.fillStyle = '#ff6b6b';
        ctx.fillText(text, dcx, labelY);
        ctx.restore();
        return;
      }
    }

    drawDoor(ctx, door, blockReason, remainingEnemies, palette, this.stopMotionFrame, discovered, themePalette);
  }

  _drawEnemyWithSprite(ctx, enemy, palette) {
    const frame = this.stopMotionFrame;
    const isStriking = enemy.aiState === ENEMY_STATES.STRIKE;
    const isTelegraphing = enemy.aiState === ENEMY_STATES.TELEGRAPH;
    const progress = enemy.getTelegraphProgress();
    const isTier3Laser = enemy.isBoss && enemy.tierKey === 'tier3' && enemy.attackMode === 'laser';
    const baseAssetId = enemy.isBoss ? `boss_${enemy.tierKey}` : `enemy_${enemy.archetype}`;
    const laserEntry = (isTier3Laser && (isStriking || (isTelegraphing && progress >= 0.35)))
      ? this._getReadyEntry(`${baseAssetId}_laser`)
      : null;
    const strikeEntry = (!laserEntry && enemy.isBoss && isStriking)
      ? this._getReadyEntry(`${baseAssetId}_strike`)
      : null;
    const walk2Entry = (!enemy.isBoss && (frame % 4 >= 2)) ? this._getReadyEntry(`${baseAssetId}_walk2`) : null;
    const entry = laserEntry
      || strikeEntry
      || walk2Entry
      || this._getReadyEntry(baseAssetId)
      || (enemy.isBoss ? this._getReadyEntry('boss_alien') : null);
    if (!entry) return false;

    const w = enemy.spriteSize.w;
    const h = enemy.spriteSize.h;
    const isDormantBoss = enemy.isBoss && !enemy.engaged;
    const isEmerging = enemy.spawnGraceTimer > 0;
    const telegraphCfg = this.config.combat.telegraph;
    const finalFlash = isTelegraphing && progress >= (telegraphCfg?.finalFlashThreshold ?? 0.76);
    const hitFlash = enemy.hitFlashTimer > 0 || finalFlash;

    // 1. Halo de portée d'engagement pour un boss dormant
    if (isDormantBoss) {
      ctx.save();
      ctx.strokeStyle = 'rgba(145, 158, 179, 0.28)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.engageRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2. Télégraphie AVANT frappe (disque/ligne orange argile ou rayon de charge laser vert du Cœur-Œil)
    if (isTelegraphing) {
      ctx.save();
      const strokeColor = finalFlash ? palette.telegraphCritical : palette.telegraphStroke;
      if (isTier3Laser) {
        // Télégraphie du LASER DU CŒUR : ligne de visée vert acide qui se concentre + anneaux d'énergie sur la poitrine
        const ox = enemy.laserOriginX ?? enemy.x;
        const oy = enemy.laserOriginY ?? enemy.y;
        const ex = enemy.laserEndX ?? (ox + Math.cos(enemy.telegraphAngle) * 520);
        const ey = enemy.laserEndY ?? (oy + Math.sin(enemy.telegraphAngle) * 520);
        const beamPreviewW = 4 + progress * 14;

        ctx.strokeStyle = finalFlash ? 'rgba(220, 255, 170, 0.75)' : `rgba(130, 255, 92, ${0.24 + progress * 0.44})`;
        ctx.lineWidth = beamPreviewW;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = finalFlash ? '#ffffff' : palette.alienGreenGlow;
        ctx.lineWidth = finalFlash ? 3.5 : 2.2;
        ctx.setLineDash(enemy.telegraphLocked ? [] : [10, 7]);
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);

        // Anneau d'énergie aspiré vers le cœur pectoral
        const ringR = Math.max(10, 56 * (1 - progress * 0.72));
        ctx.strokeStyle = finalFlash ? '#eaffc8' : palette.alienGreenGlow;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ox, oy, ringR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (enemy.archetype === 'spitter') {
        const lineLen = Math.min(enemy.attackRange + 70, 340);
        const tx = enemy.x + Math.cos(enemy.telegraphAngle) * lineLen;
        const ty = enemy.y + Math.sin(enemy.telegraphAngle) * lineLen;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = finalFlash ? 3.8 : 2.4;
        ctx.setLineDash(enemy.telegraphLocked ? [] : [8, 6]);
        ctx.beginPath();
        ctx.moveTo(enemy.x, enemy.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const outerR = enemy.attackRange;
        ctx.fillStyle = 'rgba(218, 108, 56, 0.34)';
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = finalFlash ? 4.5 : 3.2;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, outerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = finalFlash ? 'rgba(244, 192, 109, 0.38)' : 'rgba(232, 120, 70, 0.28)';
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

    // 3. Figurine argile PNG animée en stop-motion 10 FPS + ombre de studio
    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    // Ombre portée douce au sol (style maquette photographiée)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.beginPath();
    ctx.ellipse(4, h * 0.22 + 4, w * 0.44, h * 0.30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(2, h * 0.22, w * 0.38, h * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isEmerging) ctx.globalAlpha = 0.72;

    const bob = isDormantBoss ? 0 : ([0, -2, 0, 1.5][frame % 4]);
    const wobble = isDormantBoss ? 0 : ([-0.07, 0.0, 0.07, 0.0][frame % 4]);
    const faceAngle = enemy.telegraphAngle ?? enemy.facingAngle ?? 0;
    const dirX = Math.cos(faceAngle) < 0 ? -1 : 1;

    ctx.translate(0, bob);

    if (enemy.isBoss && enemy.tierKey === 'tier1') {
      // Animation cohérente du Ver-Foreur (Boss 1B) : s'enroule/se cabre en ressort, puis plonge mâchoire en avant !
      if (isDormantBoss) {
        ctx.globalAlpha = 0.86;
        ctx.scale(0.92, 0.92);
      } else if (isTelegraphing) {
        // Recul & cabrage en ressort avant la morsure plongeante
        ctx.translate(-dirX * (16 * progress), -11 * progress);
        ctx.rotate(-dirX * (0.18 * progress));
        ctx.scale(0.92 - progress * 0.06, 1.06 + progress * 0.14);
      } else if (isStriking) {
        // Plongeon brutal gueule circulaire en avant dans l'axe d'attaque !
        ctx.translate(Math.cos(faceAngle) * 28, Math.sin(faceAngle) * 18);
        ctx.rotate(dirX * 0.16);
        ctx.scale(1.20, 0.88);
      } else {
        // Ondulation rampante des anneaux
        const wave = Math.sin(this.stopMotionTime * 7.5) * 0.055;
        ctx.scale(1 + wave, 1 - wave);
        ctx.rotate(wobble * 0.45);
      }
      if (dirX < 0) ctx.scale(-1, 1);
    } else if (enemy.isBoss && enemy.tierKey === 'tier2') {
      // Animation cohérente de la Scolopendre Bio-Câblée (Boss 2D) : reptation sinueuse, enroulement cobra sous tension, puis détente fouet en avant !
      if (isDormantBoss) {
        ctx.globalAlpha = 0.86;
        ctx.scale(0.92, 0.92);
      } else if (isTelegraphing) {
        // Enroulement serré + redressement de la tête cornue avant de détendre tout le corps
        const tremble = Math.sin(this.stopMotionTime * 28) * 2.2 * progress;
        ctx.translate(-dirX * (18 * progress) + tremble, -13 * progress);
        ctx.rotate(-dirX * (0.20 * progress));
        ctx.scale(0.86 - progress * 0.08, 1.12 + progress * 0.14);
      } else if (isStriking) {
        // Coup de fouet : le corps enroulé se détend brutalement crocs écartés vers la cible !
        ctx.translate(Math.cos(faceAngle) * 34, Math.sin(faceAngle) * 20);
        ctx.rotate(dirX * 0.14);
        ctx.scale(1.22, 0.86);
      } else {
        // Reptation sinueuse multi-pattes + léger balancement des câbles dorsaux
        const slither = Math.sin(this.stopMotionTime * 9.0);
        ctx.translate(slither * 2.5, Math.abs(slither) * -2.2);
        ctx.rotate(slither * 0.075);
        ctx.scale(1 + slither * 0.045, 1 - slither * 0.035);
      }
      if (dirX < 0) ctx.scale(-1, 1);
    } else if (enemy.isBoss && enemy.tierKey === 'tier3') {
      // Animation cohérente de l'Archidémon du Noyau (Boss 3E) :
      // 1) Mode Griffes : se tord en arrière pour armer ses griffes, puis bondit en lacérant avec 3 arcs lumineux !
      // 2) Mode Laser du Cœur : déploie ses ailes et ouvre sa cage thoracique en surtension, puis recule sous la poussée du rayon !
      if (isDormantBoss) {
        ctx.globalAlpha = 0.86;
        ctx.scale(0.92, 0.92);
      } else if (isTier3Laser) {
        if (isTelegraphing) {
          const tremor = Math.sin(this.stopMotionTime * 34) * (2.6 * progress);
          ctx.translate(-dirX * (8 * progress) + tremor, -10 * progress);
          ctx.rotate(-dirX * (0.08 * progress));
          ctx.scale(1.0 + progress * 0.10, 1.0 + progress * 0.08);
        } else if (isStriking) {
          // Recul massif + vibration stop-motion pendant que le laser jaillit de son cœur pectoral
          const recoilPulse = (frame % 2 === 0) ? 1.0 : 0.86;
          ctx.translate(-Math.cos(faceAngle) * 14 * recoilPulse, -Math.sin(faceAngle) * 8 * recoilPulse);
          ctx.scale(1.06, 0.98);
        }
      } else if (isTelegraphing) {
        // Armement des coups de griffe : recul & torsion d'épaules
        ctx.translate(-dirX * (15 * progress), -9 * progress);
        ctx.rotate(-dirX * (0.16 * progress));
        ctx.scale(0.94 - progress * 0.04, 1.04 + progress * 0.10);
      } else if (isStriking) {
        // Lacération brutale vers l'avant
        ctx.translate(Math.cos(faceAngle) * 30, Math.sin(faceAngle) * 18);
        ctx.rotate(dirX * 0.15);
        ctx.scale(1.16, 0.92);
      } else {
        // Démarche lourde d'archidémon ailé + respiration puissante du cœur
        const stomp = Math.sin(this.stopMotionTime * 6.5);
        ctx.translate(0, Math.abs(stomp) * -4.2);
        ctx.rotate(stomp * 0.045);
        ctx.scale(1 + stomp * 0.03, 1 - stomp * 0.025);
      }
      if (dirX < 0) ctx.scale(-1, 1);
    } else if (isDormantBoss) {
      ctx.globalAlpha = 0.86;
      ctx.scale(0.92, 0.92);
    } else if (isTelegraphing) {
      const squeeze = 0.07 + progress * 0.11;
      ctx.scale(1 + squeeze, 1 - squeeze);
    } else if (isStriking) {
      ctx.scale(0.90, 1.15);
    } else {
      const breathe = (frame % 2 === 0) ? 1.02 : 0.985;
      ctx.scale(breathe, 2 - breathe);
    }

    if (!enemy.isBoss) {
      const angle = enemy.facingAngle ?? enemy.telegraphAngle ?? 0;
      // Figurines 3/4 maquette (Crawler & Spitter) : miroir gauche/droite propre + petit roulis stop-motion (jamais la tête en bas !)
      if (Math.cos(angle) < 0) ctx.scale(-1, 1);
      ctx.rotate(wobble * 1.1);
    } else if (enemy.tierKey !== 'tier1' && enemy.tierKey !== 'tier2' && enemy.tierKey !== 'tier3') {
      ctx.rotate(wobble * 0.55);
    }

    const isWideBossStrike = enemy.isBoss && isStriking && (
      enemy.tierKey === 'tier1'
      || enemy.tierKey === 'tier2'
      || (enemy.tierKey === 'tier3' && !isTier3Laser)
    );
    const wideScale = enemy.tierKey === 'tier2' ? 1.24 : (enemy.tierKey === 'tier3' ? 1.22 : 1.16);
    const baseBossScale = enemy.tierKey === 'tier3' ? 1.28 : 1.16;
    const drawW = (enemy.isBoss ? w * baseBossScale : w * 1.18) * (isWideBossStrike ? wideScale : 1.0);
    const drawH = enemy.isBoss ? h * baseBossScale : h * 1.18;
    ctx.drawImage(entry.image, -drawW * 0.5, -drawH * 0.5, drawW, drawH);

    // Lueur d'acide vert pulsant dans la gueule circulaire du Ver-Foreur pendant le chargement/plongeon
    if (enemy.isBoss && enemy.tierKey === 'tier1' && (isTelegraphing || isStriking)) {
      ctx.fillStyle = isStriking ? 'rgba(205, 255, 130, 0.55)' : `rgba(164, 255, 114, ${0.22 + progress * 0.35})`;
      ctx.beginPath();
      ctx.arc(drawW * 0.28, -drawH * 0.04, 14 + (isStriking ? 10 : progress * 8), 0, Math.PI * 2);
      ctx.fill();
    }

    // Surtension bio-électrique verte dans les tubes dorsaux et crocs de la Scolopendre Bio-Câblée (Boss 2D)
    if (enemy.isBoss && enemy.tierKey === 'tier2' && (isTelegraphing || isStriking)) {
      ctx.fillStyle = isStriking ? 'rgba(198, 255, 126, 0.52)' : `rgba(148, 255, 108, ${0.20 + progress * 0.36})`;
      ctx.beginPath();
      ctx.arc(drawW * 0.26, -drawH * 0.06, 13 + (isStriking ? 11 : progress * 7), 0, Math.PI * 2);
      ctx.fill();
      if (isStriking) {
        ctx.strokeStyle = 'rgba(215, 255, 148, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(drawW * 0.14, -drawH * 0.12);
        ctx.lineTo(drawW * 0.36, -drawH * 0.04);
        ctx.lineTo(drawW * 0.28, drawH * 0.08);
        ctx.stroke();
      }
    }

    // Effets propres à l'Archidémon du Noyau (Boss 3E) : surcharge du cœur pectoral & 3 arcs de griffes lacérants
    if (enemy.isBoss && enemy.tierKey === 'tier3') {
      if (isTier3Laser && (isTelegraphing || isStriking)) {
        const coreR = isStriking ? 28 + (frame % 2) * 5 : 10 + progress * 18;
        ctx.fillStyle = isStriking ? 'rgba(225, 255, 175, 0.80)' : `rgba(155, 255, 110, ${0.26 + progress * 0.50})`;
        ctx.beginPath();
        ctx.arc(drawW * 0.04, drawH * 0.02, coreR, 0, Math.PI * 2);
        ctx.fill();
      } else if (isStriking) {
        // 3 traces de griffes incandescentes devant la patte qui lacère !
        const swipeSign = enemy.clawSwipeDir ?? 1;
        ctx.save();
        ctx.translate(drawW * 0.34, 0);
        ctx.lineCap = 'round';
        for (let c = -1; c <= 1; c += 1) {
          ctx.strokeStyle = c === 0 ? '#f2ffd9' : palette.alienGreenGlow;
          ctx.lineWidth = c === 0 ? 5.2 : 3.4;
          ctx.beginPath();
          ctx.arc(-10, c * 15 * swipeSign, 54 + c * 6, -0.75, 0.75);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Hit-flash pâte à modeler lisible sur le sprite PNG
    if (hitFlash) {
      ctx.fillStyle = finalFlash ? 'rgba(255, 224, 150, 0.42)' : 'rgba(255, 255, 255, 0.52)';
      ctx.beginPath();
      ctx.ellipse(0, 0, drawW * 0.36, drawH * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isDormantBoss) {
      ctx.strokeStyle = palette.metalBevel;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // 3b. RAYON LASER ACTIF DU CŒUR DE L'ARCHIDÉMON (dessiné en coordonnées monde par-dessus le sprite !)
    if (isTier3Laser && isStriking) {
      const ox = enemy.laserOriginX ?? enemy.x;
      const oy = enemy.laserOriginY ?? enemy.y;
      const ex = enemy.laserEndX ?? (ox + Math.cos(enemy.telegraphAngle) * 520);
      const ey = enemy.laserEndY ?? (oy + Math.sin(enemy.telegraphAngle) * 520);
      const pulseW = (frame % 2 === 0) ? 1.0 : 0.84;

      ctx.save();
      ctx.lineCap = 'round';

      // Halo externe vert radioactif
      ctx.strokeStyle = 'rgba(116, 255, 86, 0.38)';
      ctx.lineWidth = 42 * pulseW;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Corps principal du rayon acide
      ctx.strokeStyle = palette.alienGreenGlow;
      ctx.lineWidth = 22 * pulseW;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Cœur blanc-vert incandescent
      ctx.strokeStyle = '#f5ffe3';
      ctx.lineWidth = 9 * pulseW;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Éruption au cœur pectoral + point d'impact mural
      ctx.fillStyle = 'rgba(214, 255, 148, 0.85)';
      ctx.beginPath();
      ctx.arc(ox, oy, 22 * pulseW, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ox, oy, 11 * pulseW, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(146, 255, 108, 0.65)';
      ctx.beginPath();
      ctx.arc(ex, ey, 26 * pulseW, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5ffe3';
      ctx.beginPath();
      ctx.arc(ex, ey, 12 * pulseW, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 4. Barre de PV en mini plaque d'argile
    if (enemy.hp < enemy.maxHp && (!enemy.isBoss || enemy.engaged)) {
      const barW = enemy.isBoss ? 102 : 46;
      const barH = enemy.isBoss ? 9 : 6;
      const bx = enemy.x - barW * 0.5;
      const by = enemy.y - h * 0.64;
      ctx.fillStyle = 'rgba(10, 12, 18, 0.84)';
      ctx.strokeStyle = '#141820';
      ctx.lineWidth = 1.6;
      traceClaySlab(ctx, bx - 1.5, by - 1.5, barW + 3, barH + 3, 3, 97, 0.4);
      ctx.fill();
      ctx.stroke();
      const fillW = Math.max(2, barW * Math.max(0, enemy.hp / enemy.maxHp));
      ctx.fillStyle = enemy.isBoss ? palette.alertCritical : palette.alienGreenBase;
      ctx.fillRect(bx, by, fillW, barH);
    }

    return true;
  }

  _drawClayGlovedHand(ctx, x, y, radius = 5.4, showCuff = true) {
    // Poignet orange de combinaison + gant gris argile sculpté qui tient réellement la poignée
    if (showCuff) {
      ctx.fillStyle = '#cf5c22';
      ctx.strokeStyle = '#191d26';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x - radius * 0.65, y, radius * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#738094';
    ctx.strokeStyle = '#161a22';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Reflet mat de pâte à modeler en haut-gauche du gant
    ctx.fillStyle = 'rgba(215, 224, 238, 0.38)';
    ctx.beginPath();
    ctx.arc(x - radius * 0.28, y - radius * 0.30, radius * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawHolsteredWrench(ctx, player, facingLeft, offsetX, offsetY, yShift) {
    // Quand le héros porte une arme à distance, sa clé mécanique reste accrochée proprement sur son sac/dos (zéro superposition !)
    const wrenchEntry = this._getReadyEntry('weapon_wrench');
    if (!wrenchEntry) return;
    ctx.save();
    ctx.translate(player.x + offsetX + (facingLeft ? 10 : -10), player.y + offsetY + 2 + yShift);
    ctx.rotate(facingLeft ? -0.95 : 0.95);
    ctx.globalAlpha = 0.88;
    ctx.drawImage(wrenchEntry.image, -18, -8, 34, 16);
    ctx.restore();
  }

  _drawHeldWeapon(ctx, player, palette, offsetX = 0, offsetY = 0, yShift = 0, facingLeft = false) {
    const isSwinging = player.wrenchSwingTimer > 0;
    const isRepairing = Boolean(player.isRepairing && player.repairTarget);
    const showWrench = isSwinging || isRepairing || !player.rangedWeapon;
    const aimAngle = isRepairing && player.repairTarget
      ? Math.atan2(player.repairTarget.y - player.y, player.repairTarget.x - player.x)
      : (player.aimAngle ?? 0);

    // Ancrage réel au niveau de l'épaule/torse avant du héros (l'arme reste solidaire du corps)
    const socketX = player.x + offsetX + (facingLeft ? -7 : 7);
    const socketY = player.y + offsetY + 5 + yShift + (isRepairing ? 3 : 0);

    if (showWrench) {
      const wrenchStats = player.getWrenchStats ? player.getWrenchStats() : { level: 1, range: 78, arcRadians: Math.PI * 0.78 };
      const swingMax = this.config.weapons.wrench.swingVisualSec ?? 0.18;
      let wAngle = aimAngle;
      let reach = 13;

      if (isRepairing && !isSwinging) {
        // Mouvement mécanique réaliste de serrage/boulonnage de brèche avec étincelles !
        const crank = Math.sin((player.repairAnimTime ?? 0) * 14);
        wAngle = aimAngle + crank * 0.42;
        reach = 18 + Math.abs(crank) * 4;

        // Étincelles de serrage entre la mâchoire de la clé et la brèche
        if (this.stopMotionFrame % 2 === 0 && player.repairTarget) {
          const sx = socketX + Math.cos(wAngle) * (reach + 20);
          const sy = socketY + Math.sin(wAngle) * (reach + 20);
          ctx.save();
          ctx.fillStyle = palette.oxygenBlue;
          ctx.beginPath();
          ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff5c4';
          ctx.beginPath();
          ctx.arc(sx + 3, sy - 2, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (isSwinging) {
        const t = Math.max(0, Math.min(1, 1 - player.wrenchSwingTimer / swingMax));
        const ease = 1 - Math.pow(1 - t, 3);
        const dir = player.wrenchSwingDir ?? 1;
        const base = player.wrenchSwingAngle ?? aimAngle;
        const halfArc = wrenchStats.arcRadians * 0.58;
        wAngle = base + dir * (-halfArc + ease * halfArc * 2);
        reach = 20 + Math.sin(t * Math.PI) * 11;

        // Croissant de frappe lumineux crème-or dans le sillage de la clé mécanique
        ctx.save();
        ctx.translate(player.x + offsetX, player.y + offsetY + 2);
        ctx.globalAlpha = 0.88 * (1 - t * 0.48);
        const startA = dir > 0 ? base - halfArc : wAngle;
        const endA = dir > 0 ? wAngle : base + halfArc;
        ctx.strokeStyle = 'rgba(255, 224, 128, 0.52)';
        ctx.lineWidth = 14 - t * 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, wrenchStats.range * 0.66, startA, endA);
        ctx.stroke();

        ctx.strokeStyle = '#fff9d6';
        ctx.lineWidth = 6 - t * 3;
        ctx.beginPath();
        ctx.arc(0, 0, wrenchStats.range * 0.68, startA, endA);
        ctx.stroke();
        ctx.restore();
      } else {
        // Tenue naturelle au repos : légèrement inclinée en garde de mécanicien, suit doucement la visée
        const restTilt = facingLeft ? -0.28 : 0.28;
        wAngle = aimAngle + restTilt + Math.sin((player.idleTime ?? 0) * 2.4) * 0.035;
        reach = 13;
      }

      const wrenchEntry = this._getReadyEntry('weapon_wrench');
      ctx.save();
      ctx.translate(socketX, socketY);
      ctx.rotate(wAngle);
      if (Math.cos(wAngle) < 0 && !isSwinging) {
        ctx.scale(1, -1);
      }
      ctx.translate(reach, 0);

      if (wrenchEntry) {
        const wLen = isSwinging ? 48 : 40;
        const wH = isSwinging ? 24 : 20;
        ctx.drawImage(wrenchEntry.image, -wLen * 0.24, -wH * 0.5, wLen, wH);
        // Main gantée en pâte à modeler qui serre réellement le manche de la clé !
        this._drawClayGlovedHand(ctx, -wLen * 0.08, 0.5, 5.2, true);
        if ((wrenchStats.level ?? 1) >= 2) {
          ctx.fillStyle = wrenchStats.level >= 4
            ? palette.alienGreenGlow
            : (wrenchStats.level >= 3 ? palette.upgradeGold : palette.shieldEm);
          ctx.beginPath();
          ctx.arc(wLen * 0.46, 0, 3.0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#9aa8bd';
        ctx.strokeStyle = '#12161e';
        ctx.lineWidth = 2;
        ctx.fillRect(-6, -3.5, 28, 7);
        ctx.strokeRect(-6, -3.5, 28, 7);
        this._drawClayGlovedHand(ctx, -2, 0, 5.0, true);
      }
      ctx.restore();
      return;
    }

    // Arme à distance temporaire : tenue à 1 ou 2 mains gantées + vrai recul élastique + flash de bouche stop-motion !
    const recoil = Math.max(0, Math.min(1, player.weaponRecoil ?? (player.attackRecoveryTimer > 0 ? 0.6 : 0)));
    const gunId = player.rangedWeapon.id;
    const gunEntry = this._getReadyEntry(`weapon_${gunId}`);
    const isTwoHanded = gunId !== 'plasma_pistol';
    const flipped = Math.cos(aimAngle) < 0;

    ctx.save();
    ctx.translate(socketX, socketY);
    ctx.rotate(aimAngle + (flipped ? 1 : -1) * recoil * 0.13);
    if (flipped) {
      ctx.scale(1, -1);
    }
    ctx.translate(15 - recoil * 6.5, 0);

    const dims = gunId === 'plasma_pistol'
      ? { w: 38, h: 22, gripX: -5, frontX: 6, muzzleX: 25 }
      : (gunId === 'scatter_blaster'
        ? { w: 46, h: 24, gripX: -8, frontX: 9, muzzleX: 30 }
        : (gunId === 'heavy_rail'
          ? { w: 52, h: 24, gripX: -10, frontX: 11, muzzleX: 34 }
          : { w: 48, h: 22, gripX: -9, frontX: 10, muzzleX: 31 }));

    if (gunEntry) {
      ctx.drawImage(gunEntry.image, -dims.w * 0.34, -dims.h * 0.5, dims.w, dims.h);
    } else {
      drawClayWeaponSilhouette(ctx, gunId, player.rangedWeapon.color, 1.08);
    }

    // Main arrière sur la crosse + main avant de soutien sous le canon pour les fusils/blasters !
    this._drawClayGlovedHand(ctx, dims.gripX, 3.2, 4.9, true);
    if (isTwoHanded) {
      this._drawClayGlovedHand(ctx, dims.frontX, 3.8, 4.4, false);
    }

    // Flash de bouche stop-motion au bout du canon lors d'un tir
    if ((player.muzzleFlashTimer ?? 0) > 0) {
      const fColor = player.muzzleFlashColor || player.rangedWeapon.color || '#84e5ff';
      const flashR = gunId === 'heavy_rail' ? 14 : (gunId === 'scatter_blaster' ? 13 : 9.5);
      ctx.fillStyle = fColor;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(dims.muzzleX + 4, -1, flashR * 1.25, flashR * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffef0';
      ctx.beginPath();
      ctx.arc(dims.muzzleX + 2, -1, flashR * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawHeroEnvironmentFX(ctx, player, palette) {
    // 1. Filaments d'air aspirés autour des bottes quand une brèche ouverte crée un courant de dépressurisation
    const pullMag = Math.hypot(player.suctionPullX ?? 0, player.suctionPullY ?? 0);
    if (pullMag > 0.12 && !player.isDashing()) {
      const nx = (player.suctionPullX ?? 0) / pullMag;
      const ny = (player.suctionPullY ?? 0) / pullMag;
      const px = -ny;
      const py = nx;
      ctx.save();
      ctx.strokeStyle = `rgba(175, 226, 255, ${Math.min(0.55, pullMag * 0.55)})`;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i += 2) {
        const phase = ((this.stopMotionTime * 5.5 + (i > 0 ? 0.5 : 0)) % 1);
        const sx = player.x + px * i * 16 - nx * (18 - phase * 24);
        const sy = player.y + 8 + py * i * 12 - ny * (18 - phase * 24);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + nx * 14, sy + ny * 14);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Lien de données cyan entre le gant du héros et la console pendant le confinement en Salle des commandes
    if (player.confinementActive && player.confinementTarget) {
      const t = player.confinementTarget;
      ctx.save();
      ctx.strokeStyle = 'rgba(107, 196, 232, 0.78)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(player.x, player.y + 2);
      ctx.lineTo(t.x, t.y - 6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = palette.shieldEm;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 6, 4.5 + (this.stopMotionFrame % 2) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Onde tactile courte quand le héros interagit avec [E] (coffre, dépôt Labo, échange d'arme)
    if ((player.interactPulseTimer ?? 0) > 0 && player.interactTarget) {
      const p = 1 - player.interactPulseTimer / 0.28;
      const t = player.interactTarget;
      const col = t.kind === 'lab'
        ? palette.alienGreenGlow
        : (t.kind === 'chest' ? palette.upgradeGold : palette.shieldEm);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.75 * (1 - p));
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(t.x, t.y, 12 + p * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawHeroWithSprite(ctx, player, palette, arrivalOffset = null) {
    const isRepairing = Boolean(player.isRepairing && player.repairTarget);
    const lookAngle = isRepairing && player.repairTarget
      ? Math.atan2(player.repairTarget.y - player.y, player.repairTarget.x - player.x)
      : (player.aimAngle ?? 0);
    const facingUp = Math.sin(lookAngle) < -0.35;
    const facingLeft = (typeof player.facingLeft === 'boolean' && Math.abs(Math.cos(lookAngle)) <= 0.10)
      ? player.facingLeft
      : (Math.cos(lookAngle) < 0);
    const isMoving = Boolean(player.isMoving) || Boolean(arrivalOffset);
    const speedRatio = arrivalOffset ? 1.0 : (player.moveSpeedRatio ?? (isMoving ? 1.0 : 0));
    const isDashing = player.dashTimer > 0;
    const isSwinging = player.wrenchSwingTimer > 0;
    const frame = this.stopMotionFrame;

    // Effets d'interaction environnementale (courant d'air brèche, lien console, onde [E])
    this._drawHeroEnvironmentFX(ctx, player, palette);

    // Cadence de pas ancrée au sol (6.2 pas/s, zéro sautillement !), neutre à l'arrêt
    let entry = null;
    if (facingUp) {
      const stepIdx = isMoving ? (Math.floor((player.walkCycleTime ?? 0) * 6.5) % 2) : 0;
      entry = this._getReadyEntry(stepIdx === 0 ? 'hero_back_walk1' : 'hero_back_walk2')
        || this._getReadyEntry('hero_back_walk1');
    } else if (isMoving) {
      const stepIdx = Math.floor((player.walkCycleTime ?? 0) * 6.5) % 2;
      entry = this._getReadyEntry(stepIdx === 0 ? 'hero_front_walk1' : 'hero_front_walk2')
        || this._getReadyEntry('hero_front_idle');
    } else {
      entry = this._getReadyEntry('hero_front_idle')
        || this._getReadyEntry('hero_front_walk1');
    }
    if (!entry) {
      entry = this._getReadyEntry('player');
    }
    if (!entry) return false;

    const ox = arrivalOffset?.x ?? 0;
    const oy = arrivalOffset?.y ?? 0;
    const extraRot = arrivalOffset?.rot ?? 0;

    // Transfert de poids ancré au sol : ±1.1 px (au lieu d'un bond de 5.2 px !) + respiration très douce à l'arrêt
    const stridePhase = (player.walkCycleTime ?? 0) * 6.5 * Math.PI;
    const groundedStepShift = isMoving ? (-Math.abs(Math.sin(stridePhase)) * 1.15 * speedRatio) : 0;
    const repairCrouch = isRepairing ? 2.4 : 0;
    const interactNod = (player.interactPulseTimer ?? 0) > 0
      ? Math.sin((1 - player.interactPulseTimer / 0.28) * Math.PI) * 2.2
      : 0;
    const yWeightShift = groundedStepShift + repairCrouch + interactNod * 0.5;

    // Quand le héros vise vers le haut, l'arme tenue passe naturellement DERRIÈRE son corps
    if (facingUp) {
      this._drawHeldWeapon(ctx, player, palette, ox, oy, yWeightShift, facingLeft);
    }

    ctx.save();
    ctx.translate(player.x + ox, player.y + oy);

    // Ombre de studio fermement plantée au sol (variation minime ±4 %)
    const shadowScale = 1 - (isMoving ? Math.abs(Math.sin(stridePhase)) * 0.04 * speedRatio : 0);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(2.5, 24, 22 * shadowScale, 9.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    ctx.ellipse(1.5, 22.5, 17.5 * shadowScale, 7.8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inclinaisons subtiles et naturelles : roulis d'épaule léger + élan de course + appui contre l'aspiration des brèches
    const waddle = isMoving ? (Math.sin(stridePhase) * 0.026 * speedRatio) : 0;
    const moveLean = player.moveLeanX ?? 0;
    const braceLean = -(player.suctionPullX ?? 0) * 0.08;
    const swingLean = isSwinging ? (facingLeft ? -0.11 : 0.11) : 0;
    const repairLean = isRepairing ? (facingLeft ? -0.09 : 0.09) : 0;

    // Micro-avancée tactile lors d'une interaction [E] (coffre, console, échange)
    let interactShiftX = 0;
    let interactShiftY = 0;
    if ((player.interactPulseTimer ?? 0) > 0 && player.interactTarget) {
      const ia = Math.atan2(player.interactTarget.y - player.y, player.interactTarget.x - player.x);
      interactShiftX = Math.cos(ia) * interactNod * 2.0;
      interactShiftY = Math.sin(ia) * interactNod * 1.4;
    }

    ctx.translate(interactShiftX, yWeightShift + interactShiftY);
    ctx.rotate(waddle + moveLean + braceLean + swingLean + repairLean + extraRot);

    if (isDashing) {
      ctx.globalAlpha = 0.80;
      ctx.scale(1.14, 0.90);
    } else {
      // Respiration calme au repos, léger tassement réaliste à la pose du pied ou en réparation
      const idleBreath = !isMoving ? Math.sin((player.idleTime ?? 0) * 2.8) * 0.012 : 0;
      const stepSettle = isMoving ? (Math.cos(stridePhase * 2) * 0.016 * speedRatio) : 0;
      const squashY = (isRepairing ? 0.96 : 1.0) + idleBreath + stepSettle;
      const squashX = 2 - squashY;
      ctx.scale(squashX, squashY);
      if (player.postHitInvulnTimer > 0 && frame % 2 === 0) {
        ctx.globalAlpha = 0.70;
      }
    }

    if (facingLeft) {
      ctx.scale(-1, 1);
    }

    const drawSize = 74; // Figurine 3/4 argile lisible, hitbox réduite 36x36 intacte !
    ctx.drawImage(entry.image, -drawSize * 0.5, -drawSize * 0.56, drawSize, drawSize);

    // Hit-flash pâte à modeler
    if (player.hitFlashTimer > 0) {
      ctx.fillStyle = 'rgba(255, 240, 232, 0.54)';
      ctx.beginPath();
      ctx.ellipse(0, -4, 21, 25, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Quand le héros vise vers le bas / côtés, l'arme est tenue DEVANT lui par ses gants d'argile
    if (!facingUp) {
      this._drawHeldWeapon(ctx, player, palette, ox, oy, yWeightShift, facingLeft);
    }

    return true;
  }

  render(game) {
    const ctx = this.ctx;
    const { width, height, backgroundColor } = this.config.canvas;
    const palette = this.config.palette;

    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, width, height);

    const state = game.stateMachine.current;
    if (state === GAME_STATES.MENU) {
      game.screens.drawMenu(ctx, game);
      return;
    }
    if (state === GAME_STATES.INTRO) {
      game.introComic.draw(ctx, game);
      return;
    }

    ctx.save();
    game.camera.apply(ctx);

    const sector = game.shipMap.currentSector;
    const themePalette = sector.themePalette ?? this.config.themes.command_cargo;

    this._drawFloor(ctx, sector.bounds, this.config.ship.tileSize, themePalette);
    const splatImg = this._getReadyEntry('fx_splat_green')?.image ?? null;
    game.particles.drawFloorSplats(ctx, sector.id, palette, splatImg, sector.bounds);
    this._drawCachedWalls(ctx, sector, themePalette);

    const remainingEnemies = game.shipMap.getActiveEnemyCount(game, sector.id);
    const roomCombatLocked = game.shipMap.isRoomCombatLocked(game, sector.id);

    for (const door of sector.doors) {
      const blockReason = game.shipMap.getDoorBlockReason(door, game, sector.id);
      const discovered = game.shipMap.discoveredHiddenDoors.has(door.targetSector);
      this._drawDoorWithAssets(ctx, door, blockReason, remainingEnemies, palette, discovered, themePalette);
    }

    // Consoles spéciales (asset PNG argile avec ombre studio + libellés d'interaction lisibles, sinon fallback argile)
    if (sector.labDepositConsole) {
      const lc = sector.labDepositConsole;
      const labEntry = this._getReadyEntry('lab_console');
      if (labEntry) {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(lc.x + 5, lc.y + lc.h * 0.36, lc.w * 0.44, lc.h * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(labEntry.image, lc.x - lc.w * 0.52, lc.y - lc.h * 0.56, lc.w * 1.04, lc.h * 1.12);
        const near = distanceBetween(game.player, lc) <= this.config.antidote.labDepositRange;
        if (near && game.player.vials > 0) {
          ctx.strokeStyle = palette.alienGreenGlow;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(lc.x, lc.y + 8, lc.w * 0.58, lc.h * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = '#11141b';
          ctx.strokeText('[E] DÉPOSER FIOLES', lc.x, lc.y - lc.h * 0.62);
          ctx.fillStyle = palette.alienGreenGlow;
          ctx.fillText('[E] DÉPOSER FIOLES', lc.x, lc.y - lc.h * 0.62);
        }
        ctx.restore();
      } else {
        drawLabConsoleFallback(ctx, lc, game.extractionSystem, game.player, palette, this.stopMotionFrame);
      }
    }

    if (sector.commandConsole) {
      const cc = sector.commandConsole;
      const cmdEntry = this._getReadyEntry('command_console');
      if (cmdEntry) {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.beginPath();
        ctx.ellipse(cc.x + 6, cc.y + cc.h * 0.34, cc.w * 0.46, cc.h * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(cmdEntry.image, cc.x - cc.w * 0.54, cc.y - cc.h * 0.54, cc.w * 1.08, cc.h * 1.08);
        const unlocked = game.extractionSystem.isCommandRoomUnlocked();
        const label = unlocked
          ? (roomCombatLocked ? 'NETTOYER LA SALLE' : '[E] CONFINER & EXTRAIRE')
          : 'SEUIL 70 % REQUIS';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#11141b';
        ctx.strokeText(label, cc.x, cc.y - cc.h * 0.60);
        ctx.fillStyle = unlocked ? palette.shieldEm : palette.lockAmber;
        ctx.fillText(label, cc.x, cc.y - cc.h * 0.60);
        ctx.restore();
      } else {
        drawCommandConsoleFallback(ctx, cc, game.extractionSystem, roomCombatLocked, palette, this.stopMotionFrame);
      }
    }

    // Coffres (classiques jaune-ambre vif vs rares or antique — haute lisibilité sur tous les sols)
    for (const chest of sector.chests ?? []) {
      const near = distanceBetween(game.player, chest) <= this.config.ship.chestInteractRange;
      const wDef = this.config.weapons.ranged[chest.weaponId];
      const isRare = (wDef?.tier === 'rare') || (sector.type === 'treasure');
      const assetId = chest.opened ? 'chest_open' : (isRare ? 'chest_rare' : 'chest_closed');
      const chestEntry = this._getReadyEntry(assetId) || (!chest.opened ? this._getReadyEntry('chest_closed') : null);
      if (chestEntry) {
        ctx.save();
        // Halo lumineux discret au sol sous les coffres fermés pour les repérer instantanément
        if (!chest.opened) {
          const pulse = (this.stopMotionFrame % 4 < 2) ? 1.0 : 0.72;
          ctx.fillStyle = isRare
            ? `rgba(245, 200, 74, ${0.24 * pulse})`
            : `rgba(235, 178, 68, ${0.18 * pulse})`;
          ctx.beginPath();
          ctx.ellipse(chest.x, chest.y + 8, isRare ? 42 : 36, isRare ? 26 : 22, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.beginPath();
        ctx.ellipse(chest.x + 3, chest.y + 19, 30, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        if (isRare && !chest.opened) {
          ctx.strokeStyle = palette.upgradeGold;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(chest.x, chest.y + 8, 36, 22, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.drawImage(chestEntry.image, chest.x - 34, chest.y - 27, 68, 54);

        if (near && !chest.opened) {
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = '#11141b';
          ctx.strokeText('[E]', chest.x, chest.y - 31);
          ctx.fillStyle = isRare ? '#ffe585' : '#ffcf6e';
          ctx.fillText('[E]', chest.x, chest.y - 31);
        }
        ctx.restore();
      } else {
        drawChestFallback(ctx, chest, palette, near, isRare, this.stopMotionFrame);
      }
    }

    // Brèches + priorisation claire & panneau ! rouge AU-DESSUS (-68 px)
    const sectorBreaches = game.breachSystem.getSectorBreaches(sector.id);
    const openBreachCount = game.breachSystem.getOpenSectorBreachCount(sector.id);
    const primaryBreachId = game.breachSystem.getPrimaryOpenBreachId(sector.id);
    const warningOffsetY = this.config.breaches.reinforcement.warningOffsetY ?? -68;
    const showPriorityMarker = this.config.breaches.showPriorityMarker ?? true;

    for (const breach of sectorBreaches) {
      const assetId = breach.repaired ? 'breach_sealed' : 'breach_open';
      const size = breach.repaired ? 86 : 114;
      const drewSprite = this._tryDrawSprite(assetId, breach.x, breach.y, size, size, this.stopMotionFrame);
      // Même si le PNG argile dessine le cratère/plaque, les cercles d'interaction, barres d'étapes et le panneau ! à -68 px restent affichés
      drawBreachFallback(ctx, breach, palette, this.stopMotionFrame, {
        isPrimary: breach.id === primaryBreachId,
        hasMultipleOpen: openBreachCount > 1,
        warningOffsetY,
        showPriorityMarker,
        skipBaseBody: drewSprite,
      });
    }

    // Trappes cachées liées aux quêtes PNJ (discrètes avant obtention de la pièce, lumineuses une fois déverrouillées)
    this._drawHiddenHatches(ctx, game, sector.id, palette);

    // PNJ donneurs de quêtes (UNIT-8, GLORP, BEEP-O2)
    this._drawNpcs(ctx, game, sector.id, palette);

    // Pickups (fioles, armes à distance en argile PNG, améliorations)
    const hasRanged = game.player.rangedWeapon !== null;
    for (const pickup of game.pickups) {
      if (pickup.sectorId !== sector.id) continue;
      const near = distanceBetween(game.player, pickup) <= this.config.weapons.swapInteractRange;

      if (pickup.isRangedWeapon()) {
        const gunEntry = this._getReadyEntry(`weapon_${pickup.weaponDef?.id}`);
        if (gunEntry) {
          const bob = (this.stopMotionFrame % 2 === 0) ? -1.5 : 1.5;
          const tierKey = pickup.weaponDef?.tier ?? 'classic';
          const trimColor = this.config.weapons.tiers?.[tierKey]?.trimColor ?? pickup.weaponDef?.color ?? palette.oxygenBlue;
          const gunCol = pickup.weaponDef?.color ?? palette.oxygenBlue;
          ctx.save();
          ctx.translate(pickup.x, pickup.y + bob);
          // Ombre + halo de socle discret (acier classique vs or rare)
          ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
          ctx.beginPath();
          ctx.ellipse(2, 16 - bob, 23, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(20, 26, 36, 0.72)';
          ctx.strokeStyle = trimColor;
          ctx.lineWidth = tierKey === 'rare' ? 2.8 : 2.0;
          ctx.beginPath();
          ctx.roundRect(-25, -14, 50, 28, 8);
          ctx.fill();
          ctx.stroke();

          ctx.drawImage(gunEntry.image, -23, -12, 46, 24);

          // Mini barre de munitions
          const maxAmmo = pickup.weaponDef?.maxAmmo ?? 1;
          const ratio = Math.max(0, Math.min(1, pickup.ammo / maxAmmo));
          ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
          ctx.fillRect(-16, 17, 32, 4.5);
          ctx.fillStyle = gunCol;
          ctx.fillRect(-15, 18, 30 * ratio, 2.5);

          if (near && hasRanged) {
            ctx.font = 'bold 11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#11141b';
            ctx.strokeText('[E] ÉCHANGER', 0, -20);
            ctx.fillStyle = palette.upgradeGold;
            ctx.fillText('[E] ÉCHANGER', 0, -20);
          }
          ctx.restore();
          continue;
        }
      }

      const assetId = pickup.isVial()
        ? 'pickup_vial'
        : (pickup.isRangedWeapon() ? 'pickup_ranged' : 'pickup_upgrade');
      const pickEntry = this._getReadyEntry(assetId);
      if (pickEntry) {
        const bob = (this.stopMotionFrame % 2 === 0) ? -1.5 : 1.5;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(pickup.x + 2, pickup.y + 14, 13, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(pickEntry.image, pickup.x - 21, pickup.y - 21 + bob, 42, 42);
        ctx.restore();
      } else {
        drawPickupFallback(
          ctx,
          pickup,
          palette,
          this.stopMotionFrame,
          hasRanged,
          near,
          this.config.weapons.tiers,
        );
      }
    }

    // Ennemis & Boss (PNG argile animé en stop-motion + télégraphies/barres/hit-flash, ou fallback argile)
    for (const enemy of game.enemies) {
      if (enemy.sectorId !== sector.id || !enemy.alive) continue;
      if (!this._drawEnemyWithSprite(ctx, enemy, palette)) {
        drawEnemyFallback(ctx, enemy, palette, this.stopMotionFrame, enemy.isBoss, this.config.combat.telegraph);
      }
    }

    // Calcul du décalage d'arrivée cinématique après la BD d'embuscade
    let arrivalOffset = null;
    if (game.arrivalTransitionTimer > 0) {
      const pArr = 1 - game.arrivalTransitionTimer / Math.max(0.01, game.arrivalTransitionTotal);
      if (pArr < 0.25) {
        arrivalOffset = { x: -130, y: -55, rot: -0.55 };
      } else {
        const moveT = Math.min(1, (pArr - 0.25) / 0.55);
        const ease = 1 - Math.pow(1 - moveT, 3);
        const hop = Math.sin(moveT * Math.PI) * 34;
        arrivalOffset = {
          x: -130 * (1 - ease),
          y: -55 * (1 - ease) - hop,
          rot: -0.55 * (1 - ease),
        };
      }
    }

    // Fantômes de dash & Héros Variation B (3/4 argile animé + arme séparée, ou fallback procédural Variation B)
    game.particles.drawDashGhosts(ctx, palette);
    if (!this._drawHeroWithSprite(ctx, game.player, palette, arrivalOffset)) {
      drawPlayerFallback(ctx, game.player, palette, this.stopMotionFrame);
    }

    for (const proj of game.projectiles) {
      proj.draw(ctx, palette);
    }
    game.particles.draw(ctx);

    // Lecture tactique pendant le court freeze d'entrée (~1 s)
    if (game.roomEntryFreezeTimer > 0 && state === GAME_STATES.PLAYING) {
      drawEntryFreezeReadout(ctx, game, palette);
    }

    if (game.debug.shouldDrawOverlay()) {
      game.debug.drawWorldOverlay(ctx, game);
    }

    if (state === GAME_STATES.PLAYING) {
      this._drawAimReticle(ctx, game.input.mouse.worldX, game.input.mouse.worldY, palette);
    }

    ctx.restore();

    const roomO2 = game.breachSystem.getRoomOxygen(sector.id);
    if (roomO2 <= this.config.oxygen.warningThreshold) {
      this._drawLowOxygenVignette(ctx, width, height, roomO2, palette);
    }

    // Voile de transition cinématique fin de BD -> arrivée dans la salle de départ (gyrophares rouges + fondu)
    if (game.arrivalTransitionTimer > 0) {
      const pArr = 1 - game.arrivalTransitionTimer / Math.max(0.01, game.arrivalTransitionTotal);
      ctx.save();
      if (pArr < 0.45) {
        const blackout = 1 - (pArr / 0.45);
        ctx.fillStyle = `rgba(6, 10, 18, ${blackout * 0.96})`;
        ctx.fillRect(0, 0, width, height);
      }
      // Gyrophare d'alerte rouge qui s'estompe à mesure que le héros se relève
      const alarmAlpha = Math.max(0, (1 - pArr) * 0.34 * (0.5 + 0.5 * Math.sin(pArr * 22)));
      ctx.fillStyle = `rgba(220, 48, 42, ${alarmAlpha})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    game.hud.draw(ctx, game);
    this._drawNpcDialogueCard(ctx, game, width, height, palette);

    if (game.debug.shouldDrawOverlay()) {
      game.debug.drawScreenTelemetry(ctx, game);
    }

    if (state === GAME_STATES.PAUSE) {
      game.screens.drawPause(ctx, game);
    } else if (state === GAME_STATES.WIN) {
      game.screens.drawWin(ctx, game);
    } else if (state === GAME_STATES.GAMEOVER) {
      game.screens.drawGameOver(ctx, game);
    }
  }

  _drawLowOxygenVignette(ctx, w, h, roomO2, palette) {
    const warn = this.config.oxygen.warningThreshold;
    const severity = Math.max(0, Math.min(1, 1 - roomO2 / warn));
    const pulse = (this.stopMotionFrame % 2 === 0) ? 1.0 : 0.72;
    ctx.save();
    ctx.strokeStyle = roomO2 <= this.config.oxygen.criticalThreshold
      ? palette.alertCritical
      : palette.alertBreach;
    ctx.globalAlpha = (0.18 + severity * 0.36) * pulse;
    ctx.lineWidth = 18 + severity * 14;
    ctx.strokeRect(0, 0, w, h);
    ctx.restore();
  }

  _drawAimReticle(ctx, x, y, palette) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = palette.alienGreenLight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.lineTo(-6, 0);
    ctx.moveTo(6, 0);
    ctx.lineTo(15, 0);
    ctx.moveTo(0, -15);
    ctx.lineTo(0, -6);
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 15);
    ctx.stroke();
    ctx.restore();
  }

  _drawHiddenHatches(ctx, game, sectorId, palette) {
    const hatches = game.npcQuestSystem?.getSectorHatches(sectorId) ?? [];
    if (hatches.length === 0) return;

    const range = this.config.npcs?.hatchInteractRange ?? 76;
    const pulse = (this.stopMotionFrame % 4 < 2) ? 1.0 : 0.72;

    for (const hatch of hatches) {
      const near = distanceBetween(game.player, hatch) <= range;
      const spriteId = hatch.opened ? 'hatch_open' : 'hatch_closed';
      const entry = this._getReadyEntry(spriteId);

      ctx.save();
      // Halo doré/émeraude quand le joueur a la pièce et que la trappe peut s'ouvrir !
      if (hatch.unlocked && !hatch.opened) {
        ctx.fillStyle = `rgba(245, 200, 74, ${0.24 * pulse})`;
        ctx.beginPath();
        ctx.ellipse(hatch.x, hatch.y + 4, 42, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = palette.upgradeGold;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(hatch.x, hatch.y + 4, 36, 26, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (hatch.opened) {
        ctx.fillStyle = 'rgba(133, 214, 96, 0.14)';
        ctx.beginPath();
        ctx.ellipse(hatch.x, hatch.y + 4, 38, 26, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (entry) {
        const size = hatch.opened ? 74 : 62;
        if (!hatch.unlocked && !hatch.opened) {
          // Légèrement fondue dans le sol tant qu'elle est cachée/verrouillée
          ctx.globalAlpha = near ? 0.92 : 0.72;
        }
        ctx.drawImage(entry.image, hatch.x - size * 0.5, hatch.y - size * 0.5, size, size);
        ctx.globalAlpha = 1;
      } else {
        // Fallback argile propre si PNG non chargé
        ctx.fillStyle = hatch.opened ? '#1c241e' : '#353e4e';
        ctx.strokeStyle = hatch.unlocked ? palette.upgradeGold : '#1b202b';
        ctx.lineWidth = 2.5;
        traceClaySlab(ctx, hatch.x - 24, hatch.y - 24, 48, 48, 8, 71, 0.6);
        ctx.fill();
        ctx.stroke();
        if (!hatch.opened) {
          ctx.fillStyle = hatch.unlocked ? palette.upgradeGold : '#8d9bb0';
          ctx.beginPath();
          ctx.arc(hatch.x, hatch.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!hatch.opened && (near || hatch.unlocked)) {
        const label = hatch.unlocked ? '[E] OUVRIR TRAPPE' : 'TRAPPE CACHÉE (PIÈCE)';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#11141b';
        ctx.strokeText(label, hatch.x, hatch.y - 36);
        ctx.fillStyle = hatch.unlocked ? '#ffe88c' : '#c6d1e0';
        ctx.fillText(label, hatch.x, hatch.y - 36);
      }
      ctx.restore();
    }
  }

  _drawNpcs(ctx, game, sectorId, palette) {
    const npcs = game.npcQuestSystem?.getSectorNpcs(sectorId) ?? [];
    if (npcs.length === 0) return;

    const range = this.config.npcs?.interactRange ?? 86;
    const frame = this.stopMotionFrame;

    for (const npc of npcs) {
      const near = distanceBetween(game.player, npc) <= range;
      const prog = game.npcQuestSystem.getQuestProgress(npc);
      const isReady = (npc.state === 'available' || npc.state === 'active') && prog.ready;
      const entry = this._getReadyEntry(npc.assetId);

      // Le PNJ regarde gentiment vers le joueur
      const faceLeft = game.player.x < npc.x - 10;
      const cheerHop = npc.cheerTimer > 0 ? Math.abs(Math.sin(npc.cheerTimer * 16)) * 6 : 0;
      const idleBob = Math.sin(this.stopMotionTime * 3.2 + npc.x * 0.02) * 1.4;

      ctx.save();
      ctx.translate(npc.x, npc.y);

      // Halo amical discret au sol quand le joueur approche
      if (near) {
        ctx.strokeStyle = npc.accentColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 18, 28, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Ombre de studio au sol
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(2, 22, 20, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, -idleBob - cheerHop);
      if (faceLeft) ctx.scale(-1, 1);

      if (entry) {
        const size = 76;
        ctx.drawImage(entry.image, -size * 0.5, -size * 0.58, size, size);
      } else {
        // Fallback argile propre
        ctx.fillStyle = npc.accentColor;
        ctx.strokeStyle = '#12161e';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, -4, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Pastille de quête au-dessus du PNJ : ? (dispo), … (en cours), ! (prêt -> pièce), ✓ (terminé)
      let badgeSymbol = '?';
      let badgeColor = palette.upgradeGold;
      if (npc.state === 'completed') {
        badgeSymbol = '✓';
        badgeColor = palette.alienGreenLight;
      } else if (npc.state === 'piece_given') {
        badgeSymbol = '★';
        badgeColor = palette.upgradeGold;
      } else if (isReady) {
        badgeSymbol = '!';
        badgeColor = palette.upgradeGold;
      } else if (npc.state === 'active') {
        badgeSymbol = '…';
        badgeColor = npc.accentColor;
      }

      const badgeY = -46 + ((isReady && frame % 2 === 0) ? -3 : 0);
      ctx.fillStyle = '#161b26';
      ctx.strokeStyle = badgeColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, badgeY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = badgeColor;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(badgeSymbol, 0, badgeY + 5);

      if (near) {
        const prompt = isReady
          ? `[E] PARLER À ${npc.name} (PIÈCE !)`
          : `[E] PARLER À ${npc.name}`;
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#11141b';
        ctx.strokeText(prompt, 0, -64);
        ctx.fillStyle = isReady ? '#ffe88c' : '#eef4ff';
        ctx.fillText(prompt, 0, -64);
      }

      ctx.restore();
    }
  }

  _drawNpcDialogueCard(ctx, game, width, height, palette) {
    const npc = game.npcQuestSystem?.getActiveDialogueNpc?.();
    if (!npc) return;

    const prog = game.npcQuestSystem.getQuestProgress(npc);
    const text = game.npcQuestSystem.getDialogueText(npc);
    const cardW = 520;
    const cardH = 92;
    const cx = Math.round((width - cardW) * 0.5);
    const cy = height - cardH - 18;

    ctx.save();
    // Ombre + plaque d'argile mate de dialogue
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    traceClaySlab(ctx, cx + 4, cy + 5, cardW, cardH, 12, 91, 0.8);
    ctx.fill();

    ctx.fillStyle = 'rgba(24, 30, 42, 0.96)';
    ctx.strokeStyle = npc.accentColor;
    ctx.lineWidth = 2.8;
    traceClaySlab(ctx, cx, cy, cardW, cardH, 12, 91, 0.8);
    ctx.fill();
    ctx.stroke();

    // Portrait miniature argile du PNJ
    const entry = this._getReadyEntry(npc.assetId);
    ctx.fillStyle = '#131822';
    ctx.strokeStyle = '#4d5970';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(cx + 12, cy + 12, 68, 68, 10);
    ctx.fill();
    ctx.stroke();
    if (entry) {
      ctx.drawImage(entry.image, cx + 14, cy + 14, 64, 64);
    }

    // Nom + rôle + badge progression
    ctx.textAlign = 'left';
    ctx.fillStyle = npc.accentColor;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${npc.name} — ${npc.role}`, cx + 92, cy + 28);

    const statusBadge = npc.state === 'completed'
      ? 'TERMINÉ ✓'
      : (npc.state === 'piece_given'
        ? `${npc.pieceLabel.toUpperCase()} REÇUE`
        : `${prog.current}/${prog.target}`);
    ctx.textAlign = 'right';
    ctx.fillStyle = (npc.state === 'piece_given' || prog.ready) ? palette.upgradeGold : palette.hudMuted;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(statusBadge, cx + cardW - 16, cy + 28);

    // Texte de dialogue proprement découpé sur 2 lignes max
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.hudText;
    ctx.font = '13px system-ui, sans-serif';
    const words = text.split(' ');
    let line1 = '';
    let line2 = '';
    const maxLineW = cardW - 110;
    for (const w of words) {
      const test = line1 ? `${line1} ${w}` : w;
      if (ctx.measureText(test).width <= maxLineW && !line2) {
        line1 = test;
      } else {
        line2 = line2 ? `${line2} ${w}` : w;
      }
    }
    ctx.fillText(line1, cx + 92, cy + 51);
    if (line2) ctx.fillText(line2, cx + 92, cy + 69);

    // Indice discret [E]
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.hudMuted;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('[E] Fermer / Continuer', cx + cardW - 16, cy + cardH - 10);

    ctx.restore();
  }
}
