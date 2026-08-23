import { test } from 'node:test';
import assert from 'node:assert/strict';
import { page } from '../src/ui.js';

test('page has a URL input and submit control', () => {
  assert.match(page, /<input[^>]*type=["']url["']/);
  assert.match(page, /<button[^>]*type=["']submit["']/i);
});

// The elements below are only ever touched by the inline script, so nothing
// else in the suite notices if one is deleted. These assertions are the whole
// mechanical guard for the error and copy criteria — the rendered behaviour
// needs a browser, which this repo has no dependency budget for.
test('page has a result area with the short link and a copy control', () => {
  assert.match(page, /id=["']result["']/);
  assert.match(page, /id=["']short-link["']/);
  assert.match(page, /id=["']copy["']/);
});

test('page has an error area', () => {
  assert.match(page, /id=["']error["']/);
});

test('script posts to the existing links endpoint and renders the API error', () => {
  assert.match(page, /fetch\(['"]\/links['"]/);
  assert.match(page, /body\.error/);
});
