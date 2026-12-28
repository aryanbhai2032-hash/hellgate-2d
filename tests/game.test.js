import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPlayerDamage,
  createGameState,
  fireWeapon,
  GAME_STATES,
  getLevelStats,
  interact,
  loadLevel,
  stepGame,
  switchWeapon,
  triggerBarrelExplosion
} from '../src/engine.js';
import { cloneLevel, isDoorTile, LEVELS, TILE } from '../src/levels.js';
import { castRay, hasLineOfSight, isSolidAt } from '../src/raycaster.js';
import { buildTextures, TEX_SIZE } from '../src/textures.js';

function emptyInput() {
  return {
    forward: false,
    backward: false,
    strafeLeft: false,
    strafeRight: false,
    turnLeft: false,
    turnRight: false,
    fireHeld: false,
    firePressed: false,
    usePressed: false,
    lookDelta: 0
  };
}

test('all levels have sealed outer walls, valid spawns, and reachable exits', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const level = cloneLevel(i);

    // Outer perimeter must never be EMPTY
    for (let x = 0; x < level.width; x++) {
      assert.notEqual(level.grid[0][x], TILE.EMPTY, `${level.code} top border open at x=${x}`);
      assert.notEqual(level.grid[level.height - 1][x], TILE.EMPTY, `${level.code} bottom border open at x=${x}`);
    }
    for (let y = 0; y < level.height; y++) {
      assert.notEqual(level.grid[y][0], TILE.EMPTY, `${level.code} left border open at y=${y}`);
      assert.notEqual(level.grid[y][level.width - 1], TILE.EMPTY, `${level.code} right border open at y=${y}`);
    }

    // Entities must sit on empty floor cells
    const startTile = level.grid[Math.floor(level.playerStart.y)][Math.floor(level.playerStart.x)];
    assert.equal(startTile, TILE.EMPTY, `${level.code} player start inside wall`);

    for (const enemy of level.enemies) {
      const t = level.grid[Math.floor(enemy.y)][Math.floor(enemy.x)];
      assert.equal(t, TILE.EMPTY, `${level.code} enemy ${enemy.type} inside wall at (${enemy.x},${enemy.y})`);
    }
    for (const item of level.items) {
      const t = level.grid[Math.floor(item.y)][Math.floor(item.x)];
      assert.equal(t, TILE.EMPTY, `${level.code} item ${item.type} inside wall at (${item.x},${item.y})`);
    }
    for (const barrel of level.barrels) {
      const t = level.grid[Math.floor(barrel.y)][Math.floor(barrel.x)];
      assert.equal(t, TILE.EMPTY, `${level.code} barrel inside wall at (${barrel.x},${barrel.y})`);
    }

    // BFS reachability treating doors and locked doors as passable
    const visited = new Set();
    const queue = [[Math.floor(level.playerStart.x), Math.floor(level.playerStart.y)]];
    let exitReachable = false;
    let needsKey = false;
    let keyReachable = false;

    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        if (level.grid[y][x] === TILE.LOCKED_DOOR) needsKey = true;
      }
    }

    const keyCoords = level.items
      .filter((it) => it.type === 'keycard')
      .map((it) => `${Math.floor(it.x)},${Math.floor(it.y)}`);

    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      const k = `${cx},${cy}`;
      if (visited.has(k)) continue;
      visited.add(k);
      if (keyCoords.includes(k)) keyReachable = true;

      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= level.width || ny >= level.height) continue;
        const t = level.grid[ny][nx];
        if (t === TILE.EXIT) {
          exitReachable = true;
        } else if (t === TILE.EMPTY || isDoorTile(t)) {
          queue.push([nx, ny]);
        }
      }
    }

    assert.equal(exitReachable, true, `${level.code} exit is unreachable`);
    if (needsKey) {
      assert.equal(keyReachable, true, `${level.code} has locked door but keycard is unreachable`);
    }
  }
});

test('raycaster returns accurate distances, side shading, and texture bounds', () => {
  const level = cloneLevel(0);
  const hitWest = castRay(level, 2.5, 2.5, -1, 0, 15);
  assert.equal(hitWest.hit, true);
  assert.ok(Math.abs(hitWest.distance - 1.5) < 0.05, `Expected ~1.5, got ${hitWest.distance}`);
  assert.equal(hitWest.side, 0);
  assert.ok(hitWest.wallX >= 0 && hitWest.wallX < 1);

  assert.equal(hasLineOfSight(level, 1.5, 1.5, 3.5, 1.5), true);
  assert.equal(hasLineOfSight(level, 2.5, 2.5, 7.5, 2.5), false); // blocked by wall
});

test('player movement slides smoothly and respects solid walls', () => {
  const state = createGameState(0);
  loadLevel(state, 0, false);
  const startX = state.player.x;
  const input = emptyInput();
  input.forward = true;
  state.player.angle = 0;

  for (let i = 0; i < 15; i++) {
    stepGame(state, input, 0.03);
  }
  assert.ok(state.player.x > startX);
  assert.equal(isSolidAt(state.level, state.player.x, state.player.y), false);

  // Push hard into left wall to verify clamping
  state.player.angle = Math.PI;
  for (let i = 0; i < 60; i++) {
    stepGame(state, input, 0.04);
  }
  assert.ok(state.player.x >= 1.2);
});

test('firing weapons consumes ammo, damages enemies, and respects cooldown', () => {
  const state = createGameState(0);
  loadLevel(state, 0, false);
  const enemy = state.level.enemies[0];
  enemy.x = state.player.x + 1.5;
  enemy.y = state.player.y;
  state.player.angle = 0;

  const initialAmmo = state.player.ammo.bullets;
  const initialHp = enemy.hp;

  assert.equal(fireWeapon(state), true);
  assert.equal(state.player.ammo.bullets, initialAmmo - 1);
  assert.ok(enemy.hp < initialHp, 'Enemy should take hitscan damage');
  assert.equal(fireWeapon(state), false, 'Should block firing during cooldown');

  // Verify weapon switching rejects unowned weapons
  assert.equal(switchWeapon(state, 1), false);
  state.player.ownedWeapons[1] = true;
  assert.equal(switchWeapon(state, 1), true);
});

test('armor absorbs part of incoming damage and death triggers game over', () => {
  const state = createGameState(0);
  loadLevel(state, 0, false);
  state.player.armor = 50;

  applyPlayerDamage(state, 20);
  assert.ok(state.player.armor < 50, 'Armor should absorb part of damage');
  assert.ok(state.player.hp > 80, 'Health loss should be reduced by armor');

  applyPlayerDamage(state, 200);
  assert.equal(state.player.hp, 0);
  assert.equal(state.status, GAME_STATES.GAME_OVER);
});

test('explosive barrels chain-react and damage nearby enemies', () => {
  const state = createGameState(0);
  loadLevel(state, 0, false);
  const barrel = state.level.barrels[0];
  const enemy = state.level.enemies[0];
  enemy.x = barrel.x + 0.8;
  enemy.y = barrel.y;
  state.player.x = 1.8;
  state.player.y = 1.8;

  const scoreBefore = state.score;
  triggerBarrelExplosion(state, barrel);
  assert.equal(barrel.alive, false);
  assert.ok(enemy.hp < enemy.maxHp, 'Nearby enemy should take blast damage');
  assert.ok(state.score > scoreBefore);
});

test('interacting with exit transitions level clear and victory', () => {
  const state = createGameState(0);
  loadLevel(state, 0, false);
  // Position right next to E1M1 exit at (13, 14)
  state.player.x = 12.2;
  state.player.y = 14.5;
  state.player.angle = 0;
  assert.equal(interact(state), true);
  assert.equal(state.status, GAME_STATES.LEVEL_CLEAR);

  // Final level exit triggers victory
  loadLevel(state, LEVELS.length - 1, true);
  state.player.x = 7.5;
  state.player.y = 2.2;
  state.player.angle = -Math.PI / 2;
  assert.equal(interact(state), true);
  assert.equal(state.status, GAME_STATES.VICTORY);

  const stats = getLevelStats(state);
  assert.ok(stats.total > 0);
});

test('procedural textures generate valid RGBA buffers for every tile type', () => {
  const textures = buildTextures();
  for (const tileId of [TILE.STEEL, TILE.BRICK, TILE.OBSIDIAN, TILE.TECH, TILE.DOOR, TILE.LOCKED_DOOR, TILE.EXIT]) {
    assert.ok(textures[tileId], `Missing texture for tile ${tileId}`);
    assert.equal(textures[tileId].length, TEX_SIZE * TEX_SIZE * 4);
  }
});
