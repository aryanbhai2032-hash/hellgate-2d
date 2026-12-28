import { TILE } from './levels.js';

export const TEX_SIZE = 32;

function clamp(v) {
  return Math.max(0, Math.min(255, v | 0));
}

function hash(x, y, seed = 0) {
  let n = Math.imul(x + 17 * seed, 374761393) + Math.imul(y + 31 * seed, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function makeTexture(painter) {
  const buf = new Uint8ClampedArray(TEX_SIZE * TEX_SIZE * 4);
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const [r, g, b] = painter(x, y);
      const idx = (y * TEX_SIZE + x) * 4;
      buf[idx] = clamp(r);
      buf[idx + 1] = clamp(g);
      buf[idx + 2] = clamp(b);
      buf[idx + 3] = 255;
    }
  }
  return buf;
}

/**
 * Generates crisp procedural 32x32 pixel-art textures for every Doom wall tile.
 */
export function buildTextures() {
  const textures = {};

  // UAC riveted steel bulkhead
  textures[TILE.STEEL] = makeTexture((x, y) => {
    const noise = (hash(x, y, 1) - 0.5) * 18;
    const border = x === 0 || y === 0 || x === 31 || y === 31;
    const panelSeam = x === 16 || y === 15;
    const rivet =
      ((x === 3 || x === 13 || x === 19 || x === 28) && (y === 3 || y === 12 || y === 18 || y === 28));
    const hazard = y >= 25 && y <= 28 && ((x + y) >> 2) % 2 === 0;

    let base = 104 + noise;
    if (border) base -= 48;
    else if (panelSeam) base -= 26;
    if (rivet) return [175, 165, 150];
    if (hazard) return [185, 128, 22];
    if (y >= 25 && y <= 28) return [40, 36, 32];
    return [base + 4, base, base - 4];
  });

  // Demonic bloodstone brick
  textures[TILE.BRICK] = makeTexture((x, y) => {
    const noise = (hash(x, y, 2) - 0.5) * 26;
    const row = Math.floor(y / 8);
    const offset = row % 2 === 0 ? 0 : 8;
    const mortarY = y % 8 === 0;
    const mortarX = (x + offset) % 16 === 0;
    if (mortarX || mortarY) {
      return [38 + noise * 0.4, 24 + noise * 0.3, 20 + noise * 0.3];
    }
    const grime = Math.max(0, y - 18) * 1.4;
    return [128 + noise - grime, 54 + noise * 0.5 - grime * 0.5, 42 + noise * 0.4];
  });

  // Obsidian hellstone with glowing lava veins
  textures[TILE.OBSIDIAN] = makeTexture((x, y) => {
    const noise = (hash(x, y, 3) - 0.5) * 22;
    const veinA = Math.abs(Math.sin(x * 0.35 + Math.cos(y * 0.25) * 2.1));
    const veinB = Math.abs(Math.cos(y * 0.3 + Math.sin(x * 0.28) * 1.9));
    if (veinA < 0.09 || (veinB < 0.08 && y > 6 && y < 26)) {
      const heat = 0.7 + hash(x, y, 9) * 0.3;
      return [245 * heat, 110 * heat, 18];
    }
    return [46 + noise, 36 + noise * 0.8, 38 + noise * 0.8];
  });

  // Reactor tech terminal wall
  textures[TILE.TECH] = makeTexture((x, y) => {
    const noise = (hash(x, y, 4) - 0.5) * 14;
    const screen = x >= 6 && x <= 25 && y >= 7 && y <= 18;
    if (screen) {
      const scan = y % 2 === 0 ? 1 : 0.75;
      const bar = ((x + y * 2) % 9 < 2) && y > 9 && y < 16;
      return bar ? [110, 245, 130] : [26 * scan, 98 * scan, 42 * scan];
    }
    const led = y === 23 && (x === 9 || x === 14 || x === 19 || x === 24);
    if (led) {
      return x === 14 ? [255, 190, 24] : [235, 64, 42];
    }
    const border = x === 0 || x === 31 || y === 0 || y === 31;
    const b = border ? 42 : 84 + noise;
    return [b - 2, b + 3, b + 8];
  });

  // Blast door
  textures[TILE.DOOR] = makeTexture((x, y) => {
    const noise = (hash(x, y, 5) - 0.5) * 12;
    const stripe = (y < 4 || y > 27) && ((x + y) >> 2) % 2 === 0;
    if (stripe) return [218, 165, 22];
    const frame = x < 2 || x > 29 || y < 2 || y > 29;
    if (frame) return [42, 38, 34];
    const ridge = x % 8 === 0 || y === 15 || y === 16;
    const base = ridge ? 58 : 112 + noise;
    return [base + 10, base + 2, base - 4];
  });

  // Locked yellow keycard door
  textures[TILE.LOCKED_DOOR] = makeTexture((x, y) => {
    const noise = (hash(x, y, 6) - 0.5) * 12;
    const frame = x < 3 || x > 28 || y < 3 || y > 28;
    if (frame) return [225, 178, 22];
    const keyhole = x >= 12 && x <= 19 && y >= 11 && y <= 20;
    if (keyhole) {
      const core = x >= 14 && x <= 17 && y >= 13 && y <= 18;
      return core ? [255, 214, 34] : [28, 24, 16];
    }
    const band = Math.abs(y - 16) < 2;
    if (band) return [225, 178, 22];
    const base = 78 + noise;
    return [base + 12, base + 4, base - 8];
  });

  // Exit elevator / glowing green portal door
  textures[TILE.EXIT] = makeTexture((x, y) => {
    const frame = x < 3 || x > 28 || y < 3 || y > 28;
    if (frame) return [64, 58, 52];
    const cx = x - 15.5;
    const cy = y - 15.5;
    const dist = Math.hypot(cx, cy);
    if (dist < 10.5) {
      const pulse = 1 - dist / 11;
      const ring = Math.sin(dist * 1.4) > 0.3 ? 45 : 0;
      return [30 + pulse * 60, 145 + pulse * 110 + ring, 55 + pulse * 45];
    }
    const chevron = y >= 5 && y <= 8 && Math.abs(x - 15.5) < (9 - y) * 1.4;
    if (chevron) return [255, 200, 32];
    return [46, 52, 46];
  });

  return textures;
}
