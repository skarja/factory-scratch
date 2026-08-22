const ALPHABET = 'abcdefghijkmnopqrstuvwxyz23456789'; // no l, 0, 1 — they misread aloud
const CODE_LENGTH = 7;

/** A short code. Not a hash: two calls for the same URL give different codes. */
export function makeCode() {
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}
