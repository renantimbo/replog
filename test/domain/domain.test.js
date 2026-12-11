import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeSetStats, estimateOneRepMax, isBodyweight } from '../../client/src/domain/set-stats.js';
import { TrainingLog, normalizeExerciseName } from '../../client/src/domain/training-log.js';
import { createDraft, draftToSession, ensureDraftEntry, goToExercise, setsFromRecord, countPendingExercises } from '../../client/src/domain/draft.js';
import { analyzeSession } from '../../client/src/domain/records.js';
import { computeWeekStreak, exerciseProgress, recordsByExercise, weeklyFrequency } from '../../client/src/domain/progress.js';
import { cleanWorkout, createWorkout, moveExercise, workoutsAt } from '../../client/src/domain/workout.js';
import { normalizeBackup, InvalidBackupError } from '../../client/src/domain/backup.js';
import { formatDate, formatDuration, parseDecimal } from '../../client/src/lib/format.js';
import { html, raw } from '../../client/src/lib/html.js';

const session = (id, date, location, entries) => ({ id, workoutId: 'w1', workoutName: 'A', date, location, finishedAt: 0, entries });
const bench = sets => ({ exerciseId: 'e1', name: 'Supino Reto', sets });

describe('set-stats', () => {
  it('calcula série de topo, volume e 1RM', () => {
    const stats = computeSetStats([{ kg: 40, reps: 10 }, { kg: 50, reps: 5 }, { kg: 50, reps: 6 }]);
    assert.deepEqual(stats.topSet, { kg: 50, reps: 6 });
    assert.equal(stats.volume, 400 + 250 + 300);
    assert.equal(stats.totalReps, 21);
    assert.equal(stats.estimated1RM, estimateOneRepMax(50, 6));
  });

  it('identifica exercício de peso corporal', () => {
    assert.equal(isBodyweight([computeSetStats([{ kg: 0, reps: 12 }])]), true);
    assert.equal(isBodyweight([computeSetStats([{ kg: 10, reps: 12 }])]), false);
  });
});

describe('TrainingLog', () => {
  const log = new TrainingLog([
    session('s1', '2026-01-01', 'gym', [bench([{ kg: 40, reps: 10 }])]),
    session('s2', '2026-01-08', 'home', [bench([{ kg: 20, reps: 15 }])]),
    session('s3', '2026-01-15', 'gym', [{ ...bench([{ kg: 45, reps: 10 }]), name: 'supino  reto' }]),
  ]);

  it('agrupa o exercício pelo nome normalizado', () => {
    assert.equal(normalizeExerciseName('  Súpino   RETO '), 'supino reto');
    assert.deepEqual(log.exerciseHistory('Supino reto').map(h => h.sessionId), ['s3', 's2', 's1']);
  });

  it('filtra por local e prefere o mesmo local na referência', () => {
    assert.deepEqual(log.exerciseHistory('supino reto', { location: 'home' }).map(h => h.sessionId), ['s2']);
    assert.equal(log.latestExerciseRecord('supino reto', 'home').sessionId, 's2');
    assert.equal(log.latestExerciseRecord('agachamento', 'home'), null);
  });
});

describe('draft', () => {
  const workout = { id: 'w1', name: 'Treino A', exercises: [{ id: 'e1', name: 'Supino Reto', sets: 3 }, { id: 'e2', name: 'Crucifixo', sets: 4 }] };

  it('cria entradas com o número de séries da última vez', () => {
    const draft = createDraft(workout, 'gym', { id: 'd1', now: Date.UTC(2026, 0, 20) });
    ensureDraftEntry(draft, workout.exercises[0], { sets: [{}, {}] });
    ensureDraftEntry(draft, workout.exercises[1], null);
    assert.equal(draft.entries.e1.sets.length, 2);
    assert.equal(draft.entries.e2.sets.length, 4);
  });

  it('converte em sessão ignorando séries vazias e aceitando vírgula', () => {
    const draft = createDraft(workout, 'gym', { id: 'd1' });
    goToExercise(draft, 0, () => null);
    draft.entries.e1.sets = [{ kg: '52,5', reps: '8' }, { kg: '50', reps: '' }];
    assert.equal(countPendingExercises(draft), 1);
    const result = draftToSession(draft, 123);
    assert.deepEqual(result.entries, [{ exerciseId: 'e1', name: 'Supino Reto', kind: 'reps', sets: [{ kg: 52.5, reps: 8 }] }]);
    assert.equal(result.finishedAt, 123);
  });

  it('retorna null quando nada foi preenchido', () => {
    assert.equal(draftToSession(createDraft(workout, 'gym', { id: 'd1' })), null);
  });

  it('copia a última vez como texto de formulário', () => {
    assert.deepEqual(setsFromRecord({ sets: [{ kg: 52.5, reps: 8 }, { kg: 0, reps: 12 }] }), [{ kg: '52,5', reps: '8' }, { kg: '', reps: '12' }]);
  });
});

describe('records', () => {
  it('detecta recorde e evolução no mesmo local', () => {
    const before = new TrainingLog([session('s1', '2026-01-01', 'gym', [bench([{ kg: 40, reps: 10 }])])]);
    const result = analyzeSession(session('s2', '2026-01-08', 'gym', [bench([{ kg: 42.5, reps: 8 }])]), before);
    assert.equal(result.records.length, 1);
    assert.deepEqual(result.records[0].previous, { kg: 40, reps: 10 });
    assert.deepEqual(result.improvements, [{ name: 'Supino Reto', kind: 'reps', kg: 2.5 }]);
  });

  it('não acusa recorde na primeira vez', () => {
    const result = analyzeSession(session('s1', '2026-01-01', 'gym', [bench([{ kg: 40, reps: 10 }])]), new TrainingLog());
    assert.deepEqual(result, { records: [], improvements: [] });
  });
});

describe('progress', () => {
  const sessions = [
    session('s1', '2026-11-02', 'gym', [bench([{ kg: 40, reps: 10 }])]),
    session('s2', '2026-11-10', 'gym', [bench([{ kg: 45, reps: 10 }])]),
    session('s3', '2026-11-17', 'gym', [bench([{ kg: 44, reps: 10 }])]),
  ];

  it('conta semanas seguidas com treino', () => {
    assert.equal(computeWeekStreak(sessions, '2026-11-18'), 3);
    assert.equal(computeWeekStreak(sessions, '2026-11-25'), 3); // semana atual vazia ainda não quebra
    assert.equal(computeWeekStreak(sessions, '2026-12-02'), 0);
  });

  it('resume a evolução de um exercício', () => {
    const progress = exerciseProgress(new TrainingLog(sessions).exerciseHistory('supino reto'));
    assert.equal(progress.current, 44);
    assert.equal(progress.best, 45);
    assert.equal(progress.delta, 4);
  });

  it('frequência semanal e recordes por exercício', () => {
    assert.deepEqual(weeklyFrequency(sessions, { weeks: 3, today: '2026-11-18' }).map(w => w.count), [1, 1, 1]);
    const [row] = recordsByExercise(new TrainingLog(sessions), { since: '2026-11-01' });
    assert.equal(row.best.sessionId, 's2');
    assert.equal(row.delta, 4);
  });
});

describe('workout', () => {
  it('limpa nomes e remove exercícios vazios', () => {
    const cleaned = cleanWorkout({ id: 'w', name: '  ', position: 0, exercises: [{ id: 'a', name: ' Remada ', sets: 3, notes: '' }, { id: 'b', name: '', sets: 3, notes: '' }] });
    assert.equal(cleaned.name, 'Treino sem nome');
    assert.deepEqual(cleaned.exercises.map(e => e.name), ['Remada']);
  });

  it('reordena sem sair dos limites', () => {
    const workout = { exercises: [{ id: 'a' }, { id: 'b' }] };
    moveExercise(workout, 0, -1);
    moveExercise(workout, 0, 1);
    assert.deepEqual(workout.exercises.map(e => e.id), ['b', 'a']);
  });
});

describe('backup', () => {
  it('converte o formato da versão 1 (exId)', () => {
    const data = normalizeBackup({ workouts: [], sessions: [{ id: 's', workoutName: 'A', date: '2026-01-01', location: 'home', entries: [{ exId: 'e1', name: 'X', sets: [{ kg: '10', reps: 8 }] }] }] });
    assert.deepEqual(data.sessions[0].entries[0], { exerciseId: 'e1', name: 'X', kind: 'reps', sets: [{ kg: 10, reps: 8 }] });
  });

  it('rejeita arquivos desconhecidos', () => {
    assert.throws(() => normalizeBackup({ foo: 1 }), InvalidBackupError);
  });
});

describe('lib', () => {
  it('parseDecimal aceita vírgula', () => {
    assert.equal(parseDecimal('52,5'), 52.5);
    assert.equal(parseDecimal(''), null);
    assert.equal(parseDecimal('abc'), null);
  });

  it('html escapa valores e preserva fragmentos seguros', () => {
    const name = '<img src=x onerror=alert(1)>';
    assert.equal(String(html`<b>${name}</b>${raw('<i></i>')}`), '<b>&lt;img src=x onerror=alert(1)&gt;</b><i></i>');
    assert.equal(String(html`<ul>${['a', 'b'].map(x => html`<li>${x}</li>`)}</ul>`), '<ul><li>a</li><li>b</li></ul>');
  });
});

describe('local do treino e exercícios por tempo', () => {
  it('filtra os treinos pelo local (treinos antigos sem local contam como academia)', () => {
    const workouts = [
      { id: 'a', name: 'Push · Casa', location: 'home', position: 1, exercises: [] },
      { id: 'b', name: 'Antigo', position: 0, exercises: [] },
      { id: 'c', name: 'Leg · Casa', location: 'home', position: 0, exercises: [] },
    ];
    assert.deepEqual(workoutsAt(workouts, 'home').map(w => w.id), ['c', 'a']);
    assert.deepEqual(workoutsAt(workouts, 'gym').map(w => w.id), ['b']);
    assert.equal(createWorkout(3, 'home').location, 'home');
    assert.equal(createWorkout(0, 'xyz').location, 'gym');
  });

  it('cleanWorkout mantém local e tipo de cada exercício', () => {
    const cleaned = cleanWorkout({ id: 'w', name: 'Core', location: 'home', exercises: [{ id: 'p', name: 'Prancha', sets: 3, notes: '', kind: 'time' }, { id: 'f', name: 'Flexão', sets: 3 }] });
    assert.equal(cleaned.location, 'home');
    assert.deepEqual(cleaned.exercises.map(e => e.kind), ['time', 'reps']);
  });

  it('exercício por tempo vira séries em segundos e sem carga', () => {
    const workout = { id: 'w', name: 'Core', location: 'home', exercises: [{ id: 'p', name: 'Prancha', sets: 2, notes: '', kind: 'time' }] };
    const draft = createDraft(workout, 'home', { id: 's', now: Date.UTC(2026, 11, 10, 12) });
    goToExercise(draft, 0, () => null);
    draft.entries.p.sets = [{ kg: '5', reps: '45' }, { kg: '', reps: '60' }];
    const result = draftToSession(draft);
    assert.equal(result.date, '2026-12-10');
    assert.deepEqual(result.entries[0], { exerciseId: 'p', name: 'Prancha', kind: 'time', sets: [{ kg: 0, reps: 45 }, { kg: 0, reps: 60 }] });

    const log = new TrainingLog([{ ...result, finishedAt: 1 }]);
    assert.equal(log.exerciseHistory('prancha')[0].kind, 'time');
    const progress = exerciseProgress(log.exerciseHistory('prancha'));
    assert.equal(progress.kind, 'time');
    assert.equal(progress.current, 60);
  });

  it('formata data brasileira e duração', () => {
    assert.equal(formatDate('2026-12-10'), '10/12/2026');
    assert.equal(formatDuration(45), '45s');
    assert.equal(formatDuration(60), '1min');
    assert.equal(formatDuration(90), '1min30s');
  });
});
