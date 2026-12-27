// src/entities/boss.js — Boss : engagement requis, coups de griffe + laser du cœur (Boss 3E),
// loot de fioles selon difficulté + arme temporaire & évolution bouclier EM

import { ENEMY_STATES, LOOT_CATEGORIES } from '../config.js';
import { distanceBetween } from '../core/collision.js';
import { hasClearLineOfSight } from '../world/navigation.js';
import { Enemy } from './enemy.js';
import { Pickup } from './pickup.js';

function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function raycastBeamEnd(originX, originY, angle, maxLen, solidRects) {
  const step = 12;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let d = 24; d <= maxLen; d += step) {
    const rx = originX + cos * d;
    const ry = originY + sin * d;
    for (const r of solidRects) {
      if (rx >= r.x && rx <= r.x + r.w && ry >= r.y && ry <= r.y + r.h) {
        return { x: rx, y: ry, hitWall: true };
      }
    }
  }
  return { x: originX + cos * maxLen, y: originY + sin * maxLen, hitWall: false };
}

export class Boss extends Enemy {
  constructor({ x, y, sectorId, tierKey, bossConfig }) {
    super({
      x,
      y,
      sectorId,
      archetype: 'boss',
      stats: bossConfig,
      isBoss: true,
    });
    this.tierKey = tierKey;
    this.name = bossConfig.name;
    this.difficulty = bossConfig.difficulty;
    this.engageRadius = bossConfig.engageRadius ?? 430;
    this.engaged = false;
    this.bossLoot = bossConfig.bossLoot;
    this.rangedWeaponDropId = bossConfig.rangedWeaponDropId ?? null;
    this.optionalUpgradeDropId = bossConfig.optionalUpgradeDropId ?? null;
    this._deflectToastTimer = 0;

    // Capacité spéciale Boss 3 (Archidémon du Noyau) : coups de griffe + laser périodique du cœur
    this.heartLaserConfig = bossConfig.heartLaser ?? null;
    this.attackMode = 'claw'; // 'claw' | 'laser'
    this.laserCooldownTimer = this.heartLaserConfig?.initialCooldownSec ?? 3.0;
    this.activeTelegraphDuration = this.telegraphSec;
    this.laserOriginX = x;
    this.laserOriginY = y;
    this.laserEndX = x;
    this.laserEndY = y;
    this.laserHitApplied = false;
    this.clawSwipeDir = 1;
  }

  getTelegraphProgress() {
    const dur = this.activeTelegraphDuration || this.telegraphSec;
    if (this.aiState !== ENEMY_STATES.TELEGRAPH || dur <= 0) return 0;
    return Math.min(1, 1 - this.stateTimer / dur);
  }

  getHeartOrigin() {
    // Centre du cœur-œil pectoral de l'Archidémon
    const dirX = Math.cos(this.telegraphAngle ?? this.facingAngle ?? 0) < 0 ? -1 : 1;
    return {
      x: this.x + dirX * 8,
      y: this.y + 4,
    };
  }

  takeDamage(amount, game, hitAngle = null, customImpulse = null) {
    if (!this.alive) return false;
    if (game.config.combat.bossEngagement.blockDamageBeforeEngage && !this.engaged) {
      game.particles.spawnBurst(this.x, this.y, game.config.palette.metalLight, 4);
      game.audio.playEffect('door_locked');
      if (this._deflectToastTimer <= 0) {
        this._deflectToastTimer = 0.8;
        game.spawnFloatingText?.(this.x, this.y - this.spriteSize.h * 0.55, 'APPROCHEZ', game.config.palette.metalBevel);
      }
      return false;
    }
    return super.takeDamage(amount, game, hitAngle, customImpulse);
  }

  _updateHeartLaser(dt, game) {
    const cfg = this.heartLaserConfig;
    const solidRects = game.shipMap.getSolidRects();
    this.updateKnockbackAndFlash(dt, solidRects, game.config);

    const player = game.player;
    const origin = this.getHeartOrigin();
    this.laserOriginX = origin.x;
    this.laserOriginY = origin.y;

    if (this.aiState === ENEMY_STATES.TELEGRAPH) {
      const progress = this.getTelegraphProgress();
      const lockAt = game.config.combat.telegraph.lockAimAtProgress ?? 0.72;
      if (progress < lockAt) {
        this.telegraphAngle = Math.atan2(player.y - origin.y, player.x - origin.x);
        this.facingAngle = this.telegraphAngle;
      } else {
        this.telegraphLocked = true;
      }

      const end = raycastBeamEnd(origin.x, origin.y, this.telegraphAngle, cfg.beamLength, solidRects);
      this.laserEndX = end.x;
      this.laserEndY = end.y;

      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.aiState = ENEMY_STATES.STRIKE;
        this.stateTimer = cfg.beamDurationSec;
        this.laserHitApplied = false;
        game.camera.addShake(8.5, 0.28);
        game.audio.playEffect('boss_laser_fire', {
          x: origin.x,
          y: origin.y,
          playerX: player.x,
          playerY: player.y,
        });
        game.particles.spawnBurst(origin.x, origin.y, game.config.palette.alienGreenGlow, 14);
        game.particles.spawnBurst(this.laserEndX, this.laserEndY, game.config.palette.alienGreenGlow, 12);
      }
      return;
    }

    if (this.aiState === ENEMY_STATES.STRIKE) {
      const end = raycastBeamEnd(origin.x, origin.y, this.telegraphAngle, cfg.beamLength, solidRects);
      this.laserEndX = end.x;
      this.laserEndY = end.y;

      // Impact laser continu sur la trajectoire du rayon (esquivable par dash / déplacement latéral)
      if (!this.laserHitApplied) {
        const dSeg = pointToSegmentDistance(
          player.x,
          player.y,
          origin.x,
          origin.y,
          this.laserEndX,
          this.laserEndY,
        );
        if (dSeg <= cfg.beamHalfWidth + 14) {
          this.laserHitApplied = true;
          const kbAngle = this.telegraphAngle;
          game.player.takeHeartDamage(
            cfg.damageHearts,
            game,
            kbAngle,
            game.config.combat.knockback.enemyMeleeImpulse * 1.15,
          );
        }
      }

      // Étincelles vertes régulières au point d'impact mural
      if (Math.random() < 0.45) {
        game.particles.spawnBurst(this.laserEndX, this.laserEndY, game.config.palette.alienGreenLight, 2);
      }

      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.aiState = ENEMY_STATES.RECOVER;
        this.stateTimer = this.recoverSec * 1.15;
        this.laserCooldownTimer = cfg.cooldownSec;
        this.attackMode = 'claw';
        this.activeTelegraphDuration = this.telegraphSec;
      }
    }
  }

  update(dt, game) {
    if (!this.alive) return;
    if (this._deflectToastTimer > 0) {
      this._deflectToastTimer = Math.max(0, this._deflectToastTimer - dt);
    }

    if (!this.engaged) {
      this.aiState = ENEMY_STATES.IDLE;
      const dist = distanceBetween(this, game.player);
      if (dist <= this.engageRadius) {
        this.engaged = true;
        game.audio.playEffect('boss_roar', {
          x: this.x,
          y: this.y,
          playerX: game.player.x,
          playerY: game.player.y,
        });
        game.camera.addShake(5, 0.22);
        game.spawnFloatingText?.(this.x, this.y - this.spriteSize.h * 0.62, 'ENGAGÉ !', game.config.palette.alertCritical);
        game.showToast(`${this.name} vous a repéré !`);
      }
      return;
    }

    // Décompte du laser du cœur pour le Boss 3 (Archidémon)
    if (this.heartLaserConfig) {
      if (this.attackMode === 'laser' && (this.aiState === ENEMY_STATES.TELEGRAPH || this.aiState === ENEMY_STATES.STRIKE)) {
        this._updateHeartLaser(dt, game);
        return;
      }

      if (this.laserCooldownTimer > 0) {
        this.laserCooldownTimer = Math.max(0, this.laserCooldownTimer - dt);
      }

      const canStartLaser =
        this.laserCooldownTimer <= 0 &&
        (this.aiState === ENEMY_STATES.IDLE || this.aiState === ENEMY_STATES.MOVE);

      if (canStartLaser) {
        const dist = distanceBetween(this, game.player);
        const cfg = this.heartLaserConfig;
        const solidRects = game.shipMap.getSolidRects();
        const origin = this.getHeartOrigin();
        const clearLos = hasClearLineOfSight(origin.x, origin.y, game.player.x, game.player.y, solidRects, 8);
        if (dist >= cfg.minRange && dist <= cfg.maxRange && clearLos) {
          this.attackMode = 'laser';
          this.aiState = ENEMY_STATES.TELEGRAPH;
          this.activeTelegraphDuration = cfg.telegraphSec;
          this.stateTimer = cfg.telegraphSec;
          this.telegraphLocked = false;
          this.laserHitApplied = false;
          this.telegraphAngle = Math.atan2(game.player.y - origin.y, game.player.x - origin.x);
          this.facingAngle = this.telegraphAngle;
          const end = raycastBeamEnd(origin.x, origin.y, this.telegraphAngle, cfg.beamLength, solidRects);
          this.laserOriginX = origin.x;
          this.laserOriginY = origin.y;
          this.laserEndX = end.x;
          this.laserEndY = end.y;
          game.audio.playEffect('boss_laser_charge', {
            x: origin.x,
            y: origin.y,
            playerX: game.player.x,
            playerY: game.player.y,
          });
          game.spawnFloatingText?.(this.x, this.y - this.spriteSize.h * 0.62, 'LASER !', game.config.palette.alienGreenGlow);
          return;
        }
      }
    }

    this.attackMode = 'claw';
    this.activeTelegraphDuration = this.telegraphSec;
    const prevState = this.aiState;
    super.update(dt, game);
    if (prevState !== ENEMY_STATES.STRIKE && this.aiState === ENEMY_STATES.STRIKE) {
      this.clawSwipeDir *= -1;
    }
  }

  onDeath(game) {
    super.onDeath(game);
    game.defeatedBossTiers.add(this.tierKey);

    // 1. Loot de boss : fioles de sang alien selon la difficulté
    const count = Math.max(1, this.bossLoot.vialReward);
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const r = count === 1 ? 0 : 30;
      game.pickups.push(
        new Pickup({
          x: this.x + Math.cos(a) * r,
          y: this.y + Math.sin(a) * r,
          sectorId: this.sectorId,
          category: LOOT_CATEGORIES.BOSS_VIAL,
          vialAmount: 1,
        }),
      );
    }

    // 2. Arme à distance temporaire larguée par le boss
    if (this.rangedWeaponDropId) {
      const wDef = game.config.weapons.ranged[this.rangedWeaponDropId];
      if (wDef) {
        game.pickups.push(
          new Pickup({
            x: this.x - 52,
            y: this.y,
            sectorId: this.sectorId,
            category: LOOT_CATEGORIES.RANGED_WEAPON,
            weaponDef: wDef,
            ammo: wDef.maxAmmo,
          }),
        );
      }
    }

    // 3. Amélioration distincte (clé mécanique ou bouclier EM)
    if (this.optionalUpgradeDropId) {
      const upg = game.config.upgrades.catalog[this.optionalUpgradeDropId];
      if (upg) {
        game.pickups.push(
          new Pickup({
            x: this.x + 54,
            y: this.y,
            sectorId: this.sectorId,
            category: LOOT_CATEGORIES.UPGRADE,
            upgradeDef: upg,
          }),
        );
      }
    }

    // Évolution de progression du bouclier EM
    game.onProgressionMilestone?.('boss_defeated');
    game.showToast(`${this.name} vaincu !`);
  }
}
