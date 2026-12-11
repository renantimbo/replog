import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openDatabase } from '../../server/src/db/database.js';
import { buildApp, createServices } from '../../server/src/app.js';
import { BackupService } from '../../server/src/services/backup-service.js';
import { MIGRATIONS } from '../../server/src/db/migrations.js';

const config = { sessionDays: 30, allowSignup: false, cookieSecure: false, trustProxy: false, staticDir: null };

async function createTestApp(overrides = {}) {
  const db = openDatabase(':memory:');
  const services = createServices({ db, config: { ...config, ...overrides } });
  const app = await buildApp({ config: { ...config, ...overrides }, services });
  return { app, db };
}

const cookieOf = response => response.headers['set-cookie'].split(';')[0];

const workout = { name: 'Treino A', location: 'gym', position: 0, exercises: [{ id: 'e1', name: 'Supino', sets: 3, notes: '', kind: 'reps' }] };
const session = {
  workoutId: 'w1', workoutName: 'Treino A', date: '2026-12-01', location: 'gym', startedAt: 1, finishedAt: 2,
  entries: [{ exerciseId: 'e1', name: 'Supino', kind: 'reps', sets: [{ kg: 40, reps: 10 }, { kg: 42.5, reps: 8 }] }],
};

describe('API', () => {
  let app, db, alice, bob;

  before(async () => {
    ({ app, db } = await createTestApp());
    const first = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { username: 'alice', password: 'senha-forte-1' } });
    assert.equal(first.statusCode, 201);
    alice = cookieOf(first);
  });

  after(async () => { await app.close(); db.close(); });

  it('só o primeiro usuário pode se cadastrar quando ALLOW_SIGNUP=false', async () => {
    const status = await app.inject({ url: '/api/auth/status' });
    assert.equal(status.json().signupOpen, false);
    const second = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { username: 'bob', password: 'senha-forte-2' } });
    assert.equal(second.statusCode, 403);
    assert.equal(second.json().code, 'signup_closed');
  });

  it('exige login nas rotas de dados', async () => {
    const response = await app.inject({ url: '/api/data' });
    assert.equal(response.statusCode, 401);
  });

  it('recusa senha errada e aceita a certa', async () => {
    const wrong = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'alice', password: 'errada-123' } });
    assert.equal(wrong.statusCode, 401);
    assert.equal(wrong.json().code, 'invalid_credentials');
    const right = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'ALICE', password: 'senha-forte-1' } });
    assert.equal(right.statusCode, 200);
    assert.match(right.headers['set-cookie'], /HttpOnly/);
  });

  it('salva e lê treinos e sessões (PUT idempotente)', async () => {
    const headers = { cookie: alice };
    for (let i = 0; i < 2; i++) {
      assert.equal((await app.inject({ method: 'PUT', url: '/api/workouts/w1', headers, payload: workout })).statusCode, 204);
      assert.equal((await app.inject({ method: 'PUT', url: '/api/sessions/s1', headers, payload: session })).statusCode, 204);
    }
    const data = (await app.inject({ url: '/api/data', headers })).json();
    assert.deepEqual(data.workouts, [{ id: 'w1', ...workout }]);
    assert.deepEqual(data.sessions, [{ id: 's1', ...session }]);
  });

  it('valida o corpo das requisições', async () => {
    const response = await app.inject({
      method: 'PUT', url: '/api/sessions/s2', headers: { cookie: alice },
      payload: { ...session, location: 'praia' },
    });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().code, 'validation');
  });

  it('isola os dados entre usuários', async () => {
    await app.close();
    db.close();
    ({ app, db } = await createTestApp({ allowSignup: true }));
    alice = cookieOf(await app.inject({ method: 'POST', url: '/api/auth/register', payload: { username: 'alice', password: 'senha-forte-1' } }));
    bob = cookieOf(await app.inject({ method: 'POST', url: '/api/auth/register', payload: { username: 'bob', password: 'senha-forte-2' } }));

    await app.inject({ method: 'PUT', url: '/api/workouts/w1', headers: { cookie: alice }, payload: workout });
    await app.inject({ method: 'PUT', url: '/api/workouts/w1', headers: { cookie: bob }, payload: { ...workout, name: 'Do Bob' } });
    await app.inject({ method: 'DELETE', url: '/api/workouts/w1', headers: { cookie: bob } });

    const aliceData = (await app.inject({ url: '/api/data', headers: { cookie: alice } })).json();
    const bobData = (await app.inject({ url: '/api/data', headers: { cookie: bob } })).json();
    assert.equal(aliceData.workouts[0].name, 'Treino A');
    assert.equal(bobData.workouts.length, 0);
  });

  it('import substitui tudo e exclusão é idempotente', async () => {
    const headers = { cookie: alice };
    const payload = { workouts: [{ id: 'w9', ...workout }], sessions: [{ id: 's9', ...session }] };
    assert.equal((await app.inject({ method: 'POST', url: '/api/import', headers, payload })).statusCode, 204);
    let data = (await app.inject({ url: '/api/data', headers })).json();
    assert.deepEqual(data.workouts.map(w => w.id), ['w9']);

    for (let i = 0; i < 2; i++) assert.equal((await app.inject({ method: 'DELETE', url: '/api/sessions/s9', headers })).statusCode, 204);
    data = (await app.inject({ url: '/api/data', headers })).json();
    assert.equal(data.sessions.length, 0);
  });

  it('logout invalida a sessão', async () => {
    const out = await app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie: alice } });
    assert.equal(out.statusCode, 204);
    assert.equal((await app.inject({ url: '/api/auth/me', headers: { cookie: alice } })).statusCode, 401);
  });
});

describe('local do treino e exercícios por tempo', () => {
  it('guarda o local do treino e o tipo dos exercícios e das séries registradas', async () => {
    const { app, db } = await createTestApp();
    const auth = cookieOf(await app.inject({ method: 'POST', url: '/api/auth/register', payload: { username: 'carla', password: 'senha-forte-3' } }));
    const homeWorkout = {
      name: 'Push · Casa', location: 'home', position: 0,
      exercises: [{ id: 'f1', name: 'Flexão', sets: 3, notes: '' }, { id: 'p1', name: 'Prancha', sets: 3, notes: '30-60s', kind: 'time' }],
    };
    assert.equal((await app.inject({ method: 'PUT', url: '/api/workouts/wh', headers: { cookie: auth }, payload: homeWorkout })).statusCode, 204);
    const timedSession = {
      workoutId: 'wh', workoutName: 'Push · Casa', date: '2026-12-10', location: 'home',
      entries: [{ exerciseId: 'p1', name: 'Prancha', kind: 'time', sets: [{ kg: 0, reps: 45 }, { kg: 0, reps: 60 }] }],
    };
    assert.equal((await app.inject({ method: 'PUT', url: '/api/sessions/sh', headers: { cookie: auth }, payload: timedSession })).statusCode, 204);

    const data = (await app.inject({ url: '/api/data', headers: { cookie: auth } })).json();
    assert.equal(data.workouts[0].location, 'home');
    assert.deepEqual(data.workouts[0].exercises.map(e => e.kind), ['reps', 'time']);
    assert.equal(data.sessions[0].entries[0].kind, 'time');

    const invalid = await app.inject({ method: 'PUT', url: '/api/workouts/wx', headers: { cookie: auth }, payload: { ...homeWorkout, location: 'praia' } });
    assert.equal(invalid.statusCode, 400);
    await app.close();
    db.close();
  });
});

describe('BackupService', () => {
  it('gera cópia do banco e mantém só as N mais recentes', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'replog-backup-'));
    const db = openDatabase(path.join(dir, 'replog.db'));
    let tick = Date.UTC(2026, 0, 1);
    const backups = new BackupService({ db, directory: path.join(dir, 'backups'), keep: 2, clock: () => new Date(tick += 1000), logger: { info() {} } });

    for (let i = 0; i < 3; i++) await backups.run();
    const files = await backups.list();
    assert.equal(files.length, 2);

    const copy = openDatabase(path.join(dir, 'backups', files[0]));
    assert.equal(copy.pragma('user_version', { simple: true }), MIGRATIONS.length);
    copy.close();
    db.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
});
