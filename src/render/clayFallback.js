// src/render/clayFallback.js — Façade unifiée du rendu pâte à modeler / stop-motion
// Délègue proprement aux modules spécialisés (héros Variation B, ennemis/boss, salles/brèches, items).

import { drawHeroVariationB } from './heroClayRenderer.js';
import { drawClayEnemy } from './enemiesClayRenderer.js';
import {
  drawClayBreach,
  drawClayChest,
  drawClayCommandConsole,
  drawClayDoor,
  drawClayLabConsole,
  drawClayMetalFloor,
  drawClayMetalWall,
} from './worldClayRenderer.js';
import { drawClayPickup } from './itemsClayRenderer.js';

export function drawMetalFloor(ctx, bounds, tileSize, themePalette) {
  drawClayMetalFloor(ctx, bounds, tileSize, themePalette);
}

export function drawMetalWall(ctx, wall, themePalette) {
  drawClayMetalWall(ctx, wall, themePalette);
}

export function drawDoor(ctx, door, blockReason, remainingEnemies, palette, frameIndex, isHiddenDiscovered = false, themePalette = null) {
  drawClayDoor(ctx, door, blockReason, remainingEnemies, palette, frameIndex, isHiddenDiscovered, themePalette);
}

export function drawChestFallback(ctx, chest, palette, nearPlayer, isRare = false, frameIndex = 0) {
  drawClayChest(ctx, chest, palette, nearPlayer, isRare, frameIndex);
}

export function drawPlayerFallback(ctx, player, palette, frameIndex) {
  drawHeroVariationB(ctx, player, palette, frameIndex);
}

export function drawEnemyFallback(ctx, enemy, palette, frameIndex, isBoss = false, telegraphCfg = null) {
  drawClayEnemy(ctx, enemy, palette, frameIndex, isBoss, telegraphCfg);
}

export function drawBreachFallback(ctx, breach, palette, frameIndex, options = {}) {
  drawClayBreach(ctx, breach, palette, frameIndex, options);
}

export function drawPickupFallback(ctx, pickup, palette, frameIndex, playerHasRanged = false, nearPlayer = false, weaponTiers = null) {
  drawClayPickup(ctx, pickup, palette, frameIndex, playerHasRanged, nearPlayer, weaponTiers);
}

export function drawLabConsoleFallback(ctx, consoleZone, extractionSystem, player, palette, frameIndex) {
  drawClayLabConsole(ctx, consoleZone, extractionSystem, player, palette, frameIndex);
}

export function drawCommandConsoleFallback(ctx, zone, extractionSystem, roomCombatLocked, palette, frameIndex) {
  drawClayCommandConsole(ctx, zone, extractionSystem, roomCombatLocked, palette, frameIndex);
}

// Repères visuels pendant le court freeze d'entrée (~1 s)
export function drawEntryFreezeReadout(ctx, game, palette) {
  const remaining = game.roomEntryFreezeTimer;
  const total = Math.max(0.01, game.config.combat.roomEntry.freezeDurationSec);
  const ratio = Math.max(0, Math.min(1, remaining / total));
  const sectorId = game.shipMap.currentSectorId;

  ctx.save();
  ctx.strokeStyle = palette.oxygenBlue;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(game.player.x, game.player.y, 44, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio);
  ctx.stroke();

  if (game.config.combat.roomEntry.highlightDuringFreeze) {
    ctx.strokeStyle = 'rgba(232, 120, 70, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    for (const enemy of game.enemies) {
      if (enemy.sectorId !== sectorId || !enemy.alive) continue;
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, Math.max(enemy.spriteSize.w, enemy.spriteSize.h) * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  ctx.restore();
}
