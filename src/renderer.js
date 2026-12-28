import { isDoorTile, TILE } from './levels.js';
import { castRay } from './raycaster.js';
import { buildTextures, TEX_SIZE } from './textures.js';

const FOV = 1.05; // ~60 degrees

export class GameRenderer {
  constructor(gameCanvas, minimapCanvas, faceCanvas) {
    this.canvas = gameCanvas;
    this.ctx = gameCanvas.getContext('2d', { alpha: false });
    this.width = gameCanvas.width;
    this.height = gameCanvas.height;
    this.ctx.imageSmoothingEnabled = false;

    this.frame = this.ctx.createImageData(this.width, this.height);
    this.zBuffer = new Float32Array(this.width);
    this.textures = buildTextures();

    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas.getContext('2d');
    this.minimapCtx.imageSmoothingEnabled = false;

    this.faceCanvas = faceCanvas;
    this.faceCtx = faceCanvas.getContext('2d');
    this.faceCtx.imageSmoothingEnabled = false;
  }

  render(state) {
    const { level, player } = state;
    const pixels = this.frame.data;
    const w = this.width;
    const h = this.height;
    const halfH = h >> 1;

    const bobY = Math.sin(player.bobPhase) * 3.5 * player.bobAmount;
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const horizon = Math.floor(halfH + bobY + shakeY * 0.5);

    const flashBoost = player.muzzleFlash > 0 ? 1.42 : 1.0;
    const [ceilR, ceilG, ceilB] = level.ceilingColor;
    const [floorR, floorG, floorB] = level.floorColor;
    const [fogR, fogG, fogB] = level.fogColor;

    // 1. Ceiling & Floor gradient with subtle horizontal scanline depth
    for (let y = 0; y < h; y++) {
      const isCeil = y < horizon;
      const distNorm = isCeil
        ? Math.max(0, (horizon - y) / Math.max(1, horizon))
        : Math.max(0, (y - horizon) / Math.max(1, h - horizon));
      const shade = 0.22 + distNorm * 0.92;
      const scan = (y & 1) === 0 ? 1.0 : 0.94;
      const r = ((isCeil ? ceilR : floorR) * shade * scan * (player.muzzleFlash > 0 ? 1.25 : 1)) | 0;
      const g = ((isCeil ? ceilG : floorG) * shade * scan * (player.muzzleFlash > 0 ? 1.15 : 1)) | 0;
      const b = ((isCeil ? ceilB : floorB) * shade * scan) | 0;

      const rowOff = y * w * 4;
      for (let x = 0; x < w; x++) {
        const i = rowOff + x * 4;
        pixels[i] = r;
        pixels[i + 1] = g;
        pixels[i + 2] = b;
        pixels[i + 3] = 255;
      }
    }

    // 2. DDA Textured Walls
    const dirX = Math.cos(player.angle);
    const dirY = Math.sin(player.angle);
    const planeLen = Math.tan(FOV / 2);
    const planeX = -dirY * planeLen;
    const planeY = dirX * planeLen;

    for (let x = 0; x < w; x++) {
      const camX = (2 * x) / w - 1;
      const rayDirX = dirX + planeX * camX;
      const rayDirY = dirY + planeY * camX;

      const hit = castRay(level, player.x, player.y, rayDirX, rayDirY, 24);
      this.zBuffer[x] = hit.distance;

      const lineHeight = Math.min(h * 4, Math.floor(h / Math.max(0.08, hit.distance)));
      const drawStart = Math.max(0, Math.floor(-lineHeight / 2 + horizon));
      const drawEnd = Math.min(h - 1, Math.floor(lineHeight / 2 + horizon));

      const tex = this.textures[hit.tile] || this.textures[TILE.STEEL];
      const texX = Math.floor(hit.wallX * TEX_SIZE) & (TEX_SIZE - 1);

      const fog = Math.min(1, hit.distance / 12.5);
      const sideShade = hit.side === 1 ? 0.72 : 1.0;
      const light = Math.min(1.6, ((1 - fog * 0.82) * sideShade) * flashBoost);

      const step = TEX_SIZE / Math.max(1, lineHeight);
      let texPos = (drawStart - horizon + lineHeight / 2) * step;

      for (let y = drawStart; y <= drawEnd; y++) {
        const texY = Math.floor(texPos) & (TEX_SIZE - 1);
        texPos += step;
        const ti = (texY * TEX_SIZE + texX) * 4;
        const pi = (y * w + x) * 4;

        pixels[pi] = Math.min(255, (tex[ti] * light + fogR * fog * 0.55) | 0);
        pixels[pi + 1] = Math.min(255, (tex[ti + 1] * light + fogG * fog * 0.55) | 0);
        pixels[pi + 2] = Math.min(255, (tex[ti + 2] * light + fogB * fog * 0.55) | 0);
        pixels[pi + 3] = 255;
      }
    }

    this.ctx.putImageData(this.frame, 0, 0);

    // 3. Collect & depth-sort billboard sprites (enemies, barrels, items, projectiles, particles)
    const sprites = [];
    for (const enemy of level.enemies) {
      if (!enemy.alive) continue;
      sprites.push({ kind: 'enemy', data: enemy, x: enemy.x, y: enemy.y });
    }
    for (const barrel of level.barrels) {
      if (!barrel.alive) continue;
      sprites.push({ kind: 'barrel', data: barrel, x: barrel.x, y: barrel.y });
    }
    for (const item of level.items) {
      if (item.collected) continue;
      sprites.push({ kind: 'item', data: item, x: item.x, y: item.y });
    }
    for (const proj of state.projectiles) {
      sprites.push({ kind: 'projectile', data: proj, x: proj.x, y: proj.y });
    }
    for (const pt of state.particles) {
      sprites.push({ kind: 'particle', data: pt, x: pt.x, y: pt.y });
    }

    for (const s of sprites) {
      s.distSq = (s.x - player.x) ** 2 + (s.y - player.y) ** 2;
    }
    sprites.sort((a, b) => b.distSq - a.distSq);

    const invDet = 1.0 / (planeX * dirY - dirX * planeY);
    for (const s of sprites) {
      const relX = s.x - player.x;
      const relY = s.y - player.y;
      const transformX = invDet * (dirY * relX - dirX * relY);
      const transformY = invDet * (-planeY * relX + planeX * relY);
      if (transformY <= 0.14 || transformY > 22) continue;

      const screenX = Math.floor((w / 2) * (1 + transformX / transformY));
      if (screenX < -80 || screenX > w + 80) continue;

      // Center Z-buffer check
      const colCheck = Math.max(0, Math.min(w - 1, screenX));
      if (transformY >= this.zBuffer[colCheck] + 0.08) continue;

      const spriteH = Math.abs(Math.floor(h / transformY));
      const shade = Math.max(0.28, Math.min(1, 1 - transformY / 13.5));

      this.drawSprite(s, screenX, horizon, spriteH, transformY, shade);
    }

    // 4. First-person weapon overlay
    this.drawWeapon(state, w, h, shakeX, shakeY);

    // 5. Screen tint flashes (damage red, pickup golden-green, muzzle warmth)
    if (player.muzzleFlash > 0) {
      this.ctx.fillStyle = `rgba(255, 185, 70, ${player.muzzleFlash * 1.4})`;
      this.ctx.fillRect(0, 0, w, h);
    }
    if (state.damageFlash > 0) {
      this.ctx.fillStyle = `rgba(215, 22, 16, ${state.damageFlash * 0.48})`;
      this.ctx.fillRect(0, 0, w, h);
    }
    if (state.pickupFlash > 0) {
      this.ctx.fillStyle = `rgba(245, 200, 65, ${state.pickupFlash * 0.3})`;
      this.ctx.fillRect(0, 0, w, h);
    }

    // 6. Minimap & Doomguy face portrait
    this.renderMinimap(state);
    this.renderFace(state);
  }

  drawSprite(sprite, cx, horizon, size, dist, shade) {
    const ctx = this.ctx;
    ctx.save();

    // Clip vertically per sprite column check isn't needed for fast retro readability;
    // slight alpha attenuation gives crisp atmospheric depth.
    if (sprite.kind === 'particle') {
      const p = sprite.data;
      const r = Math.max(1.5, size * p.size);
      const py = horizon + (0.4 - p.z) * size;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(cx - r * 0.5, py - r * 0.5, r, r);
      ctx.restore();
      return;
    }

    if (sprite.kind === 'projectile') {
      const p = sprite.data;
      const r = Math.max(3, size * 0.16);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(cx, horizon, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(cx, horizon, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite.kind === 'barrel') {
      const bw = Math.max(6, size * 0.38);
      const bh = Math.max(8, size * 0.48);
      const x = cx - bw / 2;
      const y = horizon + size * 0.5 - bh;
      const hurt = sprite.data.hurtTimer > 0;
      ctx.fillStyle = hurt ? '#fff0c2' : `rgb(${(110 * shade) | 0}, ${(128 * shade) | 0}, ${(82 * shade) | 0})`;
      ctx.fillRect(x, y, bw, bh);
      // Hazard band & toxic/fuel top glow
      ctx.fillStyle = hurt ? '#ffaa22' : '#c92e18';
      ctx.fillRect(x, y + bh * 0.32, bw, bh * 0.18);
      ctx.fillStyle = '#26211d';
      ctx.fillRect(x, y, bw, Math.max(2, bh * 0.09));
      ctx.fillRect(x, y + bh * 0.88, bw, Math.max(2, bh * 0.12));
      ctx.fillStyle = '#79e33b';
      ctx.fillRect(x + bw * 0.25, y + bh * 0.08, bw * 0.5, Math.max(2, bh * 0.1));
      ctx.restore();
      return;
    }

    if (sprite.kind === 'item') {
      const item = sprite.data;
      const bob = Math.sin(item.bobPhase) * Math.max(2, size * 0.045);
      const iw = Math.max(6, size * 0.34);
      const ih = Math.max(6, size * 0.26);
      const x = cx - iw / 2;
      const y = horizon + size * 0.46 - ih + bob;

      switch (item.type) {
        case 'medkit':
          ctx.fillStyle = '#efe8df';
          ctx.fillRect(x, y, iw, ih);
          ctx.fillStyle = '#d4201a';
          ctx.fillRect(cx - iw * 0.12, y + ih * 0.18, iw * 0.24, ih * 0.64);
          ctx.fillRect(cx - iw * 0.3, y + ih * 0.38, iw * 0.6, ih * 0.24);
          break;
        case 'armor':
          ctx.fillStyle = '#3399dc';
          ctx.fillRect(x, y, iw, ih);
          ctx.fillStyle = '#78d2ff';
          ctx.fillRect(x + iw * 0.15, y + ih * 0.15, iw * 0.7, ih * 0.35);
          break;
        case 'ammo':
        case 'shells':
          ctx.fillStyle = item.type === 'shells' ? '#b83224' : '#7a6838';
          ctx.fillRect(x, y, iw, ih);
          ctx.fillStyle = '#f2c14e';
          ctx.fillRect(x + iw * 0.12, y + ih * 0.22, iw * 0.76, ih * 0.25);
          break;
        case 'cells':
          ctx.fillStyle = '#24527a';
          ctx.fillRect(x, y, iw, ih);
          ctx.fillStyle = '#5ee8ff';
          ctx.fillRect(x + iw * 0.2, y + ih * 0.16, iw * 0.6, ih * 0.68);
          break;
        case 'shotgun':
          ctx.fillStyle = '#3a3532';
          ctx.fillRect(cx - iw * 0.85, y + ih * 0.25, iw * 1.7, ih * 0.32);
          ctx.fillStyle = '#8b572a';
          ctx.fillRect(cx - iw * 0.85, y + ih * 0.45, iw * 0.55, ih * 0.36);
          ctx.fillStyle = '#999';
          ctx.fillRect(cx - iw * 0.2, y + ih * 0.35, iw * 0.45, ih * 0.2);
          break;
        case 'plasma':
          ctx.fillStyle = '#2d3740';
          ctx.fillRect(cx - iw * 0.75, y + ih * 0.15, iw * 1.5, ih * 0.55);
          ctx.fillStyle = '#52e5ff';
          ctx.fillRect(cx - iw * 0.25, y + ih * 0.28, iw * 0.75, ih * 0.26);
          break;
        case 'keycard':
          ctx.fillStyle = '#ffcf24';
          ctx.fillRect(cx - iw * 0.45, y - ih * 0.1, iw * 0.9, ih * 0.9);
          ctx.fillStyle = '#403208';
          ctx.fillRect(cx - iw * 0.28, y + ih * 0.12, iw * 0.56, ih * 0.22);
          break;
        default:
          break;
      }
      ctx.restore();
      return;
    }

    // Enemy sprites (pixel-blocky classic Doom silhouettes)
    const e = sprite.data;
    const bob = Math.sin(e.animPhase) * (e.type === 'caco' ? 0.08 : 0.025) * size;
    const hurt = e.hurtTimer > 0;
    const shoot = e.flashTimer > 0;
    const s = Math.max(10, size * (e.type === 'caco' ? 0.72 : 0.82));
    const x = cx - s / 2;
    const y = horizon + (e.type === 'caco' ? -s * 0.55 : size * 0.5 - s) + bob;

    if (e.type === 'guard') {
      // Armored zombie soldier
      const bodyC = hurt ? '#fff0e6' : `rgb(${(122 * shade) | 0}, ${(116 * shade) | 0}, ${(92 * shade) | 0})`;
      const skinC = hurt ? '#fff' : `rgb(${(165 * shade) | 0}, ${(135 * shade) | 0}, ${(112 * shade) | 0})`;
      // Legs
      ctx.fillStyle = `rgb(${(68 * shade) | 0}, ${(62 * shade) | 0}, ${(52 * shade) | 0})`;
      ctx.fillRect(x + s * 0.22, y + s * 0.62, s * 0.2, s * 0.38);
      ctx.fillRect(x + s * 0.58, y + s * 0.62, s * 0.2, s * 0.38);
      // Torso
      ctx.fillStyle = bodyC;
      ctx.fillRect(x + s * 0.18, y + s * 0.28, s * 0.64, s * 0.36);
      // Helmet & face
      ctx.fillStyle = `rgb(${(72 * shade) | 0}, ${(84 * shade) | 0}, ${(64 * shade) | 0})`;
      ctx.fillRect(x + s * 0.3, y + s * 0.06, s * 0.4, s * 0.14);
      ctx.fillStyle = skinC;
      ctx.fillRect(x + s * 0.32, y + s * 0.16, s * 0.36, s * 0.14);
      ctx.fillStyle = '#ff381f';
      ctx.fillRect(x + s * 0.38, y + s * 0.2, s * 0.08, s * 0.05);
      ctx.fillRect(x + s * 0.54, y + s * 0.2, s * 0.08, s * 0.05);
      // Rifle + muzzle flash
      ctx.fillStyle = '#222';
      ctx.fillRect(x + s * 0.68, y + s * 0.42, s * 0.28, s * 0.1);
      if (shoot) {
        ctx.fillStyle = '#ffcf40';
        ctx.fillRect(x + s * 0.88, y + s * 0.34, s * 0.2, s * 0.24);
      }
    } else if (e.type === 'imp') {
      // Horned brown-orange demon
      const bodyC = hurt ? '#fff3e8' : `rgb(${(158 * shade) | 0}, ${(68 * shade) | 0}, ${(34 * shade) | 0})`;
      const darkC = `rgb(${(92 * shade) | 0}, ${(34 * shade) | 0}, ${(18 * shade) | 0})`;
      // Legs
      ctx.fillStyle = darkC;
      ctx.fillRect(x + s * 0.2, y + s * 0.66, s * 0.22, s * 0.34);
      ctx.fillRect(x + s * 0.58, y + s * 0.66, s * 0.22, s * 0.34);
      // Arms with spikes
      ctx.fillStyle = bodyC;
      ctx.fillRect(x + s * 0.06, y + s * 0.34, s * 0.18, s * 0.34);
      ctx.fillRect(x + s * 0.76, y + s * 0.34, s * 0.18, s * 0.34);
      // Chest & head
      ctx.fillRect(x + s * 0.22, y + s * 0.18, s * 0.56, s * 0.52);
      // Horns
      ctx.fillStyle = '#e6d5b8';
      ctx.fillRect(x + s * 0.24, y + s * 0.06, s * 0.1, s * 0.14);
      ctx.fillRect(x + s * 0.66, y + s * 0.06, s * 0.1, s * 0.14);
      // Glowing eyes & maw
      ctx.fillStyle = '#ffdf2b';
      ctx.fillRect(x + s * 0.33, y + s * 0.26, s * 0.11, s * 0.08);
      ctx.fillRect(x + s * 0.56, y + s * 0.26, s * 0.11, s * 0.08);
      ctx.fillStyle = shoot ? '#ff8b1f' : '#2a0906';
      ctx.fillRect(x + s * 0.35, y + s * 0.4, s * 0.3, s * 0.12);
    } else {
      // Cacodemon floating sphere
      const r = s * 0.46;
      ctx.fillStyle = hurt ? '#fff0ee' : `rgb(${(198 * shade) | 0}, ${(34 * shade) | 0}, ${(34 * shade) | 0})`;
      ctx.beginPath();
      ctx.arc(cx, y + s * 0.5, r, 0, Math.PI * 2);
      ctx.fill();
      // Horns
      ctx.fillStyle = '#e8d9c0';
      ctx.fillRect(cx - r * 0.65, y + s * 0.05, s * 0.12, s * 0.2);
      ctx.fillRect(cx + r * 0.5, y + s * 0.05, s * 0.12, s * 0.2);
      // Giant central eye
      ctx.fillStyle = '#62e848';
      ctx.beginPath();
      ctx.arc(cx, y + s * 0.4, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090909';
      ctx.fillRect(cx - r * 0.06, y + s * 0.32, r * 0.12, r * 0.2);
      // Fanged mouth
      ctx.fillStyle = shoot ? '#4ce4ff' : '#231630';
      ctx.fillRect(cx - r * 0.48, y + s * 0.62, r * 0.96, r * 0.24);
      ctx.fillStyle = '#f2ede4';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(cx - r * 0.38 + i * r * 0.22, y + s * 0.62, r * 0.1, r * 0.09);
      }
    }

    // Subtle enemy health bar only when damaged
    if (e.hp < e.maxHp && dist < 11) {
      const bw = Math.max(14, s * 0.65);
      const bx = cx - bw / 2;
      const by = Math.max(4, y - 7);
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillStyle = '#e5382a';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 3);
    }

    ctx.restore();
  }

  drawWeapon(state, w, h, shakeX, shakeY) {
    const { player } = state;
    const ctx = this.ctx;
    const bobX = Math.cos(player.bobPhase * 0.5) * 9 * player.bobAmount;
    const bobY = Math.abs(Math.sin(player.bobPhase * 0.5)) * 8 * player.bobAmount;
    const recoilY = player.recoil * 2.2;
    const cx = w * 0.5 + bobX + shakeX * 0.4;
    const baseY = h + bobY + recoilY + shakeY * 0.4;

    ctx.save();
    // Muzzle flash behind barrel top
    if (player.muzzleFlash > 0) {
      const flashColor = player.weapon === 2 ? '#59e8ff' : '#ffd84d';
      const innerColor = player.weapon === 2 ? '#e3fcff' : '#fff7cf';
      const fx = cx;
      const fy = baseY - (player.weapon === 1 ? 82 : 76);
      const fr = player.weapon === 1 ? 28 : 19;
      ctx.fillStyle = flashColor;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = innerColor;
      ctx.beginPath();
      ctx.arc(fx, fy, fr * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    if (player.weapon === 0) {
      // Tactical Pistol with shaded marine hand
      ctx.fillStyle = '#5c3c28'; // wrist shadow
      ctx.fillRect(cx - 19, baseY - 26, 38, 28);
      ctx.fillStyle = '#8b6245'; // hand
      ctx.fillRect(cx - 15, baseY - 36, 30, 18);
      ctx.fillStyle = '#252629'; // frame & grip
      ctx.fillRect(cx - 12, baseY - 46, 24, 16);
      ctx.fillStyle = '#3f4348'; // slide
      ctx.fillRect(cx - 10, baseY - 76, 20, 40);
      ctx.fillStyle = '#737982'; // top bevel highlight
      ctx.fillRect(cx - 6, baseY - 76, 12, 34);
      ctx.fillStyle = '#e8c468'; // front sight dot
      ctx.fillRect(cx - 1, baseY - 75, 2, 3);
      ctx.fillStyle = '#111214'; // barrel bore
      ctx.fillRect(cx - 4, baseY - 79, 8, 5);
      // gloved thumb wrap
      ctx.fillStyle = '#a87d5c';
      ctx.fillRect(cx - 14, baseY - 42, 7, 10);
      ctx.fillRect(cx + 7, baseY - 42, 7, 10);
    } else if (player.weapon === 1) {
      // Pump Combat Shotgun
      ctx.fillStyle = '#6e4527'; // wooden stock/hand
      ctx.fillRect(cx - 26, baseY - 38, 52, 40);
      ctx.fillStyle = '#2d2f33'; // twin barrel
      ctx.fillRect(cx - 16, baseY - 84, 32, 54);
      ctx.fillStyle = '#5f646c';
      ctx.fillRect(cx - 12, baseY - 84, 10, 50);
      ctx.fillRect(cx + 2, baseY - 84, 10, 50);
      ctx.fillStyle = '#8b572a'; // pump grip
      ctx.fillRect(cx - 19, baseY - 52, 38, 16);
      ctx.fillStyle = '#111';
      ctx.fillRect(cx - 12, baseY - 86, 9, 5);
      ctx.fillRect(cx + 3, baseY - 86, 9, 5);
    } else {
      // Plasma Repeater
      ctx.fillStyle = '#283138';
      ctx.fillRect(cx - 30, baseY - 54, 60, 58);
      ctx.fillStyle = '#485866';
      ctx.fillRect(cx - 22, baseY - 78, 44, 40);
      ctx.fillStyle = '#33c9ff';
      ctx.fillRect(cx - 14, baseY - 68, 28, 16);
      ctx.fillStyle = '#bdf6ff';
      ctx.fillRect(cx - 10, baseY - 64, 20, 6);
      ctx.fillStyle = '#1c242b';
      ctx.fillRect(cx - 7, baseY - 82, 14, 10);
    }
    ctx.restore();
  }

  renderMinimap(state) {
    const ctx = this.minimapCtx;
    const { level, player } = state;
    const size = this.minimapCanvas.width;
    const cell = size / Math.max(level.width, level.height);

    ctx.fillStyle = '#0c0a09';
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        const t = level.grid[y][x];
        if (t === TILE.EMPTY) continue;
        if (t === TILE.EXIT) ctx.fillStyle = '#48c958';
        else if (t === TILE.LOCKED_DOOR) ctx.fillStyle = '#f5b700';
        else if (isDoorTile(t)) ctx.fillStyle = '#c48b3b';
        else if (t === TILE.OBSIDIAN) ctx.fillStyle = '#753129';
        else if (t === TILE.BRICK) ctx.fillStyle = '#6f4237';
        else ctx.fillStyle = '#5c554f';
        ctx.fillRect(x * cell, y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }

    // Items
    for (const item of level.items) {
      if (item.collected) continue;
      ctx.fillStyle = item.type === 'keycard' ? '#ffdd22' : '#4ecdc4';
      ctx.fillRect(item.x * cell - 1.5, item.y * cell - 1.5, 3, 3);
    }

    // Enemies
    for (const e of level.enemies) {
      if (!e.alive) continue;
      ctx.fillStyle = '#ff3b2e';
      ctx.fillRect(e.x * cell - 2, e.y * cell - 2, 4, 4);
    }

    // Player FOV cone
    ctx.fillStyle = 'rgba(245, 224, 150, 0.18)';
    ctx.beginPath();
    ctx.moveTo(player.x * cell, player.y * cell);
    ctx.arc(
      player.x * cell,
      player.y * cell,
      cell * 3.8,
      player.angle - FOV / 2,
      player.angle + FOV / 2
    );
    ctx.closePath();
    ctx.fill();

    // Player dot
    ctx.fillStyle = '#fff5c2';
    ctx.beginPath();
    ctx.arc(player.x * cell, player.y * cell, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  renderFace(state) {
    const ctx = this.faceCtx;
    const { player } = state;
    const s = this.faceCanvas.width;
    ctx.fillStyle = '#211c19';
    ctx.fillRect(0, 0, s, s);

    // Shoulders / marine armor
    ctx.fillStyle = '#4e5948';
    ctx.fillRect(6, 36, 36, 12);

    // Head shape
    const damaged = player.hp < 50;
    const critical = player.hp < 25;
    ctx.fillStyle = '#d9a47e';
    ctx.fillRect(11, 10, 26, 28);
    ctx.fillRect(14, 7, 20, 4);

    // Hair / buzzcut
    ctx.fillStyle = '#5c3c22';
    ctx.fillRect(11, 6, 26, 8);
    ctx.fillRect(10, 10, 4, 10);
    ctx.fillRect(34, 10, 4, 10);

    // Battle wounds
    if (damaged) {
      ctx.fillStyle = '#b51d14';
      ctx.fillRect(13, 24, 5, 4);
      ctx.fillRect(30, 14, 4, 5);
    }
    if (critical) {
      ctx.fillStyle = '#99120b';
      ctx.fillRect(18, 30, 10, 6);
    }

    // Eyes glance gently
    const glance = player.faceMood === 'neutral' ? Math.round(Math.sin(state.elapsed * 1.4)) * 2 : 0;
    ctx.fillStyle = '#fff';
    ctx.fillRect(15, 19, 6, 4);
    ctx.fillRect(27, 19, 6, 4);
    ctx.fillStyle = '#1b2b1d';
    ctx.fillRect(17 + glance, 20, 2, 2);
    ctx.fillRect(29 + glance, 20, 2, 2);

    // Brows
    ctx.fillStyle = '#4d311c';
    if (player.faceMood === 'hurt') {
      ctx.fillRect(14, 16, 8, 2);
      ctx.fillRect(26, 16, 8, 2);
    } else {
      ctx.fillRect(15, 17, 7, 2);
      ctx.fillRect(26, 17, 7, 2);
    }

    // Mouth expression
    if (player.faceMood === 'grin') {
      ctx.fillStyle = '#3b1510';
      ctx.fillRect(17, 29, 14, 5);
      ctx.fillStyle = '#f5eee6';
      ctx.fillRect(19, 30, 10, 2);
    } else if (player.faceMood === 'hurt') {
      ctx.fillStyle = '#731410';
      ctx.fillRect(18, 29, 12, 6);
    } else {
      ctx.fillStyle = '#6e3a28';
      ctx.fillRect(18, 31, 12, 2);
    }
  }
}
