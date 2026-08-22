const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Is this hostname somewhere on a private network?
 *
 * Literal addresses only. A hostname that *resolves* to a private address is a
 * far larger problem needing DNS at validation time, and deliberately out of
 * scope here.
 */
function isPrivateHost(hostname) {
  // URL keeps the brackets on IPv6 literals and any trailing dot on a name.
  const host = hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();

  if (host === 'localhost') return true;

  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = v4.slice(1).map(Number);
    if (a === 0 || a === 127) return true;                 // this host, loopback
    if (a === 10) return true;                             // 10/8
    if (a === 172 && b >= 16 && b <= 31) return true;      // 172.16/12 — a RANGE
    if (a === 192 && b === 168) return true;               // 192.168/16
    if (a === 169 && b === 254) return true;               // link-local
    return false;
  }

  if (host === '::' || host === '::1') return true;
  if (/^f[cd]/.test(host)) return true;                    // fc00::/7 unique-local
  if (/^fe[89ab]/.test(host)) return true;                 // fe80::/10 link-local

  // IPv4-mapped: ::ffff:7f00:1 is 127.0.0.1 wearing a different hat. URL
  // normalises the dotted form to hex, so unpack it rather than string-match.
  const mapped = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mapped) {
    const [hi, lo] = mapped.slice(1).map(x => parseInt(x, 16));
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
