const toUser = row => row && { id: row.id, username: row.username, passwordHash: row.password_hash, createdAt: row.created_at };

export class UserRepository {
  #statements;

  constructor(db) {
    this.#statements = {
      insert: db.prepare('INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)'),
      byUsername: db.prepare('SELECT * FROM users WHERE username = ?'),
      byId: db.prepare('SELECT * FROM users WHERE id = ?'),
      count: db.prepare('SELECT COUNT(*) AS total FROM users'),
      updatePassword: db.prepare('UPDATE users SET password_hash = ? WHERE id = ?'),
    };
  }

  create({ id, username, passwordHash, createdAt }) {
    this.#statements.insert.run(id, username, passwordHash, createdAt);
    return { id, username, passwordHash, createdAt };
  }

  findByUsername(username) { return toUser(this.#statements.byUsername.get(username)); }

  findById(id) { return toUser(this.#statements.byId.get(id)); }

  count() { return this.#statements.count.get().total; }

  updatePassword(id, passwordHash) { this.#statements.updatePassword.run(passwordHash, id); }
}
