// src/world/npcQuestSystem.js — Système de PNJ donneurs de quêtes (UNIT-8, GLORP, BEEP-O2),
// remise de pièce et ouverture de trappes cachées offrant un boost unique (Vie +2, Clé Niv.4, Bouclier EM Niv.4).

import { LOOT_CATEGORIES, ROOM_TYPES } from '../config.js';
import { distanceBetween } from '../core/collision.js';
import { Pickup } from '../entities/pickup.js';

function getBoundsRect(b) {
  return {
    x: b?.x ?? 0,
    y: b?.y ?? 0,
    w: b?.width ?? b?.w ?? 1280,
    h: b?.height ?? b?.h ?? 720,
  };
}

function isSpotSafe(x, y, sector, existingSpots = []) {
  const b = getBoundsRect(sector.bounds);
  const marginX = 148;
  const marginY = 142;
  if (x < b.x + marginX || x > b.x + b.w - marginX) return false;
  if (y < b.y + marginY || y > b.y + b.h - marginY) return false;

  for (const wall of sector.walls ?? []) {
    if (
      x >= wall.x - 56 && x <= wall.x + wall.w + 56 &&
      y >= wall.y - 56 && y <= wall.y + wall.h + 56
    ) {
      return false;
    }
  }
  for (const door of sector.doors ?? []) {
    const dx = door.x + door.w * 0.5;
    const dy = door.y + door.h * 0.5;
    if (Math.hypot(x - dx, y - dy) < 125) return false;
  }
  for (const br of sector.breaches ?? []) {
    if (Math.hypot(x - br.x, y - br.y) < 105) return false;
  }
  for (const ch of sector.chests ?? []) {
    if (Math.hypot(x - ch.x, y - ch.y) < 95) return false;
  }
  if (sector.labDepositConsole && Math.hypot(x - sector.labDepositConsole.x, y - sector.labDepositConsole.y) < 110) {
    return false;
  }
  if (sector.commandConsole && Math.hypot(x - sector.commandConsole.x, y - sector.commandConsole.y) < 110) {
    return false;
  }
  for (const spot of existingSpots) {
    if (Math.hypot(x - spot.x, y - spot.y) < 88) return false;
  }
  return true;
}

function findNpcAndHatchSpots(sector) {
  const b = getBoundsRect(sector.bounds);
  const cx = b.x + b.w * 0.5;
  const cy = b.y + b.h * 0.5;

  // Paires candidates (PNJ + Trappe cachée discrète juste à côté sur le sol)
  const candidatePairs = [
    { npc: { x: cx - 190, y: cy - 110 }, hatch: { x: cx - 95, y: cy - 115 } },
    { npc: { x: cx + 190, y: cy - 110 }, hatch: { x: cx + 95, y: cy - 115 } },
    { npc: { x: cx - 190, y: cy + 105 }, hatch: { x: cx - 95, y: cy + 110 } },
    { npc: { x: cx + 190, y: cy + 105 }, hatch: { x: cx + 95, y: cy + 110 } },
    { npc: { x: cx - 250, y: cy },       hatch: { x: cx - 155, y: cy + 10 } },
    { npc: { x: cx + 250, y: cy },       hatch: { x: cx + 155, y: cy + 10 } },
    { npc: { x: cx,       y: cy - 125 }, hatch: { x: cx + 95,  y: cy - 120 } },
    { npc: { x: cx,       y: cy + 120 }, hatch: { x: cx - 95,  y: cy + 115 } },
  ];

  for (const pair of candidatePairs) {
    if (isSpotSafe(pair.npc.x, pair.npc.y, sector) && isSpotSafe(pair.hatch.x, pair.hatch.y, sector, [pair.npc])) {
      return pair;
    }
  }

  // Fallback garanti au centre-gauche / centre-droit de la salle
  return {
    npc: { x: cx - 64, y: cy - 30 },
    hatch: { x: cx + 48, y: cy - 30 },
  };
}

export class NpcQuestSystem {
  constructor(config) {
    this.config = config;
    this.npcs = [];
    this.hatches = [];
    this.activeDialogueNpcId = null;
    this.dialogueTimer = 0;

    // Compteurs globaux de progression de la run (évite tout blocage si accompli avant de rencontrer le PNJ)
    this.progressStats = {
      breaches_repaired: 0,
      enemies_killed: 0,
      spitters_killed: 0,
      bosses_defeated: 0,
    };
  }

  placeForShip(shipMap) {
    this.npcs = [];
    this.hatches = [];
    this.activeDialogueNpcId = null;
    this.dialogueTimer = 0;
    this.progressStats = {
      breaches_repaired: 0,
      enemies_killed: 0,
      spitters_killed: 0,
      bosses_defeated: 0,
    };

    const roster = this.config.npcs?.roster ?? [];
    if (roster.length === 0) return;

    const allSectors = Object.values(shipMap.sectors);
    const normalSectors = allSectors.filter((s) => s.type === ROOM_TYPES.NORMAL);
    const usedSectorIds = new Set();

    const pickSectorForNpc = (def) => {
      const pool = normalSectors.filter((s) => !usedSectorIds.has(s.id));
      const fallbackPool = allSectors.filter(
        (s) => !usedSectorIds.has(s.id) && s.id !== shipMap.startSectorId && s.type !== ROOM_TYPES.BOSS,
      );
      const candidates = pool.length > 0 ? pool : fallbackPool;
      if (candidates.length === 0) return shipMap.sectors[shipMap.startSectorId];

      let best = candidates[0];
      let bestScore = -Infinity;

      for (const sec of candidates) {
        let score = 0;
        if (def.placementWing === 'command_cargo') {
          // Début de run : Soute / Commandement, profondeur 1-2
          if (sec.themeId === 'command_cargo') score += 12;
          score -= Math.abs((sec.depth ?? 1) - 1.5) * 4;
        } else if (def.placementWing === 'medical_tech') {
          // Milieu de run : Médical / Technique, profondeur 2-4
          if (sec.themeId === 'medical_tech') score += 12;
          score -= Math.abs((sec.depth ?? 3) - 3.0) * 3;
        } else {
          // Fin du milieu / approche Réacteur : avant le Boss final
          if (sec.themeId === 'reactor_core') score += 13;
          else if (sec.themeId === 'medical_tech') score += 6;
          score += Math.min(6, sec.depth ?? 0) * 1.4;
        }
        // Préfère des salles pas trop encombrées de brèches
        score -= (sec.breaches?.length ?? 0) * 1.2;

        if (score > bestScore) {
          bestScore = score;
          best = sec;
        }
      }
      return best;
    };

    for (const def of roster) {
      const sector = pickSectorForNpc(def);
      if (!sector) continue;
      usedSectorIds.add(sector.id);

      const spots = findNpcAndHatchSpots(sector);
      const hatchId = `hatch_${def.id}`;

      const npc = {
        ...def,
        sectorId: sector.id,
        x: spots.npc.x,
        y: spots.npc.y,
        hatchId,
        state: 'available', // 'available' | 'active' | 'piece_given' | 'completed'
        discovered: false,
        cheerTimer: 0,
      };

      const hatch = {
        id: hatchId,
        npcId: def.id,
        sectorId: sector.id,
        x: spots.hatch.x,
        y: spots.hatch.y,
        pieceLabel: def.pieceLabel,
        boostType: def.boostType,
        boostLabel: def.boostLabel,
        accentColor: def.accentColor,
        unlocked: false,   // Déverrouillée dès que le PNJ remet la pièce
        opened: false,     // Trappe physiquement ouverte par le joueur avec la pièce
        claimed: false,    // Boost récupéré
        openAnimTimer: 0,
      };

      this.npcs.push(npc);
      this.hatches.push(hatch);
    }
  }

  recordEvent(type, amount = 1) {
    if (type in this.progressStats) {
      this.progressStats[type] += amount;
    }
  }

  getQuestProgress(npc) {
    const current = this.progressStats[npc.questType] ?? 0;
    return {
      current: Math.min(npc.targetCount, current),
      target: npc.targetCount,
      ready: current >= npc.targetCount,
    };
  }

  getSectorNpcs(sectorId) {
    return this.npcs.filter((n) => n.sectorId === sectorId);
  }

  getSectorHatches(sectorId) {
    return this.hatches.filter((h) => h.sectorId === sectorId);
  }

  getHatchForNpc(npc) {
    return this.hatches.find((h) => h.id === npc.hatchId) ?? null;
  }

  getActiveQuests() {
    return this.npcs.filter((n) => n.state === 'active' || n.state === 'piece_given');
  }

  getActiveDialogueNpc() {
    if (!this.activeDialogueNpcId) return null;
    return this.npcs.find((n) => n.id === this.activeDialogueNpcId) ?? null;
  }

  getDialogueText(npc) {
    const prog = this.getQuestProgress(npc);
    if (npc.state === 'available') {
      return prog.ready ? npc.dialogueComplete : npc.dialogueOffer;
    }
    if (npc.state === 'active') {
      if (prog.ready) return npc.dialogueComplete;
      const rem = Math.max(1, prog.target - prog.current);
      return npc.dialogueProgress.replace('{rem}', String(rem));
    }
    if (npc.state === 'piece_given') {
      return `Utilise la ${npc.pieceLabel} sur la trappe cachée juste à côté [E] !`;
    }
    return npc.dialogueDone;
  }

  update(dt, game) {
    const sectorId = game.shipMap.currentSectorId;
    const player = game.player;

    for (const npc of this.npcs) {
      if (npc.sectorId === sectorId) {
        npc.discovered = true;
      }
      if (npc.cheerTimer > 0) {
        npc.cheerTimer = Math.max(0, npc.cheerTimer - dt);
      }
    }

    for (const hatch of this.hatches) {
      if (hatch.openAnimTimer > 0) {
        hatch.openAnimTimer = Math.max(0, hatch.openAnimTimer - dt);
      }
    }

    // Ferme automatiquement la bulle de dialogue si le joueur s'éloigne ou change de salle
    const activeNpc = this.getActiveDialogueNpc();
    if (activeNpc) {
      const maxDist = this.config.npcs?.dialogueAutoHideDist ?? 175;
      if (activeNpc.sectorId !== sectorId || distanceBetween(player, activeNpc) > maxDist) {
        this.activeDialogueNpcId = null;
      }
    }
  }

  tryInteract(game) {
    const sectorId = game.shipMap.currentSectorId;
    const player = game.player;
    const npcRange = this.config.npcs?.interactRange ?? 86;
    const hatchRange = this.config.npcs?.hatchInteractRange ?? 76;

    // Choisit l'élément interactif le plus proche (PNJ ou Trappe cachée) pour éviter toute ambiguïté
    let bestNpc = null;
    let bestNpcDist = Infinity;
    for (const npc of this.getSectorNpcs(sectorId)) {
      const d = distanceBetween(player, npc);
      if (d <= npcRange && d < bestNpcDist) {
        bestNpcDist = d;
        bestNpc = npc;
      }
    }

    let bestHatch = null;
    let bestHatchDist = Infinity;
    for (const hatch of this.getSectorHatches(sectorId)) {
      if (hatch.opened && hatch.claimed) continue;
      const d = distanceBetween(player, hatch);
      if (d <= hatchRange && d < bestHatchDist) {
        bestHatchDist = d;
        bestHatch = hatch;
      }
    }

    if (bestHatch && (!bestNpc || bestHatchDist < bestNpcDist || (bestHatch.unlocked && !bestHatch.opened))) {
      if (!bestHatch.unlocked) {
        const ownerNpc = this.npcs.find((n) => n.id === bestHatch.npcId);
        game.audio.playEffect('door_locked');
        game.spawnFloatingText?.(bestHatch.x, bestHatch.y - 30, 'PIÈCE REQUISE', this.config.palette.lockAmber);
        game.showToast(
          ownerNpc
            ? `Trappe verrouillée — aidez ${ownerNpc.name} pour obtenir la ${bestHatch.pieceLabel}.`
            : 'Trappe cachée verrouillée.',
        );
        player.triggerInteractAnim?.(bestHatch.x, bestHatch.y, 'chest');
        return true;
      }
      this._openHatchAndGrantBoost(bestHatch, game);
      return true;
    }

    if (bestNpc) {
      const npc = bestNpc;
      player.triggerInteractAnim?.(npc.x, npc.y, 'npc');
      const prog = this.getQuestProgress(npc);

      if (npc.state === 'available') {
        if (prog.ready) {
          this._grantPieceAndUnlockHatch(npc, game);
        } else {
          npc.state = 'active';
          npc.cheerTimer = 0.45;
          this.activeDialogueNpcId = npc.id;
          game.audio.playEffect(`npc_${npc.id}`, { x: npc.x, y: npc.y, playerX: player.x, playerY: player.y });
          game.spawnFloatingText?.(npc.x, npc.y - 46, 'QUÊTE ACCEPTÉE', npc.accentColor);
          game.showToast(`${npc.name} : ${npc.questObjectiveText}`);
        }
        return true;
      }

      if (npc.state === 'active') {
        if (prog.ready) {
          this._grantPieceAndUnlockHatch(npc, game);
        } else {
          this.activeDialogueNpcId = (this.activeDialogueNpcId === npc.id) ? null : npc.id;
          game.audio.playEffect(`npc_${npc.id}`, { x: npc.x, y: npc.y, playerX: player.x, playerY: player.y });
        }
        return true;
      }

      this.activeDialogueNpcId = (this.activeDialogueNpcId === npc.id) ? null : npc.id;
      game.audio.playEffect(`npc_${npc.id}`, { x: npc.x, y: npc.y, playerX: player.x, playerY: player.y });
      return true;
    }

    return false;
  }

  _grantPieceAndUnlockHatch(npc, game) {
    npc.state = 'piece_given';
    npc.cheerTimer = 0.9;
    this.activeDialogueNpcId = npc.id;

    const hatch = this.getHatchForNpc(npc);
    if (hatch) {
      hatch.unlocked = true;
      game.particles.spawnBurst(hatch.x, hatch.y, npc.accentColor, 14);
    }

    game.audio.playEffect('room_unlocked');
    game.particles.spawnBurst(npc.x, npc.y - 10, this.config.palette.upgradeGold, 12);
    game.spawnFloatingText?.(npc.x, npc.y - 48, `+ ${npc.pieceLabel.toUpperCase()} !`, this.config.palette.upgradeGold);
    game.showToast(`${npc.name} vous remet la ${npc.pieceLabel} ! Ouvrez la trappe cachée [E].`);
  }

  _openHatchAndGrantBoost(hatch, game) {
    hatch.opened = true;
    hatch.claimed = true;
    hatch.openAnimTimer = 0.7;

    const ownerNpc = this.npcs.find((n) => n.id === hatch.npcId);
    if (ownerNpc) {
      ownerNpc.state = 'completed';
      ownerNpc.cheerTimer = 0.9;
    }
    if (this.activeDialogueNpcId === hatch.npcId) {
      this.activeDialogueNpcId = null;
    }

    const player = game.player;
    player.triggerInteractAnim?.(hatch.x, hatch.y, 'lab');
    game.audio.playEffect('hatch_open', { x: hatch.x, y: hatch.y, playerX: player.x, playerY: player.y });
    game.camera.addShake(4.5, 0.16);
    game.particles.spawnBurst(hatch.x, hatch.y, this.config.palette.upgradeGold, 16);
    game.particles.spawnBurst(hatch.x, hatch.y - 6, hatch.accentColor, 10);

    if (hatch.boostType === 'max_hearts_plus2') {
      // Boost unique PNJ 2 (GLORP) : +2 Cœurs Max permanents + soin complet !
      player.maxHearts = Math.min(10, player.maxHearts + 2);
      player.healFull();
      game.spawnFloatingText?.(hatch.x, hatch.y - 36, '+2 CŒURS MAX & SOIN !', this.config.palette.alienGreenGlow);
      game.showToast(`Trappe ouverte : ${player.maxHearts} cœurs max + santé restaurée à 100 % !`);
    } else if (hatch.boostType === 'wrench_max_lvl4') {
      // Boost unique PNJ 1 (UNIT-8) : Clé Mécanique directe Niv. 4 (ou arme rare si déjà Niv. 4)
      const maxLvl = this.config.weapons.wrench.maxLevel;
      if (player.wrenchLevel < maxLvl) {
        player.wrenchLevel = maxLvl;
        game.spawnFloatingText?.(hatch.x, hatch.y - 36, 'CLÉ MÉCANIQUE NIV. 4 !', this.config.palette.upgradeGold);
        game.showToast('Trappe ouverte : Clé mécanique surchargée au Niveau 4 (max) !');
      } else {
        const rareDef = this.config.weapons.ranged.heavy_rail;
        game.pickups.push(
          new Pickup({
            x: hatch.x,
            y: hatch.y + 30,
            sectorId: hatch.sectorId,
            category: LOOT_CATEGORIES.RANGED_WEAPON,
            weaponDef: rareDef,
            ammo: rareDef.maxAmmo,
          }),
        );
        game.spawnFloatingText?.(hatch.x, hatch.y - 36, 'ARME RARE !', this.config.palette.upgradeGold);
        game.showToast('Trappe ouverte : Canon Rail lourd rare déposé !');
      }
    } else if (hatch.boostType === 'shield_max_lvl4') {
      // Boost unique PNJ 3 (BEEP-O2) : Bouclier EM direct Niv. 4 (×0.40 plafond maximal) + soin +2 cœurs
      const maxShield = this.config.combat.armor.emShield.maxLevel;
      player.emShieldLevel = maxShield;
      player.healHearts(2);
      const mult = (1 - player.getArmorReduction()).toFixed(2);
      game.spawnFloatingText?.(hatch.x, hatch.y - 36, `BOUCLIER NIV. 4 (×${mult}) !`, this.config.palette.shieldEm);
      game.showToast(`Trappe ouverte : Bouclier électromagnétique Niveau 4 (×${mult}) + 2 cœurs !`);
    }
  }
}
