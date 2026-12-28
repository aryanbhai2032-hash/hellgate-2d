import { SoundEngine } from './audio.js';
import {
  createGameState,
  GAME_STATES,
  getLevelStats,
  loadLevel,
  stepGame,
  switchWeapon
} from './engine.js';
import { LEVELS, WEAPONS } from './levels.js';
import { GameRenderer } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');
const faceCanvas = document.getElementById('face-canvas');
const minimapPanel = document.getElementById('minimap-panel');
const levelBadge = document.getElementById('level-badge');
const messageBanner = document.getElementById('message-banner');

const overlay = document.getElementById('overlay-screen');
const overlayTitle = document.getElementById('overlay-title');
const overlaySubtitle = document.getElementById('overlay-subtitle');
const overlayStats = document.getElementById('overlay-stats');
const statKills = document.getElementById('stat-kills');
const statScore = document.getElementById('stat-score');
const statTime = document.getElementById('stat-time');
const primaryBtn = document.getElementById('primary-btn');
const restartBtn = document.getElementById('restart-btn');

const hudAmmo = document.getElementById('hud-ammo');
const hudAmmoType = document.getElementById('hud-ammo-type');
const hudHealth = document.getElementById('hud-health');
const hudArmor = document.getElementById('hud-armor');
const hudKey = document.getElementById('hud-key');
const hudKills = document.getElementById('hud-kills');
const hudScore = document.getElementById('hud-score');
const muteBtn = document.getElementById('mute-btn');
const pauseBtn = document.getElementById('pause-btn');
const weaponBtns = Array.from(document.querySelectorAll('.w-slot'));

const renderer = new GameRenderer(canvas, minimapCanvas, faceCanvas);
const sound = new SoundEngine();
const state = createGameState(0);

const input = {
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

let dragging = false;
let lastPointerX = 0;

function formatTime(sec) {
  const s = Math.floor(sec);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function updateOverlay() {
  const stats = getLevelStats(state);
  if (state.status === GAME_STATES.PLAYING) {
    overlay.classList.remove('active');
    return;
  }

  overlay.classList.add('active');
  restartBtn.classList.add('hidden');
  overlayStats.classList.add('hidden');

  if (state.status === GAME_STATES.TITLE) {
    overlayTitle.textContent = 'HELLGATE 2D';
    overlaySubtitle.textContent =
      'Breach the infested UAC corridors, detonate fuel barrels, grab the yellow keycard, and reach the exit portal.';
    primaryBtn.textContent = 'PLAY MISSION';
  } else if (state.status === GAME_STATES.PAUSED) {
    overlayTitle.textContent = 'PAUSED';
    overlaySubtitle.textContent = `${state.level.code}: ${state.level.name}`;
    primaryBtn.textContent = 'RESUME';
    restartBtn.classList.remove('hidden');
  } else if (state.status === GAME_STATES.LEVEL_CLEAR) {
    overlayTitle.textContent = `${state.level.code} CLEARED`;
    overlaySubtitle.textContent = `Proceeding to ${LEVELS[state.levelIndex + 1].code}: ${LEVELS[state.levelIndex + 1].name}`;
    overlayStats.classList.remove('hidden');
    statKills.textContent = `${stats.killed}/${stats.total}`;
    statScore.textContent = String(state.score);
    statTime.textContent = formatTime(state.elapsed);
    primaryBtn.textContent = 'NEXT LEVEL';
  } else if (state.status === GAME_STATES.GAME_OVER) {
    overlayTitle.textContent = 'YOU DIED';
    overlaySubtitle.textContent = `Fallen inside ${state.level.code}: ${state.level.name}`;
    overlayStats.classList.remove('hidden');
    statKills.textContent = `${stats.killed}/${stats.total}`;
    statScore.textContent = String(state.score);
    statTime.textContent = formatTime(state.elapsed);
    primaryBtn.textContent = 'RETRY LEVEL';
  } else if (state.status === GAME_STATES.VICTORY) {
    overlayTitle.textContent = 'HELLGATE SEALED';
    overlaySubtitle.textContent = 'All UAC sectors purged. Earth is safe — for now.';
    overlayStats.classList.remove('hidden');
    statKills.textContent = `${stats.killed}/${stats.total}`;
    statScore.textContent = String(state.score);
    statTime.textContent = formatTime(state.elapsed);
    primaryBtn.textContent = 'PLAY AGAIN';
  }
}

function updateHud() {
  const p = state.player;
  const w = WEAPONS[p.weapon];
  const stats = getLevelStats(state);

  hudAmmo.textContent = String(p.ammo[w.ammoKey]);
  hudAmmoType.textContent = w.ammoLabel;
  hudHealth.textContent = `${Math.ceil(p.hp)}%`;
  hudArmor.textContent = `${Math.ceil(p.armor)}%`;
  hudKills.textContent = `K ${stats.killed}/${stats.total}`;
  hudScore.textContent = String(state.score).padStart(5, '0');
  levelBadge.textContent = state.level.code;

  if (p.hasKey) {
    hudKey.textContent = 'KEY: YLW';
    hudKey.classList.add('has-key');
  } else {
    hudKey.textContent = 'KEY: --';
    hudKey.classList.remove('has-key');
  }

  weaponBtns.forEach((btn, idx) => {
    btn.classList.toggle('owned', p.ownedWeapons[idx]);
    btn.classList.toggle('active', p.weapon === idx);
  });

  if (state.messageTimer > 0 && state.message) {
    messageBanner.textContent = state.message;
    messageBanner.classList.add('visible');
  } else {
    messageBanner.classList.remove('visible');
  }

  minimapPanel.classList.toggle('expanded', state.mapExpanded && state.status === GAME_STATES.PLAYING);
}

function togglePause() {
  if (state.status === GAME_STATES.PLAYING) {
    state.status = GAME_STATES.PAUSED;
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  } else if (state.status === GAME_STATES.PAUSED) {
    state.status = GAME_STATES.PLAYING;
  }
  updateOverlay();
}

primaryBtn.addEventListener('click', () => {
  sound.unlock();
  if (state.status === GAME_STATES.TITLE || state.status === GAME_STATES.VICTORY) {
    loadLevel(state, 0, false);
  } else if (state.status === GAME_STATES.LEVEL_CLEAR) {
    loadLevel(state, state.levelIndex + 1, true);
  } else if (state.status === GAME_STATES.GAME_OVER) {
    loadLevel(state, state.levelIndex, false);
  } else if (state.status === GAME_STATES.PAUSED) {
    state.status = GAME_STATES.PLAYING;
  }
  updateOverlay();
});

restartBtn.addEventListener('click', () => {
  sound.unlock();
  loadLevel(state, state.levelIndex, false);
  updateOverlay();
});

muteBtn.addEventListener('click', () => {
  const muted = sound.toggleMute();
  muteBtn.textContent = muted ? 'OFF' : 'SFX';
});

pauseBtn.addEventListener('click', togglePause);

weaponBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    switchWeapon(state, Number(btn.dataset.weapon));
  });
});

// Keyboard input
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
    e.preventDefault();
  }
  sound.unlock();

  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.forward = true;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.backward = true;
      break;
    case 'KeyA':
      input.strafeLeft = true;
      break;
    case 'KeyD':
      input.strafeRight = true;
      break;
    case 'ArrowLeft':
    case 'KeyQ':
      input.turnLeft = true;
      break;
    case 'ArrowRight':
      input.turnRight = true;
      break;
    case 'Space':
    case 'KeyF':
      input.fireHeld = true;
      input.firePressed = true;
      break;
    case 'KeyE':
      input.usePressed = true;
      break;
    case 'Digit1':
      switchWeapon(state, 0);
      break;
    case 'Digit2':
      switchWeapon(state, 1);
      break;
    case 'Digit3':
      switchWeapon(state, 2);
      break;
    case 'Tab':
    case 'KeyM':
      state.mapExpanded = !state.mapExpanded;
      break;
    case 'KeyP':
    case 'Escape':
      if (state.status === GAME_STATES.PLAYING || state.status === GAME_STATES.PAUSED) {
        togglePause();
      }
      break;
    case 'KeyR':
      if (state.status === GAME_STATES.PLAYING || state.status === GAME_STATES.GAME_OVER) {
        loadLevel(state, state.levelIndex, false);
        updateOverlay();
      }
      break;
    default:
      break;
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.forward = false;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.backward = false;
      break;
    case 'KeyA':
      input.strafeLeft = false;
      break;
    case 'KeyD':
      input.strafeRight = false;
      break;
    case 'ArrowLeft':
    case 'KeyQ':
      input.turnLeft = false;
      break;
    case 'ArrowRight':
      input.turnRight = false;
      break;
    case 'Space':
    case 'KeyF':
      input.fireHeld = false;
      break;
    default:
      break;
  }
});

// Mouse aim + fire (pointer lock with seamless drag fallback)
canvas.addEventListener('mousedown', (e) => {
  if (state.status !== GAME_STATES.PLAYING) return;
  sound.unlock();
  input.fireHeld = true;
  input.firePressed = true;
  dragging = true;
  lastPointerX = e.clientX;
  if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    canvas.requestPointerLock?.();
  }
});

window.addEventListener('mouseup', () => {
  input.fireHeld = false;
  dragging = false;
});

window.addEventListener('mousemove', (e) => {
  if (state.status !== GAME_STATES.PLAYING) return;
  if (document.pointerLockElement === canvas) {
    input.lookDelta += e.movementX * 0.0028;
  } else if (dragging) {
    const dx = e.clientX - lastPointerX;
    lastPointerX = e.clientX;
    input.lookDelta += dx * 0.0055;
  }
});

canvas.addEventListener('wheel', (e) => {
  if (state.status !== GAME_STATES.PLAYING) return;
  e.preventDefault();
  const dir = e.deltaY > 0 ? 1 : -1;
  let next = state.player.weapon;
  for (let i = 0; i < WEAPONS.length; i++) {
    next = (next + dir + WEAPONS.length) % WEAPONS.length;
    if (state.player.ownedWeapons[next]) {
      switchWeapon(state, next);
      break;
    }
  }
}, { passive: false });

// Multi-touch drag aiming on canvas (works simultaneously with D-pad & FIRE button)
let aimTouchId = null;
let lastAimTouchX = 0;

canvas.addEventListener('touchstart', (e) => {
  if (state.status !== GAME_STATES.PLAYING) return;
  sound.unlock();
  for (const touch of e.changedTouches) {
    if (aimTouchId === null) {
      aimTouchId = touch.identifier;
      lastAimTouchX = touch.clientX;
    }
  }
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
  if (state.status !== GAME_STATES.PLAYING || aimTouchId === null) return;
  for (const touch of e.changedTouches) {
    if (touch.identifier === aimTouchId) {
      e.preventDefault();
      const dx = touch.clientX - lastAimTouchX;
      lastAimTouchX = touch.clientX;
      input.lookDelta += dx * 0.0075;
    }
  }
}, { passive: false });

const clearAimTouch = (e) => {
  for (const touch of e.changedTouches) {
    if (touch.identifier === aimTouchId) {
      aimTouchId = null;
    }
  }
};
canvas.addEventListener('touchend', clearAimTouch, { passive: true });
canvas.addEventListener('touchcancel', clearAimTouch, { passive: true });

// Touch controls
document.querySelectorAll('.t-btn').forEach((btn) => {
  const action = btn.dataset.action;
  const set = (val) => {
    sound.unlock();
    if (action === 'fire') {
      input.fireHeld = val;
      if (val) input.firePressed = true;
    } else if (action === 'use') {
      if (val) input.usePressed = true;
    } else if (action === 'map') {
      if (val) state.mapExpanded = !state.mapExpanded;
    } else if (action in input) {
      input[action] = val;
    }
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    btn.setPointerCapture?.(e.pointerId);
    set(true);
  });
  btn.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    set(false);
  });
  btn.addEventListener('pointercancel', () => set(false));
  btn.addEventListener('lostpointercapture', () => set(false));
});

let lastTime = performance.now();
let lastStatus = state.status;

function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  stepGame(state, input, dt);

  if (state.events.length > 0) {
    for (const ev of state.events) {
      sound.playEvent(ev.name, ev.data);
    }
    state.events.length = 0;
  }

  if (state.status !== lastStatus) {
    lastStatus = state.status;
    updateOverlay();
    if (state.status !== GAME_STATES.PLAYING && document.pointerLockElement === canvas) {
      document.exitPointerLock?.();
    }
  }

  renderer.render(state);
  updateHud();
  requestAnimationFrame(loop);
}

updateOverlay();
updateHud();
renderer.render(state);
requestAnimationFrame(loop);
