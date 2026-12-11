import { idParams, importBody, session, workout } from '../schemas.js';

/** Dados de treino do usuário logado. PUT/DELETE são idempotentes (o app reenvia quando volta a ficar online). */
export async function trainingRoutes(app, { training, requireUser }) {
  app.addHook('preHandler', requireUser);

  app.get('/data', async request => training.snapshot(request.user.id));

  app.get('/export', async (request, reply) => {
    const date = new Date().toISOString().slice(0, 10);
    return reply
      .header('Content-Disposition', `attachment; filename="replog-backup-${date}.json"`)
      .send({ format: 'replog-backup', version: 2, exportedAt: new Date().toISOString(), ...training.snapshot(request.user.id) });
  });

  app.put('/workouts/:id', { schema: { params: idParams, body: workout } }, async (request, reply) => {
    training.saveWorkout(request.user.id, { ...request.body, id: request.params.id });
    return reply.code(204).send();
  });

  app.delete('/workouts/:id', { schema: { params: idParams } }, async (request, reply) => {
    training.deleteWorkout(request.user.id, request.params.id);
    return reply.code(204).send();
  });

  app.put('/sessions/:id', { schema: { params: idParams, body: session } }, async (request, reply) => {
    training.saveSession(request.user.id, { ...request.body, id: request.params.id });
    return reply.code(204).send();
  });

  app.delete('/sessions/:id', { schema: { params: idParams } }, async (request, reply) => {
    training.deleteSession(request.user.id, request.params.id);
    return reply.code(204).send();
  });

  app.post('/import', { schema: { body: importBody }, bodyLimit: 20 * 1024 * 1024 }, async (request, reply) => {
    training.replaceAll(request.user.id, request.body);
    return reply.code(204).send();
  });
}
