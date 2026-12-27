// src/world/extractionSystem.js — Boucle de fin en deux temps :
// 1) Dépôt progressif des fioles au Labo caché (en plusieurs fois, sans attendre 70 %)
// 2) Déblocage de la Salle des commandes dès 70 % sécurisés -> Confinement & retour sur Terre (jusqu'à 100 % pour le record)

import { GAME_STATES } from '../config.js';
import { distanceBetween, pointInRect } from '../core/collision.js';

export class ExtractionSystem {
  constructor(config, breachSystem, player) {
    this.config = config;
    this.breachSystem = breachSystem;
    this.player = player;

    // Fioles sécurisées au Labo (séparées des fioles portées par le joueur)
    this.depositedVials = 0;
    this.holdProgress = 0;
    this._thresholdNotified = false;
  }

  getQuota() {
    return this.config.antidote.quotaVials;
  }

  getThresholdVials() {
    return Math.ceil(this.getQuota() * this.config.antidote.extractionThresholdRatio);
  }

  // Ratio sécurisé au Labo (0..1)
  getSecuredRatio() {
    return Math.min(1, this.depositedVials / this.getQuota());
  }

  // Ratio total potentiel (sécurisé + porté actuellement, 0..1)
  getTotalRatio() {
    return Math.min(1, (this.depositedVials + this.player.vials) / this.getQuota());
  }

  isThresholdReached() {
    return this.getSecuredRatio() >= this.config.antidote.extractionThresholdRatio - 1e-6;
  }

  isFullRecordReached() {
    return this.depositedVials >= this.getQuota();
  }

  // La Salle des commandes s'ouvre dès 70 % sécurisés au Labo
  isCommandRoomUnlocked() {
    const ext = this.config.extraction;
    const thresholdOk = !ext.requireAntidoteThreshold || this.isThresholdReached();
    const breachesOk = !ext.requireAllCriticalBreaches || this.breachSystem.areAllCriticalRepaired();
    return thresholdOk && breachesOk;
  }

  isReady() {
    return this.isCommandRoomUnlocked();
  }

  getHoldRatio() {
    return Math.min(1, this.holdProgress / this.config.extraction.holdDurationSeconds);
  }

  // Dépôt possible à tout moment au Labo (même avec 1 seule fiole, sans attendre 70 %)
  depositAtLab(game) {
    if (this.player.vials <= 0) {
      game.showToast('Aucune fiole sur vous à déposer.');
      return false;
    }

    const added = this.player.vials;
    this.depositedVials += added;
    this.player.vials = 0;

    const pct = Math.min(100, Math.round(this.getSecuredRatio() * 100));
    game.audio.playEffect('pickup_vial');
    const consolePos = game.shipMap.currentSector.labDepositConsole ?? this.player;
    game.particles.spawnBurst(consolePos.x, consolePos.y, this.config.palette.alienGreenLight, 14);
    game.spawnFloatingText(consolePos.x, consolePos.y - 44, `SÉCURISÉ (${pct}%)`, this.config.palette.alienGreenGlow);
    this.player.triggerInteractAnim?.(consolePos.x, consolePos.y, 'lab');

    if (this.isThresholdReached() && !this._thresholdNotified) {
      this._thresholdNotified = true;
      game.audio.playEffect('room_unlocked');
      game.showToast('70 % sécurisés ! Salle des commandes déverrouillée (ou visez 100 %).');
    } else if (this.isFullRecordReached()) {
      game.showToast('100 % d’antidote pur sécurisés ! Rendez-vous en Salle des commandes.');
    } else {
      game.showToast(`Fioles déposées au Labo (${pct} % sécurisés).`);
    }
    return true;
  }

  tryInteractLabConsole(game) {
    const sector = game.shipMap.currentSector;
    if (!sector.labDepositConsole) return false;
    const dist = distanceBetween(this.player, sector.labDepositConsole);
    if (dist <= this.config.antidote.labDepositRange) {
      this.depositAtLab(game);
      return true;
    }
    return false;
  }

  update(dt, game) {
    const sector = game.shipMap.currentSector;
    this.player.confinementActive = false;
    this.player.confinementTarget = null;

    if (!sector.commandConsole || !this.isCommandRoomUnlocked()) {
      this.holdProgress = Math.max(0, this.holdProgress - dt * 2);
      return;
    }

    // Impossible de lancer le confinement tant qu'il reste des monstres actifs dans la Salle des commandes
    if (game.shipMap.isRoomCombatLocked(game, sector.id)) {
      this.holdProgress = Math.max(0, this.holdProgress - dt * 2);
      return;
    }

    const z = sector.commandConsole;
    const zoneRect = {
      x: z.x - z.w * 0.5,
      y: z.y - z.h * 0.5,
      w: z.w,
      h: z.h,
    };

    if (pointInRect(this.player.x, this.player.y, zoneRect)) {
      this.player.confinementActive = true;
      this.player.confinementTarget = { x: z.x, y: z.y };
      const prevStep = Math.floor(this.holdProgress * 1.3);
      this.holdProgress += dt;
      if (Math.floor(this.holdProgress * 1.3) !== prevStep) {
        game.audio.playEffect('confinement_tick', {
          x: z.x,
          y: z.y,
          playerX: this.player.x,
          playerY: this.player.y,
          ratio: this.getHoldRatio(),
        });
      }
      if (this.holdProgress >= this.config.extraction.holdDurationSeconds) {
        const pct = Math.min(100, Math.round(this.getSecuredRatio() * 100));
        const reason = this.isFullRecordReached()
          ? `RECORD 100 % ! Vaisseau confiné : antidote pur complet ramené sur Terre !`
          : `Vaisseau confiné (${pct} % d’antidote sécurisé) : retour sur Terre réussi !`;
        game.stateMachine.setState(GAME_STATES.WIN, reason);
      }
    } else {
      this.holdProgress = Math.max(0, this.holdProgress - dt * 1.5);
    }
  }
}
