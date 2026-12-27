// src/entities/player.js — Héros : 8 cœurs, bouclier EM unique évolutif (plafonné),
// inventaire simplifié (1 slot CaC Clé mécanique améliorable + 1 slot Distance temporaire échangeable),
// dash-cancel (i-frames + buffer) & knockback.

import { LOOT_CATEGORIES } from '../config.js';
import { Entity } from './entity.js';
import { distanceBetween, moveEntityWithCollisions } from '../core/collision.js';
import { Projectile } from './projectile.js';
import { Pickup } from './pickup.js';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class Player extends Entity {
  constructor(x, y, config) {
    super({
      x,
      y,
      spriteSize: config.player.spriteSize,
      hitboxType: 'player',
    });
    this.config = config;

    // 1. Architecture à 8 cœurs (préservée)
    this.maxHearts = config.combat.hearts.maxHearts;
    this.hearts = this.maxHearts;

    // 2. Armure unique : bouclier électromagnétique évolutif (plafonné à 60 %)
    this.emShieldLevel = 0;

    // 3. Inventaire simplifié : 1 slot CaC permanent (Clé mécanique) + 1 slot Distance temporaire
    this.wrenchLevel = 1;
    this.wrenchSwingTimer = 0;
    this.wrenchSwingAngle = 0;
    this.wrenchSwingDir = 1;
    this.rangedWeapon = null; // { ...weaponDef, ammo }

    // 4. Fioles actuellement portées (à sécuriser au Labo caché)
    this.vials = config.antidote.initialVials;

    // 5. Visée souris, locomotion ancrée au sol & interactions environnementales
    this.aimAngle = 0;
    this.facingLeft = false;
    this.isMoving = false;
    this.moveVx = 0;
    this.moveVy = 0;
    this.moveSpeedRatio = 0;
    this.moveLeanX = 0;
    this.idleTime = 0;
    this.walkCycleTime = 0;
    this._lastStepHalf = -1;
    this._footstepTimer = 0;
    this.isRepairing = false;
    this.repairTarget = null;
    this.repairAnimTime = 0;
    this.suctionPullX = 0;
    this.suctionPullY = 0;
    this.interactPulseTimer = 0;
    this.interactTarget = null;
    this.confinementActive = false;
    this.confinementTarget = null;
    this.weaponRecoil = 0;
    this.muzzleFlashTimer = 0;
    this.muzzleFlashColor = '#84e5ff';
    this.muzzleFlashAngle = 0;
    this.attackCooldownTimer = 0;
    this.attackRecoveryTimer = 0; // Annulable via dash-cancel
    this.postHitInvulnTimer = 0;

    // 6. Dash-cancel avec i-frames et input buffer (préservé)
    this.dashTimer = 0;
    this.dashIFrameTimer = 0;
    this.dashCooldownTimer = 0;
    this.dashBufferTimer = 0;
    this.dashGhostTimer = 0;
    this.dashDir = { x: 1, y: 0 };
    this.lastDashCancelFlag = false;
  }

  // --- Bouclier électromagnétique unique & évolutif ---

  getArmorReduction() {
    const levels = this.config.combat.armor.emShield.reductionByLevel;
    const idx = Math.max(0, Math.min(levels.length - 1, this.emShieldLevel));
    return Math.min(levels[idx], this.config.combat.armor.maxReductionPercent);
  }

  upgradeEmShield() {
    const maxLevel = this.config.combat.armor.emShield.maxLevel;
    const cap = this.config.combat.armor.maxReductionPercent;
    if (this.emShieldLevel >= maxLevel) {
      return { upgraded: false, capped: true, level: this.emShieldLevel, currentPercent: this.getArmorReduction() };
    }
    this.emShieldLevel += 1;
    const effective = this.getArmorReduction();
    return {
      upgraded: true,
      capped: effective >= cap - 1e-6 || this.emShieldLevel >= maxLevel,
      level: this.emShieldLevel,
      currentPercent: effective,
    };
  }

  // --- Clé mécanique permanente & améliorable ---

  getWrenchStats() {
    const cfg = this.config.weapons.wrench;
    const idx = Math.max(0, Math.min(cfg.damageByLevel.length - 1, this.wrenchLevel - 1));
    return {
      level: this.wrenchLevel,
      maxLevel: cfg.maxLevel,
      damage: cfg.damageByLevel[idx],
      range: cfg.rangeByLevel[idx],
      arcRadians: cfg.arcRadians,
    };
  }

  upgradeWrench() {
    const maxLevel = this.config.weapons.wrench.maxLevel;
    if (this.wrenchLevel >= maxLevel) {
      return { upgraded: false, level: this.wrenchLevel };
    }
    this.wrenchLevel += 1;
    return { upgraded: true, level: this.wrenchLevel };
  }

  // --- Slot unique d'arme à distance temporaire + échange propre au sol ---

  // [Étape 5] Hook propre de résolution d'arme (classiques vs rares) pour future montée en puissance
  resolveWeaponStats(weaponDef) {
    const tierCfg = this.config.weapons.tiers?.[weaponDef.tier ?? 'classic']
      ?? { damageScale: 1.0, ammoScale: 1.0 };
    return {
      ...weaponDef,
      damage: Math.round(weaponDef.damage * (tierCfg.damageScale ?? 1.0)),
      maxAmmo: Math.max(1, Math.round(weaponDef.maxAmmo * (tierCfg.ammoScale ?? 1.0))),
      tierMeta: tierCfg,
    };
  }

  equipRangedWeapon(weaponDef, ammo, game, dropPos = null) {
    const previous = this.rangedWeapon;

    // Lâche proprement l'ancienne arme au sol avec ses munitions restantes
    if (previous && previous.ammo > 0 && game) {
      const dx = dropPos ? dropPos.x : this.x;
      const dy = dropPos ? dropPos.y : this.y;
      const prevDef = this.config.weapons.ranged[previous.id] ?? previous;
      game.pickups.push(
        new Pickup({
          x: dx,
          y: dy,
          sectorId: game.shipMap.currentSectorId,
          category: LOOT_CATEGORIES.RANGED_WEAPON,
          weaponDef: prevDef,
          ammo: previous.ammo,
          pickupLockSec: this.config.weapons.dropPickupLockSec,
        }),
      );
    }

    const resolved = this.resolveWeaponStats(weaponDef);
    this.rangedWeapon = {
      ...resolved,
      ammo: ammo ?? resolved.maxAmmo,
    };

    // Hook optionnel onEquip pour futures armes rares
    if (typeof resolved.hooks?.onEquip === 'function') {
      resolved.hooks.onEquip(this, game);
    }

    return previous;
  }

  isDashing() {
    return this.dashTimer > 0;
  }

  getAnimState() {
    if (this.isDashing()) return 'dash';
    if (this.wrenchSwingTimer > 0) return 'wrench';
    if (this.isMoving) return 'walk';
    return 'idle';
  }

  hasIFrames() {
    return this.dashIFrameTimer > 0 || this.postHitInvulnTimer > 0;
  }

  healFull() {
    this.hearts = this.maxHearts;
  }

  healHearts(amount) {
    this.hearts = Math.min(this.maxHearts, this.hearts + amount);
  }

  takeHeartDamage(rawHearts, game, knockbackAngle = null, knockbackImpulse = 0) {
    if (game.debug.godMode || this.hasIFrames() || !this.alive) {
      return false;
    }

    const reduction = this.getArmorReduction();
    const minDmg = this.config.combat.hearts.minDamageAfterArmor;
    const step = this.config.combat.hearts.unitPrecision;
    const reduced = Math.max(minDmg, rawHearts * (1 - reduction));
    const finalDamage = Math.max(minDmg, Math.round(reduced / (step * 0.5)) * (step * 0.5));

    this.hearts = Math.max(0, this.hearts - finalDamage);
    this.postHitInvulnTimer = this.config.player.postHitInvulnSec;
    this.hitFlashTimer = this.config.juice.hitFlashSec;

    if (knockbackAngle !== null && knockbackImpulse > 0) {
      this.applyKnockback(knockbackAngle, knockbackImpulse, 1.0);
    }

    if (game.breachSystem) {
      game.breachSystem.interruptPlayerRepair(game, 'attaque ennemie');
    }

    if (game.triggerHitStop) {
      game.triggerHitStop(this.config.juice.hitStopPlayerHitSec);
    }
    game.camera.addShake(7, 0.2);
    game.audio.playEffect('hit');
    game.particles.spawnBurst(this.x, this.y, this.config.palette.heartFull, 8);
    if (game.spawnFloatingText) {
      game.spawnFloatingText(
        this.x,
        this.y - 34,
        `-${finalDamage.toFixed(finalDamage % 1 === 0 ? 0 : 2)} ♥`,
        this.config.palette.alertCritical,
      );
    }

    if (this.hearts <= 0) {
      this.alive = false;
    }
    return true;
  }

  applyExternalPull(dx, dy, solidRects) {
    moveEntityWithCollisions(this, dx, dy, solidRects, this.config);
  }

  triggerInteractAnim(x, y, kind = 'generic') {
    this.interactPulseTimer = 0.28;
    this.interactTarget = { x, y, kind };
  }

  update(dt, game) {
    const input = game.input;
    const solidRects = game.shipMap.getSolidRects();
    this.lastDashCancelFlag = false;

    this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
    this.attackRecoveryTimer = Math.max(0, this.attackRecoveryTimer - dt);
    this.wrenchSwingTimer = Math.max(0, this.wrenchSwingTimer - dt);
    this.postHitInvulnTimer = Math.max(0, this.postHitInvulnTimer - dt);
    this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
    this.dashIFrameTimer = Math.max(0, this.dashIFrameTimer - dt);
    this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);
    this.interactPulseTimer = Math.max(0, this.interactPulseTimer - dt);
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    this.weaponRecoil *= Math.exp(-16 * dt);
    if (this.weaponRecoil < 0.01) this.weaponRecoil = 0;
    this.idleTime += dt;

    this.updateKnockbackAndFlash(dt, solidRects, this.config);

    this.aimAngle = Math.atan2(
      input.mouse.worldY - this.y,
      input.mouse.worldX - this.x,
    );

    // Hystérésis d'orientation gauche/droite (évite le clignotement du sprite quand la souris passe à la verticale)
    const lookAngle = this.isRepairing && this.repairTarget
      ? Math.atan2(this.repairTarget.y - this.y, this.repairTarget.x - this.x)
      : this.aimAngle;
    const lookCos = Math.cos(lookAngle);
    if (lookCos < -0.10) this.facingLeft = true;
    else if (lookCos > 0.10) this.facingLeft = false;

    const move = input.getMoveVector();

    if (input.wasActionPressed('dash')) {
      this.dashBufferTimer = this.config.player.dash.bufferWindowSec;
    }

    if (this.dashBufferTimer > 0 && this.dashCooldownTimer <= 0 && !this.isDashing()) {
      this._triggerDash(move, game);
    }

    if (this.isDashing()) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.dashGhostTimer -= dt;
      if (this.dashGhostTimer <= 0 && game.particles.spawnDashGhost) {
        this.dashGhostTimer = this.config.juice.dashGhostIntervalSec;
        game.particles.spawnDashGhost(
          this.x,
          this.y,
          this.spriteSize,
          this.aimAngle,
          this.config.juice.dashGhostLifeSec,
          this.dashDir.x,
        );
      }

      const speed = this.config.player.dash.speed;
      this.moveVx = this.dashDir.x * speed;
      this.moveVy = this.dashDir.y * speed;
      this.moveSpeedRatio = 1;
      moveEntityWithCollisions(
        this,
        this.moveVx * dt,
        this.moveVy * dt,
        solidRects,
        this.config,
      );
      this.isMoving = true;
      return;
    }

    const speedFactor = this.attackRecoveryTimer > 0 ? 0.68 : (this.isRepairing ? 0.35 : 1.0);
    const maxSpeed = this.config.player.speed * speedFactor;
    const hasInput = move.x !== 0 || move.y !== 0;

    // Accélération et freinage courts et nerveux : sensation de poids au sol, zéro glissade et zéro sautillement !
    const targetVx = hasInput ? move.x * maxSpeed : 0;
    const targetVy = hasInput ? move.y * maxSpeed : 0;
    const blendRate = hasInput ? 20 : 24;
    const alpha = 1 - Math.exp(-blendRate * dt);
    this.moveVx += (targetVx - this.moveVx) * alpha;
    this.moveVy += (targetVy - this.moveVy) * alpha;

    const currentSpeed = Math.hypot(this.moveVx, this.moveVy);
    if (!hasInput && currentSpeed < 8) {
      this.moveVx = 0;
      this.moveVy = 0;
    }

    const effectiveSpeed = Math.hypot(this.moveVx, this.moveVy);
    this.isMoving = hasInput || effectiveSpeed > 18;
    this.moveSpeedRatio = Math.min(1, effectiveSpeed / Math.max(1, this.config.player.speed));

    // Légère inclinaison naturelle dans le sens du déplacement
    const targetLean = (this.moveVx / Math.max(1, this.config.player.speed)) * 0.055;
    this.moveLeanX += (targetLean - this.moveLeanX) * (1 - Math.exp(-14 * dt));

    if (this.isRepairing) {
      this.repairAnimTime += dt;
    } else {
      this.repairAnimTime = 0;
    }

    if (effectiveSpeed > 1) {
      moveEntityWithCollisions(
        this,
        this.moveVx * dt,
        this.moveVy * dt,
        solidRects,
        this.config,
      );
      this.walkCycleTime += dt * Math.max(0.35, this.moveSpeedRatio);

      // Poussière de botte & bruit de pas synchronisés sur chaque pose de pied réelle (cadence naturelle 6.2 pas/s)
      const stepHalf = Math.floor(this.walkCycleTime * 6.2);
      if (stepHalf !== this._lastStepHalf && this.moveSpeedRatio > 0.25) {
        this._lastStepHalf = stepHalf;
        const footOffsetX = (stepHalf % 2 === 0 ? -5 : 5);
        game.particles.spawnBurst(this.x + footOffsetX, this.y + 20, '#5a667a', 2);
        game.audio.playEffect('footstep');
      }
    } else {
      this._lastStepHalf = -1;
    }

    // Combat : Clic droit = toujours Clé mécanique (CaC) ; Clic gauche = Arme à distance si équipée, sinon Clé mécanique
    if (this.attackCooldownTimer <= 0 && !this.isRepairing) {
      if (input.mouse.rightDown) {
        this.swingWrench(game);
      } else if (input.mouse.leftDown) {
        if (this.rangedWeapon && this.rangedWeapon.ammo > 0) {
          this._fireRangedWeapon(game);
        } else {
          this.swingWrench(game);
        }
      }
    }
  }

  _triggerDash(move, game) {
    const dashCfg = this.config.player.dash;
    const cancelledSomething = this.attackRecoveryTimer > 0 || this.isRepairing;

    if (cancelledSomething) {
      this.attackRecoveryTimer = 0;
      this.isRepairing = false;
      this.lastDashCancelFlag = true;
    }

    if (move.x !== 0 || move.y !== 0) {
      this.dashDir = { x: move.x, y: move.y };
    } else {
      this.dashDir = { x: Math.cos(this.aimAngle), y: Math.sin(this.aimAngle) };
    }

    this.dashTimer = dashCfg.durationSec;
    this.dashIFrameTimer = dashCfg.iFramesSec;
    this.dashCooldownTimer = dashCfg.cooldownSec;
    this.dashBufferTimer = 0;
    this.dashGhostTimer = 0;

    game.audio.playEffect(cancelledSomething ? 'dash_cancel' : 'dash');
    // Particules de pâte à modeler (orange combinaison, gris duct-tape & substance alien verte)
    const hb = this.config.palette.heroVariationB;
    game.particles.spawnBurst(this.x, this.y + 8, hb?.suitBase ?? '#c85a20', 4);
    game.particles.spawnBurst(this.x, this.y + 4, hb?.ductTape ?? '#b5bec9', 2);
    game.particles.spawnBurst(this.x, this.y, this.config.palette.alienGreenBase, 2);
    if (cancelledSomething && game.spawnFloatingText) {
      game.spawnFloatingText(this.x, this.y - 36, 'DASH-CANCEL', this.config.palette.oxygenBlue);
    }
  }

  // Coup de Clé mécanique (CaC permanent et améliorable)
  swingWrench(game) {
    const wCfg = this.config.weapons.wrench;
    const stats = this.getWrenchStats();

    this.attackCooldownTimer = wCfg.cooldownSec;
    this.attackRecoveryTimer = wCfg.recoveryLockSec;
    this.wrenchSwingTimer = wCfg.swingVisualSec;
    this.wrenchSwingAngle = this.aimAngle;
    this.wrenchSwingDir *= -1;

    game.audio.playEffect('wrench_swing');

    const sectorId = game.shipMap.currentSectorId;
    const halfArc = stats.arcRadians * 0.5;
    let hitAny = false;

    for (const enemy of game.enemies) {
      if (enemy.sectorId !== sectorId || !enemy.alive) continue;
      const dist = distanceBetween(this, enemy);
      const hitReach = stats.range + (enemy.spriteSize?.w ?? 48) * 0.36;
      if (dist > hitReach) continue;

      const angleToEnemy = Math.atan2(enemy.y - this.y, enemy.x - this.x);
      const diff = Math.abs(normalizeAngle(angleToEnemy - this.aimAngle));
      if (diff <= halfArc || dist < 34) {
        const dealt = enemy.takeDamage(stats.damage, game, angleToEnemy, this.config.combat.knockback.wrenchImpulse);
        if (dealt) {
          hitAny = true;
        }
      }
    }

    if (hitAny) {
      game.audio.playEffect('wrench_hit');
      game.camera.addShake(3.2, 0.09);
      game.particles.spawnBurst(
        this.x + Math.cos(this.aimAngle) * 38,
        this.y + Math.sin(this.aimAngle) * 38,
        this.config.palette.metalBevel,
        6,
      );
    }
  }

  _fireRangedWeapon(game) {
    const w = this.rangedWeapon;
    if (!w || w.ammo <= 0) return;

    this.attackCooldownTimer = w.fireCooldownSec;
    this.attackRecoveryTimer = w.recoveryLockSec;
    this.weaponRecoil = 1.0;
    this.muzzleFlashTimer = 0.07;
    this.muzzleFlashColor = w.color || '#84e5ff';
    this.muzzleFlashAngle = this.aimAngle;
    w.ammo -= 1;

    const muzzleDist = 34;
    const px = this.x + Math.cos(this.aimAngle) * muzzleDist;
    const py = this.y + 5 + Math.sin(this.aimAngle) * muzzleDist;
    const pellets = w.pellets ?? 1;
    const spread = w.spreadRad ?? 0;

    for (let i = 0; i < pellets; i++) {
      const offset = pellets === 1
        ? (Math.random() - 0.5) * spread
        : ((i / (pellets - 1)) - 0.5) * spread * 2;
      game.projectiles.push(
        new Projectile({
          x: px,
          y: py,
          angle: this.aimAngle + offset,
          speed: w.projectileSpeed,
          range: w.projectileRange,
          damage: w.damage,
          owner: 'player',
          color: w.color,
          weaponId: w.id,
        }),
      );
    }
    game.audio.playEffect(`shoot_${w.id}`);

    // Hook optionnel onFire pour futures armes classiques vs rares
    if (typeof w.hooks?.onFire === 'function') {
      w.hooks.onFire(this, game);
    }

    // Arme temporaire épuisée -> retour automatique à la clé mécanique
    if (w.ammo <= 0) {
      this.rangedWeapon = null;
      game.spawnFloatingText?.(this.x, this.y - 36, 'CLÉ MÉCANIQUE', this.config.palette.metalBevel);
      game.showToast('Munitions épuisées — retour à la clé mécanique.');
    }
  }
}
