// src/world/breachSystem.js — Brèches évolutives (max 3 étapes), conservation d'étape validée,
// panneau d'attention rouge clignotant directement sur le trou de sortie du renfort, et oxygène localisé.

import { distanceBetween } from '../core/collision.js';

export class BreachSystem {
  constructor(config, sectors) {
    this.config = config;
    this.breaches = [];
    this.sectorOxygen = new Map();
    this.activeBreachId = null;

    const maxSteps = config.breaches.maxSteps ?? 3;

    for (const sector of Object.values(sectors)) {
      this.sectorOxygen.set(sector.id, config.oxygen.maxOxygen);

      for (const b of sector.breaches) {
        const rawSteps = b.steps ?? config.breaches.defaultSteps;
        const stepsTotal = Math.max(1, Math.min(maxSteps, rawSteps));

        this.breaches.push({
          id: b.id,
          sectorId: sector.id,
          x: b.x,
          y: b.y,
          critical: b.critical ?? true,
          guarded: Boolean(b.guarded),
          stepsTotal,
          stepDuration: b.stepDuration ?? config.breaches.defaultStepDurationSec,
          completedSteps: 0,
          stepProgress: 0,
          repaired: false,
          beingRepaired: false,
          reopenFlashTimer: 0,
          // [Étape 3] Panneau d'attention rouge clignotant directement sur la brèche d'où sort le renfort
          warningReinforcement: null, // { enemies, timer, duration, fromSameBreach }
          reinforcement: b.reinforcement
            ? {
                triggerRatio: b.reinforcement.triggerRatio ?? 0.4,
                enemies: b.reinforcement.enemies.map((e) => ({ ...e })),
                spawned: false,
              }
            : null,
          spriteSize: { w: 64, h: 64 },
          hitboxType: 'breach',
          _sparkTimer: 0,
        });
      }
    }
  }

  // --- Oxygène localisé par salle ---

  getRoomOxygen(sectorId) {
    return this.sectorOxygen.get(sectorId) ?? this.config.oxygen.maxOxygen;
  }

  setRoomOxygen(sectorId, value) {
    const clamped = Math.max(0, Math.min(this.config.oxygen.maxOxygen, value));
    this.sectorOxygen.set(sectorId, clamped);
  }

  restoreRoomOxygenFull(sectorId) {
    this.sectorOxygen.set(sectorId, this.config.oxygen.maxOxygen);
  }

  restoreAllRoomsOxygen() {
    for (const sectorId of this.sectorOxygen.keys()) {
      this.sectorOxygen.set(sectorId, this.config.oxygen.maxOxygen);
    }
  }

  getRoomOxygenTrend(sectorId) {
    const openInRoom = this.getOpenSectorBreachCount(sectorId);
    if (openInRoom > 0) return 'draining';
    const o2 = this.getRoomOxygen(sectorId);
    return o2 < this.config.oxygen.maxOxygen ? 'recovering' : 'stable';
  }

  // --- Compteurs de brèches ---

  getSectorBreaches(sectorId) {
    return this.breaches.filter((b) => b.sectorId === sectorId);
  }

  getOpenSectorBreachCount(sectorId) {
    let count = 0;
    for (const b of this.breaches) {
      if (b.sectorId === sectorId && !b.repaired) count += 1;
    }
    return count;
  }

  getTotalCriticalCount() {
    return this.breaches.filter((b) => b.critical).length;
  }

  getRepairedCriticalCount() {
    return this.breaches.filter((b) => b.critical && b.repaired).length;
  }

  getOpenCriticalCount() {
    return this.breaches.filter((b) => b.critical && !b.repaired).length;
  }

  // [Étape 5] Priorisation lisible quand plusieurs brèches sont actives dans la même salle
  getPrimaryOpenBreachId(sectorId) {
    const open = this.breaches.filter((b) => b.sectorId === sectorId && !b.repaired);
    if (open.length === 0) return null;

    open.sort((a, b) => {
      // 1. Urgence maximale : brèche avec panneau d'alerte renfort actif (plus court délai d'abord)
      const wa = a.warningReinforcement ? 1 : 0;
      const wb = b.warningReinforcement ? 1 : 0;
      if (wa !== wb) return wb - wa;
      if (wa && wb) return a.warningReinforcement.timer - b.warningReinforcement.timer;

      // 2. Brèche en cours de réparation ou avec étape(s) déjà validée(s)
      const pa = (a.beingRepaired ? 10 : 0) + a.completedSteps;
      const pb = (b.beingRepaired ? 10 : 0) + b.completedSteps;
      if (pa !== pb) return pb - pa;

      // 3. Brèche critique puis nombre d'étapes
      const ca = a.critical ? 1 : 0;
      const cb = b.critical ? 1 : 0;
      if (ca !== cb) return cb - ca;
      return b.stepsTotal - a.stepsTotal;
    });

    return open[0].id;
  }

  areAllCriticalRepaired() {
    return this.getOpenCriticalCount() === 0;
  }

  getBreachTotalRatio(breach) {
    if (breach.repaired) return 1;
    if (breach.stepsTotal <= 0) return 0;
    return Math.min(
      1,
      (breach.completedSteps + breach.stepProgress / breach.stepDuration) / breach.stepsTotal,
    );
  }

  repairAll() {
    for (const b of this.breaches) {
      b.repaired = true;
      b.completedSteps = b.stepsTotal;
      b.stepProgress = b.stepDuration;
      b.beingRepaired = false;
      b.reopenFlashTimer = 0;
      b.warningReinforcement = null;
    }
    this.activeBreachId = null;
  }

  interruptPlayerRepair(game, reason = 'attaque ennemie') {
    const sectorId = game.shipMap.currentSectorId;
    for (const breach of this.getSectorBreaches(sectorId)) {
      if (breach.repaired) continue;
      if (breach.beingRepaired || breach.stepProgress > 0) {
        this._interruptBreach(breach, game, reason);
      }
    }
    game.player.isRepairing = false;
    this.activeBreachId = null;
  }

  _interruptBreach(breach, game, reason) {
    if (breach.repaired) return;

    const hadUnfinishedStep = breach.stepProgress > 0;
    breach.beingRepaired = false;
    if (!hadUnfinishedStep) return;

    if (this.config.breaches.preserveCompletedStepsOnInterrupt) {
      breach.stepProgress = 0;
    } else {
      breach.completedSteps = 0;
      breach.stepProgress = 0;
    }

    breach.reopenFlashTimer = this.config.breaches.reopenFeedbackSec;
    game.audio.playEffect('breach_reopen');
    game.camera.addShake(4, 0.14);
    game.particles.spawnBurst(breach.x, breach.y, this.config.palette.alertBreach, 10);

    if (breach.completedSteps > 0) {
      game.spawnFloatingText(
        breach.x,
        breach.y - 36,
        `ÉTAPE ${breach.completedSteps}/${breach.stepsTotal} CONSERVÉE`,
        this.config.palette.lockAmber,
      );
    } else {
      game.spawnFloatingText(breach.x, breach.y - 34, 'RÉOUVERTE !', this.config.palette.alertCritical);
    }
  }

  // [Étape 3] Panneau d'attention rouge clignotant directement sur la brèche de sortie (priorité : autre brèche ouverte)
  _triggerReinforcement(breach, sectorBreaches, game) {
    const rCfg = this.config.breaches.reinforcement;
    const otherOpen = rCfg.preferOtherOpenBreach
      ? sectorBreaches.find((b) => b.id !== breach.id && !b.repaired)
      : null;

    const targetBreach = otherOpen ?? breach;
    const fromSameBreach = !otherOpen;
    const duration = fromSameBreach
      ? rCfg.warningDurationSameBreachSec
      : rCfg.warningDurationOtherBreachSec;

    targetBreach.warningReinforcement = {
      enemies: breach.reinforcement.enemies.map((e) => ({ ...e })),
      timer: duration,
      duration,
      fromSameBreach,
    };

    game.audio.playEffect('telegraph');
  }

  update(dt, game) {
    const sectorId = game.shipMap.currentSectorId;
    const o2Cfg = this.config.oxygen;
    const depCfg = this.config.ship.depressurization;
    const rCfg = this.config.breaches.reinforcement;
    const sectorBreaches = this.getSectorBreaches(sectorId);

    // 1. Oxygène localisé à la salle courante
    const openInRoom = this.getOpenSectorBreachCount(sectorId);
    const currentO2 = this.getRoomOxygen(sectorId);

    if (openInRoom > 0) {
      if (!game.debug.godMode) {
        const drain = o2Cfg.baseDrainPerSec + Math.max(0, openInRoom - 1) * o2Cfg.extraDrainPerAdditionalBreach;
        this.setRoomOxygen(sectorId, currentO2 - drain * dt);
      }
    } else {
      this.setRoomOxygen(sectorId, currentO2 + o2Cfg.recoveryPerSecWhenSealed * dt);
    }

    // 2. Mise à jour des brèches & alertes rouges clignotantes de sortie
    const player = game.player;
    let repairingThisFrame = null;
    player.suctionPullX = 0;
    player.suctionPullY = 0;

    for (const breach of sectorBreaches) {
      if (breach.reopenFlashTimer > 0) {
        breach.reopenFlashTimer = Math.max(0, breach.reopenFlashTimer - dt);
      }

      if (breach.warningReinforcement && !breach.repaired) {
        breach.warningReinforcement.timer -= dt;
        if (breach.warningReinforcement.timer <= 0) {
          const warn = breach.warningReinforcement;
          breach.warningReinforcement = null;
          game.spawnBreachReinforcements(sectorId, warn.enemies, breach, {
            spawnGraceSec: warn.fromSameBreach ? rCfg.entryGraceSec : 0.25,
            fromOtherBreach: !warn.fromSameBreach,
          });
        }
      }

      if (breach.repaired) {
        breach.beingRepaired = false;
        continue;
      }

      const dist = distanceBetween(player, breach);

      if (dist > 8 && dist < depCfg.suctionRadius && !player.isDashing()) {
        const pullRatio = 1 - dist / depCfg.suctionRadius;
        const pull = pullRatio * depCfg.suctionForce * dt;
        const nx = (breach.x - player.x) / dist;
        const ny = (breach.y - player.y) / dist;
        player.applyExternalPull(nx * pull, ny * pull, game.shipMap.getSolidRects());
        player.suctionPullX += nx * pullRatio;
        player.suctionPullY += ny * pullRatio;
      }

      const wantsRepair =
        !repairingThisFrame &&
        dist <= this.config.player.repair.interactRange &&
        game.input.isActionDown('interact') &&
        !player.isDashing();

      if (wantsRepair) {
        repairingThisFrame = breach;
        breach.beingRepaired = true;
        this.activeBreachId = breach.id;
        player.isRepairing = true;
        player.repairTarget = { x: breach.x, y: breach.y };

        breach.stepProgress += dt;
        breach._sparkTimer += dt;
        if (breach._sparkTimer >= 0.22) {
          breach._sparkTimer = 0;
          game.particles.spawnBurst(breach.x, breach.y, this.config.palette.oxygenBlue, 3);
          game.audio.playEffect('repair_tick', {
            x: breach.x,
            y: breach.y,
            playerX: player.x,
            playerY: player.y,
          });
        }

        if (breach.reinforcement && !breach.reinforcement.spawned) {
          const totalRatio = this.getBreachTotalRatio(breach);
          if (totalRatio >= breach.reinforcement.triggerRatio) {
            breach.reinforcement.spawned = true;
            this._triggerReinforcement(breach, sectorBreaches, game);
          }
        }

        if (breach.stepProgress >= breach.stepDuration) {
          breach.completedSteps += 1;
          breach.stepProgress = 0;

          if (breach.completedSteps >= breach.stepsTotal) {
            breach.repaired = true;
            breach.beingRepaired = false;
            this.activeBreachId = null;
            player.isRepairing = false;

            if (breach.warningReinforcement) {
              breach.warningReinforcement = null;
              game.spawnFloatingText(breach.x, breach.y - 46, 'RENFORT BLOQUÉ !', this.config.palette.alienGreenLight);
            }

            game.audio.playEffect('breach_sealed');
            game.particles.spawnBurst(breach.x, breach.y, this.config.palette.oxygenBlue, 14);
            game.spawnFloatingText(breach.x, breach.y - 28, 'COLMATÉE !', this.config.palette.alienGreenLight);

            // Progression automatique du bouclier EM & suivi de la quête UNIT-8
            game.npcQuestSystem?.recordEvent('breaches_repaired', 1);
            game.onProgressionMilestone?.('breach_repaired');

            const leftInRoom = this.getOpenSectorBreachCount(sectorId);
            if (leftInRoom === 0) {
              game.showToast('Salle hermétique : oxygène en remontée !');
            }
          } else {
            game.audio.playEffect('breach_step');
            game.particles.spawnBurst(breach.x, breach.y, this.config.palette.upgradeGold, 7);
            game.spawnFloatingText(
              breach.x,
              breach.y - 30,
              `ÉTAPE ${breach.completedSteps}/${breach.stepsTotal}`,
              this.config.palette.alienGreenLight,
            );
          }
        }
      } else if (breach.beingRepaired || breach.stepProgress > 0) {
        const reason = player.lastDashCancelFlag || player.isDashing()
          ? 'dash-cancel'
          : 'arrêt avant la fin';
        this._interruptBreach(breach, game, reason);
      }
    }

    if (!repairingThisFrame) {
      player.isRepairing = false;
      player.repairTarget = null;
      this.activeBreachId = null;
    }
  }
}
