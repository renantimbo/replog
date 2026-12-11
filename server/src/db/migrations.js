/**
 * Migrações em ordem. A versão aplicada fica em PRAGMA user_version.
 * Nunca altere uma migração já publicada: adicione uma nova no fim da lista.
 *
 * Ids de treinos/sessões são gerados no cliente (para funcionar offline),
 * por isso as chaves são compostas com user_id: cada usuário tem seu próprio espaço de ids.
 */
export const MIGRATIONS = [
  `
  CREATE TABLE users (
    id            TEXT PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at    INTEGER NOT NULL
  );

  CREATE TABLE auth_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX idx_auth_tokens_user ON auth_tokens(user_id);

  CREATE TABLE workouts (
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id         TEXT NOT NULL,
    name       TEXT NOT NULL,
    position   INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, id)
  );

  CREATE TABLE exercises (
    user_id    TEXT NOT NULL,
    workout_id TEXT NOT NULL,
    id         TEXT NOT NULL,
    name       TEXT NOT NULL,
    sets       INTEGER NOT NULL,
    notes      TEXT NOT NULL DEFAULT '',
    position   INTEGER NOT NULL,
    PRIMARY KEY (user_id, workout_id, id),
    FOREIGN KEY (user_id, workout_id) REFERENCES workouts(user_id, id) ON DELETE CASCADE
  );

  CREATE TABLE training_sessions (
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id           TEXT NOT NULL,
    workout_id   TEXT,
    workout_name TEXT NOT NULL,
    date         TEXT NOT NULL,
    location     TEXT NOT NULL CHECK (location IN ('gym', 'home')),
    started_at   INTEGER,
    finished_at  INTEGER,
    updated_at   INTEGER NOT NULL,
    PRIMARY KEY (user_id, id)
  );
  CREATE INDEX idx_sessions_user_date ON training_sessions(user_id, date);

  CREATE TABLE session_entries (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     TEXT NOT NULL,
    session_id  TEXT NOT NULL,
    exercise_id TEXT,
    name        TEXT NOT NULL,
    position    INTEGER NOT NULL,
    FOREIGN KEY (user_id, session_id) REFERENCES training_sessions(user_id, id) ON DELETE CASCADE
  );
  CREATE INDEX idx_entries_session ON session_entries(user_id, session_id);

  CREATE TABLE entry_sets (
    entry_id INTEGER NOT NULL REFERENCES session_entries(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    kg       REAL NOT NULL,
    reps     INTEGER NOT NULL,
    PRIMARY KEY (entry_id, position)
  );
  `,

  // 2: local de cada treino (academia/casa) e exercícios medidos por tempo.
  `
  ALTER TABLE workouts ADD COLUMN location TEXT NOT NULL DEFAULT 'gym' CHECK (location IN ('gym', 'home'));
  ALTER TABLE exercises ADD COLUMN kind TEXT NOT NULL DEFAULT 'reps' CHECK (kind IN ('reps', 'time'));
  ALTER TABLE session_entries ADD COLUMN kind TEXT NOT NULL DEFAULT 'reps' CHECK (kind IN ('reps', 'time'));
  `,
];

export function migrate(db) {
  const current = db.pragma('user_version', { simple: true });
  for (let version = current; version < MIGRATIONS.length; version++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[version]);
      db.pragma(`user_version = ${version + 1}`);
    })();
  }
}
