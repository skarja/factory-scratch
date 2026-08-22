import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isShortenable } from '../src/validate.js';

test('accepts http and https', () => {
  assert.equal(isShortenable('http://example.com'), true);
  assert.equal(isShortenable('https://example.com/a/b?c=d'), true);
});

test('rejects other protocols', () => {
  assert.equal(isShortenable('javascript:alert(1)'), false);
  assert.equal(isShortenable('data:text/html,hi'), false);
  assert.equal(isShortenable('ftp://example.com'), false);
});

test('rejects junk', () => {
  assert.equal(isShortenable(''), false);
  assert.equal(isShortenable('not a url'), false);
  assert.equal(isShortenable(null), false);
  assert.equal(isShortenable('https://e.com/' + 'x'.repeat(3000)), false);
});
