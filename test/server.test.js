import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handler } from '../src/server.js';

/** Drive the handler directly — no listening socket needed. */
async function call(method, path, body) {
  const req = Object.assign(
    (async function* () { if (body !== undefined) yield JSON.stringify(body); })(),
    { method, url: path, headers: { host: 'localhost' } },
  );
  let status, payload = '', headers = {};
  const res = {
    writeHead(s, h) { status = s; headers = h ?? {}; },
    end(chunk) { if (chunk) payload += chunk; },
  };
  await handler(req, res);
  return { status, headers, body: payload };
}

test('DELETE removes a link and returns 204 with no body', async () => {
  const { body } = await call('POST', '/links', { url: 'https://example.com' });
  const { code } = JSON.parse(body);
  const res = await call('DELETE', `/links/${code}`);
  assert.equal(res.status, 204);
  assert.equal(res.body, '');
});

test('DELETE on an unknown code returns 404', async () => {
  const res = await call('DELETE', '/links/nosuch');
  assert.equal(res.status, 404);
  assert.deepEqual(JSON.parse(res.body), { error: 'no such code' });
});

test('a deleted code no longer redirects', async () => {
  const { body } = await call('POST', '/links', { url: 'https://example.com' });
  const { code } = JSON.parse(body);
  await call('DELETE', `/links/${code}`);
  const res = await call('GET', `/${code}`);
  assert.equal(res.status, 404);
});

test('DELETE with an empty code 404s rather than throwing', async () => {
  const res = await call('DELETE', '/links/');
  assert.equal(res.status, 404);
});
