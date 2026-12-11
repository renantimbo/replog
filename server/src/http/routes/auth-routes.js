import { credentials } from '../schemas.js';
import { SESSION_COOKIE, sessionCookieOptions } from '../authentication.js';

const LOGIN_RATE_LIMIT = { max: 10, timeWindow: '1 minute' };

export async function authRoutes(app, { auth, requireUser, cookieSecure }) {
  const cookieOptions = sessionCookieOptions({ secure: cookieSecure, maxAgeMs: auth.sessionTtlMs });
  const signIn = (reply, { user, token }) => reply.setCookie(SESSION_COOKIE, token, cookieOptions).send({ user });

  app.get('/auth/status', async () => ({ signupOpen: auth.isSignupOpen() }));

  app.post('/auth/register', { schema: { body: credentials }, config: { rateLimit: LOGIN_RATE_LIMIT } },
    async (request, reply) => signIn(reply.code(201), await auth.register(request.body.username, request.body.password)));

  app.post('/auth/login', { schema: { body: credentials }, config: { rateLimit: LOGIN_RATE_LIMIT } },
    async (request, reply) => signIn(reply, await auth.login(request.body.username, request.body.password)));

  app.post('/auth/logout', async (request, reply) => {
    auth.logout(request.cookies[SESSION_COOKIE]);
    return reply.clearCookie(SESSION_COOKIE, { path: '/' }).code(204).send();
  });

  app.get('/auth/me', { preHandler: requireUser }, async request => ({ user: request.user }));
}
