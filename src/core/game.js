// src/core/game.js — Boucle principale (dt plafonné à 0.05s), interactions [E] (Labo/coffres/échange arme), évolution bouclier EM

import { GAME_STATES, LOOT_CATEGORIES } from '../config.js';
import { StateMachine } from './stateMachine.js';
import { InputManager } from './input.js';
import { Camera } from './camera.js';
import { AudioManager } from './audio.js';
import { distanceBetween, getReducedHitbox, rectsOverlap } from './collision.js';
import { Renderer } from '../render/renderer.js';
import { ShipMap } from '../world/shipMap.js';
import { BreachSystem } from '../world/breachSystem.js';
import { ExtractionSystem } from '../world/extractionSystem.js';
import { NpcQuestSystem } from '../world/npcQuestSystem.js';
import { Player } from '../entities/player.js';
import { Enemy } from '../entities/enemy.js';
import { Boss } from '../entities/boss.js';
import { Pickup } from '../entities/pickup.js';
import { ParticleSystem } from '../entities/particles.js';
import { Hud } from '../ui/hud.js';
import { Screens } from '../ui/screens.js';
import { IntroComic } from '../ui/introComic.js';
import { DebugTools } from '../debug/debug.js';

export class Game {
  constructor(canvas, config, assetLoader) {
    this.canvas = canvas;
    this.config = config;
    this.assetLoader = assetLoader;

    this.stateMachine = new StateMachine(GAME_STATES.MENU);
    this.input = new InputManager(canvas, config);
    this.camera = new Camera(config.canvas.width, config.canvas.height);
    this.audio = new AudioManager();
    this.renderer = new Renderer(canvas, config, assetLoader);
    this.hud = new Hud(config);
    this.screens = new Screens(config);
    this.introComic = new IntroComic(config);
    this.hasSeenIntro = false;
    this.debug = new DebugTools(config);
    this.particles = new ParticleSystem();

    this.lastTimestamp = 0;
    this.lastDt = 0;
    this.currentFps = 60;
    this.hitStopTimer = 0;
    this.roomEntryFreezeTimer = 0;
    this.arrivalTransitionTimer = 0;
    this.arrivalTransitionTotal = 1.85;
    this._arrivalBurstDone = false;
    this.toastMessage = '';
    this.toastTimer = 0;

    this._initRunData();
  }

  _initRunData(seed = null) {
    this.shipMap = new ShipMap(this.config, seed);
    this.runSeed = this.shipMap.seed;
    const startSpawn = this.shipMap.currentSector.spawn;
    this.player = new Player(startSpawn.x, startSpawn.y, this.config);
    this.breachSystem = new BreachSystem(this.config, this.shipMap.sectors);
    this.extractionSystem = new ExtractionSystem(this.config, this.breachSystem, this.player);
    this.npcQuestSystem = new NpcQuestSystem(this.config);
    this.npcQuestSystem.placeForShip(this.shipMap);

    this.enemies = [];
    this.pickups = [];
    this.projectiles = [];
    this.defeatedBossTiers = new Set();
    this._shieldMilestonesEarned = new Set();
    this.particles.clear();
    this.renderer?.clearRoomCache?.();
    this.hitStopTimer = 0;
    this.roomEntryFreezeTimer = 0;
    this.arrivalTransitionTimer = 0;
    this._arrivalBurstDone = false;

    this._spawnInitialEntities();
    this.camera.snapTo(this.player, this.shipMap.currentSector.bounds);
  }

  // [Étape 5] Freeze d'entrée (~1 s) à l'arrivée dans une salle occupée : lecture claire, aucun coup gratuit
  onRoomEntered(sectorId) {
    const activeCount = this.shipMap.getActiveEnemyCount(this, sectorId);
    if (activeCount > 0) {
      this.roomEntryFreezeTimer = this.config.combat.roomEntry.freezeDurationSec;
      this.audio.playEffect('room_entry');
    } else {
      this.roomEntryFreezeTimer = 0;
    }
  }

  _spawnInitialEntities() {
    for (const sector of Object.values(this.shipMap.sectors)) {
      for (const e of sector.enemies) {
        const stats = this.config.enemies.archetypes[e.archetype];
        if (!stats) continue;
        this.enemies.push(
          new Enemy({
            x: e.x,
            y: e.y,
            sectorId: sector.id,
            archetype: e.archetype,
            stats,
            hasVialLoot: e.hasVialLoot ?? null,
          }),
        );
      }

      if (sector.bossTier) {
        const bossCfg = this.config.bosses[sector.bossTier];
        if (bossCfg) {
          this.enemies.push(
            new Boss({
              x: sector.bounds.width * 0.5,
              y: sector.bounds.height * 0.5,
              sectorId: sector.id,
              tierKey: sector.bossTier,
              bossConfig: bossCfg,
            }),
          );
        }
      }

      for (const p of sector.initialPickups) {
        if (p.kind === 'vial') {
          this.pickups.push(
            new Pickup({
              x: p.x,
              y: p.y,
              sectorId: sector.id,
              category: LOOT_CATEGORIES.BOSS_VIAL,
              vialAmount: p.vialAmount ?? 1,
            }),
          );
        } else if (p.kind === 'upgrade') {
          const upg = this.config.upgrades.catalog[p.upgradeId];
          if (upg) {
            this.pickups.push(
              new Pickup({
                x: p.x,
                y: p.y,
                sectorId: sector.id,
                category: LOOT_CATEGORIES.UPGRADE,
                upgradeDef: upg,
              }),
            );
          }
        }
      }
    }
  }

  // [Étape 3] Évolution progressive du bouclier électromagnétique unique selon la progression
  onProgressionMilestone(kind) {
    let key = null;
    if (kind === 'breach_repaired') {
      const repaired = this.breachSystem.getRepairedCriticalCount();
      if (repaired >= 2 && !this._shieldMilestonesEarned.has('breaches_2')) {
        key = 'breaches_2';
      } else if (repaired >= 5 && !this._shieldMilestonesEarned.has('breaches_5')) {
        key = 'breaches_5';
      }
    } else if (kind === 'boss_defeated') {
      const bosses = this.defeatedBossTiers.size;
      const bossKey = `boss_${bosses}`;
      if (bosses > 0 && !this._shieldMilestonesEarned.has(bossKey)) {
        key = bossKey;
      }
    }

    if (key) {
      this._shieldMilestonesEarned.add(key);
      const res = this.player.upgradeEmShield();
      if (res.upgraded) {
        const mult = (1 - res.currentPercent).toFixed(2);
        this.spawnFloatingText(this.player.x, this.player.y - 44, `BOUCLIER ×${mult}`, this.config.palette.shieldEm);
        this.showToast(`Bouclier électromagnétique évolué : niv.${res.level} (×${mult})`);
      }
    }
  }

  spawnBreachReinforcements(sectorId, enemyDefs, sourceBreach, options = {}) {
    const { spawnGraceSec = 0.5 } = options;
    let spawned = 0;
    const count = enemyDefs.length;

    enemyDefs.forEach((def, idx) => {
      const stats = this.config.enemies.archetypes[def.archetype];
      if (!stats) return;
      const spreadAngle = (Math.PI * 2 * idx) / Math.max(1, count);
      const offset = count > 1 ? 26 : 0;
      const sx = sourceBreach.x + Math.cos(spreadAngle) * offset;
      const sy = sourceBreach.y + Math.sin(spreadAngle) * offset;

      this.enemies.push(
        new Enemy({
          x: sx,
          y: sy,
          sectorId,
          archetype: def.archetype,
          stats,
          spawnGraceSec,
        }),
      );
      this.particles.spawnBurst(sx, sy, this.config.palette.alienGreenLight, 10);
      spawned += 1;
    });

    if (spawned > 0) {
      this.audio.playEffect('reinforcement');
      this.camera.addShake(4.5, 0.18);
    }
  }

  triggerHitStop(durationSec) {
    this.hitStopTimer = Math.max(this.hitStopTimer, durationSec);
  }

  spawnFloatingText(x, y, text, color) {
    this.particles.spawnFloatingText(x, y, text, color, this.config.juice.floatingTextLifeSec);
  }

  startIntroComic() {
    this.introComic.reset(this);
    this.stateMachine.setState(GAME_STATES.INTRO);
  }

  startNewRun(seed = null) {
    this._initRunData(seed);
    this.stateMachine.setState(GAME_STATES.PLAYING);
    this.showToast(`Secteur généré (seed ${this.runSeed}) — trouvez le Labo !`);
  }

  // Transition cinématique entre la fin de la BD d'embuscade et l'arrivée du héros dans la première salle
  startNewRunWithTransition(seed = null) {
    this._initRunData(seed);
    this.arrivalTransitionTotal = 1.85;
    this.arrivalTransitionTimer = this.arrivalTransitionTotal;
    this._arrivalBurstDone = false;
    this.camera.addShake(10, 0.45);
    this.audio.playEffect('ship_ambush');
    this.stateMachine.setState(GAME_STATES.PLAYING);
  }

  showToast(message, durationSec = 2.4) {
    this.toastMessage = message;
    this.toastTimer = durationSec;
  }

  start() {
    this.lastTimestamp = performance.now();
    const tick = (now) => {
      const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;

      const dt = Math.min(rawDt, this.config.loop.maxDt);
      this.lastDt = dt;
      if (rawDt > 0) {
        this.currentFps = this.currentFps * 0.9 + (1 / rawDt) * 0.1;
      }

      this.update(dt);
      this.renderer.render(this);
      this.input.endFrame();

      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }

  update(dt) {
    this.renderer.updateStopMotion(dt);

    if (this.input.wasActionPressed('mute')) {
      const muted = this.audio.toggleMute();
      this.showToast(muted ? 'Audio coupé [M]' : 'Audio activé [M]', 1.6);
    }
    this.audio.update(dt, this);

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
    }

    const state = this.stateMachine.current;
    if (state === GAME_STATES.INTRO) {
      this.introComic.update(dt, this);
      this.introComic.handleInput(this);
      return;
    }
    if (state !== GAME_STATES.PLAYING) {
      this.screens.handleInput(this);
      return;
    }

    if (this.input.wasActionPressed('pause')) {
      this.stateMachine.setState(GAME_STATES.PAUSE);
      return;
    }

    this.debug.update(this);
    if (!this.stateMachine.is(GAME_STATES.PLAYING)) {
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.camera.follow(this.player, this.shipMap.currentSector.bounds, dt);
      return;
    }

    this.input.updateWorldMouse(this.camera);

    // Transition cinématique fin de BD -> arrivée du héros dans la salle de départ
    if (this.arrivalTransitionTimer > 0) {
      this.arrivalTransitionTimer = Math.max(0, this.arrivalTransitionTimer - dt);
      const progress = 1 - this.arrivalTransitionTimer / this.arrivalTransitionTotal;
      if (progress >= 0.45 && !this._arrivalBurstDone) {
        this._arrivalBurstDone = true;
        this.particles.spawnBurst(this.player.x, this.player.y + 12, '#7d8a9e', 10);
        this.particles.spawnBurst(this.player.x + 14, this.player.y, this.config.palette.alienGreenLight, 5);
        this.audio.playEffect('room_entry');
      }
      this.particles.update(dt);
      this.camera.follow(this.player, this.shipMap.currentSector.bounds, dt);

      const skipArrival =
        this.input.wasActionPressed('confirm') ||
        this.input.keysJustPressed.has('Space') ||
        this.input.mouse.leftJustPressed;
      if (skipArrival || this.arrivalTransitionTimer === 0) {
        this.arrivalTransitionTimer = 0;
        this.audio.playEffect('room_live');
      }
      return;
    }

    // [Étape 5] Freeze d'entrée de salle (~1 s) : le joueur lit la salle et oriente sa visée sans coup gratuit
    if (this.roomEntryFreezeTimer > 0) {
      this.roomEntryFreezeTimer = Math.max(0, this.roomEntryFreezeTimer - dt);
      this.player.aimAngle = Math.atan2(
        this.input.mouse.worldY - this.player.y,
        this.input.mouse.worldX - this.player.x,
      );
      this.camera.follow(this.player, this.shipMap.currentSector.bounds, dt);
      if (this.roomEntryFreezeTimer === 0) {
        this.audio.playEffect('room_live');
      }
      return;
    }

    // 1. Joueur
    this.player.update(dt, this);

    // 2. Interactions ponctuelles sur [E] : PNJ & trappes cachées, dépôt Labo, ouverture de coffre ou échange d'arme au sol
    const sectorId = this.shipMap.currentSectorId;
    if (this.input.wasActionPressed('interact') && !this.player.isDashing()) {
      const didNpc = this.npcQuestSystem?.tryInteract(this);
      if (!didNpc) {
        const didLab = this.extractionSystem.tryInteractLabConsole(this);
        if (!didLab) {
          const didChest = this.shipMap.tryOpenNearbyChest(this.player, this);
          if (!didChest) {
            this._trySwapNearbyRangedWeapon(sectorId);
          }
        }
      }
    }

    // 2b. Mise à jour des PNJ & bulles de quêtes
    this.npcQuestSystem?.update(dt, this);

    // 3. Brèches & oxygène localisé
    this.breachSystem.update(dt, this);

    // 4. Ennemis & boss du secteur courant
    for (const enemy of this.enemies) {
      if (enemy.sectorId === sectorId && enemy.alive) {
        enemy.update(dt, this);
      }
    }

    // 5. Projectiles & collisions
    this._updateProjectiles(dt, sectorId);

    // 6. Pickups (mise à jour lock & ramassage auto)
    this._updatePickups(dt, sectorId);

    // 7. Portes, verrous combat, Salle des commandes & confinement
    this.shipMap.refreshLocks(this);
    this.shipMap.updateDoors(dt, this.player, this);
    this.extractionSystem.update(dt, this);

    // 8. Particules & caméra
    this.particles.update(dt);
    this.camera.follow(this.player, this.shipMap.currentSector.bounds, dt);

    // 9. Conditions de défaite
    if (!this.player.alive) {
      this.stateMachine.setState(GAME_STATES.GAMEOVER, 'Vos 8 cœurs sont épuisés.');
    } else if (this.breachSystem.getRoomOxygen(sectorId) <= 0) {
      this.stateMachine.setState(
        GAME_STATES.GAMEOVER,
        `Asphyxie : oxygène épuisé dans ${this.shipMap.currentSector.label}.`,
      );
    }
  }

  _trySwapNearbyRangedWeapon(sectorId) {
    const range = this.config.weapons.swapInteractRange;
    let nearest = null;
    let bestDist = Infinity;

    for (const pickup of this.pickups) {
      if (!pickup.alive || pickup.sectorId !== sectorId || !pickup.isRangedWeapon()) continue;
      if (pickup.pickupLockTimer > 0) continue;
      const d = distanceBetween(this.player, pickup);
      if (d <= range && d < bestDist) {
        bestDist = d;
        nearest = pickup;
      }
    }

    if (nearest) {
      nearest.equipOrSwap(this.player, this);
      this.audio.playEffect('weapon_swap');
      this.player.triggerInteractAnim?.(nearest.x, nearest.y, 'swap');
      return true;
    }
    return false;
  }

  _updateProjectiles(dt, sectorId) {
    const walls = this.shipMap.getSolidRects();
    const playerBox = getReducedHitbox(this.player, this.config);

    for (const proj of this.projectiles) {
      proj.update(dt);
      if (!proj.alive) continue;

      const projBox = getReducedHitbox(proj, this.config);

      if (walls.some((w) => rectsOverlap(projBox, w))) {
        proj.alive = false;
        this.audio.playEffect('projectile_wall', {
          x: proj.x,
          y: proj.y,
          playerX: this.player.x,
          playerY: this.player.y,
          volume: 0.75,
        });
        this.particles.spawnBurst(proj.x, proj.y, this.config.palette.metalLight, 4);
        continue;
      }

      const hitAngle = Math.atan2(proj.vy, proj.vx);

      if (proj.owner === 'player') {
        for (const enemy of this.enemies) {
          if (enemy.sectorId !== sectorId || !enemy.alive) continue;
          const enemyBox = getReducedHitbox(enemy, this.config);
          if (rectsOverlap(projBox, enemyBox)) {
            enemy.takeDamage(proj.damage, this, hitAngle);
            proj.alive = false;
            break;
          }
        }
      } else if (proj.owner === 'enemy') {
        if (rectsOverlap(projBox, playerBox)) {
          this.player.takeHeartDamage(
            proj.damageHearts,
            this,
            hitAngle,
            this.config.combat.knockback.enemyShotImpulse,
          );
          proj.alive = false;
        }
      }
    }

    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  _updatePickups(dt, sectorId) {
    const playerBox = getReducedHitbox(this.player, this.config);
    for (const pickup of this.pickups) {
      pickup.update(dt);
      if (!pickup.alive || pickup.sectorId !== sectorId) continue;
      const box = getReducedHitbox(pickup, this.config);
      if (rectsOverlap(playerBox, box)) {
        pickup.tryAutoPickup(this.player, this);
      }
    }
    this.pickups = this.pickups.filter((p) => p.alive);
  }
}
