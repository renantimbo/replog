/** Um valor JSON guardado numa chave de um Storage (localStorage). */
export class JsonStorage {
  #storage;
  #key;

  constructor(storage, key) {
    this.#storage = storage;
    this.#key = key;
  }

  get(fallback = null) {
    try {
      const value = JSON.parse(this.#storage.getItem(this.#key));
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }

  set(value) { this.#storage.setItem(this.#key, JSON.stringify(value)); }

  remove() { this.#storage.removeItem(this.#key); }
}
