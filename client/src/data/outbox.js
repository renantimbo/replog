import { ApiError, NetworkError, UnauthorizedError } from './api-client.js';
import { createId } from '../lib/id.js';

/**
 * Fila persistente de alterações ainda não enviadas ao servidor.
 * Só a última operação de cada recurso importa (PUT/DELETE são idempotentes),
 * então uma nova operação no mesmo caminho substitui a anterior.
 */
export class Outbox {
  #storage;

  constructor(storage) {
    this.#storage = storage;
  }

  get pending() { return this.#storage.get([]); }

  get size() { return this.pending.length; }

  enqueue({ method, path, body }) {
    const operations = this.pending.filter(op => op.path !== path);
    operations.push({ id: createId(), method, path, body });
    this.#storage.set(operations);
  }

  clear() { this.#storage.remove(); }

  #remove(id) { this.#storage.set(this.pending.filter(op => op.id !== id)); }

  /**
   * Envia as operações em ordem. Para no primeiro erro de rede/autenticação
   * (tenta de novo depois); descarta operações que o servidor rejeitou como inválidas.
   */
  async flush(api, { onRejected = () => {} } = {}) {
    for (const op of this.pending) {
      try {
        await api.request(op.method, op.path, op.body);
      } catch (error) {
        const retryLater = error instanceof NetworkError || error instanceof UnauthorizedError
          || (error instanceof ApiError && error.status >= 500);
        if (retryLater) throw error;
        onRejected(op, error);
      }
      this.#remove(op.id);
    }
  }
}
