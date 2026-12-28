export const TILE = {
  EMPTY: 0,
  STEEL: 1,
  BRICK: 2,
  OBSIDIAN: 3,
  TECH: 4,
  DOOR: 5,
  LOCKED_DOOR: 6,
  EXIT: 7
};

export const WEAPONS = [
  {
    id: 0,
    name: 'PISTOL',
    ammoKey: 'bullets',
    ammoLabel: 'BULLETS',
    ammoCost: 1,
    damage: 24,
    pellets: 1,
    spread: 0.012,
    cooldown: 0.24,
    range: 14,
    recoil: 8,
    projectile: false,
    auto: false
  },
  {
    id: 1,
    name: 'SHOTGUN',
    ammoKey: 'shells',
    ammoLabel: 'SHELLS',
    ammoCost: 1,
    damage: 19,
    pellets: 5,
    spread: 0.075,
    cooldown: 0.62,
    range: 10.5,
    recoil: 16,
    projectile: false,
    auto: false
  },
  {
    id: 2,
    name: 'PLASMA',
    ammoKey: 'cells',
    ammoLabel: 'CELLS',
    ammoCost: 1,
    damage: 34,
    pellets: 1,
    spread: 0.018,
    cooldown: 0.14,
    range: 16,
    recoil: 6,
    projectile: true,
    projectileSpeed: 10.5,
    auto: true
  }
];

export const ENEMY_DEFS = {
  guard: {
    hp: 45,
    speed: 1.55,
    radius: 0.28,
    damage: 9,
    attackRange: 8.5,
    attackCooldown: 1.35,
    score: 100,
    projectile: false,
    color: '#9b8d72'
  },
  imp: {
    hp: 70,
    speed: 1.85,
    radius: 0.3,
    damage: 14,
    attackRange: 10,
    attackCooldown: 1.65,
    score: 175,
    projectile: true,
    projectileSpeed: 4.8,
    projectileColor: '#ff6d1f',
    color: '#b84f1f'
  },
  caco: {
    hp: 130,
    speed: 1.35,
    radius: 0.36,
    damage: 20,
    attackRange: 11.5,
    attackCooldown: 1.9,
    score: 300,
    projectile: true,
    projectileSpeed: 5.4,
    projectileColor: '#36c9ff',
    color: '#cf2a2a'
  }
};

function parseMap(rows) {
  return rows.map((row) =>
    row.split('').map((ch) => {
      switch (ch) {
        case '#': return TILE.STEEL;
        case 'B': return TILE.BRICK;
        case 'O': return TILE.OBSIDIAN;
        case 'T': return TILE.TECH;
        case 'D': return TILE.DOOR;
        case 'L': return TILE.LOCKED_DOOR;
        case 'X': return TILE.EXIT;
        default: return TILE.EMPTY;
      }
    })
  );
}

export const LEVELS = [
  {
    code: 'E1M1',
    name: 'UAC HANGAR',
    ceilingColor: [24, 22, 24],
    floorColor: [42, 34, 28],
    fogColor: [18, 12, 10],
    playerStart: { x: 2.5, y: 2.5, angle: 0.12 },
    grid: parseMap([
      '################',
      '#....#......T..#',
      '#....#..#...#..#',
      '#....D..#......#',
      '#....#..##D##..#',
      '##D###..#...#..#',
      '#.......#...#..#',
      '#..TT...#...D..#',
      '#..TT...#...#..#',
      '#.......B...B..#',
      '#...B...B...B..#',
      '#...B...B...B..#',
      '#.......D...#..#',
      '#..#.#..#...#..#',
      '#..#.#..#...#X.#',
      '################'
    ]),
    enemies: [
      { type: 'guard', x: 7.5, y: 2.5 },
      { type: 'imp', x: 10.5, y: 6.5 },
      { type: 'guard', x: 5.5, y: 8.5 },
      { type: 'imp', x: 2.5, y: 11.5 },
      { type: 'guard', x: 13.5, y: 9.5 },
      { type: 'imp', x: 13.5, y: 12.8 }
    ],
    items: [
      { type: 'shotgun', x: 3.5, y: 1.5 },
      { type: 'shells', x: 6.5, y: 6.5 },
      { type: 'medkit', x: 1.6, y: 13.5 },
      { type: 'armor', x: 13.5, y: 1.8 },
      { type: 'ammo', x: 10.2, y: 11.2 },
      { type: 'medkit', x: 10.5, y: 13.5 }
    ],
    barrels: [
      { x: 6.8, y: 3.3 },
      { x: 5.5, y: 7.5 },
      { x: 10.5, y: 8.2 },
      { x: 13.5, y: 11.5 }
    ]
  },
  {
    code: 'E1M2',
    name: 'REACTOR CORE',
    ceilingColor: [20, 22, 26],
    floorColor: [38, 28, 24],
    fogColor: [20, 10, 8],
    playerStart: { x: 2.0, y: 2.0, angle: 0.45 },
    grid: parseMap([
      'TTTTTTTTTTTTTTTT',
      'T....T......O..T',
      'T....D..OO..O..T',
      'T..T.T..OO..D..T',
      'T..T.T......O..T',
      'T..D.TTTTDTTT..T',
      'T..T...........T',
      'T..T..B...B....T',
      'T.....B.O.B..T.T',
      'TTTT..B...B..L.T',
      'T..T..BBDBB..T.T',
      'T..D..O...O..T.T',
      'T..T..O...O..T.T',
      'T..T..O...O..X.T',
      'T.....O...O....T',
      'TTTTTTTTTTTTTTTT'
    ]),
    enemies: [
      { type: 'guard', x: 6.5, y: 2.2 },
      { type: 'imp', x: 11.5, y: 2.5 },
      { type: 'imp', x: 8.5, y: 6.5 },
      { type: 'caco', x: 12.5, y: 7.2 },
      { type: 'guard', x: 2.5, y: 8.5 },
      { type: 'imp', x: 1.8, y: 13.2 },
      { type: 'caco', x: 8.5, y: 12.5 },
      { type: 'guard', x: 14.3, y: 12.2 }
    ],
    items: [
      { type: 'plasma', x: 14.2, y: 1.8 },
      { type: 'keycard', x: 1.8, y: 14.2 },
      { type: 'cells', x: 11.8, y: 1.8 },
      { type: 'armor', x: 7.5, y: 7.2 },
      { type: 'medkit', x: 10.5, y: 6.2 },
      { type: 'shells', x: 1.8, y: 6.2 },
      { type: 'medkit', x: 13.8, y: 6.8 }
    ],
    barrels: [
      { x: 6.2, y: 6.2 },
      { x: 9.5, y: 8.5 },
      { x: 4.5, y: 13.2 },
      { x: 8.2, y: 13.8 }
    ]
  },
  {
    code: 'E1M3',
    name: 'HELLGATE CITADEL',
    ceilingColor: [28, 12, 10],
    floorColor: [36, 18, 14],
    fogColor: [26, 8, 6],
    playerStart: { x: 8.0, y: 14.0, angle: -Math.PI / 2 },
    grid: parseMap([
      'OOOOOOOOOOOOOOOO',
      'O......XX......O',
      'O..BB..BB..BB..O',
      'O..B........B..O',
      'O..B..O..O..B..O',
      'O.....O..O.....O',
      'O.OO..O..O..OO.O',
      'O.O...B..B...O.O',
      'O.D...B..B...D.O',
      'O.O...B..B...O.O',
      'O.OO..O..O..OO.O',
      'O.....O..O.....O',
      'O..BBBBLLBBBB..O',
      'O..............O',
      'O..............O',
      'OOOOOOOOOOOOOOOO'
    ]),
    enemies: [
      { type: 'imp', x: 3.5, y: 13.5 },
      { type: 'imp', x: 12.5, y: 13.5 },
      { type: 'guard', x: 4.5, y: 10.5 },
      { type: 'guard', x: 11.5, y: 10.5 },
      { type: 'caco', x: 4.5, y: 5.5 },
      { type: 'caco', x: 11.5, y: 5.5 },
      { type: 'imp', x: 7.5, y: 3.5 },
      { type: 'imp', x: 8.5, y: 3.5 },
      { type: 'caco', x: 8.0, y: 4.5 }
    ],
    items: [
      { type: 'keycard', x: 14.5, y: 7.5 },
      { type: 'shotgun', x: 6.2, y: 13.8 },
      { type: 'plasma', x: 9.8, y: 13.8 },
      { type: 'cells', x: 4.5, y: 1.8 },
      { type: 'shells', x: 11.5, y: 1.8 },
      { type: 'armor', x: 1.8, y: 7.5 },
      { type: 'medkit', x: 1.8, y: 13.8 },
      { type: 'medkit', x: 14.2, y: 13.8 },
      { type: 'medkit', x: 8.0, y: 11.2 }
    ],
    barrels: [
      { x: 5.2, y: 11.5 },
      { x: 10.8, y: 11.5 },
      { x: 5.5, y: 4.5 },
      { x: 10.5, y: 4.5 },
      { x: 8.0, y: 6.2 }
    ]
  }
];

export function isWallTile(tile) {
  return tile !== TILE.EMPTY;
}

export function isDoorTile(tile) {
  return tile === TILE.DOOR || tile === TILE.LOCKED_DOOR;
}

export function cloneLevel(levelIndex) {
  const def = LEVELS[levelIndex % LEVELS.length];
  return {
    code: def.code,
    name: def.name,
    ceilingColor: [...def.ceilingColor],
    floorColor: [...def.floorColor],
    fogColor: [...def.fogColor],
    playerStart: { ...def.playerStart },
    width: def.grid[0].length,
    height: def.grid.length,
    grid: def.grid.map((r) => [...r]),
    doorStates: {},
    enemies: def.enemies.map((e, idx) => ({
      id: idx + 1,
      ...e,
      ...ENEMY_DEFS[e.type],
      maxHp: ENEMY_DEFS[e.type].hp,
      alive: true,
      alerted: false,
      hurtTimer: 0,
      attackTimer: 0.4 + (idx % 3) * 0.25,
      animPhase: idx * 0.9,
      flashTimer: 0
    })),
    items: def.items.map((item, idx) => ({
      id: idx + 1,
      ...item,
      collected: false,
      bobPhase: idx * 0.7
    })),
    barrels: def.barrels.map((b, idx) => ({
      id: idx + 1,
      ...b,
      hp: 30,
      alive: true,
      hurtTimer: 0
    }))
  };
}
