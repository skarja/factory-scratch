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
  #links = new Map();      // code -> { url, createdAt, hits, expiresAt }
  #max;

  constructor({ max } = {}) {
    this.#max = max ?? Infinity;
  }

  save(url, { code, ttlMs } = {}) {
    if (this.#links.size >= this.#max) throw new RangeError('store is full');
    url = normalize(url);
    if (code !== undefined) {
      if (this.#links.has(code)) throw new RangeError('code already in use');
    } else {
      code = makeCode();
      while (this.#links.has(code)) code = makeCode();
    }
    const expiresAt = ttlMs !== undefined ? Date.now() + ttlMs : null;
    this.#links.set(code, { url, createdAt: new Date().toISOString(), hits: 0, expiresAt });
    return code;
  }

  resolve(code) {
    const link = this.#links.get(code);
    if (!link || this.#expired(link)) return null;
    link.hits += 1;
    return link.url;
  }

  /** Deletes the link. Returns whether there was one to delete. */
  remove(code) {
    return this.#links.delete(code);
  }

  stats(code) {
    const link = this.#links.get(code);
    return link ? { ...link, expired: this.#expired(link) } : null;
  }

  #expired(link) {
    return link.expiresAt !== null && Date.now() >= link.expiresAt;
  }

  get size() {
    return this.#links.size;
  }
}
