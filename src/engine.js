import { cloneLevel, isDoorTile, LEVELS, TILE, WEAPONS } from './levels.js';
import { castRay, doorKey, getTile, hasLineOfSight, isSolidAt } from './raycaster.js';

export const GAME_STATES = {
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  LEVEL_CLEAR: 'level_clear',
  GAME_OVER: 'game_over',
  VICTORY: 'victory'
};

export function createInitialPlayer(start) {
  return {
    x: start.x,
    y: start.y,
    angle: start.angle,
    radius: 0.26,
    hp: 100,
    maxHp: 100,
    armor: 0,
    maxArmor: 100,
    weapon: 0,
    ownedWeapons: [true, false, false],
    ammo: {
      bullets: 50,
      shells: 8,
      cells: 24
    },
    hasKey: false,
    weaponCooldown: 0,
    recoil: 0,
    muzzleFlash: 0,
    bobPhase: 0,
    bobAmount: 0,
    faceTimer: 0,
    faceMood: 'neutral'
  };
}

export function createGameState(levelIndex = 0) {
  const level = cloneLevel(levelIndex);
  return {
    status: GAME_STATES.TITLE,
    levelIndex,
    level,
    player: createInitialPlayer(level.playerStart),
    projectiles: [],
    particles: [],
    score: 0,
    elapsed: 0,
    damageFlash: 0,
    pickupFlash: 0,
    shake: 0,
    message: '',
    messageTimer: 0,
    mapExpanded: false,
    events: []
  };
}

export function pushEvent(state, name, data = null) {
  state.events.push({ name, data });
}

export function setMessage(state, text, duration = 2.4) {
  state.message = text;
  state.messageTimer = duration;
}

export function loadLevel(state, levelIndex, preservePlayer = true) {
  const level = cloneLevel(levelIndex);
  const old = state.player;
  state.levelIndex = levelIndex;
  state.level = level;
  state.projectiles = [];
  state.particles = [];
  state.damageFlash = 0;
  state.pickupFlash = 0;
  state.shake = 0;
  state.elapsed = 0;

  if (preservePlayer && old) {
    state.player = {
      ...old,
      x: level.playerStart.x,
      y: level.playerStart.y,
      angle: level.playerStart.angle,
      hp: Math.max(old.hp, 60),
      hasKey: false,
      weaponCooldown: 0,
      recoil: 0,
      muzzleFlash: 0
    };
  } else {
    state.player = createInitialPlayer(level.playerStart);
    state.score = 0;
  }

  state.status = GAME_STATES.PLAYING;
  setMessage(state, `${level.code}: ${level.name}`, 2.6);
}

export function switchWeapon(state, weaponId) {
  if (weaponId < 0 || weaponId >= WEAPONS.length) return false;
  if (!state.player.ownedWeapons[weaponId]) {
    setMessage(state, `${WEAPONS[weaponId].name} NOT ACQUIRED`, 1.4);
    return false;
  }
  state.player.weapon = weaponId;
  state.player.recoil = 4;
  pushEvent(state, 'weapon_switch', weaponId);
  return true;
}

function canMoveTo(level, x, y, radius, excludeEnemyId = -1) {
  const offsets = [
    [-radius, -radius],
    [radius, -radius],
    [-radius, radius],
    [radius, radius]
  ];
  for (const [ox, oy] of offsets) {
    if (isSolidAt(level, x + ox, y + oy)) return false;
  }
  for (const barrel of level.barrels) {
    if (!barrel.alive) continue;
    if (Math.hypot(x - barrel.x, y - barrel.y) < radius + 0.24) return false;
  }
  if (excludeEnemyId !== 0) {
    for (const enemy of level.enemies) {
      if (!enemy.alive || enemy.id === excludeEnemyId) continue;
      if (Math.hypot(x - enemy.x, y - enemy.y) < radius + enemy.radius * 0.72) return false;
    }
  }
  return true;
}

function spawnParticles(state, x, y, color, count, speed = 2.6, life = 0.45) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
    const sp = speed * (0.45 + Math.random() * 0.85);
    state.particles.push({
      x,
      y,
      z: 0.35 + (Math.random() - 0.5) * 0.3,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      vz: (Math.random() - 0.2) * 1.4,
      color,
      life,
      maxLife: life,
      size: 0.08 + Math.random() * 0.08
    });
  }
}

export function applyPlayerDamage(state, rawDamage) {
  if (state.status !== GAME_STATES.PLAYING || rawDamage <= 0) return;
  const p = state.player;
  const absorbed = Math.min(p.armor, Math.ceil(rawDamage * 0.55));
  p.armor -= absorbed;
  const hpLoss = Math.max(1, rawDamage - absorbed);
  p.hp = Math.max(0, p.hp - hpLoss);
  state.damageFlash = Math.min(1, state.damageFlash + 0.65);
  state.shake = Math.min(12, state.shake + 5);
  p.faceMood = 'hurt';
  p.faceTimer = 0.45;
  pushEvent(state, 'player_hurt', hpLoss);

  if (p.hp <= 0) {
    state.status = GAME_STATES.GAME_OVER;
    setMessage(state, 'YOU DIED — PRESS RESTART TO TRY AGAIN', 10);
    pushEvent(state, 'game_over');
  }
}

export function damageEnemy(state, enemy, amount) {
  if (!enemy.alive) return;
  enemy.hp -= amount;
  enemy.alerted = true;
  enemy.hurtTimer = 0.14;
  spawnParticles(state, enemy.x, enemy.y, '#d62418', 5, 1.9, 0.32);

  if (enemy.hp <= 0) {
    enemy.alive = false;
    state.score += enemy.score;
    spawnParticles(state, enemy.x, enemy.y, '#b01712', 12, 2.8, 0.55);
    pushEvent(state, 'enemy_die', enemy.type);
    state.player.faceMood = 'grin';
    state.player.faceTimer = 0.5;
  } else {
    pushEvent(state, 'enemy_hit', enemy.type);
  }
}

// Helper kept clean for barrel blast calls
function getLevelEnemies(state) {
  return state.level.enemies;
}

export function fireWeapon(state) {
  if (state.status !== GAME_STATES.PLAYING) return false;
  const p = state.player;
  const weapon = WEAPONS[p.weapon];
  if (p.weaponCooldown > 0) return false;

  if (p.ammo[weapon.ammoKey] < weapon.ammoCost) {
    setMessage(state, `NO ${weapon.ammoLabel}`, 1.1);
    if (p.weapon !== 0 && p.ammo.bullets > 0) {
      p.weapon = 0;
    } else if (p.weapon === 0 && p.ammo.bullets <= 0) {
      // Emergency melee punch range fallback so the player is never soft-locked
      p.ammo.bullets = 0;
      p.weaponCooldown = 0.35;
      p.recoil = 5;
      pushEvent(state, 'weapon_empty');
      return false;
    }
    return false;
  }

  p.ammo[weapon.ammoKey] -= weapon.ammoCost;
  p.weaponCooldown = weapon.cooldown;
  p.recoil = weapon.recoil;
  p.muzzleFlash = 0.11;
  state.shake = Math.min(12, state.shake + (weapon.id === 1 ? 4.5 : 1.5));
  pushEvent(state, 'weapon_fire', weapon.id);

  // Alert nearby enemies on gunfire
  for (const enemy of state.level.enemies) {
    if (!enemy.alive) continue;
    if (Math.hypot(enemy.x - p.x, enemy.y - p.y) < 10) {
      enemy.alerted = true;
    }
  }

  if (weapon.projectile) {
    const dirX = Math.cos(p.angle);
    const dirY = Math.sin(p.angle);
    state.projectiles.push({
      x: p.x + dirX * 0.35,
      y: p.y + dirY * 0.35,
      vx: dirX * weapon.projectileSpeed,
      vy: dirY * weapon.projectileSpeed,
      damage: weapon.damage,
      fromPlayer: true,
      radius: 0.18,
      color: '#5ae0ff',
      life: 2.0
    });
    return true;
  }

  // Hitscan pellets (Pistol & Shotgun)
  for (let i = 0; i < weapon.pellets; i++) {
    const spread = weapon.pellets === 1 ? 0 : (Math.random() - 0.5) * 2 * weapon.spread;
    const angle = p.angle + spread;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const wallHit = castRay(state.level, p.x, p.y, dirX, dirY, weapon.range);
    const maxHitDist = wallHit.hit ? wallHit.distance : weapon.range;

    let closestTarget = null;
    let closestDist = maxHitDist;
    let targetKind = null;

    // Check enemies
    for (const enemy of state.level.enemies) {
      if (!enemy.alive) continue;
      const dx = enemy.x - p.x;
      const dy = enemy.y - p.y;
      const proj = dx * dirX + dy * dirY;
      if (proj < 0.1 || proj > closestDist) continue;
      const perp = Math.abs(dx * -dirY + dy * dirX);
      if (perp <= enemy.radius * 1.18) {
        closestDist = proj;
        closestTarget = enemy;
        targetKind = 'enemy';
      }
    }

    // Check barrels
    for (const barrel of state.level.barrels) {
      if (!barrel.alive) continue;
      const dx = barrel.x - p.x;
      const dy = barrel.y - p.y;
      const proj = dx * dirX + dy * dirY;
      if (proj < 0.1 || proj > closestDist) continue;
      const perp = Math.abs(dx * -dirY + dy * dirX);
      if (perp <= 0.32) {
        closestDist = proj;
        closestTarget = barrel;
        targetKind = 'barrel';
      }
    }

    if (targetKind === 'enemy' && closestTarget) {
      damageEnemy(state, closestTarget, weapon.damage);
    } else if (targetKind === 'barrel' && closestTarget) {
      closestTarget.hp -= weapon.damage;
      closestTarget.hurtTimer = 0.12;
      spawnParticles(state, closestTarget.x, closestTarget.y, '#ffb703', 4, 2.0, 0.28);
      if (closestTarget.hp <= 0) {
        triggerBarrelExplosion(state, closestTarget);
      }
    } else if (wallHit.hit) {
      spawnParticles(state, wallHit.hitX - dirX * 0.05, wallHit.hitY - dirY * 0.05, '#ffe0a3', 3, 1.4, 0.22);
    }
  }

  return true;
}

export function triggerBarrelExplosion(state, barrel, depth = 0) {
  if (!barrel.alive || depth > 5) return;
  barrel.alive = false;
  state.score += 50;
  state.shake = Math.min(18, state.shake + 11);
  spawnParticles(state, barrel.x, barrel.y, '#ff8b1f', 18, 4.0, 0.6);
  spawnParticles(state, barrel.x, barrel.y, '#ffd84d', 9, 2.6, 0.38);
  pushEvent(state, 'explosion');

  const blastRadius = 2.6;
  for (const enemy of getLevelEnemies(state)) {
    if (!enemy.alive) continue;
    const d = Math.hypot(enemy.x - barrel.x, enemy.y - barrel.y);
    if (d < blastRadius) {
      damageEnemy(state, enemy, Math.round(115 * (1 - d / blastRadius)));
    }
  }

  const pd = Math.hypot(state.player.x - barrel.x, state.player.y - barrel.y);
  if (pd < blastRadius) {
    applyPlayerDamage(state, Math.round(42 * (1 - pd / blastRadius)));
  }

  for (const other of state.level.barrels) {
    if (!other.alive) continue;
    const d = Math.hypot(other.x - barrel.x, other.y - barrel.y);
    if (d < blastRadius) {
      triggerBarrelExplosion(state, other, depth + 1);
    }
  }
}

export function interact(state) {
  if (state.status !== GAME_STATES.PLAYING) return false;
  const p = state.player;
  const checkX = p.x + Math.cos(p.angle) * 1.15;
  const checkY = p.y + Math.sin(p.angle) * 1.15;
  const mx = Math.floor(checkX);
  const my = Math.floor(checkY);
  const tile = getTile(state.level, mx, my);

  if (tile === TILE.EXIT) {
    state.score += 500;
    pushEvent(state, 'level_clear');
    if (state.levelIndex + 1 >= LEVELS.length) {
      state.status = GAME_STATES.VICTORY;
      setMessage(state, 'HELLGATE SEALED — VICTORY!', 10);
    } else {
      state.status = GAME_STATES.LEVEL_CLEAR;
      setMessage(state, `${state.level.code} CLEARED!`, 10);
    }
    return true;
  }

  if (isDoorTile(tile)) {
    if (tile === TILE.LOCKED_DOOR && !p.hasKey) {
      setMessage(state, 'YELLOW KEYCARD REQUIRED', 2.0);
      pushEvent(state, 'door_locked');
      return false;
    }
    const key = doorKey(mx, my);
    const door = state.level.doorStates[key] || { open: 0, state: 'closed', holdTimer: 0 };
    if (door.state === 'closed' || door.state === 'closing') {
      door.state = 'opening';
      door.holdTimer = 4.5;
      state.level.doorStates[key] = door;
      pushEvent(state, 'door_open');
      return true;
    }
  }

  return false;
}

function updateDoors(state, dt) {
  const { doorStates } = state.level;
  for (const [key, door] of Object.entries(doorStates)) {
    const [mx, my] = key.split(',').map(Number);
    if (door.state === 'opening') {
      door.open = Math.min(1, door.open + dt * 1.45);
      if (door.open >= 1) {
        door.state = 'open';
        door.holdTimer = 4.5;
      }
    } else if (door.state === 'open') {
      door.holdTimer -= dt;
      // Keep open if player is standing inside doorway
      const playerInside = Math.hypot(state.player.x - (mx + 0.5), state.player.y - (my + 0.5)) < 0.85;
      if (door.holdTimer <= 0 && !playerInside) {
        door.state = 'closing';
      }
    } else if (door.state === 'closing') {
      const playerInside = Math.hypot(state.player.x - (mx + 0.5), state.player.y - (my + 0.5)) < 0.85;
      if (playerInside) {
        door.state = 'opening';
      } else {
        door.open = Math.max(0, door.open - dt * 1.25);
        if (door.open <= 0) {
          door.state = 'closed';
        }
      }
    }
  }
}

function updatePickups(state, dt) {
  const p = state.player;
  for (const item of state.level.items) {
    if (item.collected) continue;
    item.bobPhase += dt * 3.4;
    if (Math.hypot(p.x - item.x, p.y - item.y) > 0.62) continue;

    let picked = true;
    switch (item.type) {
      case 'medkit':
        if (p.hp >= p.maxHp) picked = false;
        else {
          p.hp = Math.min(p.maxHp, p.hp + 30);
          setMessage(state, 'MEDKIT +30 HEALTH', 1.6);
        }
        break;
      case 'armor':
        if (p.armor >= p.maxArmor) picked = false;
        else {
          p.armor = Math.min(p.maxArmor, p.armor + 35);
          setMessage(state, 'COMBAT ARMOR +35%', 1.6);
        }
        break;
      case 'ammo':
        p.ammo.bullets = Math.min(200, p.ammo.bullets + 25);
        setMessage(state, 'AMMO CRATE +25 BULLETS', 1.6);
        break;
      case 'shells':
        p.ammo.shells = Math.min(50, p.ammo.shells + 10);
        setMessage(state, 'SHELL BOX +10 SHELLS', 1.6);
        break;
      case 'cells':
        p.ammo.cells = Math.min(120, p.ammo.cells + 25);
        setMessage(state, 'ENERGY CELLS +25', 1.6);
        break;
      case 'shotgun':
        p.ownedWeapons[1] = true;
        p.ammo.shells = Math.min(50, p.ammo.shells + 8);
        p.weapon = 1;
        setMessage(state, 'SHOTGUN ACQUIRED!', 2.2);
        break;
      case 'plasma':
        p.ownedWeapons[2] = true;
        p.ammo.cells = Math.min(120, p.ammo.cells + 25);
        p.weapon = 2;
        setMessage(state, 'PLASMA REPEATER ACQUIRED!', 2.2);
        break;
      case 'keycard':
        p.hasKey = true;
        state.score += 150;
        setMessage(state, 'YELLOW KEYCARD ACQUIRED!', 2.4);
        break;
      default:
        picked = false;
    }

    if (picked) {
      item.collected = true;
      state.pickupFlash = 0.45;
      p.faceMood = 'grin';
      p.faceTimer = 0.65;
      state.score += 25;
      pushEvent(state, 'pickup', item.type);
    }
  }
}

function updateEnemies(state, dt) {
  const p = state.player;
  for (const enemy of state.level.enemies) {
    if (!enemy.alive) continue;
    enemy.animPhase += dt * 4;
    if (enemy.hurtTimer > 0) enemy.hurtTimer -= dt;
    if (enemy.flashTimer > 0) enemy.flashTimer -= dt;
    if (enemy.attackTimer > 0) enemy.attackTimer -= dt;

    const dx = p.x - enemy.x;
    const dy = p.y - enemy.y;
    const dist = Math.hypot(dx, dy);
    const sees = dist < 11.5 && hasLineOfSight(state.level, enemy.x, enemy.y, p.x, p.y);

    if (sees) {
      enemy.alerted = true;
    }
    if (!enemy.alerted) continue;

    // Chase toward player while keeping melee breathing room
    if (dist > 1.25) {
      const moveX = (dx / dist) * enemy.speed * dt;
      const moveY = (dy / dist) * enemy.speed * dt;
      const nextX = enemy.x + moveX;
      const nextY = enemy.y + moveY;
      if (canMoveTo(state.level, nextX, enemy.y, enemy.radius * 0.85, enemy.id)) {
        enemy.x = nextX;
      }
      if (canMoveTo(state.level, enemy.x, nextY, enemy.radius * 0.85, enemy.id)) {
        enemy.y = nextY;
      }
    }

    // Attack if visible and within range
    if (sees && dist <= enemy.attackRange && enemy.attackTimer <= 0) {
      enemy.attackTimer = enemy.attackCooldown;
      enemy.flashTimer = 0.16;

      if (enemy.projectile) {
        const dirX = dx / Math.max(0.01, dist);
        const dirY = dy / Math.max(0.01, dist);
        state.projectiles.push({
          x: enemy.x + dirX * 0.35,
          y: enemy.y + dirY * 0.35,
          vx: dirX * enemy.projectileSpeed,
          vy: dirY * enemy.projectileSpeed,
          damage: enemy.damage,
          fromPlayer: false,
          radius: 0.18,
          color: enemy.projectileColor,
          life: 3.0
        });
        pushEvent(state, 'enemy_shoot', enemy.type);
      } else {
        // Hitscan guard burst with fair accuracy falloff
        const hitChance = Math.max(0.35, 0.9 - dist * 0.055);
        if (Math.random() < hitChance) {
          applyPlayerDamage(state, enemy.damage);
        }
        pushEvent(state, 'enemy_shoot', enemy.type);
      }
    }
  }
}

function updateProjectiles(state, dt) {
  const next = [];
  for (const proj of state.projectiles) {
    proj.life -= dt;
    if (proj.life <= 0) continue;

    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;

    if (isSolidAt(state.level, proj.x, proj.y)) {
      spawnParticles(state, proj.x - proj.vx * dt, proj.y - proj.vy * dt, proj.color, 4, 1.8, 0.25);
      continue;
    }

    if (proj.fromPlayer) {
      let hit = false;
      for (const enemy of state.level.enemies) {
        if (!enemy.alive) continue;
        if (Math.hypot(proj.x - enemy.x, proj.y - enemy.y) < enemy.radius + proj.radius) {
          damageEnemy(state, enemy, proj.damage);
          hit = true;
          break;
        }
      }
      if (!hit) {
        for (const barrel of state.level.barrels) {
          if (!barrel.alive) continue;
          if (Math.hypot(proj.x - barrel.x, proj.y - barrel.y) < 0.35 + proj.radius) {
            barrel.hp -= proj.damage;
            if (barrel.hp <= 0) triggerBarrelExplosion(state, barrel);
            hit = true;
            break;
          }
        }
      }
      if (hit) continue;
    } else if (Math.hypot(proj.x - state.player.x, proj.y - state.player.y) < state.player.radius + proj.radius) {
      applyPlayerDamage(state, proj.damage);
      spawnParticles(state, proj.x, proj.y, proj.color, 5, 1.5, 0.25);
      continue;
    }

    next.push(proj);
  }
  state.projectiles = next;
}

function updateParticles(state, dt) {
  const next = [];
  for (const pt of state.particles) {
    pt.life -= dt;
    if (pt.life <= 0) continue;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z = Math.max(0.05, pt.z + pt.vz * dt);
    pt.vz -= 2.8 * dt;
    next.push(pt);
  }
  state.particles = next;
}

export function stepGame(state, input, rawDt) {
  const dt = Math.min(0.05, Math.max(0, rawDt));
  if (state.messageTimer > 0) {
    state.messageTimer = Math.max(0, state.messageTimer - dt);
  }
  if (state.damageFlash > 0) state.damageFlash = Math.max(0, state.damageFlash - dt * 2.2);
  if (state.pickupFlash > 0) state.pickupFlash = Math.max(0, state.pickupFlash - dt * 2.5);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 24);

  if (state.status !== GAME_STATES.PLAYING) return;

  state.elapsed += dt;
  const p = state.player;
  if (p.weaponCooldown > 0) p.weaponCooldown = Math.max(0, p.weaponCooldown - dt);
  if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 44);
  if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
  if (p.faceTimer > 0) {
    p.faceTimer -= dt;
    if (p.faceTimer <= 0) p.faceMood = 'neutral';
  }

  // Rotation
  const turnSpeed = 2.65;
  if (input.turnLeft) p.angle -= turnSpeed * dt;
  if (input.turnRight) p.angle += turnSpeed * dt;
  if (input.lookDelta) {
    p.angle += input.lookDelta;
    input.lookDelta = 0;
  }

  // Movement (forward/back + strafe)
  const cos = Math.cos(p.angle);
  const sin = Math.sin(p.angle);
  let moveX = 0;
  let moveY = 0;
  if (input.forward) {
    moveX += cos;
    moveY += sin;
  }
  if (input.backward) {
    moveX -= cos;
    moveY -= sin;
  }
  if (input.strafeLeft) {
    moveX += sin;
    moveY -= cos;
  }
  if (input.strafeRight) {
    moveX -= sin;
    moveY += cos;
  }

  const moveLen = Math.hypot(moveX, moveY);
  const speed = 3.65;
  if (moveLen > 0) {
    const vx = (moveX / moveLen) * speed * dt;
    const vy = (moveY / moveLen) * speed * dt;
    if (canMoveTo(state.level, p.x + vx, p.y, p.radius, 0)) p.x += vx;
    if (canMoveTo(state.level, p.x, p.y + vy, p.radius, 0)) p.y += vy;
    p.bobPhase += dt * 10.5;
    p.bobAmount = Math.min(1, p.bobAmount + dt * 6);
  } else {
    p.bobAmount = Math.max(0, p.bobAmount - dt * 7);
  }

  if (input.usePressed) {
    interact(state);
    input.usePressed = false;
  }

  if (input.fireHeld || input.firePressed) {
    const weapon = WEAPONS[p.weapon];
    if (input.firePressed || weapon.auto || p.weaponCooldown <= 0) {
      fireWeapon(state);
    }
    input.firePressed = false;
  }

  updateDoors(state, dt);
  updatePickups(state, dt);
  updateEnemies(state, dt);
  updateProjectiles(state, dt);
  updateParticles(state, dt);

  // Decay barrel hurt timers
  for (const barrel of state.level.barrels) {
    if (barrel.hurtTimer > 0) barrel.hurtTimer -= dt;
  }
}

export function getLevelStats(state) {
  const total = state.level.enemies.length;
  const killed = state.level.enemies.filter((e) => !e.alive).length;
  return { total, killed };
}
