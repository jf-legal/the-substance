// src/debug/debug.js — Raccourcis debug 0–9 inchangés (+ Minus bouclier EM) & overlay masqué par défaut hors debug

import { GAME_STATES } from '../config.js';
import { getReducedHitbox, getSpriteBounds } from '../core/collision.js';

export class DebugTools {
  constructor(config) {
    this.config = config;
    this.showOverlay = Boolean(config.debug.showHitboxes || config.debug.showTelemetry);
    this.godMode = Boolean(config.debug.godMode);
  }

  shouldDrawOverlay() {
    return this.config.debug.enabled && this.showOverlay;
  }

  update(game) {
    if (!this.config.debug.enabled) return;
    const input = game.input;

    if (input.wasDebugPressed('toggleOverlay')) {
      this.showOverlay = !this.showOverlay;
      game.showToast(`Debug overlay : ${this.showOverlay ? 'ON' : 'OFF'}`);
    }

    if (input.wasDebugPressed('healFull')) {
      game.player.healFull();
      game.breachSystem.restoreRoomOxygenFull(game.shipMap.currentSectorId);
      game.showToast('[DEBUG] Soin complet (8 cœurs + O2 100 %)');
    }

    if (input.wasDebugPressed('addVials')) {
      const n = this.config.debug.vialsPerShortcut;
      game.player.vials += n;
      game.showToast(`[DEBUG] +${n} fioles portées (déposez au Labo)`);
    }

    if (input.wasDebugPressed('repairAllBreaches')) {
      game.breachSystem.repairAll();
      game.breachSystem.restoreAllRoomsOxygen();
      game.showToast('[DEBUG] Toutes les brèches colmatées');
    }

    if (input.wasDebugPressed('teleportNextSector')) {
      const nextId = game.shipMap.getNextSectorId();
      game.shipMap.setSector(nextId, game.player, game.camera, null, game);
      game.projectiles.length = 0;
      game.showToast(`[DEBUG] TP -> ${game.shipMap.currentSector.label}`);
    }

    if (input.wasDebugPressed('teleportExtraction')) {
      game.shipMap.setSector(game.shipMap.commandSectorId, game.player, game.camera, null, game);
      game.projectiles.length = 0;
      game.showToast('[DEBUG] TP -> Salle des commandes');
    }

    if (input.wasDebugPressed('toggleGodMode')) {
      this.godMode = !this.godMode;
      game.showToast(`[DEBUG] God Mode : ${this.godMode ? 'ACTIF' : 'INACTIF'}`);
    }

    if (input.wasDebugPressed('forceWin')) {
      game.stateMachine.setState(GAME_STATES.WIN, '[DEBUG] Fin de run forcée (victoire).');
    }

    if (input.wasDebugPressed('forceGameOver')) {
      game.stateMachine.setState(GAME_STATES.GAMEOVER, '[DEBUG] Fin de run forcée (défaite).');
    }

    if (input.wasDebugPressed('forceUnlockRoom')) {
      game.shipMap.forceUnlockRoomCombat(game.shipMap.currentSectorId);
      game.audio.playEffect('room_unlocked');
      game.showToast('[DEBUG] Verrou combat forcé OUVERT');
    }

    if (input.wasDebugPressed('addArmorModule')) {
      const res = game.player.upgradeEmShield();
      const mult = (1 - res.currentPercent).toFixed(2);
      game.showToast(`[DEBUG] Bouclier EM niv.${res.level} (×${mult})`);
    }
  }

  drawWorldOverlay(ctx, game) {
    const drawPair = (entity) => {
      const sprite = getSpriteBounds(entity);
      const hit = getReducedHitbox(entity, this.config);

      ctx.strokeStyle = 'rgba(255, 224, 102, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(sprite.x, sprite.y, sprite.w, sprite.h);
      ctx.setLineDash([]);

      ctx.strokeStyle = '#3ef0d0';
      ctx.lineWidth = 2;
      ctx.strokeRect(hit.x, hit.y, hit.w, hit.h);
    };

    ctx.save();
    drawPair(game.player);

    const sectorId = game.shipMap.currentSectorId;
    for (const enemy of game.enemies) {
      if (enemy.sectorId === sectorId && enemy.alive) {
        drawPair(enemy);
        ctx.fillStyle = '#ffffff';
        ctx.font = '11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${enemy.aiState} (${enemy.stateTimer.toFixed(2)}s)`,
          enemy.x,
          enemy.y + enemy.spriteSize.h * 0.5 + 14,
        );
      }
    }

    for (const pickup of game.pickups) {
      if (pickup.sectorId === sectorId) drawPair(pickup);
    }
    for (const proj of game.projectiles) {
      drawPair(proj);
    }
    ctx.restore();
  }

  drawScreenTelemetry(ctx, game) {
    const p = game.player;
    const ext = game.extractionSystem;
    const sec = game.shipMap.currentSector;
    const sectorId = sec.id;
    const roomO2 = game.breachSystem.getRoomOxygen(sectorId);
    const roomOpen = game.breachSystem.getOpenSectorBreachCount(sectorId);

    const lines = [
      `Seed: ${game.runSeed} | FPS: ${Math.round(game.currentFps)} | Salles: ${game.shipMap.visitedSectors.size}/${game.shipMap.sectorOrder.length} | Salle: ${sectorId} [${sec.type}/${sec.themeId}, prof.${sec.depth}, br.${sec.branchId}]`,
      `O2 salle: ${roomO2.toFixed(1)}% (brèches salle: ${roomOpen}) | Cœurs: ${p.hearts.toFixed(2)}/${p.maxHearts} | Bouclier EM niv.${p.emShieldLevel} (×${(1 - p.getArmorReduction()).toFixed(2)})`,
      `Clé niv.${p.wrenchLevel} | Dist: ${p.rangedWeapon ? `${p.rangedWeapon.shortLabel}(${p.rangedWeapon.ammo})` : 'aucune'} | Labo: ${ext.depositedVials}/${ext.getQuota()} (${Math.round(ext.getSecuredRatio() * 100)}%, portées: ${p.vials})`,
      `Dash i-frames: ${p.dashIFrameTimer.toFixed(2)}s | Buffer: ${p.dashBufferTimer.toFixed(2)}s | God: ${this.godMode ? 'ON' : 'OFF'}`,
      'Debug: [1]Overlay [2]Soin [3]+Fioles [4]Brèches [5]TP Sect. [6]Commandes [7]God [8]Win [9]Lose [0]Ouvrir salle [-]Bouclier+1',
    ];

    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 20, 0.86)';
    ctx.fillRect(14, 120, 770, lines.length * 18 + 14);
    ctx.fillStyle = '#3ef0d0';
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    lines.forEach((line, i) => {
      ctx.fillText(line, 24, 138 + i * 18);
    });
    ctx.restore();
  }
}
