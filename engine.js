'use strict';

(function (root) {
  const FIXED_DT = 1 / 60;
  const W = 360;
  const H = 480;
  const CEIL_Y = 16;
  const PLAYER_W = 20;
  const PLAYER_H = 22;
  const PLAT_W = 84;
  const PLAT_H = 12;
  const GRAVITY = 820;
  const MOVE_SPEED = 220;
  const MAX_HP = 10;

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str ?? 'shaft-99');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  function createRng(seedValue) {
    let a = typeof seedValue === 'number' ? (seedValue >>> 0) || 1 : hashSeed(seedValue);
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function todaySeed(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function pickType(rng, floor) {
    const r = rng();
    if (floor < 3) return r < 0.78 ? 'normal' : 'spring';
    if (r < 0.44) return 'normal';
    if (r < 0.58) return 'spring';
    if (r < 0.72) return 'fragile';
    if (r < 0.80) return 'convL';
    if (r < 0.88) return 'convR';
    return 'spike';
  }

  function spawnPlatform(state, y, forceType = null) {
    const rng = state._rng;
    const type = forceType || pickType(rng, state.floor);
    const x = 14 + Math.floor(rng() * (W - PLAT_W - 28));
    state.platforms.push({
      id: state.nextId++,
      x,
      y,
      w: PLAT_W,
      h: PLAT_H,
      type,
      touched: false,
      crumbleTimer: 0,
      broken: false
    });
  }

  function createInitialState(options = {}) {
    const mode = options.mode === 'daily' ? 'daily' : 'endless';
    const seed = options.seed ? String(options.seed) : (mode === 'daily' ? todaySeed() : `D${Math.floor(Math.random() * 1e9).toString(36)}`);
    const state = {
      status: 'idle',
      mode,
      seed,
      targetScore: Number(options.targetScore) > 0 ? Math.floor(Number(options.targetScore)) : 0,
      w: W,
      h: H,
      px: W / 2,
      py: 180,
      vy: 0,
      moveDir: 0,
      hp: MAX_HP,
      maxHp: MAX_HP,
      invulnTimer: 0,
      floor: 1,
      scrollDist: 0,
      scrollSpeed: 64,
      standingId: -1,
      countdown: 0,
      shakeTimer: 0,
      platforms: [],
      events: [],
      nextId: 1,
      _rng: createRng(seed)
    };
    // Safe starting platform directly under player
    state.platforms.push({ id: state.nextId++, x: W / 2 - PLAT_W / 2, y: 210, w: PLAT_W, h: PLAT_H, type: 'normal', touched: true, crumbleTimer: 0, broken: false });
    for (let y = 285; y <= H + 60; y += 76) {
      spawnPlatform(state, y, y < 380 ? 'normal' : null);
    }
    return state;
  }

  function startRun(state, options = {}) {
    const mode = options.mode || state.mode || 'endless';
    const seed = options.seed
      ? String(options.seed)
      : (mode === 'daily' ? todaySeed() : `D${Math.floor(Math.random() * 1e9).toString(36)}`);
    const next = createInitialState({
      mode,
      seed,
      targetScore: options.targetScore !== undefined ? options.targetScore : state.targetScore
    });
    next.status = 'playing';
    next.events.push({ type: 'start' });
    return next;
  }

  function pauseGame(state) {
    if (state.status !== 'playing') return false;
    state.status = 'paused';
    state.moveDir = 0;
    return true;
  }

  function resumeGame(state, withCountdown = true) {
    if (state.status !== 'paused') return false;
    if (withCountdown) {
      state.status = 'countdown';
      state.countdown = 1.35;
    } else {
      state.status = 'playing';
    }
    return true;
  }

  function damagePlayer(state, amount) {
    if (state.invulnTimer > 0) return;
    state.hp = Math.max(0, state.hp - amount);
    state.invulnTimer = 0.65;
    state.shakeTimer = 0.22;
    if (state.hp <= 0) {
      state.status = 'gameover';
      state.events.push({ type: 'gameover', floor: state.floor });
    } else {
      state.events.push({ type: 'hurt', hp: state.hp });
    }
  }

  function stepFixed(state, dt = FIXED_DT) {
    state.events = [];
    if (state.status === 'idle' || state.status === 'paused' || state.status === 'gameover') {
      if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
      return state;
    }

    if (state.status === 'countdown') {
      const prevBeat = Math.ceil(state.countdown / 0.45);
      state.countdown = Math.max(0, state.countdown - dt);
      const nextBeat = Math.ceil(state.countdown / 0.45);
      if (state.countdown <= 0) state.status = 'playing';
      else if (nextBeat < prevBeat) state.events.push({ type: 'countdown', beat: nextBeat });
      return state;
    }

    if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);

    // Progressive upward scroll speed
    state.scrollSpeed = 64 + Math.min(106, (state.floor - 1) * 1.45);
    const dyScroll = state.scrollSpeed * dt;
    state.scrollDist += dyScroll;
    const newFloor = 1 + Math.floor(state.scrollDist / 76);
    if (newFloor > state.floor) {
      state.floor = newFloor;
      state.events.push({ type: 'floor', floor: state.floor });
    }

    // Move platforms upward & spawn new ones at bottom
    let maxY = 0;
    for (let i = state.platforms.length - 1; i >= 0; i--) {
      const p = state.platforms[i];
      p.y -= dyScroll;
      if (p.type === 'fragile' && p.touched && !p.broken) {
        p.crumbleTimer += dt;
        if (p.crumbleTimer >= 0.35) {
          p.broken = true;
          state.events.push({ type: 'break' });
        }
      }
      if (p.y < -20) {
        state.platforms.splice(i, 1);
      } else if (p.y > maxY) {
        maxY = p.y;
      }
    }
    while (maxY < H + 40) {
      maxY += 76;
      spawnPlatform(state, maxY);
    }

    // Horizontal movement + conveyor push
    let vx = state.moveDir * MOVE_SPEED;
    const stood = state.platforms.find(p => p.id === state.standingId && !p.broken);
    if (stood) {
      if (stood.type === 'convL') vx -= 72;
      else if (stood.type === 'convR') vx += 72;
    }
    state.px = Math.max(PLAYER_W / 2 + 4, Math.min(W - PLAYER_W / 2 - 4, state.px + vx * dt));

    // Vertical physics
    const prevBottom = state.py + PLAYER_H / 2;
    state.vy = Math.min(480, state.vy + GRAVITY * dt);
    state.py += state.vy * dt;
    const curBottom = state.py + PLAYER_H / 2;
    state.standingId = -1;

    // Platform landing check (only when moving downward or resting)
    if (state.vy >= -state.scrollSpeed) {
      for (const p of state.platforms) {
        if (p.broken) continue;
        const withinX = state.px + PLAYER_W / 2 - 3 > p.x && state.px - PLAYER_W / 2 + 3 < p.x + p.w;
        if (withinX && prevBottom <= p.y + 8 && curBottom >= p.y) {
          state.py = p.y - PLAYER_H / 2;
          state.standingId = p.id;
          if (p.type === 'spring') {
            state.vy = -340;
            state.standingId = -1;
            p.touched = true;
            state.events.push({ type: 'spring' });
          } else {
            state.vy = -state.scrollSpeed;
            if (!p.touched) {
              p.touched = true;
              if (p.type === 'spike') {
                damagePlayer(state, 3);
                if (state.status === 'gameover') return state;
              } else if (p.type === 'normal') {
                if (state.hp < MAX_HP) state.hp += 1;
                state.events.push({ type: 'land' });
              } else {
                state.events.push({ type: 'land' });
              }
            }
          }
          break;
        }
      }
    }

    // Ceiling spike check
    if (state.py - PLAYER_H / 2 <= CEIL_Y) {
      state.py = CEIL_Y + PLAYER_H / 2 + 4;
      state.vy = 110;
      state.standingId = -1;
      damagePlayer(state, 3);
      if (state.status === 'gameover') return state;
    }

    // Bottom abyss check
    if (state.py - PLAYER_H / 2 > H) {
      state.hp = 0;
      state.status = 'gameover';
      state.events.push({ type: 'gameover', floor: state.floor });
    }

    return state;
  }

  const api = {
    FIXED_DT,
    W,
    H,
    CEIL_Y,
    PLAYER_W,
    PLAYER_H,
    MAX_HP,
    hashSeed,
    todaySeed,
    createInitialState,
    startRun,
    pauseGame,
    resumeGame,
    stepFixed
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Shaft99Engine = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
