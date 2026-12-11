/** Tokens de sessão. Só o hash do token é armazenado. */
export class TokenRepository {
  #statements;

  constructor(db) {
    this.#statements = {
      insert: db.prepare('INSERT INTO auth_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)'),
      findUser: db.prepare(`
        SELECT u.id, u.username FROM auth_tokens t
        JOIN users u ON u.id = t.user_id
        WHERE t.token_hash = ? AND t.expires_at > ?`),
      delete: db.prepare('DELETE FROM auth_tokens WHERE token_hash = ?'),
      deleteForUser: db.prepare('DELETE FROM auth_tokens WHERE user_id = ?'),
      deleteExpired: db.prepare('DELETE FROM auth_tokens WHERE expires_at <= ?'),
    };
  }

  create(tokenHash, userId, expiresAt) { this.#statements.insert.run(tokenHash, userId, expiresAt); }

  /** Usuário dono de um token ainda válido, ou null. */
  findUser(tokenHash, now) { return this.#statements.findUser.get(tokenHash, now) ?? null; }

  delete(tokenHash) { this.#statements.delete.run(tokenHash); }

  deleteForUser(userId) { this.#statements.deleteForUser.run(userId); }

  deleteExpired(now) { return this.#statements.deleteExpired.run(now).changes; }
}
