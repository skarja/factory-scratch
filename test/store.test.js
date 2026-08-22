import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LinkStore } from '../src/store.js';

test('saves and resolves', () => {
  const s = new LinkStore();
  const code = s.save('https://example.com');
  assert.equal(s.resolve(code), 'https://example.com');
});

test('unknown code resolves to null', () => {
  assert.equal(new LinkStore().resolve('nope'), null);
});

test('counts hits', () => {
  const s = new LinkStore();
  const code = s.save('https://example.com');
  s.resolve(code); s.resolve(code);
  assert.equal(s.stats(code).hits, 2);
});

test('remove deletes, and reports whether it did', () => {
  const s = new LinkStore();
  const code = s.save('https://example.com');
  assert.equal(s.remove(code), true);
  assert.equal(s.resolve(code), null);
  assert.equal(s.remove(code), false);
});
