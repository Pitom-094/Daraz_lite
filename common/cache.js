/**
 * Tiny in-memory TTL cache (per process).
 * Used for hot, rarely-changing reads like the product catalog,
 * so thousands of page loads don't each hit MySQL.
 */
class TTLCache {
  constructor(ttlMs = 30_000) {
    this.ttlMs = ttlMs;
    this.store = new Map();
  }

  get(key) {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (Date.now() > hit.expires) {
      this.store.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key, value) {
    this.store.set(key, { value, expires: Date.now() + this.ttlMs });
    return value;
  }

  // Get from cache, or load once (concurrent callers share the same in-flight promise)
  async wrap(key, loader) {
    const cached = this.get(key);
    if (cached !== undefined) return cached;
    const pendingKey = `__pending__${key}`;
    if (this.store.has(pendingKey)) return this.store.get(pendingKey).value;
    const promise = loader()
      .then((v) => {
        this.set(key, v);
        return v;
      })
      .finally(() => this.store.delete(pendingKey));
    this.store.set(pendingKey, { value: promise, expires: Infinity });
    return promise;
  }

  clear() {
    this.store.clear();
  }
}

module.exports = { TTLCache };
