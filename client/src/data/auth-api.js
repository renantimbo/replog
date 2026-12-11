export class AuthApi {
  #api;

  constructor(api) { this.#api = api; }

  status() { return this.#api.get('/auth/status'); }
  me() { return this.#api.get('/auth/me'); }
  login(username, password) { return this.#api.post('/auth/login', { username, password }); }
  register(username, password) { return this.#api.post('/auth/register', { username, password }); }
  logout() { return this.#api.post('/auth/logout'); }
}
