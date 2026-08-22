const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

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
  return ALLOWED_PROTOCOLS.has(url.protocol);
}
