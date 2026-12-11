/**
 * Treino em andamento. Fica só neste aparelho e é salvo a cada alteração,
 * para sobreviver ao fechamento do app no meio do treino.
 */
export class DraftStore {
  #storage;
  #draft;

  constructor(storage) {
    this.#storage = storage;
    this.#draft = storage.get(null);
  }

  get current() { return this.#draft; }

  start(draft) {
    this.#draft = draft;
    this.#storage.set(draft);
  }

  /** Altera o rascunho no lugar e persiste. */
  update(mutate) {
    if (!this.#draft) return;
    mutate(this.#draft);
    this.#storage.set(this.#draft);
  }

  clear() {
    this.#draft = null;
    this.#storage.remove();
  }
}
