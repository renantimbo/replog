import { normalizeBackup } from '../domain/backup.js';

/**
 * Dados da primeira versão do app, que guardava tudo só no localStorage (chave "replog:v1").
 * Permite enviá-los para a conta na primeira vez que o usuário entra.
 */
export class LegacyData {
  #storage;

  constructor(storage) { this.#storage = storage; }

  read() {
    try {
      const data = normalizeBackup(this.#storage.get(null));
      return data.workouts.length || data.sessions.length ? data : null;
    } catch {
      return null;
    }
  }

  discard() { this.#storage.remove(); }
}
