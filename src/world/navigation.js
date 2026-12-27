// src/world/navigation.js — Pathfinding local par salle (BFS sur grille 32px) + ligne de vue directe
// Permet aux monstres et boss de contourner proprement piliers et cloisons sans bloquer ni ralentir.

const DIRS_8 = [
  { dx: 1, dy: 0, cost: 10 },
  { dx: -1, dy: 0, cost: 10 },
  { dx: 0, dy: 1, cost: 10 },
  { dx: 0, dy: -1, cost: 10 },
  { dx: 1, dy: 1, cost: 14 },
  { dx: -1, dy: 1, cost: 14 },
  { dx: 1, dy: -1, cost: 14 },
  { dx: -1, dy: -1, cost: 14 },
];

function segmentIntersectsRect(x1, y1, x2, y2, r) {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;

  const checks = [
    [-dx, x1 - r.x],
    [dx, r.x + r.w - x1],
    [-dy, y1 - r.y],
    [dy, r.y + r.h - y1],
  ];

  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

export function hasClearLineOfSight(ax, ay, bx, by, walls, padding = 16) {
  for (const w of walls) {
    const expanded = {
      x: w.x - padding,
      y: w.y - padding,
      w: w.w + padding * 2,
      h: w.h + padding * 2,
    };
    if (segmentIntersectsRect(ax, ay, bx, by, expanded)) {
      return false;
    }
  }
  return true;
}

class FlowGrid {
  constructor(bounds, walls, cellSize, padding) {
    this.cellSize = cellSize;
    this.padding = padding;
    this.cols = Math.ceil(bounds.width / cellSize);
    this.rows = Math.ceil(bounds.height / cellSize);
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.dist = new Int32Array(this.cols * this.rows);
    this.lastTargetIdx = -1;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cx = (c + 0.5) * cellSize;
        const cy = (r + 0.5) * cellSize;
        let isBlocked = false;
        for (const w of walls) {
          if (
            cx >= w.x - padding &&
            cx <= w.x + w.w + padding &&
            cy >= w.y - padding &&
            cy <= w.y + w.h + padding
          ) {
            isBlocked = true;
            break;
          }
        }
        this.blocked[r * this.cols + c] = isBlocked ? 1 : 0;
      }
    }
  }

  toCell(x, y) {
    const c = Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cellSize)));
    const r = Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cellSize)));
    return { c, r, idx: r * this.cols + c };
  }

  findNearestWalkable(c0, r0) {
    const startIdx = r0 * this.cols + c0;
    if (!this.blocked[startIdx]) return { c: c0, r: r0, idx: startIdx };

    for (let radius = 1; radius <= 5; radius++) {
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          const c = c0 + dc;
          const r = r0 + dr;
          if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) continue;
          const idx = r * this.cols + c;
          if (!this.blocked[idx]) return { c, r, idx };
        }
      }
    }
    return { c: c0, r: r0, idx: startIdx };
  }

  computeField(targetX, targetY) {
    const raw = this.toCell(targetX, targetY);
    const target = this.findNearestWalkable(raw.c, raw.r);
    if (target.idx === this.lastTargetIdx) return;
    this.lastTargetIdx = target.idx;

    const INF = 1e9;
    this.dist.fill(INF);
    this.dist[target.idx] = 0;

    // BFS rapide (<= 880 cellules par salle)
    const queue = [target.idx];
    let head = 0;

    while (head < queue.length) {
      const idx = queue[head++];
      const c = idx % this.cols;
      const r = (idx - c) / this.cols;
      const baseDist = this.dist[idx];

      for (const dir of DIRS_8) {
        const nc = c + dir.dx;
        const nr = r + dir.dy;
        if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
        const nIdx = nr * this.cols + nc;
        if (this.blocked[nIdx]) continue;

        // Interdit de couper un coin de mur en diagonale
        if (dir.dx !== 0 && dir.dy !== 0) {
          if (this.blocked[r * this.cols + nc] || this.blocked[nr * this.cols + c]) {
            continue;
          }
        }

        const nextDist = baseDist + dir.cost;
        if (nextDist < this.dist[nIdx]) {
          this.dist[nIdx] = nextDist;
          queue.push(nIdx);
        }
      }
    }
  }

  getSteeringVector(fromX, fromY, targetX, targetY, walls) {
    // 1. Si ligne de vue directe libre -> poursuite en ligne droite à 100 % vitesse
    if (hasClearLineOfSight(fromX, fromY, targetX, targetY, walls, this.padding)) {
      const dx = targetX - fromX;
      const dy = targetY - fromY;
      const len = Math.hypot(dx, dy) || 1;
      return { x: dx / len, y: dy / len };
    }

    // 2. Sinon suivre le champ de distance BFS (contourne les obstacles proprement)
    this.computeField(targetX, targetY);
    const raw = this.toCell(fromX, fromY);
    const cell = this.findNearestWalkable(raw.c, raw.r);

    // Si l'ennemi était légèrement collé dans une cellule paddée, le ramener vers la cellule libre
    if (cell.idx !== raw.idx) {
      const wx = (cell.c + 0.5) * this.cellSize;
      const wy = (cell.r + 0.5) * this.cellSize;
      const dx = wx - fromX;
      const dy = wy - fromY;
      const len = Math.hypot(dx, dy) || 1;
      return { x: dx / len, y: dy / len };
    }

    let bestDist = this.dist[cell.idx];
    let bestC = cell.c;
    let bestR = cell.r;

    for (const dir of DIRS_8) {
      const nc = cell.c + dir.dx;
      const nr = cell.r + dir.dy;
      if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
      const nIdx = nr * this.cols + nc;
      if (this.blocked[nIdx]) continue;
      if (dir.dx !== 0 && dir.dy !== 0) {
        if (this.blocked[cell.r * this.cols + nc] || this.blocked[nr * this.cols + cell.c]) {
          continue;
        }
      }
      if (this.dist[nIdx] < bestDist) {
        bestDist = this.dist[nIdx];
        bestC = nc;
        bestR = nr;
      }
    }

    // Regarde 1 étape plus loin si possible pour lisser les virages autour des piliers
    let lookC = bestC;
    let lookR = bestR;
    for (const dir of DIRS_8) {
      const nc = bestC + dir.dx;
      const nr = bestR + dir.dy;
      if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
      const nIdx = nr * this.cols + nc;
      if (this.blocked[nIdx]) continue;
      if (dir.dx !== 0 && dir.dy !== 0) {
        if (this.blocked[bestR * this.cols + nc] || this.blocked[nr * this.cols + bestC]) {
          continue;
        }
      }
      if (this.dist[nIdx] < bestDist) {
        bestDist = this.dist[nIdx];
        lookC = nc;
        lookR = nr;
      }
    }

    const wpX = (lookC + 0.5) * this.cellSize;
    const wpY = (lookR + 0.5) * this.cellSize;
    const useX = hasClearLineOfSight(fromX, fromY, wpX, wpY, walls, this.padding * 0.75)
      ? wpX
      : (bestC + 0.5) * this.cellSize;
    const useY = hasClearLineOfSight(fromX, fromY, wpX, wpY, walls, this.padding * 0.75)
      ? wpY
      : (bestR + 0.5) * this.cellSize;

    const dx = useX - fromX;
    const dy = useY - fromY;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) {
      const fdx = targetX - fromX;
      const fdy = targetY - fromY;
      const flen = Math.hypot(fdx, fdy) || 1;
      return { x: fdx / flen, y: fdy / flen };
    }
    return { x: dx / len, y: dy / len };
  }
}

export class RoomNavigationManager {
  constructor(sectors, config) {
    this.config = config;
    this.enemyGrids = new Map();
    this.bossGrids = new Map();

    const cell = config.combat.navigation.cellSize;
    const padEnemy = config.combat.navigation.wallPaddingEnemy;
    const padBoss = config.combat.navigation.wallPaddingBoss;

    for (const sector of Object.values(sectors)) {
      this.enemyGrids.set(sector.id, new FlowGrid(sector.bounds, sector.walls, cell, padEnemy));
      this.bossGrids.set(sector.id, new FlowGrid(sector.bounds, sector.walls, cell, padBoss));
    }
  }

  getDirection(sector, enemy, targetX, targetY) {
    const map = enemy.isBoss ? this.bossGrids : this.enemyGrids;
    const grid = map.get(sector.id);
    if (!grid) {
      const dx = targetX - enemy.x;
      const dy = targetY - enemy.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: dx / len, y: dy / len };
    }
    return grid.getSteeringVector(enemy.x, enemy.y, targetX, targetY, sector.walls);
  }
}
