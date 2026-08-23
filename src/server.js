import { createServer } from 'node:http';
import { LinkStore } from './store.js';
import { isShortenable, isValidCode } from './validate.js';
import { page } from './ui.js';

const store = new LinkStore();

const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
};

// Fixed window per remote address. In-memory only — no shared/distributed
// limiter, per the issue's explicit scope.
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;
const PAGE_SIZE = 50;
const rateLimits = new Map();

const checkRateLimit = (ip) => {
  const now = Date.now();
  let entry = rateLimits.get(ip);
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_WINDOW_MS };
    rateLimits.set(ip, entry);
  }
  entry.count++;
  return entry.count > RATE_LIMIT
    ? { limited: true, retryAfter: Math.ceil((entry.resetAt - now) / 1000) }
    : { limited: false };
};

export const handler = async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);

  if (req.method === 'POST' && pathname === '/links') {
    const { limited, retryAfter } = checkRateLimit(req.socket.remoteAddress);
    if (limited) {
      return json(res, 429, { error: 'too many requests' }, { 'retry-after': String(retryAfter) });
    }
    let raw = '';
    for await (const chunk of req) raw += chunk;
    let url, code;
    try {
      ({ url, code } = JSON.parse(raw));
    } catch {
      return json(res, 400, { error: 'body must be JSON' });
    }
    if (!isShortenable(url)) return json(res, 400, { error: 'url must be http or https' });
    if (code !== undefined && !isValidCode(code)) return json(res, 400, { error: 'code must be url-safe' });
    try {
      return json(res, 201, { code: store.save(url, { code }) });
    } catch (err) {
      if (err instanceof RangeError && err.message === 'code already in use') {
        return json(res, 409, { error: 'code already in use' });
      }
      throw err;
    }
  }

  if (req.method === 'DELETE' && pathname.startsWith('/links/')) {
    if (!store.remove(pathname.slice('/links/'.length))) {
      return json(res, 404, { error: 'no such code' });
    }
    // 204 carries no body, so it cannot go through json() — that helper always
    // writes one. Second exception to the JSON rule, alongside the redirect.
    res.writeHead(204);
    return res.end();
  }

  if (req.method === 'GET' && pathname.startsWith('/links/')) {
    const stats = store.stats(pathname.slice('/links/'.length));
    if (!stats) return json(res, 404, { error: 'no such code' });
    return json(res, 200, stats);
  }

  if (req.method === 'GET' && pathname === '/links') {
    let page = Number.parseInt(searchParams.get('page'), 10);
    if (!Number.isInteger(page) || page < 1) page = 1;
    const results = store.list()
      .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
      .map(({ code, url, createdAt, hits }) => ({ code, url, createdAt, hits }));
    return json(res, 200, results);
  }

  if (req.method === 'GET' && pathname === '/stats') {
    return json(res, 200, { total: store.size });
  }

  if (req.method === 'GET' && pathname === '/healthz') {
    return json(res, 200, { ok: true });
  }

  if (req.method === 'GET' && pathname === '/') {
    // Third exception to the JSON rule, alongside the redirect and the 204:
    // this route serves the HTML page the API is consumed from.
    res.writeHead(200, { 'content-type': 'text/html' });
    return res.end(page);
  }

  if (req.method === 'GET' && pathname.length > 1) {
    const url = store.resolve(pathname.slice(1));
    if (!url) return json(res, 404, { error: "that link doesn't exist" });
    res.writeHead(302, { location: url });
    return res.end();
  }

  return json(res, 404, { error: 'not found' });
};

export const server = createServer(handler);

if (process.argv[1]?.endsWith('server.js')) {
  server.listen(process.env.PORT ?? 8080);
}
