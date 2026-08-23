import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isShortenable, normalize, isValidCode } from '../src/validate.js';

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

test('rejects loopback hosts', () => {
  assert.equal(isShortenable('http://127.0.0.1/x'), false);
  assert.equal(isShortenable('http://localhost/x'), false);
  assert.equal(isShortenable('http://0.0.0.0/'), false);
  assert.equal(isShortenable('http://2130706433/'), false); // decimal 127.0.0.1
});

test('rejects RFC1918 ranges, and only those', () => {
  assert.equal(isShortenable('http://10.0.0.1/'), false);
  assert.equal(isShortenable('http://172.16.0.1/'), false);
  assert.equal(isShortenable('http://172.31.255.1/'), false);
  assert.equal(isShortenable('http://192.168.1.1/'), false);
  // the 172 block is 16-31 only — a /^172\./ match would wrongly reject these
  assert.equal(isShortenable('http://172.15.0.1/'), true);
  assert.equal(isShortenable('http://172.32.0.1/'), true);
});

test('rejects link-local and unique-local', () => {
  assert.equal(isShortenable('http://169.254.1.1/'), false);
  assert.equal(isShortenable('http://[::1]/'), false);
  assert.equal(isShortenable('http://[fc00::1]/'), false);
  assert.equal(isShortenable('http://[::ffff:127.0.0.1]/'), false);
});

test('public hosts still pass', () => {
  assert.equal(isShortenable('https://example.com:8443/a?b=c'), true);
  assert.equal(isShortenable('http://8.8.8.8/'), true);
});

// Regression: the IPv6 unique-local and link-local prefix rules were applied to
// every non-dotted-quad host, so ordinary domains starting fc/fd/fe8-b were
// rejected as private. Same class of bug the 172.16-31 assertions guard against.
test('public domains that look like IPv6 private prefixes still pass', () => {
  assert.equal(isShortenable('https://fda.gov'), true);
  assert.equal(isShortenable('https://fdic.gov'), true);
  assert.equal(isShortenable('https://fcbarcelona.com'), true);
  assert.equal(isShortenable('https://feathers.com'), true);
  assert.equal(isShortenable('https://fc-bayern.com'), true);
});

test('rejects the deprecated IPv4-compatible IPv6 form', () => {
  // URL normalises [::127.0.0.1] to [::7f00:1] — not the ::ffff: mapped form.
  assert.equal(isShortenable('http://[::127.0.0.1]/'), false);
  assert.equal(isShortenable('http://[::10.0.0.1]/'), false);
});

test('normalize strips the fragment and lowercases the host', () => {
  assert.equal(normalize('https://Example.COM/a#frag'), 'https://example.com/a');
});

test('normalize drops the default port for the scheme', () => {
  assert.equal(normalize('https://example.com:443/a'), 'https://example.com/a');
  assert.equal(normalize('http://example.com:80/a'), 'http://example.com/a');
});

test('normalize preserves a non-default port', () => {
  assert.equal(normalize('https://example.com:8443/a'), 'https://example.com:8443/a');
});

test('normalize leaves the query string and its order untouched', () => {
  assert.equal(normalize('https://example.com/a?b=2&a=1'), 'https://example.com/a?b=2&a=1');
});

test('isValidCode accepts a plain alphanumeric code', () => {
  assert.equal(isValidCode('mylink'), true);
  assert.equal(isValidCode('my-link_2'), true);
});

test('isValidCode rejects a code with a slash', () => {
  assert.equal(isValidCode('a/b'), false);
});

test('isValidCode rejects the empty string', () => {
  assert.equal(isValidCode(''), false);
});

test('isValidCode rejects a code over 64 characters', () => {
  assert.equal(isValidCode('a'.repeat(65)), false);
});

test('isValidCode rejects a non-string', () => {
  assert.equal(isValidCode(123), false);
  assert.equal(isValidCode(null), false);
});

test('isValidCode rejects a code that collides with the /stats route', () => {
  assert.equal(isValidCode('stats'), false);
});

test('isValidCode rejects a code that collides with the /healthz route', () => {
  assert.equal(isValidCode('healthz'), false);
});

test('isValidCode rejects a reserved code in any case', () => {
  assert.equal(isValidCode('STATS'), false);
  assert.equal(isValidCode('Stats'), false);
  assert.equal(isValidCode('Healthz'), false);
});

test('isValidCode accepts a code that merely starts with a reserved name', () => {
  assert.equal(isValidCode('statsx'), true);
  assert.equal(isValidCode('healthz2'), true);
  assert.equal(isValidCode('mylink'), true);
});
