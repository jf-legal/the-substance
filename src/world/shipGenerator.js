// src/world/shipGenerator.js — Génération procédurale par run (seedée) — Étape 5 :
// Organisation cohérente des zones par ailes/profondeur, économie 100 % liée aux zones avancées & boss durs,
// Labo caché discret mais 100 % accessible, et marge supérieure pour les panneaux d'alerte sur brèches.

import { ROOM_TYPES } from '../config.js';
import {
  BOSS_ARENA_TEMPLATES,
  makeDoorGeometry,
  makePerimeterWalls,
  NORMAL_ROOM_TEMPLATES,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  ZONE_ROOM_LABELS,
} from './shipData.js';

const CARDINALS = [
  { side: 'right',  opposite: 'left',   dx: 1,  dy: 0 },
  { side: 'left',   opposite: 'right',  dx: -1, dy: 0 },
  { side: 'top',    opposite: 'bottom', dx: 0,  dy: -1 },
  { side: 'bottom', opposite: 'top',    dx: 0,  dy: 1 },
];

export function hashSeed(seedInput) {
  const str = String(seedInput);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateRunSeed() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function createSeededRng(seedInput) {
  let state = hashSeed(seedInput) || 0x9e3779b9;
  const next = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    shuffle(arr) {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

function keyOf(gx, gy) {
  return `${gx},${gy}`;
}

function rectExpandedContains(r, x, y, pad) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

function isPointSafeInRoom(x, y, walls, doors, existingPoints, {
  minEntityDist = 92,
  minDoorDist = 170,
  minY = 135,
} = {}) {
  if (x < 120 || x > ROOM_WIDTH - 120 || y < minY || y > ROOM_HEIGHT - 120) return false;

  for (const w of walls) {
    if (rectExpandedContains(w, x, y, 42)) return false;
  }

  for (const d of doors) {
    const cx = d.x + d.w * 0.5;
    const cy = d.y + d.h * 0.5;
    if (Math.hypot(x - cx, y - cy) < minDoorDist) return false;
  }

  for (const pt of existingPoints) {
    if (Math.hypot(x - pt.x, y - pt.y) < minEntityDist) return false;
  }

  return true;
}

function findSafePoint(rng, walls, doors, existingPoints, opts = {}, fallback = { x: 640, y: 360 }) {
  const minEntityDist = opts.minEntityDist ?? 92;
  const minDoorDist = opts.minDoorDist ?? 170;
  const minY = opts.minY ?? 135;

  for (let attempt = 0; attempt < 95; attempt++) {
    const x = rng.int(145, ROOM_WIDTH - 145);
    const y = rng.int(minY, ROOM_HEIGHT - 135);
    if (isPointSafeInRoom(x, y, walls, doors, existingPoints, { minEntityDist, minDoorDist, minY })) {
      return { x, y };
    }
  }
  for (let y = Math.max(150, minY); y <= ROOM_HEIGHT - 140; y += 54) {
    for (let x = 155; x <= ROOM_WIDTH - 155; x += 60) {
      if (isPointSafeInRoom(x, y, walls, doors, existingPoints, { minEntityDist: 56, minDoorDist: 145, minY })) {
        return { x, y };
      }
    }
  }
  return fallback;
}

function buildRawGraph(config, rng) {
  const pg = config.procgen;
  const targetNormalRooms = rng.int(pg.roomCount.min, pg.roomCount.max) - 2;
  const bounds = pg.gridBounds;

  const nodes = new Map();
  const addNode = (gx, gy, branchId) => {
    const k = keyOf(gx, gy);
    const node = {
      id: nodes.size === 0 ? 'start' : `room_${nodes.size}`,
      gx,
      gy,
      branchId,
      type: nodes.size === 0 ? ROOM_TYPES.START : ROOM_TYPES.NORMAL,
      neighbors: new Map(),
      depth: 0,
      bossTier: null,
    };
    nodes.set(k, node);
    return node;
  };

  const inBounds = (gx, gy) =>
    gx >= bounds.minX && gx <= bounds.maxX && gy >= bounds.minY && gy <= bounds.maxY;

  const link = (a, b, dir) => {
    a.neighbors.set(dir.side, b.id);
    b.neighbors.set(dir.opposite, a.id);
  };

  const start = addNode(0, 0, -1);

  const startDirs = rng.shuffle(CARDINALS).slice(0, Math.min(4, pg.mainBranches));
  const branchFrontiers = [];

  startDirs.forEach((dir, idx) => {
    const n = addNode(dir.dx, dir.dy, idx);
    link(start, n, dir);
    branchFrontiers.push([n]);
  });

  let guard = 0;
  while (nodes.size < targetNormalRooms && guard < 400) {
    guard += 1;
    const branchIdx = guard % branchFrontiers.length;
    const pool = branchFrontiers[branchIdx];
    const parent = rng.next() < 0.72 ? pool[pool.length - 1] : rng.pick(pool);

    const shuffledDirs = rng.shuffle(CARDINALS);
    let expanded = false;

    for (const dir of shuffledDirs) {
      const nx = parent.gx + dir.dx;
      const ny = parent.gy + dir.dy;
      if (!inBounds(nx, ny) || nodes.has(keyOf(nx, ny))) continue;

      let adjacentOccupied = 0;
      for (const c of CARDINALS) {
        if (nodes.has(keyOf(nx + c.dx, ny + c.dy))) adjacentOccupied += 1;
      }
      if (adjacentOccupied > 1 && rng.next() < 0.84) continue;

      const child = addNode(nx, ny, branchIdx);
      link(parent, child, dir);
      pool.push(child);
      expanded = true;
      break;
    }

    if (!expanded) {
      for (const candidate of rng.shuffle(pool)) {
        for (const dir of rng.shuffle(CARDINALS)) {
          const nx = candidate.gx + dir.dx;
          const ny = candidate.gy + dir.dy;
          if (!inBounds(nx, ny) || nodes.has(keyOf(nx, ny))) continue;
          const child = addNode(nx, ny, branchIdx);
          link(candidate, child, dir);
          pool.push(child);
          expanded = true;
          break;
        }
        if (expanded) break;
      }
    }
  }

  // Quelques boucles légères au sein d'une même aile (préserve la cohérence des zones)
  const nodeList = [...nodes.values()];
  for (const node of nodeList) {
    if (node.id === 'start') continue;
    for (const dir of CARDINALS) {
      if (node.neighbors.has(dir.side)) continue;
      const other = nodes.get(keyOf(node.gx + dir.dx, node.gy + dir.dy));
      if (!other || other.id === 'start') continue;
      const sameWingBonus = other.branchId === node.branchId ? 1.0 : 0.4;
      if (node.neighbors.size <= 2 && other.neighbors.size <= 2 && rng.next() < pg.loopChance * sameWingBonus) {
        link(node, other, dir);
      }
    }
  }

  return { nodes, start, inBounds, link };
}

function computeDepths(nodesById, startId = 'start') {
  for (const n of nodesById.values()) n.depth = Infinity;
  const start = nodesById.get(startId);
  start.depth = 0;
  const queue = [start];
  let head = 0;
  let maxDepth = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.depth > maxDepth) maxDepth = cur.depth;
    for (const nextId of cur.neighbors.values()) {
      const next = nodesById.get(nextId);
      if (next && next.depth > cur.depth + 1) {
        next.depth = cur.depth + 1;
        queue.push(next);
      }
    }
  }
  return maxDepth;
}

function attachSpecialLeaf(nodes, nodesById, inBounds, link, rng, {
  id,
  type,
  scoreHost,
  rejectCell,
}) {
  const candidates = [];

  for (const host of nodes.values()) {
    if (host.type !== ROOM_TYPES.NORMAL) continue;
    for (const dir of CARDINALS) {
      const nx = host.gx + dir.dx;
      const ny = host.gy + dir.dy;
      if (!inBounds(nx, ny) || nodes.has(keyOf(nx, ny))) continue;
      if (rejectCell && rejectCell(nx, ny, host)) continue;

      const score = scoreHost(host, nx, ny, dir) + rng.next() * 0.4;
      candidates.push({ host, dir, nx, ny, score });
    }
  }

  if (candidates.length === 0) {
    for (const host of nodes.values()) {
      if (host.id === 'start') continue;
      for (const dir of CARDINALS) {
        const nx = host.gx + dir.dx;
        const ny = host.gy + dir.dy;
        if (nodes.has(keyOf(nx, ny))) continue;
        if (rejectCell && rejectCell(nx, ny, host)) continue;
        candidates.push({ host, dir, nx, ny, score: scoreHost(host, nx, ny, dir) });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const chosen = candidates[0];
  const leaf = {
    id,
    gx: chosen.nx,
    gy: chosen.ny,
    branchId: chosen.host.branchId,
    type,
    neighbors: new Map(),
    depth: chosen.host.depth + 1,
    bossTier: null,
    hiddenFromHost: type === ROOM_TYPES.LABO,
  };
  nodes.set(keyOf(leaf.gx, leaf.gy), leaf);
  nodesById.set(leaf.id, leaf);
  link(chosen.host, leaf, chosen.dir);
  return { leaf, host: chosen.host, dir: chosen.dir };
}

// [Étape 5] Attribution cohérente des zones thématiques par aile (branche) + profondeur
function pickZoneThemeId(node, maxDepth, wingRoles) {
  if (node.type === ROOM_TYPES.TREASURE) return 'treasure_vault';
  if (node.type === ROOM_TYPES.BOSS) return 'boss_arena';
  if (node.type === ROOM_TYPES.LABO) return 'labo_sanctuary';
  if (node.type === ROOM_TYPES.COMMAND) return 'command_bridge';
  if (node.type === ROOM_TYPES.START || node.depth <= 1) return 'command_cargo';

  const ratio = maxDepth > 0 ? node.depth / maxDepth : 0;
  if (node.branchId === wingRoles.reactorBranch && ratio >= 0.48) {
    return 'reactor_core';
  }
  if (ratio >= 0.72) {
    return 'reactor_core';
  }
  if (node.branchId === wingRoles.medicalBranch || ratio >= 0.35) {
    return 'medical_tech';
  }
  return 'command_cargo';
}

function populateSector(node, nodesById, maxDepth, wingRoles, config, rng, labelCounters) {
  const themeId = pickZoneThemeId(node, maxDepth, wingRoles);
  const themePalette = config.themes[themeId] ?? config.themes.command_cargo;
  const depthRatio = maxDepth > 0 ? node.depth / maxDepth : 0;

  const doors = [];
  for (const [side, targetId] of node.neighbors.entries()) {
    const target = nodesById.get(targetId);
    const geom = makeDoorGeometry(side);
    const isHiddenToLabo = target.type === ROOM_TYPES.LABO;
    const isCommandGate = target.type === ROOM_TYPES.COMMAND;

    let label = '';
    if (target.type === ROOM_TYPES.LABO) label = 'LABO';
    else if (target.type === ROOM_TYPES.COMMAND) label = 'COMMANDES';
    else if (target.type === ROOM_TYPES.BOSS) label = 'BOSS';
    else if (target.type === ROOM_TYPES.TREASURE) label = 'TRÉSOR';
    else if (target.type === ROOM_TYPES.START) label = 'PONT';

    doors.push({
      ...geom,
      targetSector: target.id,
      targetType: target.type,
      label,
      locked: isCommandGate,
      unlockBy: isCommandGate ? 'antidote_70' : null,
      hidden: isHiddenToLabo,
    });
  }

  let interiorWalls = [];
  if (node.type === ROOM_TYPES.START) {
    interiorWalls = [
      { x: 380, y: 185, w: 64, h: 64 },
      { x: 836, y: 185, w: 64, h: 64 },
      { x: 380, y: 471, w: 64, h: 64 },
      { x: 836, y: 471, w: 64, h: 64 },
    ];
  } else if (node.type === ROOM_TYPES.BOSS) {
    interiorWalls = rng.pick(BOSS_ARENA_TEMPLATES).map((w) => ({ ...w }));
  } else if (node.type === ROOM_TYPES.TREASURE) {
    interiorWalls = [
      { x: 340, y: 200, w: 60, h: 60 },
      { x: 880, y: 200, w: 60, h: 60 },
      { x: 340, y: 460, w: 60, h: 60 },
      { x: 880, y: 460, w: 60, h: 60 },
    ];
  } else if (node.type === ROOM_TYPES.LABO) {
    interiorWalls = [
      { x: 340, y: 150, w: 160, h: 46 },
      { x: 780, y: 150, w: 160, h: 46 },
      { x: 340, y: 524, w: 160, h: 46 },
      { x: 780, y: 524, w: 160, h: 46 },
    ];
  } else if (node.type === ROOM_TYPES.COMMAND) {
    interiorWalls = [
      { x: 360, y: 175, w: 66, h: 110 },
      { x: 854, y: 175, w: 66, h: 110 },
      { x: 360, y: 435, w: 66, h: 110 },
      { x: 854, y: 435, w: 66, h: 110 },
    ];
  } else {
    interiorWalls = rng.pick(NORMAL_ROOM_TEMPLATES).map((w) => ({ ...w }));
  }

  const walls = [...makePerimeterWalls(), ...interiorWalls];
  const occupied = [{ x: ROOM_WIDTH * 0.5, y: ROOM_HEIGHT * 0.5 }];

  let label = 'Secteur';
  if (node.type === ROOM_TYPES.START) label = 'Pont principal';
  else if (node.type === ROOM_TYPES.LABO) label = 'Labo secret';
  else if (node.type === ROOM_TYPES.COMMAND) label = 'Salle des commandes';
  else if (node.type === ROOM_TYPES.TREASURE) label = 'Salle au trésor';
  else if (node.type === ROOM_TYPES.BOSS) label = config.bosses[node.bossTier]?.name ?? 'Salle de boss';
  else {
    const names = ZONE_ROOM_LABELS[themeId] ?? ZONE_ROOM_LABELS.command_cargo;
    const idx = labelCounters[themeId] ?? 0;
    labelCounters[themeId] = idx + 1;
    label = names[idx % names.length];
  }

  const breaches = [];
  const chests = [];
  const enemies = [];
  const initialPickups = [];
  let labDepositConsole = null;
  let commandConsole = null;

  if (node.type === ROOM_TYPES.START) {
    const chestPos = findSafePoint(rng, walls, doors, occupied, { minEntityDist: 90 }, { x: 320, y: 500 });
    occupied.push(chestPos);
    chests.push({ id: `chest_${node.id}`, x: chestPos.x, y: chestPos.y, weaponId: 'plasma_pistol', opened: false });
  } else if (node.type === ROOM_TYPES.LABO) {
    labDepositConsole = { x: 640, y: 350, w: 150, h: 110 };
    const chestPos = findSafePoint(rng, walls, doors, occupied, { minEntityDist: 110 }, { x: 930, y: 360 });
    occupied.push(chestPos);
    chests.push({ id: `chest_${node.id}`, x: chestPos.x, y: chestPos.y, weaponId: 'pulse_rifle', opened: false });
    initialPickups.push({ kind: 'upgrade', upgradeId: 'med_gel', x: 640, y: 495 });
  } else if (node.type === ROOM_TYPES.COMMAND) {
    commandConsole = { x: 640, y: 360, w: 200, h: 150 };
    const p1 = findSafePoint(rng, walls, doors, occupied, { minEntityDist: 100, minDoorDist: 210 }, { x: 480, y: 230 });
    occupied.push(p1);
    const p2 = findSafePoint(rng, walls, doors, occupied, { minEntityDist: 100, minDoorDist: 210 }, { x: 800, y: 490 });
    occupied.push(p2);
    enemies.push({ archetype: 'crawler', x: p1.x, y: p1.y, hasVialLoot: false });
    enemies.push({ archetype: 'spitter', x: p2.x, y: p2.y, hasVialLoot: false });
  } else if (node.type === ROOM_TYPES.TREASURE) {
    const rareWeaponId = rng.pick(config.weapons.treasurePool);
    chests.push({ id: `chest_${node.id}`, x: 580, y: 360, weaponId: rareWeaponId, opened: false });
    const upgradeId = rng.next() < 0.55 ? 'wrench_upgrade' : 'em_shield_upgrade';
    initialPickups.push({ kind: 'upgrade', upgradeId, x: 710, y: 360 });
  } else if (node.type === ROOM_TYPES.BOSS) {
    const tierIdx = config.procgen.bossTiers.indexOf(node.bossTier);
    const breachCount = tierIdx >= 1 ? 2 : 1;
    const steps = Math.min(config.breaches.maxSteps, tierIdx + 2);
    for (let i = 0; i < breachCount; i++) {
      // minY: 170 garantit la place pour le panneau ! rouge AU-DESSUS de la brèche
      const pt = findSafePoint(rng, walls, doors, occupied, { minEntityDist: 130, minY: 170 });
      occupied.push(pt);
      breaches.push({
        id: `breach_${node.id}_${i}`,
        x: pt.x,
        y: pt.y,
        critical: true,
        steps,
        guarded: true,
      });
    }
  } else {
    const breachCount = depthRatio < 0.35
      ? 1
      : (depthRatio < 0.70 ? rng.int(1, 2) : rng.int(2, 3));
    const maxStepsForRoom = Math.min(
      config.breaches.maxSteps,
      depthRatio < 0.35 ? 1 : (depthRatio < 0.72 ? 2 : 3),
    );

    for (let i = 0; i < breachCount; i++) {
      const pt = findSafePoint(rng, walls, doors, occupied, { minEntityDist: 130, minY: 170 });
      occupied.push(pt);
      const hasReinforcement = i === 0 && rng.next() < (0.35 + depthRatio * 0.4);
      breaches.push({
        id: `breach_${node.id}_${i}`,
        x: pt.x,
        y: pt.y,
        critical: i === 0,
        steps: Math.max(1, Math.min(config.breaches.maxSteps, maxStepsForRoom)),
        guarded: i === 0,
        reinforcement: hasReinforcement
          ? {
              triggerRatio: 0.42,
              enemies: [{ archetype: rng.next() < 0.72 ? 'crawler' : 'spitter' }],
            }
          : null,
      });
    }

    const rangeCfg = depthRatio < 0.35
      ? config.procgen.normalRoomEnemies.early
      : (depthRatio < 0.70 ? config.procgen.normalRoomEnemies.mid : config.procgen.normalRoomEnemies.late);
    const enemyCount = rng.int(rangeCfg.min, rangeCfg.max);
    const spitterRatio = config.procgen.spitterRatioByZone[themeId] ?? 0.35;
    const zoneVialChance = config.antidote.enemyDropChanceByZone[themeId] ?? 0.45;

    for (let i = 0; i < enemyCount; i++) {
      // Marge porte renforcée (205 px) pour un placement malin dès l'initialisation
      const pt = findSafePoint(rng, walls, doors, occupied, { minEntityDist: 96, minDoorDist: 205 });
      occupied.push(pt);
      const archetype = rng.next() < spitterRatio ? 'spitter' : 'crawler';
      enemies.push({
        archetype,
        x: pt.x,
        y: pt.y,
        hasVialLoot: rng.next() < zoneVialChance,
      });
    }

    if (rng.next() < config.procgen.normalRoomChestChance) {
      const pt = findSafePoint(rng, walls, doors, occupied, { minEntityDist: 96 });
      occupied.push(pt);
      const wId = rng.pick(config.weapons.normalChestPool);
      chests.push({ id: `chest_${node.id}`, x: pt.x, y: pt.y, weaponId: wId, opened: false });
    } else if (themeId === 'medical_tech' && rng.next() < 0.35) {
      const pt = findSafePoint(rng, walls, doors, occupied, { minEntityDist: 96 });
      occupied.push(pt);
      initialPickups.push({ kind: 'upgrade', upgradeId: 'med_gel', x: pt.x, y: pt.y });
    }
  }

  return {
    id: node.id,
    label,
    type: node.type,
    themeId,
    themePalette,
    gridPos: { x: node.gx, y: node.gy },
    depth: node.depth,
    branchId: node.branchId,
    hiddenRoom: node.type === ROOM_TYPES.LABO,
    bounds: { width: ROOM_WIDTH, height: ROOM_HEIGHT },
    spawn: { x: ROOM_WIDTH * 0.5, y: ROOM_HEIGHT * 0.5 },
    walls,
    doors,
    breaches,
    chests,
    enemies,
    bossTier: node.bossTier,
    initialPickups,
    labDepositConsole,
    commandConsole,
  };
}

// Garantit mathématiquement que 100 % du quota est atteignable, tout en gardant le record lié aux zones avancées & boss durs
function balanceShipVialEconomy(sectors, config) {
  const minRequired = config.antidote.quotaVials + 3;
  let total = config.antidote.initialVials;
  const lateCandidates = [];
  const midCandidates = [];

  for (const sec of Object.values(sectors)) {
    if (sec.type === ROOM_TYPES.BOSS) {
      total += config.bosses[sec.bossTier]?.bossLoot?.vialReward ?? 0;
    }
    if (sec.type === ROOM_TYPES.COMMAND) continue;
    for (const e of sec.enemies) {
      if (e.hasVialLoot) {
        total += 1;
      } else if (sec.themeId === 'reactor_core') {
        lateCandidates.push(e);
      } else if (sec.themeId === 'medical_tech') {
        midCandidates.push(e);
      }
    }
  }

  // Complète en priorité sur les ennemis du Réacteur, puis Médical/Technique si besoin
  for (const e of [...lateCandidates, ...midCandidates]) {
    if (total >= minRequired) break;
    e.hasVialLoot = true;
    total += 1;
  }
}

export function validateGeneratedShip(sectors, config) {
  const start = sectors.start;
  if (!start) throw new Error('[ProcGen] Salle start absente');

  const reachable = new Set(['start']);
  const queue = ['start'];
  let head = 0;

  while (head < queue.length) {
    const id = queue[head++];
    const sec = sectors[id];
    for (const door of sec.doors) {
      const target = sectors[door.targetSector];
      if (!target) throw new Error(`[ProcGen] Porte vers secteur inconnu : ${door.targetSector}`);

      const hasReturn = target.doors.some((d) => d.targetSector === id);
      if (!hasReturn) throw new Error(`[ProcGen] Porte asymétrique ${id} -> ${target.id}`);

      if (door.unlockBy === 'antidote_70') continue;
      if (!reachable.has(target.id)) {
        reachable.add(target.id);
        queue.push(target.id);
      }
    }
  }

  let laboSec = null;
  let commandSec = null;
  let bossCount = 0;
  let treasureCount = 0;
  let totalPotentialVials = config.antidote.initialVials;
  let earlyMidOnlyVials = config.antidote.initialVials;

  for (const sec of Object.values(sectors)) {
    if (sec.type === ROOM_TYPES.LABO) laboSec = sec;
    if (sec.type === ROOM_TYPES.COMMAND) commandSec = sec;
    if (sec.type === ROOM_TYPES.BOSS) {
      bossCount += 1;
      const reward = config.bosses[sec.bossTier]?.bossLoot?.vialReward ?? 0;
      totalPotentialVials += reward;
      if (sec.bossTier === 'tier1') earlyMidOnlyVials += reward;
    }
    if (sec.type === ROOM_TYPES.TREASURE) treasureCount += 1;
    if (sec.type !== ROOM_TYPES.COMMAND) {
      for (const e of sec.enemies) {
        if (e.hasVialLoot) {
          totalPotentialVials += 1;
          if (sec.themeId !== 'reactor_core') earlyMidOnlyVials += 1;
        }
      }
    }

    if (sec.type !== ROOM_TYPES.COMMAND && !reachable.has(sec.id)) {
      throw new Error(`[ProcGen] Salle inaccessible depuis start : ${sec.id} (${sec.type})`);
    }
  }

  if (!laboSec) throw new Error('[ProcGen] Labo caché manquant');
  if (!commandSec) throw new Error('[ProcGen] Salle des commandes manquante');

  const commandReachableViaHost = commandSec.doors.some((d) => reachable.has(d.targetSector));
  if (!commandReachableViaHost) {
    throw new Error('[ProcGen] Salle des commandes non reliée au graphe principal');
  }

  return {
    roomCount: Object.keys(sectors).length,
    reachableCount: reachable.size,
    bossCount,
    treasureCount,
    totalPotentialVials,
    earlyMidOnlyVials,
    laboDepth: laboSec.depth,
    commandDepth: commandSec.depth,
    laboCommandDist: Math.abs(laboSec.gridPos.x - commandSec.gridPos.x) + Math.abs(laboSec.gridPos.y - commandSec.gridPos.y),
    distinctBranches: laboSec.branchId !== commandSec.branchId,
  };
}

export function generateProceduralShip(config, seedInput = null) {
  const seed = seedInput ?? config.procgen.fixedSeed ?? generateRunSeed();
  const rng = createSeededRng(seed);

  const { nodes, start, inBounds, link } = buildRawGraph(config, rng);
  const nodesById = new Map();
  for (const n of nodes.values()) nodesById.set(n.id, n);

  const baseMaxDepth = computeDepths(nodesById, 'start');

  // Identifie la branche la plus profonde comme aile Réacteur pour une organisation spatiale cohérente
  let reactorBranch = 0;
  let deepestVal = -1;
  for (const n of nodesById.values()) {
    if (n.branchId >= 0 && n.depth > deepestVal) {
      deepestVal = n.depth;
      reactorBranch = n.branchId;
    }
  }
  const otherBranches = [0, 1, 2].filter((b) => b !== reactorBranch);
  const medicalBranch = otherBranches[0] ?? 1;
  const wingRoles = { reactorBranch, medicalBranch };

  // 1. Labo caché : début du milieu de run, jamais collé au spawn, discret sur mur latéral
  const laboCfg = config.procgen.laboPlacement;
  const idealLaboDepth = Math.max(
    laboCfg.minDepthFromSpawn,
    Math.round(baseMaxDepth * ((laboCfg.targetDepthRatioMin + laboCfg.targetDepthRatioMax) * 0.5)),
  );
  const { leaf: laboNode } = attachSpecialLeaf(nodes, nodesById, inBounds, link, rng, {
    id: 'labo',
    type: ROOM_TYPES.LABO,
    rejectCell: (nx, ny, host) =>
      host.depth < laboCfg.minDepthFromSpawn - 1 || (Math.abs(nx) + Math.abs(ny) <= 1),
    scoreHost: (host, nx, ny, dir) => {
      const leafDepth = host.depth + 1;
      const distFromIdeal = Math.abs(leafDepth - idealLaboDepth);
      const distStart = Math.abs(nx) + Math.abs(ny);
      const medicalWingBonus = host.branchId === medicalBranch ? 2.5 : 0;
      const sideWallBonus = laboCfg.preferSideWall && (dir.side === 'left' || dir.side === 'right') ? 1.5 : 0;
      return 10 + medicalWingBonus + sideWallBonus - distFromIdeal * 2.5 + (distStart >= 2 ? 2 : -10);
    },
  });

  // 2. Salle des commandes : fin du milieu de run, branche distincte du Labo
  const cmdCfg = config.procgen.commandPlacement;
  const idealCmdDepth = Math.max(
    cmdCfg.minDepthFromSpawn,
    Math.round(baseMaxDepth * ((cmdCfg.targetDepthRatioMin + cmdCfg.targetDepthRatioMax) * 0.5)),
  );
  const { leaf: commandNode } = attachSpecialLeaf(nodes, nodesById, inBounds, link, rng, {
    id: 'command_room',
    type: ROOM_TYPES.COMMAND,
    rejectCell: (nx, ny, host) =>
      host.depth < cmdCfg.minDepthFromSpawn - 1 || (Math.abs(nx) + Math.abs(ny) <= 1),
    scoreHost: (host, nx, ny) => {
      const leafDepth = host.depth + 1;
      const distFromIdeal = Math.abs(leafDepth - idealCmdDepth);
      const distFromLabo = Math.abs(nx - laboNode.gx) + Math.abs(ny - laboNode.gy);
      const distinctBranchBonus =
        cmdCfg.preferDistinctBranch && host.branchId !== laboNode.branchId ? 9 : 0;
      const farEnoughBonus = distFromLabo >= cmdCfg.minDistanceFromLabo ? 4 : -4;
      return 10 + distinctBranchBonus + farEnoughBonus + distFromLabo * 0.8 - distFromIdeal * 2.0;
    },
  });

  const maxDepth = computeDepths(nodesById, 'start');

  // 3. 3 Salles de Boss (tier1 tôt-milieu, tier2 milieu-tard, tier3 cœur du Réacteur)
  const bossTiers = config.procgen.bossTiers;
  const normalCandidates = [...nodesById.values()].filter(
    (n) => n.type === ROOM_TYPES.NORMAL && n.depth >= 2,
  );
  const isLeaf = (n) => n.neighbors.size === 1;

  const bossPool = [...normalCandidates].sort((a, b) => {
    const leafDiff = (isLeaf(b) ? 1 : 0) - (isLeaf(a) ? 1 : 0);
    if (leafDiff !== 0) return leafDiff;
    return a.depth - b.depth;
  });

  const selectedBosses = [];
  const usedBossIds = new Set();
  const targetBossRatios = [0.40, 0.68, 1.0];

  bossTiers.forEach((tier, i) => {
    const desiredDepth = Math.max(2, Math.round(maxDepth * targetBossRatios[i]));
    let best = null;
    let bestScore = -Infinity;
    for (const c of bossPool) {
      if (usedBossIds.has(c.id)) continue;
      const reactorMatchBonus = (tier === 'tier3' && c.branchId === reactorBranch) ? 4 : 0;
      const score =
        (isLeaf(c) ? 6 : 0) +
        reactorMatchBonus -
        Math.abs(c.depth - desiredDepth) * 2 +
        (i === bossTiers.length - 1 ? c.depth * 0.9 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (best) {
      best.type = ROOM_TYPES.BOSS;
      best.bossTier = tier;
      usedBossIds.add(best.id);
      selectedBosses.push(best);
    }
  });

  // 4. 3 Salles au Trésor réparties sur les différentes ailes
  const treasureTargets = config.procgen.treasureRoomCount;
  const treasurePool = [...nodesById.values()]
    .filter((n) => n.type === ROOM_TYPES.NORMAL && n.depth >= 1)
    .sort((a, b) => {
      const leafDiff = (isLeaf(b) ? 1 : 0) - (isLeaf(a) ? 1 : 0);
      if (leafDiff !== 0) return leafDiff;
      return a.depth - b.depth;
    });

  const selectedTreasures = [];
  const usedBranches = new Set();
  for (let i = 0; i < treasureTargets && treasurePool.length > 0; i++) {
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let j = 0; j < treasurePool.length; j++) {
      const c = treasurePool[j];
      const score =
        (isLeaf(c) ? 5 : 0) +
        (!usedBranches.has(c.branchId) ? 4 : 0) +
        rng.next() * 1.5;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = j;
      }
    }
    const chosen = treasurePool.splice(bestIdx, 1)[0];
    chosen.type = ROOM_TYPES.TREASURE;
    usedBranches.add(chosen.branchId);
    selectedTreasures.push(chosen);
  }

  // 5. Construction complète de chaque secteur + équilibrage garanti des fioles
  const sectors = {};
  const labelCounters = {};
  for (const node of nodesById.values()) {
    sectors[node.id] = populateSector(node, nodesById, maxDepth, wingRoles, config, rng, labelCounters);
  }

  balanceShipVialEconomy(sectors, config);
  const report = validateGeneratedShip(sectors, config);

  return {
    seed,
    sectors,
    startSectorId: start.id,
    laboSectorId: laboNode.id,
    commandSectorId: commandNode.id,
    bossSectorIds: selectedBosses.map((b) => b.id),
    treasureSectorIds: selectedTreasures.map((t) => t.id),
    maxDepth,
    wingRoles,
    report,
  };
}
