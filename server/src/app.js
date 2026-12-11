import Fastify from 'fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { UserRepository } from './repositories/user-repository.js';
import { TokenRepository } from './repositories/token-repository.js';
import { WorkoutRepository } from './repositories/workout-repository.js';
import { SessionRepository } from './repositories/session-repository.js';
import { PasswordHasher } from './services/password-hasher.js';
import { AuthService } from './services/auth-service.js';
import { TrainingService } from './services/training-service.js';
import { createAuthGuard } from './http/authentication.js';
import { errorHandler } from './http/error-handler.js';
import { authRoutes } from './http/routes/auth-routes.js';
import { trainingRoutes } from './http/routes/training-routes.js';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
};

/** Monta os serviços de domínio sobre um banco já aberto. */
export function createServices({ db, config, clock = Date.now }) {
  const auth = new AuthService({
    users: new UserRepository(db),
    tokens: new TokenRepository(db),
    hasher: new PasswordHasher(),
    clock,
    sessionDays: config.sessionDays,
    allowSignup: config.allowSignup,
  });
  const training = new TrainingService({ db, workouts: new WorkoutRepository(db), sessions: new SessionRepository(db) });
  return { auth, training };
}

/** Cria a aplicação HTTP (sem escutar porta — os testes usam app.inject). */
export async function buildApp({ config, services, logger = false }) {
  const app = Fastify({ logger, trustProxy: config.trustProxy, bodyLimit: 1024 * 1024 });
  const requireUser = createAuthGuard(services.auth);

  app.setErrorHandler(errorHandler);
  app.addHook('onSend', async (request, reply) => { reply.headers(SECURITY_HEADERS); });

  await app.register(fastifyCookie);
  await app.register(fastifyRateLimit, { global: false });

  await app.register(async api => {
    api.get('/health', async () => ({ ok: true }));
    await api.register(authRoutes, { auth: services.auth, requireUser, cookieSecure: config.cookieSecure });
    await api.register(trainingRoutes, { training: services.training, requireUser });
    api.setNotFoundHandler((request, reply) => reply.code(404).send({ code: 'not_found', message: 'Rota não encontrada.' }));
  }, { prefix: '/api' });

  if (config.staticDir) {
    // Arquivos sem hash no nome: o navegador sempre revalida (ETag) para pegar versões novas.
    await app.register(fastifyStatic, {
      root: config.staticDir,
      cacheControl: false,
      setHeaders: reply => reply.header('Cache-Control', 'no-cache'),
    });
  }

  return app;
}
