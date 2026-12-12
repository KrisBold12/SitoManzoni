import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passwordMatches, signSession, verifySession } from './admin-auth.mjs';

const SECRET = 'test-secret';
const NOW = 1_800_000_000_000;

test('a signed session verifies until it expires', () => {
  const token = signSession(NOW + 1000, SECRET);
  assert.equal(verifySession(token, NOW, SECRET), true);
  assert.equal(verifySession(token, NOW + 1001, SECRET), false);
});

test('a tampered session fails', () => {
  const token = signSession(NOW + 1000, SECRET);
  const [expires, digest] = token.split('.');
  const flipped = digest.slice(0, -1) + (digest.endsWith('0') ? '1' : '0');
  assert.equal(verifySession(`${expires}.${flipped}`, NOW, SECRET), false);
  assert.equal(verifySession(`${Number(expires) + 99999}.${digest}`, NOW, SECRET), false);
});

test('missing or garbage sessions fail', () => {
  for (const token of [undefined, '', 'garbage', '.', 'abc.def', '123']) {
    assert.equal(verifySession(token, NOW, SECRET), false, String(token));
  }
});

test('a session signed with another secret fails', () => {
  assert.equal(verifySession(signSession(NOW + 1000, 'other'), NOW, SECRET), false);
});

test('passwordMatches compares exactly', () => {
  assert.equal(passwordMatches('a', 'a'), true);
  assert.equal(passwordMatches('a', 'b'), false);
  assert.equal(passwordMatches('a', ''), false);
});
