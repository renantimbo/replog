export const SESSION_COOKIE = 'replog_session';

export function sessionCookieOptions({ secure, maxAgeMs }) {
  return { path: '/', httpOnly: true, sameSite: 'lax', secure, maxAge: Math.floor(maxAgeMs / 1000) };
}

/** preHandler que exige sessão válida e coloca o usuário em request.user. */
export function createAuthGuard(auth) {
  return async function requireUser(request, reply) {
    const user = auth.authenticate(request.cookies[SESSION_COOKIE]);
    if (!user) return reply.code(401).send({ code: 'unauthorized', message: 'Faça login.' });
    request.user = user;
  };
}
