export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code || `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** Sessão expirada ou usuário não autenticado. */
export class UnauthorizedError extends ApiError {
  constructor() { super(401, 'unauthorized', 'Sessão expirada'); this.name = 'UnauthorizedError'; }
}

/** Servidor inacessível (sem internet, VPS fora do ar etc.). */
export class NetworkError extends Error {
  constructor(cause) { super('Sem conexão com o servidor', { cause }); this.name = 'NetworkError'; }
}

export class ApiClient {
  #baseUrl;
  #fetch;

  constructor({ baseUrl = '/api', fetchImpl = (...args) => fetch(...args) } = {}) {
    this.#baseUrl = baseUrl;
    this.#fetch = fetchImpl;
  }

  async request(method, path, body) {
    const init = { method, credentials: 'same-origin', headers: {} };
    if (body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await this.#fetch(this.#baseUrl + path, init);
    } catch (error) {
      throw new NetworkError(error);
    }

    if (response.status === 401) throw new UnauthorizedError();
    if (response.status === 204) return null;

    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, payload?.code, payload?.message);
    return payload;
  }

  get(path) { return this.request('GET', path); }
  post(path, body) { return this.request('POST', path, body ?? {}); }
  put(path, body) { return this.request('PUT', path, body); }
  delete(path) { return this.request('DELETE', path); }
}
