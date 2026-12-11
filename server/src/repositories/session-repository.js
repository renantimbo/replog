const toSession = row => ({
  id: row.id,
  workoutId: row.workout_id,
  workoutName: row.workout_name,
  date: row.date,
  location: row.location,
  startedAt: row.started_at,
  finishedAt: row.finished_at,
  entries: [],
});

/** Treinos realizados: sessão -> exercícios (entries) -> séries (sets). */
export class SessionRepository {
  #db;
  #statements;

  constructor(db) {
    this.#db = db;
    this.#statements = {
      listSessions: db.prepare('SELECT * FROM training_sessions WHERE user_id = ? ORDER BY date DESC, finished_at DESC'),
      listEntries: db.prepare('SELECT id, session_id, exercise_id, name, kind FROM session_entries WHERE user_id = ? ORDER BY session_id, position'),
      listSets: db.prepare(`
        SELECT s.entry_id, s.kg, s.reps FROM entry_sets s
        JOIN session_entries e ON e.id = s.entry_id
        WHERE e.user_id = ? ORDER BY s.entry_id, s.position`),
      upsert: db.prepare(`
        INSERT INTO training_sessions (user_id, id, workout_id, workout_name, date, location, started_at, finished_at, updated_at)
        VALUES (@userId, @id, @workoutId, @workoutName, @date, @location, @startedAt, @finishedAt, @now)
        ON CONFLICT (user_id, id) DO UPDATE SET
          workout_id = excluded.workout_id, workout_name = excluded.workout_name, date = excluded.date,
          location = excluded.location, started_at = excluded.started_at, finished_at = excluded.finished_at,
          updated_at = excluded.updated_at`),
      clearEntries: db.prepare('DELETE FROM session_entries WHERE user_id = ? AND session_id = ?'),
      insertEntry: db.prepare('INSERT INTO session_entries (user_id, session_id, exercise_id, name, kind, position) VALUES (?, ?, ?, ?, ?, ?)'),
      insertSet: db.prepare('INSERT INTO entry_sets (entry_id, position, kg, reps) VALUES (?, ?, ?, ?)'),
      delete: db.prepare('DELETE FROM training_sessions WHERE user_id = ? AND id = ?'),
      deleteAll: db.prepare('DELETE FROM training_sessions WHERE user_id = ?'),
    };
  }

  listByUser(userId) {
    const sessions = new Map(this.#statements.listSessions.all(userId).map(row => [row.id, toSession(row)]));
    const entries = new Map();
    for (const row of this.#statements.listEntries.all(userId)) {
      const entry = { exerciseId: row.exercise_id, name: row.name, kind: row.kind, sets: [] };
      entries.set(row.id, entry);
      sessions.get(row.session_id)?.entries.push(entry);
    }
    for (const row of this.#statements.listSets.all(userId)) {
      entries.get(row.entry_id)?.sets.push({ kg: row.kg, reps: row.reps });
    }
    return [...sessions.values()];
  }

  /** Cria ou substitui a sessão inteira. */
  save(userId, session, now = Date.now()) {
    this.#db.transaction(() => {
      this.#statements.upsert.run({
        userId,
        id: session.id,
        workoutId: session.workoutId ?? null,
        workoutName: session.workoutName,
        date: session.date,
        location: session.location,
        startedAt: session.startedAt ?? null,
        finishedAt: session.finishedAt ?? null,
        now,
      });
      this.#statements.clearEntries.run(userId, session.id);
      session.entries.forEach((entry, position) => {
        const { lastInsertRowid } = this.#statements.insertEntry.run(userId, session.id, entry.exerciseId ?? null, entry.name, entry.kind ?? 'reps', position);
        entry.sets.forEach((set, setPosition) => this.#statements.insertSet.run(lastInsertRowid, setPosition, set.kg, set.reps));
      });
    })();
  }

  delete(userId, id) { return this.#statements.delete.run(userId, id).changes > 0; }

  deleteAll(userId) { this.#statements.deleteAll.run(userId); }
}
