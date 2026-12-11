/** Operações sobre os dados de treino de um usuário que envolvem mais de um repositório. */
export class TrainingService {
  #db;
  #workouts;
  #sessions;

  constructor({ db, workouts, sessions }) {
    this.#db = db;
    this.#workouts = workouts;
    this.#sessions = sessions;
  }

  snapshot(userId) {
    return { workouts: this.#workouts.listByUser(userId), sessions: this.#sessions.listByUser(userId) };
  }

  saveWorkout(userId, workout) { this.#workouts.save(userId, workout); }
  deleteWorkout(userId, id) { return this.#workouts.delete(userId, id); }
  saveSession(userId, session) { this.#sessions.save(userId, session); }
  deleteSession(userId, id) { return this.#sessions.delete(userId, id); }

  /** Substitui todos os dados do usuário (restauração de backup), de forma atômica. */
  replaceAll(userId, { workouts, sessions }) {
    this.#db.transaction(() => {
      this.#sessions.deleteAll(userId);
      this.#workouts.deleteAll(userId);
      workouts.forEach(workout => this.#workouts.save(userId, workout));
      sessions.forEach(session => this.#sessions.save(userId, session));
    })();
  }
}
