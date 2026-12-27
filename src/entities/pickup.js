// src/entities/pickup.js — Fioles de sang alien, armes à distance temporaires (échange propre) & améliorations (clé/bouclier EM/soin)

import { LOOT_CATEGORIES } from '../config.js';
import { Entity } from './entity.js';

export class Pickup extends Entity {
  constructor({
    x,
    y,
    sectorId,
    category,
    vialAmount = 1,
    upgradeDef = null,
    weaponDef = null,
    ammo = null,
    pickupLockSec = 0,
  }) {
    super({
      x,
      y,
      spriteSize: { w: 36, h: 36 },
      hitboxType: 'pickup',
    });
    this.sectorId = sectorId;
    this.category = category;
    this.vialAmount = vialAmount;
    this.upgradeDef = upgradeDef;
    this.weaponDef = weaponDef;
    this.ammo = ammo ?? weaponDef?.maxAmmo ?? 0;
    this.pickupLockTimer = pickupLockSec;
    this.shortLabel = this._computeShortLabel();
  }

  isVial() {
    return this.category === LOOT_CATEGORIES.BOSS_VIAL;
  }

  isRangedWeapon() {
    return this.category === LOOT_CATEGORIES.RANGED_WEAPON;
  }

  update(dt) {
    if (this.pickupLockTimer > 0) {
      this.pickupLockTimer = Math.max(0, this.pickupLockTimer - dt);
    }
  }

  _computeShortLabel() {
    if (this.isRangedWeapon()) {
      return this.weaponDef?.shortLabel ?? 'ARME';
    }
    if (!this.upgradeDef) return '+';
    switch (this.upgradeDef.type) {
      case 'wrench_upgrade':
        return 'CLÉ +1';
      case 'em_shield_upgrade':
        return 'BOUCLIER +1';
      case 'heal_hearts':
        return `+${this.upgradeDef.hearts} ♥`;
      default:
        return '+';
    }
  }

  // Ramassage auto (fioles, améliorations, ou arme à distance si le slot est libre)
  tryAutoPickup(player, game) {
    if (!this.alive || this.pickupLockTimer > 0) return false;

    if (this.isVial()) {
      player.vials += this.vialAmount;
      game.audio.playEffect('pickup_vial');
      game.particles.spawnBurst(this.x, this.y, game.config.palette.alienGreenLight, 8);
      this.alive = false;
      return true;
    }

    if (this.isRangedWeapon()) {
      // Si le slot distance est déjà occupé, on attend [E] pour un échange propre au sol
      if (player.rangedWeapon !== null) {
        return false;
      }
      return this.equipOrSwap(player, game);
    }

    if (this.upgradeDef) {
      if (this.upgradeDef.type === 'wrench_upgrade') {
        const res = player.upgradeWrench();
        game.spawnFloatingText?.(this.x, this.y - 26, `CLÉ NIV.${res.level}`, game.config.palette.upgradeGold);
        game.showToast(res.upgraded ? `Clé mécanique niveau ${res.level} !` : 'Clé mécanique au niveau max.');
      } else if (this.upgradeDef.type === 'em_shield_upgrade') {
        const res = player.upgradeEmShield();
        const mult = (1 - res.currentPercent).toFixed(2);
        game.spawnFloatingText?.(this.x, this.y - 26, `BOUCLIER ×${mult}`, game.config.palette.shieldEm);
        game.showToast(
          res.capped
            ? `Bouclier électromagnétique au plafond (×${mult})`
            : `Bouclier électromagnétique niv.${res.level} (×${mult})`,
        );
      } else if (this.upgradeDef.type === 'heal_hearts') {
        player.healHearts(this.upgradeDef.hearts);
        game.spawnFloatingText?.(this.x, this.y - 26, `+${this.upgradeDef.hearts} ♥`, game.config.palette.heartFull);
      }
      game.audio.playEffect('pickup_upgrade');
      game.particles.spawnBurst(this.x, this.y, game.config.palette.upgradeGold, 8);
    }

    this.alive = false;
    return true;
  }

  // Échange propre via [E] : équipe cette arme et lâche l'ancienne exactement à sa place avec ses munitions
  equipOrSwap(player, game) {
    if (!this.alive || !this.isRangedWeapon() || !this.weaponDef) return false;
    const prev = player.equipRangedWeapon(this.weaponDef, this.ammo, game, { x: this.x, y: this.y });
    game.audio.playEffect('pickup_upgrade');
    game.particles.spawnBurst(this.x, this.y, this.weaponDef.color ?? game.config.palette.upgradeGold, 8);
    game.spawnFloatingText?.(
      this.x,
      this.y - 28,
      prev ? `ÉCHANGE : ${this.weaponDef.shortLabel}` : this.weaponDef.shortLabel,
      this.weaponDef.color ?? game.config.palette.oxygenBlue,
    );
    game.showToast(
      prev
        ? `Arme échangée : ${this.weaponDef.label} (${prev.label} lâchée au sol)`
        : `Équipé : ${this.weaponDef.label}`,
    );
    this.alive = false;
    return true;
  }
}
