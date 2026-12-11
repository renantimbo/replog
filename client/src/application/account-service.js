import { ApiError, NetworkError, UnauthorizedError } from '../data/api-client.js';

const ERROR_MESSAGES = {
  invalid_credentials: 'Usuário ou senha incorretos.',
  username_taken: 'Este nome de usuário já existe.',
  signup_closed: 'Cadastro de novos usuários desativado.',
  validation: 'Usuário (3+ caracteres) e senha (8+ caracteres) são obrigatórios.',
  rate_limited: 'Muitas tentativas. Aguarde um minuto.',
};

/** Mensagem amigável para erros de login/cadastro. */
export function describeAuthError(error) {
  if (error instanceof NetworkError) return 'Sem conexão com o servidor.';
  if (error instanceof ApiError) return ERROR_MESSAGES[error.code] ?? error.message;
  return 'Não foi possível entrar.';
}

/**
 * Caso de uso "conta": entrar, sair e restaurar a sessão ao abrir o app.
 * O usuário fica em cache para o app abrir offline (ex.: academia sem sinal).
 */
export class AccountService {
  #auth;
  #repo;
  #drafts;
  #userCache;

  constructor({ auth, repo, drafts, userCache }) {
    this.#auth = auth;
    this.#repo = repo;
    this.#drafts = drafts;
    this.#userCache = userCache;
  }

  /** Usuário logado, ou null se for preciso fazer login. */
  async restore() {
    try {
      const { user } = await this.#auth.me();
      this.#userCache.set(user);
      return user;
    } catch (error) {
      if (error instanceof UnauthorizedError) return null;
      if (error instanceof NetworkError) return this.#userCache.get(null);
      throw error;
    }
  }

  async isSignupOpen() {
    try {
      return (await this.#auth.status()).signupOpen;
    } catch {
      return false;
    }
  }

  login(username, password) { return this.#signIn(() => this.#auth.login(username, password)); }

  register(username, password) { return this.#signIn(() => this.#auth.register(username, password)); }

  async #signIn(request) {
    const { user } = await request();
    const previous = this.#userCache.get(null);
    if (previous && previous.id !== user.id) this.#clearLocal(); // outra conta neste aparelho
    this.#userCache.set(user);
    await this.#repo.sync();
    return user;
  }

  async logout() {
    await this.#auth.logout().catch(() => {});
    this.#clearLocal();
  }

  #clearLocal() {
    this.#repo.clearLocal();
    this.#drafts.clear();
    this.#userCache.remove();
  }
}
