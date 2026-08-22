import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCode } from '../src/shorten.js';

test('codes are 6 chars from the safe alphabet', () => {
  for (let i = 0; i < 50; i++) assert.match(makeCode(), /^[a-km-z2-9]{6}$/);
});

test('codes differ', () => {
  const seen = new Set(Array.from({ length: 200 }, makeCode));
  assert.ok(seen.size > 190, `expected mostly-unique codes, got ${seen.size}/200`);
});
