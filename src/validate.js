const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Is this hostname somewhere on a private network?
 *
 * Literal addresses only. A hostname that *resolves* to a private address is a
 * far larger problem needing DNS at validation time, and deliberately out of
 * scope here.
 */
function isPrivateHost(hostname) {
  // URL keeps the brackets on IPv6 literals, and only on those. That bracket is
  // the ONLY reliable signal of which address family this is, so read it before
  // stripping: applying the IPv6 prefix rules below to a DNS name rejects every
  // domain beginning fc, fd or fe8-b — fda.gov, fdic.gov, feathers.com.
  const isV6 = hostname.startsWith('[');
  const host = hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();

  if (!isV6 && host === 'localhost') return true;

  const v4 = !isV6 && host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = v4.slice(1).map(Number);
    if (a === 0 || a === 127) return true;                 // this host, loopback
    if (a === 10) return true;                             // 10/8
    if (a === 172 && b >= 16 && b <= 31) return true;      // 172.16/12 — a RANGE
    if (a === 192 && b === 168) return true;               // 192.168/16
    if (a === 169 && b === 254) return true;               // link-local
    return false;
  }

  if (!isV6) return false;                                 // a DNS name; nothing below applies

  if (host === '::' || host === '::1') return true;
  if (/^f[cd]/.test(host)) return true;                    // fc00::/7 unique-local
  if (/^fe[89ab]/.test(host)) return true;                 // fe80::/10 link-local

  // Both embedded-IPv4 forms carry the address in hex once URL has normalised
  // them: ::ffff:7f00:1 (mapped) and ::7f00:1 (compatible, deprecated). Unpack
  // and re-check as IPv4 rather than matching the dotted text, which is gone.
  const embedded = host.match(/^::(?:ffff:)?([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (embedded) {
    const [hi, lo] = embedded.slice(1).map(x => parseInt(x, 16));
    return isPrivateHost([hi >> 8, hi & 255, lo >> 8, lo & 255].join('.'));
  }

  return false;
}

/**
 * Is this a URL we are willing to shorten?
 * Rejects anything that is not http(s), so a short code can never become a
 * javascript: or data: payload someone clicks from a trusted-looking link.
 */
export function isShortenable(input) {
  if (typeof input !== 'string' || input.length === 0) return false;
  if (input.length > 2048) return false;
  let url;
  try {
    url = new URL(input);
  } catch {
    return false;
  }
  if (!ALLOWED_PROTOCOLS.has(url.protocol)) return false;
  return !isPrivateHost(url.hostname);
}

/**
 * Normalises a URL to a canonical form: fragment stripped, host lowercased,
 * default port removed. Query strings and their order are untouched.
 */
export function normalize(input) {
  const url = new URL(input);
  url.hash = '';
  return url.href;
}

// Route names a caller-supplied code must not collide with, or the link
// becomes permanently unreachable behind that route's own handler.
const RESERVED_CODES = new Set(['stats', 'healthz']);

/**
 * Is this a code a caller may pick for their own link? Url-path-safe
 * charset, bounded length, and not a reserved route name.
 */
export function isValidCode(code) {
  if (typeof code !== 'string' || code.length === 0) return false;
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(code)) return false;
  // Folded here, after the charset check above has already guaranteed ASCII —
  // toLowerCase, never toLocaleLowerCase, for the same Turkish-locale reason
  // documented on LinkStore.#key.
  return !RESERVED_CODES.has(code.toLowerCase());
}
