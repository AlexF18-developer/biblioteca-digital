import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOCK_DURATION_MS, MAX_FAILED_ATTEMPTS, createLoginGuard } from './loginGuard.js';

function fakeStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
}

test('bloquea tras el máximo de intentos fallidos', () => {
  let time = 1_000;
  const guard = createLoginGuard({ storage: fakeStorage(), now: () => time });
  for (let i = 1; i < MAX_FAILED_ATTEMPTS; i += 1) {
    assert.equal(guard.registerFailure('a@b.com').locked, false);
  }
  assert.equal(guard.registerFailure('a@b.com').locked, true);
  assert.equal(guard.getLockRemainingMs('A@B.com'), LOCK_DURATION_MS);
  time += LOCK_DURATION_MS + 1;
  assert.equal(guard.getLockRemainingMs('a@b.com'), 0);
});

test('un inicio de sesión correcto reinicia el contador', () => {
  const guard = createLoginGuard({ storage: fakeStorage() });
  guard.registerFailure('a@b.com');
  guard.clear('a@b.com');
  assert.equal(guard.registerFailure('a@b.com').remainingAttempts, MAX_FAILED_ATTEMPTS - 1);
});

test('los contadores son independientes por correo', () => {
  const guard = createLoginGuard({ storage: fakeStorage() });
  for (let i = 0; i < MAX_FAILED_ATTEMPTS; i += 1) guard.registerFailure('a@b.com');
  assert.equal(guard.getLockRemainingMs('otro@b.com'), 0);
});
