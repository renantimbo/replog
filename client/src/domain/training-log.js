import { computeSetStats } from './set-stats.js';
import { kindOf } from './exercise-kinds.js';

/** Chave usada para agrupar o mesmo exercício entre treinos diferentes. */
export const normalizeExerciseName = name => String(name || '')
  .trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

const newestFirst = (a, b) => b.date.localeCompare(a.date) || (b.finishedAt || 0) - (a.finishedAt || 0);

/**
 * Consultas somente-leitura sobre os treinos realizados.
 * Não conhece armazenamento nem interface.
 */
export class TrainingLog {
  #sessions;

  constructor(sessions = []) {
    this.#sessions = [...sessions].sort(newestFirst);
  }

  /** Sessões, da mais recente para a mais antiga. */
  get sessions() { return this.#sessions; }

  get isEmpty() { return this.#sessions.length === 0; }

  filter(predicate) { return new TrainingLog(this.#sessions.filter(predicate)); }

  lastSessionOfWorkout(workoutId) {
    return this.#sessions.find(session => session.workoutId === workoutId) ?? null;
  }

  /** Registros de um exercício (mais recente primeiro), opcionalmente de um só local. */
  exerciseHistory(name, { location = null } = {}) {
    const key = normalizeExerciseName(name);
    const records = [];
    for (const session of this.#sessions) {
      if (location && session.location !== location) continue;
      const entry = session.entries.find(e => normalizeExerciseName(e.name) === key);
      if (entry?.sets.length) {
        records.push({
          sessionId: session.id, date: session.date, location: session.location,
          kind: kindOf(entry), sets: entry.sets, stats: computeSetStats(entry.sets),
        });
      }
    }
    return records;
  }

  /** Última vez que o exercício foi feito, preferindo o mesmo local. */
  latestExerciseRecord(name, preferredLocation) {
    return this.exerciseHistory(name, { location: preferredLocation })[0] ?? this.exerciseHistory(name)[0] ?? null;
  }

  /** Exercícios já registrados, do mais frequente para o menos. */
  exerciseCatalog() {
    const catalog = new Map();
    for (const session of this.#sessions) {
      for (const entry of session.entries) {
        const key = normalizeExerciseName(entry.name);
        const item = catalog.get(key) ?? { key, name: entry.name, count: 0 };
        item.count += 1;
        catalog.set(key, item);
      }
    }
    return [...catalog.values()].sort((a, b) => b.count - a.count);
  }
}
