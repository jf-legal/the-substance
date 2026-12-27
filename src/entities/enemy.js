// src/entities/enemy.js — Correctif LOS ennemis à distance (pas de charge/tir à travers murs),
// navigation locale fluide, fenêtre de grâce, loot de fioles & drops d'armes temporaires des tireurs.

import { ENEMY_STATES, LOOT_CATEGORIES } from '../config.js';
import { Entity } from './entity.js';
import { distanceBetween, moveEntityWithCollisions } from '../core/collision.js';
import { hasClearLineOfSight } from '../world/navigation.js';
import { Projectile } from './projectile.js';
import { Pickup } from './pickup.js';

export class Enemy extends Entity {
  constructor({ x, y, sectorId, archetype, stats, isBoss = false, spawnGraceSec = 0, hasVialLoot = null }) {
    super({
      x,
      y,
      spriteSize: stats.spriteSize,
      hitboxType: isBoss ? 'boss' : 'enemy',
    });

    this.sectorId = sectorId;
    this.archetype = archetype;
    this.isBoss = isBoss;

    this.maxHp = stats.hp;
    this.hp = stats.hp;
    this.speed = stats.speed;
    this.damageHearts = stats.damageHearts;
    this.attackRange = stats.attackRange;
    this.telegraphSec = stats.telegraphSec;
    this.strikeSec = stats.strikeSec;
    this.recoverSec = stats.recoverSec;
    this.hasVialLoot = hasVialLoot; // Booléen seedé par zone (ou fallback aléatoire si null)
    this.vialDropChance = stats.vialDropChance ?? 0;
    this.vialDropAmount = stats.vialDropAmount ?? 1;
    this.rangedWeaponDropChance = stats.rangedWeaponDropChance ?? 0;
    this.rangedWeaponPool = stats.rangedWeaponPool ?? [];

    this.aiState = ENEMY_STATES.IDLE;
    this.stateTimer = 0;
    this.strikeHitApplied = false;
    this.facingAngle = 0;
    this.telegraphAngle = 0;
    this.telegraphLocked = false;
    this.spawnGraceTimer = spawnGraceSec;
  }

  getTelegraphProgress() {
    if (this.aiState !== ENEMY_STATES.TELEGRAPH || this.telegraphSec <= 0) return 0;
    return Math.min(1, 1 - this.stateTimer / this.telegraphSec);
  }

  takeDamage(amount, game, hitAngle = null, customImpulse = null) {
    if (!this.alive) return false;
    this.hp -= amount;
    this.hitFlashTimer = game.config.juice.hitFlashSec;

    if (hitAngle !== null) {
      const kb = game.config.combat.knockback;
      const impulse = customImpulse ?? kb.playerShotImpulse;
      const scale = this.isBoss ? kb.bossResistanceScale : 1.0;
      this.applyKnockback(hitAngle, impulse, scale);
    }

    game.audio.playEffect('enemy_hit', {
      x: this.x,
      y: this.y,
      playerX: game.player?.x,
      playerY: game.player?.y,
    });
    game.particles.spawnBurst(this.x, this.y, game.config.palette.alienGreenBase, 5);
    if (game.particles.spawnClaySplat) {
      game.particles.spawnClaySplat(
        this.sectorId,
        this.x,
        this.y,
        this.isBoss ? 14 : 9,
        game.config.juice.maxClaySplatsPerRoom,
      );
    }

    if (this.isBoss && game.triggerHitStop) {
      game.triggerHitStop(game.config.juice.hitStopBossHitSec);
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.onDeath(game);
    }
    return true;
  }

  onDeath(game) {
    game.particles.spawnBurst(this.x, this.y, game.config.palette.alienGreenLight, this.isBoss ? 20 : 12);
    if (game.particles.spawnClaySplat) {
      game.particles.spawnClaySplat(
        this.sectorId,
        this.x,
        this.y,
        this.isBoss ? 30 : 18,
        game.config.juice.maxClaySplatsPerRoom,
      );
    }
    if (game.triggerHitStop) {
      game.triggerHitStop(game.config.juice.hitStopEnemyKillSec);
    }
    game.audio.playEffect(this.isBoss ? 'boss_death' : 'enemy_death', {
      x: this.x,
      y: this.y,
      playerX: game.player?.x,
      playerY: game.player?.y,
    });
    game.camera.addShake(this.isBoss ? 9 : 3.5, this.isBoss ? 0.28 : 0.12);

    // Suivi des quêtes PNJ (éliminations, Spitters, Boss)
    if (game.npcQuestSystem) {
      game.npcQuestSystem.recordEvent('enemies_killed', 1);
      if (this.archetype === 'spitter') {
        game.npcQuestSystem.recordEvent('spitters_killed', 1);
      }
      if (this.isBoss) {
        game.npcQuestSystem.recordEvent('bosses_defeated', 1);
      }
    }

    // 1. Loot de fioles équilibré par zone (déterministe par seed ou probabilité fallback)
    const shouldDropVial = !this.isBoss && (
      this.hasVialLoot !== null
        ? this.hasVialLoot
        : (this.vialDropChance > 0 && Math.random() <= this.vialDropChance)
    );
    if (shouldDropVial) {
      game.pickups.push(
        new Pickup({
          x: this.x,
          y: this.y,
          sectorId: this.sectorId,
          category: LOOT_CATEGORIES.BOSS_VIAL,
          vialAmount: this.vialDropAmount,
        }),
      );
    }

    // 2. [Étape 3] Les tireurs peuvent lâcher une arme à distance temporaire
    if (
      !this.isBoss &&
      this.rangedWeaponDropChance > 0 &&
      this.rangedWeaponPool.length > 0 &&
      Math.random() <= this.rangedWeaponDropChance
    ) {
      const id = this.rangedWeaponPool[Math.floor(Math.random() * this.rangedWeaponPool.length)];
      const wDef = game.config.weapons.ranged[id];
      if (wDef) {
        game.pickups.push(
          new Pickup({
            x: this.x + 26,
            y: this.y,
            sectorId: this.sectorId,
            category: LOOT_CATEGORIES.RANGED_WEAPON,
            weaponDef: wDef,
            ammo: Math.max(6, Math.round(wDef.maxAmmo * 0.75)),
          }),
        );
      }
    }
  }

  _hasRangedLineOfSight(player, solidRects, config) {
    const pad = config.combat.navigation.rangedLosPadding ?? 8;
    return hasClearLineOfSight(this.x, this.y, player.x, player.y, solidRects, pad);
  }

  update(dt, game) {
    if (!this.alive) return;

    const solidRects = game.shipMap.getSolidRects();
    this.updateKnockbackAndFlash(dt, solidRects, game.config);

    if (this.spawnGraceTimer > 0) {
      this.spawnGraceTimer = Math.max(0, this.spawnGraceTimer - dt);
      this.aiState = ENEMY_STATES.IDLE;
      return;
    }

    const player = game.player;
    const dist = distanceBetween(this, player);
    const isRanged = this.archetype === 'spitter';

    switch (this.aiState) {
      case ENEMY_STATES.IDLE:
      case ENEMY_STATES.MOVE: {
        // [Correctif IA distance] Vérifie la ligne de vue avant d'engager la télégraphie !
        const losOk = !isRanged || this._hasRangedLineOfSight(player, solidRects, game.config);
        const canAttackNow = dist <= this.attackRange && losOk;

        if (canAttackNow) {
          this.aiState = ENEMY_STATES.TELEGRAPH;
          this.stateTimer = this.telegraphSec;
          this.strikeHitApplied = false;
          this.telegraphLocked = false;
          this.telegraphAngle = Math.atan2(player.y - this.y, player.x - this.x);
          this.facingAngle = this.telegraphAngle;
          game.audio.playEffect('telegraph');
        } else if (dist < 620 || this.isBoss) {
          this.aiState = ENEMY_STATES.MOVE;
          const dir = game.shipMap.getEnemyNavigationDir
            ? game.shipMap.getEnemyNavigationDir(this, player.x, player.y)
            : {
                x: (player.x - this.x) / (dist || 1),
                y: (player.y - this.y) / (dist || 1),
              };
          this.facingAngle = Math.atan2(dir.y, dir.x);

          const prevX = this.x;
          const prevY = this.y;
          moveEntityWithCollisions(
            this,
            dir.x * this.speed * dt,
            dir.y * this.speed * dt,
            solidRects,
            game.config,
          );

          const moved = Math.hypot(this.x - prevX, this.y - prevY);
          const expected = this.speed * dt;
          if (moved < expected * 0.45 && expected > 0.1) {
            const slideSignX = dir.x >= 0 ? 1 : -1;
            const slideSignY = dir.y >= 0 ? 1 : -1;
            if (Math.abs(this.x - prevX) < 0.05) {
              moveEntityWithCollisions(this, 0, slideSignY * expected * 0.75, solidRects, game.config);
            } else if (Math.abs(this.y - prevY) < 0.05) {
              moveEntityWithCollisions(this, slideSignX * expected * 0.75, 0, solidRects, game.config);
            }
          }
        } else {
          this.aiState = ENEMY_STATES.IDLE;
        }
        break;
      }

      case ENEMY_STATES.TELEGRAPH: {
        // [Correctif IA distance] Si un obstacle coupe la ligne de vue pendant la charge -> annule la charge et contourne !
        if (isRanged && !this._hasRangedLineOfSight(player, solidRects, game.config)) {
          this.aiState = ENEMY_STATES.MOVE;
          this.stateTimer = 0;
          break;
        }

        const progress = this.getTelegraphProgress();
        if (progress < game.config.combat.telegraph.lockAimAtProgress) {
          this.telegraphAngle = Math.atan2(player.y - this.y, player.x - this.x);
          this.facingAngle = this.telegraphAngle;
        } else {
          this.telegraphLocked = true;
        }

        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.aiState = ENEMY_STATES.STRIKE;
          this.stateTimer = this.strikeSec;
          this.strikeHitApplied = false;
        }
        break;
      }

      case ENEMY_STATES.STRIKE: {
        if (!this.strikeHitApplied) {
          this._executeStrike(game, dist, solidRects);
          this.strikeHitApplied = true;
        }
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.aiState = ENEMY_STATES.RECOVER;
          this.stateTimer = this.recoverSec;
        }
        break;
      }

      case ENEMY_STATES.RECOVER: {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.aiState = ENEMY_STATES.MOVE;
        }
        break;
      }

      default:
        this.aiState = ENEMY_STATES.IDLE;
    }
  }

  _executeStrike(game, distToPlayer, solidRects) {
    if (this.archetype === 'spitter') {
      // Ultime garde-fou LOS avant tir
      if (!this._hasRangedLineOfSight(game.player, solidRects, game.config)) {
        return;
      }
      game.projectiles.push(
        new Projectile({
          x: this.x,
          y: this.y,
          angle: this.telegraphAngle,
          speed: 375,
          range: 440,
          damageHearts: this.damageHearts,
          owner: 'enemy',
        }),
      );
      game.audio.playEffect('spitter_shoot', {
        x: this.x,
        y: this.y,
        playerX: game.player?.x,
        playerY: game.player?.y,
      });
      game.particles.spawnBurst(this.x, this.y, game.config.palette.alienGreenLight, 5);
      return;
    }

    game.particles.spawnShockwave?.(
      this.x,
      this.y,
      this.attackRange * 1.02,
      this.isBoss ? game.config.palette.telegraphStroke : game.config.palette.alienGreenLight,
    );
    if (this.isBoss) {
      game.camera.addShake(5.5, 0.16);
    }

    if (distToPlayer <= this.attackRange * 1.05) {
      const kbAngle = Math.atan2(game.player.y - this.y, game.player.x - this.x);
      const impulse = game.config.combat.knockback.enemyMeleeImpulse * (this.isBoss ? 1.25 : 1.0);
      game.player.takeHeartDamage(this.damageHearts, game, kbAngle, impulse);
    }
  }
}
