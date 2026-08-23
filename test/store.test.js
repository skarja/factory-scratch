import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LinkStore } from '../src/store.js';

test('saves and resolves', () => {
  const s = new LinkStore();
  const code = s.save('https://example.com');
  assert.equal(s.resolve(code), 'https://example.com/');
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

test('throws when the store is full', () => {
  const s = new LinkStore({ max: 3 });
  s.save('https://example.com/1');
  s.save('https://example.com/2');
  s.save('https://example.com/3');
  assert.throws(() => s.save('https://example.com/4'), { name: 'RangeError', message: 'store is full' });
});

test('removing a link frees a slot', () => {
  const s = new LinkStore({ max: 1 });
  const code = s.save('https://example.com/1');
  assert.throws(() => s.save('https://example.com/2'), RangeError);
  s.remove(code);
  assert.equal(typeof s.save('https://example.com/2'), 'string');
});

test('the default with no options is unbounded', () => {
  const s = new LinkStore();
  for (let i = 0; i < 100; i++) s.save(`https://example.com/${i}`);
  assert.equal(s.size, 100);
});

test('save stores the normalised form, not the raw input', () => {
  const s = new LinkStore();
  const code = s.save('https://Example.COM:443/a#frag');
  assert.equal(s.resolve(code), 'https://example.com/a');
});

test('save with a code stores under it', () => {
  const s = new LinkStore();
  const code = s.save('https://example.com', { code: 'mylink' });
  assert.equal(code, 'mylink');
  assert.equal(s.resolve('mylink'), 'https://example.com/');
});

test('save rejects a code already taken', () => {
  const s = new LinkStore();
  s.save('https://example.com/1', { code: 'taken' });
  assert.throws(() => s.save('https://example.com/2', { code: 'taken' }), { name: 'RangeError', message: 'code already in use' });
  assert.equal(s.resolve('taken'), 'https://example.com/1');
});

test('a custom code can carry a ttl', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const s = new LinkStore();
  s.save('https://example.com', { code: 'mylink', ttlMs: 1000 });
  t.mock.timers.tick(1000);
  assert.equal(s.resolve('mylink'), null);
});

test('resolve returns null once the ttl has passed', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const s = new LinkStore();
  const code = s.save('https://example.com', { ttlMs: 1000 });
  t.mock.timers.tick(999);
  assert.equal(s.resolve(code), 'https://example.com/');
  t.mock.timers.tick(1);
  assert.equal(s.resolve(code), null);
});

test('resolving an expired link does not count as a hit', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const s = new LinkStore();
  const code = s.save('https://example.com', { ttlMs: 1000 });
  t.mock.timers.tick(1000);
  s.resolve(code);
  assert.equal(s.stats(code).hits, 0);
});

test('stats reports an expired link as expired rather than omitting it', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const s = new LinkStore();
  const code = s.save('https://example.com', { ttlMs: 1000 });
  t.mock.timers.tick(1000);
  assert.equal(s.stats(code).expired, true);
});

test('a link saved with no ttl never expires', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const s = new LinkStore();
  const code = s.save('https://example.com');
  t.mock.timers.tick(365 * 24 * 60 * 60 * 1000);
  assert.equal(s.resolve(code), 'https://example.com/');
  assert.equal(s.stats(code).expired, false);
});

test('ttlMs: 0 expires immediately', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const s = new LinkStore();
  const code = s.save('https://example.com', { ttlMs: 0 });
  assert.equal(s.resolve(code), null);
});

test('resolves a code regardless of the casing asked for', () => {
  const s = new LinkStore();
  s.save('https://example.com/', { code: 'AbC123' });
  assert.equal(s.resolve('abc123'), 'https://example.com/');
  assert.equal(s.resolve('ABC123'), 'https://example.com/');
  assert.equal(s.resolve('AbC123'), 'https://example.com/');
});

test('a code differing only in case is already in use', () => {
  const s = new LinkStore();
  s.save('https://example.com/1', { code: 'abc123' });
  assert.throws(
    () => s.save('https://example.com/2', { code: 'ABC123' }),
    { name: 'RangeError', message: 'code already in use' },
  );
});

test('the casing the caller chose is the one kept', () => {
  const s = new LinkStore();
  assert.equal(s.save('https://example.com/', { code: 'AbC123' }), 'AbC123');
  assert.equal(s.stats('abc123').code, 'AbC123');
});

test('normalisation folds case and nothing else', () => {
  const s = new LinkStore();
  s.save('https://example.com/dash', { code: 'ab-c12' });
  s.save('https://example.com/underscore', { code: 'ab_c12' });
  assert.equal(s.resolve('ab-c12'), 'https://example.com/dash');
  assert.equal(s.resolve('ab_c12'), 'https://example.com/underscore');
  assert.equal(s.resolve('abc12'), null);
});

test('list returns saved links newest first', () => {
  const s = new LinkStore();
  const a = s.save('https://example.com/a');
  const b = s.save('https://example.com/b');
  const c = s.save('https://example.com/c');
  assert.deepEqual(s.list().map((l) => l.code), [c, b, a]);
});

test('list is empty for an empty store', () => {
  assert.deepEqual(new LinkStore().list(), []);
});

test('list reflects the caller\'s original casing, not the folded storage key', () => {
  const s = new LinkStore();
  s.save('https://example.com/', { code: 'XyZ789' });
  assert.equal(s.list()[0].code, 'XyZ789');
});
