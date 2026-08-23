import { makeCode } from './shorten.js';
import { normalize } from './validate.js';

/**
 * In-memory link store.
 *
 * Deliberately not persistent — this project exists to exercise a build
 * pipeline, and a real database would add setup without adding anything to
 * reason about.
 */
export class LinkStore {
  #links = new Map();      // folded code -> { url, code, createdAt, hits, expiresAt }
  #max;

  constructor({ max } = {}) {
    this.#max = max ?? Infinity;
  }

  save(url, { code, ttlMs } = {}) {
    if (this.#links.size >= this.#max) throw new RangeError('store is full');
    url = normalize(url);
    if (code !== undefined) {
      if (this.#links.has(this.#key(code))) throw new RangeError('code already in use');
    } else {
      code = makeCode();
      while (this.#links.has(this.#key(code))) code = makeCode();
    }
    const expiresAt = ttlMs !== undefined ? Date.now() + ttlMs : null;
    this.#links.set(this.#key(code), { url, code, createdAt: new Date().toISOString(), hits: 0, expiresAt });
    return code;
  }

  resolve(code) {
    const link = this.#links.get(this.#key(code));
    if (!link || this.#expired(link)) return null;
    link.hits += 1;
    return link.url;
  }

  /** Deletes the link. Returns whether there was one to delete. */
  remove(code) {
    return this.#links.delete(this.#key(code));
  }

  stats(code) {
    const link = this.#links.get(this.#key(code));
    return link ? { ...link, expired: this.#expired(link) } : null;
  }

  // Records already carry their own (unfolded) code, so return them as-is
  // rather than pairing with the folded Map key.
  list() {
    return [...this.#links.values()].reverse();
  }

  // A short link is read aloud and printed on paper, and neither carries case,
  // so the key is folded and the caller's own casing kept on the record.
  // toLowerCase, never toLocaleLowerCase: the latter maps 'I' to 'ı' under a
  // Turkish locale, so a link would stop resolving on a differently-configured host.
  #key(code) {
    return typeof code === 'string' ? code.toLowerCase() : code;
  }

  #expired(link) {
    return link.expiresAt !== null && Date.now() >= link.expiresAt;
  }

  get size() {
    return this.#links.size;
  }
}
