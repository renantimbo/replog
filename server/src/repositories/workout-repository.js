/** Treinos cadastrados e seus exercícios. */
export class WorkoutRepository {
  #db;
  #statements;

  constructor(db) {
    this.#db = db;
    this.#statements = {
      listWorkouts: db.prepare('SELECT id, name, location, position FROM workouts WHERE user_id = ? ORDER BY position, name'),
      listExercises: db.prepare('SELECT workout_id, id, name, sets, notes, kind FROM exercises WHERE user_id = ? ORDER BY workout_id, position'),
      upsert: db.prepare(`
        INSERT INTO workouts (user_id, id, name, location, position, updated_at) VALUES (@userId, @id, @name, @location, @position, @now)
        ON CONFLICT (user_id, id) DO UPDATE SET
          name = excluded.name, location = excluded.location, position = excluded.position, updated_at = excluded.updated_at`),
      clearExercises: db.prepare('DELETE FROM exercises WHERE user_id = ? AND workout_id = ?'),
      insertExercise: db.prepare(`
        INSERT INTO exercises (user_id, workout_id, id, name, sets, notes, kind, position)
        VALUES (@userId, @workoutId, @id, @name, @sets, @notes, @kind, @position)`),
      delete: db.prepare('DELETE FROM workouts WHERE user_id = ? AND id = ?'),
      deleteAll: db.prepare('DELETE FROM workouts WHERE user_id = ?'),
    };
  }

  listByUser(userId) {
    const exercisesByWorkout = new Map();
    for (const row of this.#statements.listExercises.all(userId)) {
      if (!exercisesByWorkout.has(row.workout_id)) exercisesByWorkout.set(row.workout_id, []);
      exercisesByWorkout.get(row.workout_id).push({ id: row.id, name: row.name, sets: row.sets, notes: row.notes, kind: row.kind });
    }
    return this.#statements.listWorkouts.all(userId).map(w => ({ ...w, exercises: exercisesByWorkout.get(w.id) ?? [] }));
  }

  /** Cria ou substitui o treino inteiro (inclusive a lista de exercícios). */
  save(userId, workout, now = Date.now()) {
    this.#db.transaction(() => {
      this.#statements.upsert.run({
        userId, id: workout.id, name: workout.name, location: workout.location ?? 'gym', position: workout.position ?? 0, now,
      });
      this.#statements.clearExercises.run(userId, workout.id);
      workout.exercises.forEach((exercise, position) => {
        this.#statements.insertExercise.run({
          userId, workoutId: workout.id, id: exercise.id, name: exercise.name, sets: exercise.sets,
          notes: exercise.notes ?? '', kind: exercise.kind ?? 'reps', position,
        });
      });
    })();
  }

  delete(userId, id) { return this.#statements.delete.run(userId, id).changes > 0; }

  deleteAll(userId) { this.#statements.deleteAll.run(userId); }
}
