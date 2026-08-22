import { makeCode } from './shorten.js';

/**
 * In-memory link store.
 *
 * Deliberately not persistent — this project exists to exercise a build
 * pipeline, and a real database would add setup without adding anything to
 * reason about.
 */
export class LinkStore {
  #links = new Map();      // code -> { url, createdAt, hits }

  save(url) {
    let code = makeCode();
    while (this.#links.has(code)) code = makeCode();
    this.#links.set(code, { url, createdAt: new Date().toISOString(), hits: 0 });
    return code;
  }

  resolve(code) {
    const link = this.#links.get(code);
    if (!link) return null;
    link.hits += 1;
    return link.url;
  }

  /** Deletes the link. Returns whether there was one to delete. */
  remove(code) {
    return this.#links.delete(code);
  }

  stats(code) {
    return this.#links.get(code) ?? null;
  }

  get size() {
    return this.#links.size;
  }
}

// Capacity is unbounded; a future issue may add a ceiling here.
