import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handler } from '../src/server.js';

/** Drive the handler directly — no listening socket needed. */
async function call(method, path, body, ip = '127.0.0.1') {
  const req = Object.assign(
    (async function* () { if (body !== undefined) yield JSON.stringify(body); })(),
    { method, url: path, headers: { host: 'localhost' }, socket: { remoteAddress: ip } },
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

test('GET on an unknown code returns a friendlier error', async () => {
  const res = await call('GET', '/nosuchcode');
  assert.equal(res.status, 404);
  assert.deepEqual(JSON.parse(res.body), { error: "that link doesn't exist" });
});

test('GET /stats returns total matching store size and reflects deletions', async () => {
  const baseline = JSON.parse((await call('GET', '/stats')).body).total;
  const { body: b1 } = await call('POST', '/links', { url: 'https://example.com' });
  const { code: code1 } = JSON.parse(b1);
  await call('POST', '/links', { url: 'https://example.com' });

  const afterTwo = await call('GET', '/stats');
  assert.equal(afterTwo.status, 200);
  assert.equal(JSON.parse(afterTwo.body).total, baseline + 2);

  await call('DELETE', `/links/${code1}`);
  const afterDelete = await call('GET', '/stats');
  assert.equal(JSON.parse(afterDelete.body).total, baseline + 1);
});

test('the 11th POST within the window is rate limited', async () => {
  for (let i = 0; i < 10; i++) {
    const res = await call('POST', '/links', { url: 'https://example.com' }, '10.0.0.1');
    assert.equal(res.status, 201);
  }
  const res = await call('POST', '/links', { url: 'https://example.com' }, '10.0.0.1');
  assert.equal(res.status, 429);
  assert.ok(res.headers['retry-after']);
  assert.deepEqual(JSON.parse(res.body), { error: 'too many requests' });
});

test('POST /links with a code field stores under that code', async () => {
  const res = await call('POST', '/links', { url: 'https://example.com', code: 'mylink' });
  assert.equal(res.status, 201);
  assert.deepEqual(JSON.parse(res.body), { code: 'mylink' });
  const redirect = await call('GET', '/mylink');
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.location, 'https://example.com/');
});

test('a code already held by another link is rejected, not silently overwritten', async () => {
  await call('POST', '/links', { url: 'https://example.com/first', code: 'taken' });
  const res = await call('POST', '/links', { url: 'https://example.com/second', code: 'taken' });
  assert.equal(res.status, 409);
  assert.deepEqual(JSON.parse(res.body), { error: 'code already in use' });
  const redirect = await call('GET', '/taken');
  assert.equal(redirect.headers.location, 'https://example.com/first');
});

test('a code that is not url-safe is rejected', async () => {
  const res = await call('POST', '/links', { url: 'https://example.com', code: 'a/b' });
  assert.equal(res.status, 400);
  assert.deepEqual(JSON.parse(res.body), { error: 'code must be url-safe' });
});

test('a code colliding with the /stats route is rejected', async () => {
  const res = await call('POST', '/links', { url: 'https://example.com', code: 'stats' });
  assert.equal(res.status, 400);
  assert.deepEqual(JSON.parse(res.body), { error: 'code must be url-safe' });
});

test('after the window passes the same client can create links again', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  for (let i = 0; i < 10; i++) {
    await call('POST', '/links', { url: 'https://example.com' }, '10.0.0.2');
  }
  const limited = await call('POST', '/links', { url: 'https://example.com' }, '10.0.0.2');
  assert.equal(limited.status, 429);
  t.mock.timers.tick(60_000);
  const after = await call('POST', '/links', { url: 'https://example.com' }, '10.0.0.2');
  assert.equal(after.status, 201);
});

test('GET /healthz returns 200 with { ok: true }', async () => {
  const res = await call('GET', '/healthz');
  assert.equal(res.status, 200);
  assert.deepEqual(JSON.parse(res.body), { ok: true });
});

test('GET /healthz is not treated as a lookup code', async () => {
  const before = await call('GET', '/stats');
  const res = await call('GET', '/healthz');
  const after = await call('GET', '/stats');
  assert.notEqual(res.status, 302);
  assert.deepEqual(JSON.parse(before.body), JSON.parse(after.body));
});

test('GET / returns an HTML page with a URL field and submit control', async () => {
  const res = await call('GET', '/');
  assert.equal(res.status, 200);
  assert.ok(res.headers['content-type'].startsWith('text/html'));
  assert.match(res.body, /<input[^>]*type=["']url["']/);
  assert.match(res.body, /<button[^>]*type=["']submit["']/i);
});

test('a code redirects from any casing', async () => {
  const created = await call('POST', '/links', { url: 'https://example.com/any-casing', code: 'abc123' }, '10.0.0.3');
  assert.equal(created.status, 201);
  for (const casing of ['/abc123', '/ABC123', '/AbC123']) {
    const res = await call('GET', casing);
    assert.equal(res.status, 302);
    assert.equal(res.headers.location, 'https://example.com/any-casing');
  }
});

test('GET /links returns entries newest first', async () => {
  // Tests share the module's singleton store and run concurrently, so other
  // links may land around ours — assert relative order, not an exact window.
  const a = JSON.parse((await call('POST', '/links', { url: 'https://example.com/a' }, '10.9.9.1')).body).code;
  const b = JSON.parse((await call('POST', '/links', { url: 'https://example.com/b' }, '10.9.9.2')).body).code;
  const c = JSON.parse((await call('POST', '/links', { url: 'https://example.com/c' }, '10.9.9.3')).body).code;
  const res = await call('GET', '/links');
  assert.equal(res.status, 200);
  const body = JSON.parse(res.body);
  const indexOf = (code) => body.findIndex((l) => l.code === code);
  assert.ok(indexOf(c) < indexOf(b));
  assert.ok(indexOf(b) < indexOf(a));
  assert.deepEqual(Object.keys(body[0]).sort(), ['code', 'createdAt', 'hits', 'url']);
});

test('GET /links beyond the last page returns [] with 200, not 404', async () => {
  const res = await call('GET', '/links?page=999999');
  assert.equal(res.status, 200);
  assert.deepEqual(JSON.parse(res.body), []);
});

test('GET /links paginates at 50, with ?page= for the rest', async () => {
  for (let i = 0; i < 51; i++) await call('POST', '/links', { url: `https://example.com/page-test-${i}` }, `10.9.${Math.floor(i / 10)}.${i % 10}`);
  const page1 = JSON.parse((await call('GET', '/links')).body);
  const page2 = JSON.parse((await call('GET', '/links?page=2')).body);
  assert.equal(page1.length, 50);
  assert.ok(page2.length >= 1);
  assert.equal(page1.filter((l) => page2.some((p) => p.code === l.code)).length, 0);
});

test('the casing a caller chose survives creation and stats', async () => {
  const created = await call('POST', '/links', { url: 'https://example.com/canonical', code: 'XyZ789' }, '10.0.0.3');
  assert.equal(created.status, 201);
  assert.deepEqual(JSON.parse(created.body), { code: 'XyZ789' });

  const clash = await call('POST', '/links', { url: 'https://example.com/other', code: 'xyz789' }, '10.0.0.3');
  assert.equal(clash.status, 409);
  assert.deepEqual(JSON.parse(clash.body), { error: 'code already in use' });

  for (const path of ['/links/XyZ789', '/links/xyz789']) {
    const res = await call('GET', path);
    assert.equal(res.status, 200);
    assert.equal(JSON.parse(res.body).code, 'XyZ789');
  }
});
