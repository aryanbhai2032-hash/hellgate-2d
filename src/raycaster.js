import { isDoorTile, TILE } from './levels.js';

export function doorKey(x, y) {
  return `${x},${y}`;
}

export function getTile(level, x, y) {
  if (x < 0 || y < 0 || y >= level.height || x >= level.width) {
    return TILE.STEEL;
  }
  return level.grid[y][x];
}

export function getDoorOpenAmount(level, x, y) {
  const key = doorKey(x, y);
  return level.doorStates[key]?.open ?? 0;
}

export function isSolidAt(level, x, y) {
  const mx = Math.floor(x);
  const my = Math.floor(y);
  const tile = getTile(level, mx, my);
  if (tile === TILE.EMPTY) return false;
  if (isDoorTile(tile)) {
    return getDoorOpenAmount(level, mx, my) < 0.78;
  }
  return true;
}

/**
 * Digital Differential Analyzer (DDA) raycaster against a 2D tile grid.
 * Returns perpendicular distance, wall tile type, hit side, and texture X coordinate.
 */
export function castRay(level, originX, originY, rayDirX, rayDirY, maxDist = 24) {
  let mapX = Math.floor(originX);
  let mapY = Math.floor(originY);

  const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
  const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

  let stepX;
  let stepY;
  let sideDistX;
  let sideDistY;

  if (rayDirX < 0) {
    stepX = -1;
    sideDistX = (originX - mapX) * deltaDistX;
  } else {
    stepX = 1;
    sideDistX = (mapX + 1.0 - originX) * deltaDistX;
  }

  if (rayDirY < 0) {
    stepY = -1;
    sideDistY = (originY - mapY) * deltaDistY;
  } else {
    stepY = 1;
    sideDistY = (mapY + 1.0 - originY) * deltaDistY;
  }

  let side = 0;
  let tile = TILE.STEEL;
  let perpDist = maxDist;
  let hit = false;
  let steps = 0;

  while (!hit && steps < 64) {
    steps += 1;
    if (sideDistX < sideDistY) {
      sideDistX += deltaDistX;
      mapX += stepX;
      side = 0;
    } else {
      sideDistY += deltaDistY;
      mapY += stepY;
      side = 1;
    }

    const currentTile = getTile(level, mapX, mapY);
    if (currentTile !== TILE.EMPTY) {
      const dist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
      if (dist >= maxDist) break;

      let wallX;
      if (side === 0) {
        wallX = originY + dist * rayDirY;
      } else {
        wallX = originX + dist * rayDirX;
      }
      wallX -= Math.floor(wallX);

      // Sliding doors retract horizontally along their cell edge
      if (isDoorTile(currentTile)) {
        const openAmt = getDoorOpenAmount(level, mapX, mapY);
        if (openAmt >= 0.98) {
          continue;
        }
        if (wallX < openAmt) {
          continue;
        }
        wallX = (wallX - openAmt) / Math.max(0.02, 1 - openAmt);
      }

      hit = true;
      tile = currentTile;
      perpDist = Math.max(0.05, dist);
      return {
        hit: true,
        distance: perpDist,
        tile,
        side,
        mapX,
        mapY,
        wallX: Math.min(0.999, Math.max(0, wallX)),
        hitX: originX + rayDirX * perpDist,
        hitY: originY + rayDirY * perpDist
      };
    }
  }

  return {
    hit: false,
    distance: maxDist,
    tile: TILE.STEEL,
    side,
    mapX,
    mapY,
    wallX: 0,
    hitX: originX + rayDirX * maxDist,
    hitY: originY + rayDirY * maxDist
  };
}

export function hasLineOfSight(level, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return true;
  const res = castRay(level, x1, y1, dx / dist, dy / dist, dist);
  return !res.hit || res.distance >= dist - 0.12;
}
