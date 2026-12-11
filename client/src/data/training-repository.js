import { NetworkError, UnauthorizedError } from './api-client.js';

export const SyncStatus = Object.freeze({
  SYNCED: 'synced',
  PENDING: 'pending',
  OFFLINE: 'offline',
  UNAUTHORIZED: 'unauthorized',
});

const EMPTY = Object.freeze({ workouts: [], sessions: [] });

/**
 * Fonte única dos dados de treino (offline-first):
 * - leituras vêm do cache local;
 * - escritas atualizam o cache na hora e entram na Outbox;
 * - sync() envia a Outbox e, quando ela esvazia, baixa o estado do servidor.
 */
export class TrainingRepository {
  #api;
  #cache;
  #outbox;
  #listeners = new Set();
  #status = SyncStatus.SYNCED;
  #syncing = null;
  #data;

  constructor({ api, cache, outbox }) {
    this.#api = api;
    this.#cache = cache;
    this.#outbox = outbox;
    this.#data = cache.get(EMPTY);
  }

  get workouts() { return this.#data.workouts; }
  get sessions() { return this.#data.sessions; }
  get status() { return this.#status; }
  get pendingCount() { return this.#outbox.size; }
  get hasCachedData() { return this.#cache.get(null) !== null; }

  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #emit() { this.#listeners.forEach(listener => listener(this)); }

  #setStatus(status) {
    if (this.#status === status) return;
    this.#status = status;
    this.#emit();
  }

  #write(data) {
    this.#data = data;
    this.#cache.set(data);
  }

  #mutate(transform, operation) {
    this.#write(transform(this.#data));
    this.#outbox.enqueue(operation);
    this.#status = SyncStatus.PENDING;
    this.#emit();
    this.sync();
  }

  saveWorkout(workout) {
    this.#mutate(data => ({ ...data, workouts: upsert(data.workouts, workout) }),
      { method: 'PUT', path: `/workouts/${workout.id}`, body: workout });
  }

  deleteWorkout(id) {
    this.#mutate(data => ({ ...data, workouts: data.workouts.filter(w => w.id !== id) }),
      { method: 'DELETE', path: `/workouts/${id}` });
  }

  saveSession(session) {
    this.#mutate(data => ({ ...data, sessions: upsert(data.sessions, session) }),
      { method: 'PUT', path: `/sessions/${session.id}`, body: session });
  }

  deleteSession(id) {
    this.#mutate(data => ({ ...data, sessions: data.sessions.filter(s => s.id !== id) }),
      { method: 'DELETE', path: `/sessions/${id}` });
  }

  /** Substitui todos os dados da conta (importação de backup). Exige conexão. */
  async replaceAll(data) {
    await this.sync();
    await this.#api.post('/import', data);
    await this.#pull();
  }

  /** Apaga os dados locais (logout). */
  clearLocal() {
    this.#data = EMPTY;
    this.#cache.remove();
    this.#outbox.clear();
    this.#emit();
  }

  sync() {
    this.#syncing ??= this.#runSync().finally(() => { this.#syncing = null; });
    return this.#syncing;
  }

  async #runSync() {
    try {
      do {
        await this.#outbox.flush(this.#api, {
          onRejected: (op, error) => console.warn('Alteração rejeitada pelo servidor:', op, error),
        });
        await this.#pull();
      } while (this.#outbox.size > 0); // alterações feitas durante o download
      this.#setStatus(SyncStatus.SYNCED);
    } catch (error) {
      if (error instanceof NetworkError) this.#setStatus(SyncStatus.OFFLINE);
      else if (error instanceof UnauthorizedError) this.#setStatus(SyncStatus.UNAUTHORIZED);
      else throw error;
    }
  }

  async #pull() {
    const data = await this.#api.get('/data');
    if (this.#outbox.size > 0) return; // houve alteração durante o download; o próximo sync resolve
    this.#write({ workouts: data.workouts, sessions: data.sessions });
    this.#emit();
  }
}

function upsert(list, item) {
  const index = list.findIndex(x => x.id === item.id);
  if (index === -1) return [...list, item];
  return list.map((x, i) => (i === index ? item : x));
}
