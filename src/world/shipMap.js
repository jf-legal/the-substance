// src/world/shipMap.js — Carte procédurale seedée, repositionnement malin des ennemis à l'entrée,
// découverte subtile du Labo caché, marqueurs de ressources minimap & verrou combat.

import { LOOT_CATEGORIES } from '../config.js';
import { generateProceduralShip } from './shipGenerator.js';
import { RoomNavigationManager } from './navigation.js';
import { distanceBetween, getReducedHitbox, rectsOverlap } from '../core/collision.js';
import { Pickup } from '../entities/pickup.js';

const OPPOSITE_SIDE = Object.freeze({
  left: 'right',
  right: 'left',
  top: 'bottom',
  bottom: 'top',
});

export class ShipMap {
  constructor(config, seed = null) {
    this.config = config;
    const generated = generateProceduralShip(config, seed);

    this.seed = generated.seed;
    this.sectors = generated.sectors;
    this.sectorOrder = Object.keys(this.sectors);
    this.startSectorId = generated.startSectorId;
    this.laboSectorId = generated.laboSectorId;
    this.commandSectorId = generated.commandSectorId;
    this.bossSectorIds = generated.bossSectorIds;
    this.treasureSectorIds = generated.treasureSectorIds;
    this.maxDepth = generated.maxDepth;
    this.generationReport = generated.report;

    this.currentSectorId = this.startSectorId;
    this.doorCooldown = 0;
    this.bumpFeedbackTimer = 0;

    this.visitedSectors = new Set([this.startSectorId]);
    this.discoveredHiddenDoors = new Set();

    this.combatLockBypassedSectors = new Set();
    this._wasCombatLocked = new Map();
    this.navigation = new RoomNavigationManager(this.sectors, config);

    for (const sector of Object.values(this.sectors)) {
      for (const door of sector.doors) {
        door.bumpFlashTimer = 0;
        if (!door.side) {
          door.side = this._inferDoorSide(door, sector.bounds);
        }
      }
    }
  }

  get currentSector() {
    return this.sectors[this.currentSectorId];
  }

  isSectorVisited(sectorId) {
    return this.visitedSectors.has(sectorId);
  }

  getRoomUncollectedResources(sectorId, game) {
    const sector = this.sectors[sectorId];
    if (!sector) return { hasVials: false, hasChests: false, hasGear: false };

    let hasVials = false;
    let hasGear = false;
    for (const p of game.pickups) {
      if (!p.alive || p.sectorId !== sectorId) continue;
      if (p.isVial()) hasVials = true;
      else if (p.isRangedWeapon() || p.category === LOOT_CATEGORIES.UPGRADE) hasGear = true;
    }

    const hasChests = (sector.chests ?? []).some((c) => !c.opened);
    return { hasVials, hasChests, hasGear };
  }

  // [Étape 5] Repositionne intelligemment tout ennemi trop proche du sas d'entrée dans une bande mi-salle
  repositionEnemiesForEntry(sectorId, entryX, entryY, game) {
    const sector = this.sectors[sectorId];
    if (!sector || !game?.enemies) return;

    const entryCfg = this.config.combat.roomEntry;
    const minDist = entryCfg.minEnemyDistFromEntry;
    const bandMin = entryCfg.idealEnemyBandMin;
    const bandMax = entryCfg.idealEnemyBandMax;
    const walls = sector.walls;
    const bounds = sector.bounds;

    const roomEnemies = game.enemies.filter((e) => e.sectorId === sectorId && e.alive && !e.isBoss);
    const isSpotClear = (cx, cy, self) => {
      if (cx < 120 || cx > bounds.width - 120 || cy < 120 || cy > bounds.height - 120) return false;
      for (const w of walls) {
        if (cx >= w.x - 36 && cx <= w.x + w.w + 36 && cy >= w.y - 36 && cy <= w.y + w.h + 36) return false;
      }
      for (const other of roomEnemies) {
        if (other === self) continue;
        if (Math.hypot(cx - other.x, cy - other.y) < 78) return false;
      }
      return true;
    };

    for (const enemy of roomEnemies) {
      const dist = Math.hypot(enemy.x - entryX, enemy.y - entryY);
      if (dist >= minDist) continue;

      let best = null;
      let bestScore = -Infinity;

      // Échantillonne une couronne équilibrée (hors sas mais sans tout repousser au fond)
      for (let r = bandMin; r <= bandMax; r += 55) {
        for (let step = 0; step < 16; step++) {
          const angle = (Math.PI * 2 * step) / 16;
          const cx = entryX + Math.cos(angle) * r;
          const cy = entryY + Math.sin(angle) * r;
          if (!isSpotClear(cx, cy, enemy)) continue;

          // Privilégie la bande mi-salle (~380 px) et la proximité avec la position initiale de l'ennemi
          const distFromIdeal = Math.abs(r - (bandMin + bandMax) * 0.5);
          const distFromOld = Math.hypot(cx - enemy.x, cy - enemy.y);
          const score = 1000 - distFromIdeal * 1.4 - distFromOld * 0.35;
          if (score > bestScore) {
            bestScore = score;
            best = { x: cx, y: cy };
          }
        }
      }

      if (best) {
        enemy.x = best.x;
        enemy.y = best.y;
      }
    }
  }

  _inferDoorSide(door, bounds) {
    const cx = door.x + door.w * 0.5;
    const cy = door.y + door.h * 0.5;
    const dLeft = cx;
    const dRight = bounds.width - cx;
    const dTop = cy;
    const dBottom = bounds.height - cy;
    const min = Math.min(dLeft, dRight, dTop, dBottom);
    if (min === dLeft) return 'left';
    if (min === dRight) return 'right';
    if (min === dTop) return 'top';
    return 'bottom';
  }

  _computeDoorEntrySpawn(targetSector, fromSectorId, exitSide) {
    const expectedSide = exitSide ? OPPOSITE_SIDE[exitSide] : null;
    const returnDoor =
      targetSector.doors.find((d) => d.targetSector === fromSectorId) ??
      (expectedSide ? targetSector.doors.find((d) => d.side === expectedSide) : null);

    if (!returnDoor) {
      return { ...targetSector.spawn };
    }

    const clearance = this.config.ship.doorSpawnClearance ?? 62;
    const side = returnDoor.side ?? this._inferDoorSide(returnDoor, targetSector.bounds);
    const doorCx = returnDoor.x + returnDoor.w * 0.5;
    const doorCy = returnDoor.y + returnDoor.h * 0.5;

    let x = doorCx;
    let y = doorCy;

    if (side === 'right') x = returnDoor.x - clearance;
    else if (side === 'left') x = returnDoor.x + returnDoor.w + clearance;
    else if (side === 'bottom') y = returnDoor.y - clearance;
    else if (side === 'top') y = returnDoor.y + returnDoor.h + clearance;

    const margin = 76;
    x = Math.max(margin, Math.min(targetSector.bounds.width - margin, x));
    y = Math.max(margin, Math.min(targetSector.bounds.height - margin, y));
    return { x, y };
  }

  setSector(sectorId, player, camera, entryOptions = null, game = null) {
    if (!this.sectors[sectorId]) return false;
    this.currentSectorId = sectorId;
    this.visitedSectors.add(sectorId);

    const targetSector = this.currentSector;
    const spawn = entryOptions?.fromSectorId
      ? this._computeDoorEntrySpawn(targetSector, entryOptions.fromSectorId, entryOptions.exitSide)
      : targetSector.spawn;

    player.x = spawn.x;
    player.y = spawn.y;
    player.kbVx = 0;
    player.kbVy = 0;
    this.doorCooldown = 0.45;

    if (game) {
      this.repositionEnemiesForEntry(sectorId, player.x, player.y, game);
      game.onRoomEntered?.(sectorId);
    }

    if (camera) {
      camera.snapTo(player, targetSector.bounds);
    }
    return true;
  }

  getNextSectorId() {
    const idx = this.sectorOrder.indexOf(this.currentSectorId);
    const nextIdx = (idx + 1) % this.sectorOrder.length;
    return this.sectorOrder[nextIdx];
  }

  getSolidRects() {
    return this.currentSector.walls;
  }

  getEnemyNavigationDir(enemy, targetX, targetY) {
    return this.navigation.getDirection(this.currentSector, enemy, targetX, targetY);
  }

  getActiveEnemyCount(game, sectorId = this.currentSectorId) {
    let count = 0;
    for (const enemy of game.enemies) {
      if (enemy.sectorId === sectorId && enemy.alive) count += 1;
    }
    return count;
  }

  isCombatLockBypassed(sectorId = this.currentSectorId) {
    return this.combatLockBypassedSectors.has(sectorId);
  }

  isRoomCombatLocked(game, sectorId = this.currentSectorId) {
    if (!this.config.combat.roomLock.lockExitsWhileEnemiesAlive) return false;
    if (this.combatLockBypassedSectors.has(sectorId)) return false;
    return this.getActiveEnemyCount(game, sectorId) > 0;
  }

  forceUnlockRoomCombat(sectorId = this.currentSectorId) {
    this.combatLockBypassedSectors.add(sectorId);
  }

  getDoorBlockReason(door, game, sectorId = this.currentSectorId) {
    if (this.isRoomCombatLocked(game, sectorId)) {
      return 'combat';
    }
    if (door.locked) {
      return 'progression';
    }
    return null;
  }

  refreshLocks(game) {
    const commandUnlocked = game.extractionSystem.isCommandRoomUnlocked();

    for (const sector of Object.values(this.sectors)) {
      for (const door of sector.doors) {
        if (!door.unlockBy) continue;
        if (door.unlockBy === 'antidote_70' && commandUnlocked) {
          door.locked = false;
        }
      }
    }

    const sectorId = this.currentSectorId;
    const nowLocked = this.isRoomCombatLocked(game, sectorId);
    const prevLocked = this._wasCombatLocked.get(sectorId);
    if (prevLocked === true && nowLocked === false && !this.isCombatLockBypassed(sectorId)) {
      game.audio.playEffect('room_unlocked');
      game.showToast('Salle sécurisée : sas déverrouillés !');
      for (const door of this.currentSector.doors) {
        if (!door.locked && !door.hidden) {
          game.particles.spawnBurst(
            door.x + door.w * 0.5,
            door.y + door.h * 0.5,
            this.config.palette.alienGreenLight,
            7,
          );
        }
      }
    }
    this._wasCombatLocked.set(sectorId, nowLocked);
  }

  tryOpenNearbyChest(player, game) {
    const chests = this.currentSector.chests ?? [];
    const range = this.config.ship.chestInteractRange;
    for (const chest of chests) {
      if (chest.opened) continue;
      if (distanceBetween(player, chest) <= range) {
        chest.opened = true;
        const wDef = this.config.weapons.ranged[chest.weaponId];
        if (wDef) {
          game.pickups.push(
            new Pickup({
              x: chest.x,
              y: chest.y + 30,
              sectorId: this.currentSectorId,
              category: LOOT_CATEGORIES.RANGED_WEAPON,
              weaponDef: wDef,
              ammo: wDef.maxAmmo,
            }),
          );
          game.audio.playEffect('chest_open');
          game.particles.spawnBurst(chest.x, chest.y, this.config.palette.upgradeGold, 10);
          game.spawnFloatingText(chest.x, chest.y - 26, wDef.shortLabel, this.config.palette.upgradeGold);
          game.showToast(`Coffre : ${wDef.label}`);
          player.triggerInteractAnim?.(chest.x, chest.y, 'chest');
        }
        return true;
      }
    }
    return false;
  }

  updateDoors(dt, player, game) {
    if (this.doorCooldown > 0) {
      this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    }
    if (this.bumpFeedbackTimer > 0) {
      this.bumpFeedbackTimer = Math.max(0, this.bumpFeedbackTimer - dt);
    }

    const revealDist = this.config.procgen.laboPlacement.secretRevealDistance ?? 84;

    for (const door of this.currentSector.doors) {
      if (door.bumpFlashTimer > 0) {
        door.bumpFlashTimer = Math.max(0, door.bumpFlashTimer - dt);
      }
      // [Étape 5] Découverte plus subtile du passage caché vers le Labo (proche de la cloison)
      if (door.hidden && !this.discoveredHiddenDoors.has(door.targetSector)) {
        const cx = door.x + door.w * 0.5;
        const cy = door.y + door.h * 0.5;
        if (Math.hypot(player.x - cx, player.y - cy) < revealDist) {
          this.discoveredHiddenDoors.add(door.targetSector);
          game.audio.playEffect('secret_found');
          game.spawnFloatingText(cx, cy - 22, 'PASSAGE LABO !', this.config.palette.alienGreenLight);
          game.showToast('Passage secret vers le Labo découvert !');
        }
      }
    }

    if (this.doorCooldown > 0) return;

    const playerBox = getReducedHitbox(player, this.config);
    for (const door of this.currentSector.doors) {
      if (!rectsOverlap(playerBox, door)) continue;

      const blockReason = this.getDoorBlockReason(door, game);
      if (blockReason === 'combat') {
        door.bumpFlashTimer = 0.45;
        if (this.bumpFeedbackTimer <= 0) {
          const remaining = this.getActiveEnemyCount(game);
          this.bumpFeedbackTimer = this.config.combat.roomLock.bumpFeedbackCooldownSec;
          game.audio.playEffect('door_locked');
          game.camera.addShake(3, 0.1);
          game.spawnFloatingText(
            door.x + door.w * 0.5,
            door.y + door.h * 0.5 - 12,
            `BLOQUÉ (${remaining})`,
            this.config.palette.combatLockStroke,
          );
        }
        return;
      }

      if (blockReason === 'progression') {
        door.bumpFlashTimer = 0.4;
        if (this.bumpFeedbackTimer <= 0) {
          this.bumpFeedbackTimer = this.config.combat.roomLock.bumpFeedbackCooldownSec;
          game.audio.playEffect('door_locked');
          const msg = door.unlockBy === 'antidote_70' ? '70 % AU LABO' : 'VERROUILLÉ';
          game.spawnFloatingText(
            door.x + door.w * 0.5,
            door.y + door.h * 0.5 - 12,
            msg,
            this.config.palette.lockAmber,
          );
          if (door.unlockBy === 'antidote_70') {
            game.showToast('Sécurisez 70 % au Labo pour ouvrir la Salle des commandes.');
          }
        }
        return;
      }

      if (door.hidden) {
        this.discoveredHiddenDoors.add(door.targetSector);
      }

      const fromSectorId = this.currentSectorId;
      game.audio.playEffect('door_open');
      this.setSector(
        door.targetSector,
        player,
        game.camera,
        { fromSectorId, exitSide: door.side },
        game,
      );
      game.projectiles.length = 0;
      game.showToast(this.currentSector.label);
      return;
    }
  }
}
