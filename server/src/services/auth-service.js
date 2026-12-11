import { createHash, randomBytes, randomUUID } from 'node:crypto';

export class AuthError extends Error {
  constructor(code) {
    super(code);
    this.name = 'AuthError';
    this.code = code;
  }
}

const DAY_MS = 86_400_000;
const hashToken = token => createHash('sha256').update(token).digest('hex');
const publicUser = user => ({ id: user.id, username: user.username });

/**
 * Cadastro, login e validação de sessões.
 * O primeiro usuário sempre pode se cadastrar; depois disso, só se ALLOW_SIGNUP=true.
 */
export class AuthService {
  #users;
  #tokens;
  #hasher;
  #clock;
  #sessionTtlMs;
  #allowSignup;
  #dummyHash;

  constructor({ users, tokens, hasher, clock = Date.now, sessionDays, allowSignup }) {
    this.#users = users;
    this.#tokens = tokens;
    this.#hasher = hasher;
    this.#clock = clock;
    this.#sessionTtlMs = sessionDays * DAY_MS;
    this.#allowSignup = allowSignup;
  }

  get sessionTtlMs() { return this.#sessionTtlMs; }

  isSignupOpen() { return this.#allowSignup || this.#users.count() === 0; }

  /** Cria o usuário sem checar se o cadastro está aberto (uso administrativo/CLI). */
  async createUser(username, password) {
    if (this.#users.findByUsername(username)) throw new AuthError('username_taken');
    return publicUser(this.#users.create({
      id: randomUUID(),
      username,
      passwordHash: await this.#hasher.hash(password),
      createdAt: this.#clock(),
    }));
  }

  async register(username, password) {
    if (!this.isSignupOpen()) throw new AuthError('signup_closed');
    const user = await this.createUser(username, password);
    return { user, token: this.#issueToken(user.id) };
  }

  async login(username, password) {
    const user = this.#users.findByUsername(username);
    // verifica mesmo sem usuário, para o tempo de resposta não revelar quais nomes existem
    this.#dummyHash ??= await this.#hasher.hash('dummy-password');
    const valid = await this.#hasher.verify(password, user?.passwordHash ?? this.#dummyHash);
    if (!user || !valid) throw new AuthError('invalid_credentials');
    return { user: publicUser(user), token: this.#issueToken(user.id) };
  }

  /** Usuário dono do token, ou null se ausente/inválido/expirado. */
  authenticate(token) {
    if (!token) return null;
    return this.#tokens.findUser(hashToken(token), this.#clock());
  }

  logout(token) {
    if (token) this.#tokens.delete(hashToken(token));
  }

  async changePassword(username, password) {
    const user = this.#users.findByUsername(username);
    if (!user) throw new AuthError('user_not_found');
    this.#users.updatePassword(user.id, await this.#hasher.hash(password));
    this.#tokens.deleteForUser(user.id);
  }

  purgeExpiredTokens() { return this.#tokens.deleteExpired(this.#clock()); }

  #issueToken(userId) {
    const token = randomBytes(32).toString('base64url');
    this.#tokens.create(hashToken(token), userId, this.#clock() + this.#sessionTtlMs);
    return token;
  }
}
