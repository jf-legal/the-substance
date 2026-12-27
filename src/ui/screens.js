// src/ui/screens.js — Page d'accueil pâte à modeler (nuit bleue & vert lumineux) + écrans pause | win | gameover

import { GAME_STATES } from '../config.js';
import { pointInRect } from '../core/collision.js';
import { drawHeroVariationB } from '../render/heroClayRenderer.js';
import { drawClayAlienVial } from '../render/itemsClayRenderer.js';
import { drawClayRivet, traceClaySlab } from '../render/clayPrimitives.js';

export class Screens {
  constructor(config) {
    this.config = config;
    const w = config.canvas.width;
    const h = config.canvas.height;
    // Boutons centrés dans le cadre central du menu (entre le héros à gauche et la brèche verte à droite)
    this.menuPrimaryButton = { x: w * 0.5 - 165, y: 422, w: 330, h: 60 };
    this.menuSecondaryButton = { x: w * 0.5 - 145, y: 496, w: 290, h: 44 };

    // Boutons pour pause / win / gameover
    this.primaryButton = { x: w * 0.5 - 150, y: h * 0.66, w: 300, h: 56 };
    this.secondaryButton = { x: w * 0.5 - 150, y: h * 0.77, w: 300, h: 48 };
  }

  handleInput(game) {
    const state = game.stateMachine.current;
    const mouse = game.input.mouse;
    const confirmPressed = game.input.wasActionPressed('confirm');

    if (state === GAME_STATES.MENU) {
      const clickedPrimary = mouse.leftJustPressed && pointInRect(mouse.screenX, mouse.screenY, this.menuPrimaryButton);
      const clickedSecondary = mouse.leftJustPressed && pointInRect(mouse.screenX, mouse.screenY, this.menuSecondaryButton);

      if (clickedPrimary || confirmPressed) {
        if (!game.hasSeenIntro) {
          game.startIntroComic();
        } else {
          game.startNewRun();
        }
      } else if (clickedSecondary) {
        if (!game.hasSeenIntro) {
          game.hasSeenIntro = true;
          game.startNewRun();
        } else {
          game.startIntroComic();
        }
      }
      return;
    }

    const clickedPrimary = mouse.leftJustPressed && pointInRect(mouse.screenX, mouse.screenY, this.primaryButton);
    const clickedSecondary = mouse.leftJustPressed && pointInRect(mouse.screenX, mouse.screenY, this.secondaryButton);

    if (state === GAME_STATES.PAUSE) {
      if (clickedPrimary || confirmPressed || game.input.wasActionPressed('pause')) {
        game.stateMachine.setState(GAME_STATES.PLAYING);
      } else if (clickedSecondary) {
        game.stateMachine.setState(GAME_STATES.MENU);
      }
      return;
    }

    if (state === GAME_STATES.WIN || state === GAME_STATES.GAMEOVER) {
      if (clickedPrimary || confirmPressed) {
        game.startNewRun();
      } else if (clickedSecondary) {
        game.stateMachine.setState(GAME_STATES.MENU);
      }
    }
  }

  drawMenu(ctx, game) {
    const { width: w, height: h } = this.config.canvas;
    const p = this.config.palette;
    const t = game.renderer?.stopMotionTime ?? 0;
    const frame = game.renderer?.stopMotionFrame ?? 0;

    ctx.save();

    // 1. Fond illustré pâte à modeler (nuit spatiale bleue + héros Variation B + brèche verte lumineuse)
    const bgEntry = game.assetLoader?.get('ui_menu_bg');
    if (bgEntry && bgEntry.ready && bgEntry.image) {
      ctx.drawImage(bgEntry.image, 0, 0, w, h);

      // Lueur verte organique pulsant doucement depuis la brèche à droite
      if (typeof ctx.createRadialGradient === 'function') {
        const glowPulse = 0.85 + 0.18 * Math.sin(t * 2.8);
        const greenGlow = ctx.createRadialGradient(w * 0.84, h * 0.72, 18, w * 0.84, h * 0.72, 310 * glowPulse);
        greenGlow.addColorStop(0, 'rgba(164, 255, 114, 0.24)');
        greenGlow.addColorStop(0.5, 'rgba(72, 224, 92, 0.10)');
        greenGlow.addColorStop(1, 'rgba(20, 120, 50, 0)');
        ctx.fillStyle = greenGlow;
        ctx.fillRect(0, 0, w, h);

        // Léger assombrissement central haut pour sublimer la lisibilité du titre
        const topShade = ctx.createRadialGradient(w * 0.5, h * 0.26, 40, w * 0.5, h * 0.28, 420);
        topShade.addColorStop(0, 'rgba(6, 13, 28, 0.54)');
        topShade.addColorStop(1, 'rgba(6, 13, 28, 0)');
        ctx.fillStyle = topShade;
        ctx.fillRect(0, 0, w, h);
      }
    } else {
      // Fallback nocturne argile bleu profond + héros & fiole si PNG absent
      if (typeof ctx.createLinearGradient === 'function') {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#091429');
        grad.addColorStop(1, '#122138');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = '#0c1830';
      }
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(104, 232, 98, 0.14)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.30, 350, 120, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(w * 0.16, h * 0.55);
      ctx.scale(1.65, 1.65);
      drawHeroVariationB(ctx, {
        x: 0, y: 0, spriteSize: { w: 64, h: 64 }, aimAngle: 0.32, isMoving: false,
        wrenchSwingTimer: 0, wrenchLevel: 2, rangedWeapon: null, emShieldLevel: 1,
        hitFlashTimer: 0, dashDir: { x: 1, y: 0 },
        isDashing: () => false, hasIFrames: () => false,
        getWrenchStats: () => ({ range: 80, arcRadians: Math.PI * 0.78 }),
      }, p, frame);
      ctx.restore();
      drawClayAlienVial(ctx, w * 0.84, h * 0.55, p, frame, 2.3);
    }

    // 2. Spores vertes lumineuses flottantes (ambiance stop-motion vivante)
    for (let i = 0; i < 16; i++) {
      const sx = ((i * 197 + t * (14 + (i % 4) * 6)) % w);
      const sy = h - ((i * 93 + t * (20 + (i % 3) * 9)) % (h * 0.85));
      const a = 0.25 + 0.55 * Math.abs(Math.sin(t * 2.2 + i));
      ctx.fillStyle = i % 3 === 0 ? `rgba(186, 255, 122, ${a})` : `rgba(126, 212, 255, ${a * 0.65})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 4 === 0) ? 3.2 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Logo titre sculpté "THE SUBSTANCE" dans le hublot étoilé
    ctx.textAlign = 'center';
    const titleY = 204;

    // Lueur verte douce derrière le titre
    ctx.fillStyle = 'rgba(130, 245, 108, 0.16)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, titleY - 18, 310, 56, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '900 72px system-ui, sans-serif';
    // Ombre épaisse 3D argile
    ctx.fillStyle = 'rgba(6, 12, 22, 0.88)';
    ctx.fillText('THE SUBSTANCE', w * 0.5 + 4, titleY + 6);

    ctx.lineWidth = 10;
    ctx.strokeStyle = '#0c1812';
    ctx.strokeText('THE SUBSTANCE', w * 0.5, titleY);

    // Corps vert lumineux dégradé argile
    if (typeof ctx.createLinearGradient === 'function') {
      const titleGrad = ctx.createLinearGradient(0, titleY - 58, 0, titleY + 8);
      titleGrad.addColorStop(0, '#d6ff9e');
      titleGrad.addColorStop(0.55, '#7df062');
      titleGrad.addColorStop(1, '#379c43');
      ctx.fillStyle = titleGrad;
    } else {
      ctx.fillStyle = '#8ef56e';
    }
    ctx.fillText('THE SUBSTANCE', w * 0.5, titleY);

    // Petites gouttes de substance verte sous le titre
    const dripPhase = Math.sin(t * 2.4) * 3;
    for (const [dx, len] of [[-178, 12], [-42, 16], [108, 11], [218, 15]]) {
      ctx.fillStyle = '#7ef263';
      ctx.strokeStyle = '#0d1c12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + dx, titleY + 12 + len * 0.5 + dripPhase * 0.4, 4.2, len * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Badge sculpté "ANNÉE 2777 — MISSION ANTIDOTE"
    const badgeW = 340;
    const badgeX = w * 0.5 - badgeW * 0.5;
    const badgeY = 236;
    ctx.fillStyle = 'rgba(9, 17, 33, 0.86)';
    ctx.strokeStyle = '#5e88b8';
    ctx.lineWidth = 2;
    traceClaySlab(ctx, badgeX, badgeY, badgeW, 32, 10, 13, 0.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cde4ff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('ANNÉE 2777  •  MISSION ANTIDOTE', w * 0.5, badgeY + 21);

    // Accroche courte au-dessus des boutons
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#070e1c';
    const tagline = 'Sauvez la Terre : colmatez les brèches, récoltez la Substance, rentrez vivant.';
    ctx.strokeText(tagline, w * 0.5, 392);
    ctx.fillStyle = '#e5f1ff';
    ctx.fillText(tagline, w * 0.5, 392);

    // 4. Boutons argile moulés (Histoire BD + Accès direct / Revoir la BD)
    const primaryLabel = game.hasSeenIntro ? 'LANCER UNE PARTIE [ENTRÉE]' : 'DÉMARRER L’HISTOIRE [ENTRÉE]';
    const secondaryLabel = game.hasSeenIntro ? 'REVOIR LA BD D’INTRO' : 'JOUER DIRECT (PASSER LA BD)';
    this._drawButton(ctx, this.menuPrimaryButton, primaryLabel, '#3f9944', game.input.mouse, p, '#b4ff86', game);
    this._drawButton(ctx, this.menuSecondaryButton, secondaryLabel, '#20314a', game.input.mouse, p, '#7ab4e0', game);

    // 5. Bandeau commandes compact en bas dans une plaque sombre discrète
    const ctrlW = 870;
    const ctrlX = w * 0.5 - ctrlW * 0.5;
    const ctrlY = h - 52;
    ctx.fillStyle = 'rgba(8, 15, 28, 0.80)';
    ctx.strokeStyle = 'rgba(110, 148, 196, 0.45)';
    ctx.lineWidth = 1.6;
    traceClaySlab(ctx, ctrlX, ctrlY, ctrlW, 34, 10, 55, 0.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b9d0eb';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(
      'ZQSD : Bouger   •   Clic G : Tirer / Clé   •   Clic D : Clé CaC   •   Espace/Shift : Dash   •   E : Réparer / Interagir   •   Échap : Pause',
      w * 0.5,
      ctrlY + 22,
    );

    if (game.debug.shouldDrawOverlay()) {
      ctx.fillStyle = p.lockAmber;
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(
        'Debug 0–9 : [1]Overlay [2]Soin [3]+Fioles [4]Brèches [5]TP [6]Commandes [7]God [8]Win [9]Lose [0]Ouvrir salle',
        w * 0.5,
        ctrlY - 12,
      );
    }

    ctx.restore();
  }

  drawPause(ctx, game) {
    const { width: w, height: h } = this.config.canvas;
    const p = this.config.palette;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 13, 25, 0.78)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = p.hudText;
    ctx.font = '900 50px system-ui, sans-serif';
    ctx.fillText('PAUSE', w * 0.5, h * 0.36);

    ctx.fillStyle = p.hudMuted;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Échap, P ou Entrée pour reprendre la mission.', w * 0.5, h * 0.45);

    this._drawButton(ctx, this.primaryButton, 'REPRENDRE', '#2e6a8c', game.input.mouse, p, '#8ad4f5', game);
    this._drawButton(ctx, this.secondaryButton, 'RETOUR AU MENU', '#263245', game.input.mouse, p, '#7c8ea8', game);
    ctx.restore();
  }

  drawWin(ctx, game) {
    const { width: w, height: h } = this.config.canvas;
    const p = this.config.palette;
    const pct = Math.min(100, Math.round(game.extractionSystem.getSecuredRatio() * 100));
    const isRecord = game.extractionSystem.isFullRecordReached();

    ctx.save();
    ctx.fillStyle = 'rgba(9, 22, 18, 0.88)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = isRecord ? p.upgradeGold : p.alienGreenGlow;
    ctx.font = '900 50px system-ui, sans-serif';
    ctx.fillText(isRecord ? 'RECORD 100 % — RETOUR TERRE' : 'VAISSEAU CONFINÉ — RETOUR TERRE', w * 0.5, h * 0.34);

    ctx.fillStyle = p.hudText;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(
      game.stateMachine.reason || `Antidote sécurisé à ${pct} % : cap sur la Terre !`,
      w * 0.5,
      h * 0.44,
    );

    ctx.fillStyle = p.hudMuted;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(
      `Seed : ${game.runSeed}   •   Antidote sécurisé : ${pct} %   •   Salles explorées : ${game.shipMap.visitedSectors.size}/${game.shipMap.sectorOrder.length}`,
      w * 0.5,
      h * 0.52,
    );

    this._drawButton(ctx, this.primaryButton, 'REJOUER [ENTRÉE]', '#3f9944', game.input.mouse, p, '#b4ff86', game);
    this._drawButton(ctx, this.secondaryButton, 'MENU PRINCIPAL', '#263245', game.input.mouse, p, '#7c8ea8', game);
    ctx.restore();
  }

  drawGameOver(ctx, game) {
    const { width: w, height: h } = this.config.canvas;
    const p = this.config.palette;

    ctx.save();
    ctx.fillStyle = 'rgba(24, 11, 16, 0.90)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = p.alertCritical;
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText('MISSION ÉCHOUÉE', w * 0.5, h * 0.34);

    ctx.fillStyle = p.hudText;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(
      game.stateMachine.reason || 'Vous avez été submergé à bord du vaisseau.',
      w * 0.5,
      h * 0.44,
    );

    ctx.fillStyle = p.hudMuted;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(
      `Seed : ${game.runSeed}   •   Salles explorées : ${game.shipMap.visitedSectors.size}/${game.shipMap.sectorOrder.length}`,
      w * 0.5,
      h * 0.52,
    );

    this._drawButton(ctx, this.primaryButton, 'RÉESSAYER [ENTRÉE]', '#b54c28', game.input.mouse, p, '#ffb38a', game);
    this._drawButton(ctx, this.secondaryButton, 'MENU PRINCIPAL', '#263245', game.input.mouse, p, '#7c8ea8', game);
    ctx.restore();
  }

  _drawButton(ctx, rect, label, fillColor, mouse, palette, accentColor = '#919eb3', game = null) {
    const hovered = pointInRect(mouse.screenX, mouse.screenY, rect);
    ctx.save();

    // Ombre portée épaisse de studio
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    traceClaySlab(ctx, rect.x + 4, rect.y + 5, rect.w, rect.h, 12, 71, 0.8);
    ctx.fill();

    // Corps argile moulé
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = hovered ? '#ffffff' : accentColor;
    ctx.lineWidth = hovered ? 3.4 : 2.4;
    traceClaySlab(ctx, rect.x, rect.y, rect.w, rect.h, 12, 71, 0.8);
    ctx.fill();
    ctx.stroke();

    // Reflet mat haut-gauche
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rect.x + 14, rect.y + 4);
    ctx.lineTo(rect.x + rect.w - 14, rect.y + 4);
    ctx.stroke();

    // 4 petits rivets argile
    drawClayRivet(ctx, rect.x + 10, rect.y + 10, 2.0, accentColor);
    drawClayRivet(ctx, rect.x + rect.w - 10, rect.y + 10, 2.0, accentColor);
    drawClayRivet(ctx, rect.x + 10, rect.y + rect.h - 10, 2.0, accentColor);
    drawClayRivet(ctx, rect.x + rect.w - 10, rect.y + rect.h - 10, 2.0, accentColor);

    ctx.fillStyle = '#f6fbff';
    ctx.font = `bold ${rect.h >= 54 ? 17 : 14}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(8, 12, 20, 0.85)';
    ctx.strokeText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 6);
    ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 6);
    ctx.restore();
  }
}
