import { AuthError } from '../services/auth-service.js';

const AUTH_STATUS = {
  invalid_credentials: 401,
  signup_closed: 403,
  username_taken: 409,
  user_not_found: 404,
};

/** Converte erros em respostas JSON { code, message } que o cliente entende. */
export function errorHandler(error, request, reply) {
  if (error.validation) {
    return reply.code(400).send({ code: 'validation', message: error.message });
  }
  if (error instanceof AuthError) {
    return reply.code(AUTH_STATUS[error.code] ?? 400).send({ code: error.code, message: error.code });
  }
  if (error.statusCode === 429) {
    return reply.code(429).send({ code: 'rate_limited', message: 'Muitas tentativas. Aguarde um minuto.' });
  }
  if (error.statusCode && error.statusCode < 500) {
    return reply.code(error.statusCode).send({ code: error.code ?? 'bad_request', message: error.message });
  }
  request.log.error({ err: error }, 'erro inesperado');
  return reply.code(500).send({ code: 'internal', message: 'Erro interno.' });
}
