import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('../engine.js');

test('daily seed produces identical deterministic platform sequences', () => {
  const a = Engine.startRun(Engine.createInitialState({ mode: 'daily', seed: '2026-12-31' }), { mode: 'daily', seed: '2026-12-31' });
  const b = Engine.startRun(Engine.createInitialState({ mode: 'daily', seed: '2026-12-31' }), { mode: 'daily', seed: '2026-12-31' });
  assert.deepEqual(
    a.platforms.map(p => [p.x, p.y, p.type]),
    b.platforms.map(p => [p.x, p.y, p.type])
  );
});

test('pause, resume countdown, floor progression, ceiling damage, and abyss gameover', () => {
  const a = Engine.startRun(Engine.createInitialState({ mode: 'daily', seed: '2026-12-31' }), { mode: 'daily', seed: '2026-12-31' });
  assert.equal(Engine.pauseGame(a), true);
  assert.equal(a.status, 'paused');
  assert.equal(Engine.resumeGame(a, true), true);
  assert.equal(a.status, 'countdown');
  for (let i = 0; i < 90; i++) Engine.stepFixed(a);
  assert.equal(a.status, 'playing');

  const run = Engine.startRun(Engine.createInitialState({ mode: 'daily', seed: '2026-12-31' }), { mode: 'daily', seed: '2026-12-31' });
  for (let i = 0; i < 120; i++) Engine.stepFixed(run);
  assert.ok(run.floor >= 2);

  const ceilTest = Engine.startRun(Engine.createInitialState({ mode: 'endless', seed: 'ceil' }), { mode: 'endless', seed: 'ceil' });
  ceilTest.py = Engine.CEIL_Y + 2;
  ceilTest.vy = -50;
  Engine.stepFixed(ceilTest);
  assert.equal(ceilTest.hp, Engine.MAX_HP - 3);

  const fallTest = Engine.startRun(Engine.createInitialState({ mode: 'endless', seed: 'fall' }), { mode: 'endless', seed: 'fall' });
  fallTest.platforms = [];
  fallTest.py = Engine.H + 30;
  Engine.stepFixed(fallTest);
  assert.equal(fallTest.status, 'gameover');
  assert.equal(fallTest.hp, 0);
});
