import { parseDecimal, toInputValue } from '../lib/format.js';
import { todayISO } from '../lib/dates.js';
import { kindOf } from './exercise-kinds.js';

/**
 * Rascunho = treino em andamento. Guarda os valores como texto (o que foi digitado)
 * e só vira uma sessão definitiva em draftToSession().
 * As funções que recebem `draft` o alteram no lugar; quem persiste é o DraftStore.
 */

const emptySet = () => ({ kg: '', reps: '' });

export function createDraft(workout, location, { id, now = Date.now() }) {
  return {
    id,
    workoutId: workout.id,
    workoutName: workout.name,
    location,
    date: todayISO(new Date(now)),
    startedAt: now,
    index: 0,
    exercises: workout.exercises.map(exercise => ({ ...exercise })),
    entries: {},
  };
}

export const currentExercise = draft => draft.exercises[draft.index];

export const isLastExercise = draft => draft.index === draft.exercises.length - 1;

export const hasLoggedSets = entry => Boolean(entry?.sets.some(set => parseDecimal(set.reps) > 0));

export const countPendingExercises = draft =>
  draft.exercises.filter(exercise => !hasLoggedSets(draft.entries[exercise.id])).length;

export const setsFromRecord = record =>
  record.sets.map(set => ({ kg: toInputValue(set.kg), reps: String(set.reps) }));

/** Cria a entrada do exercício com o mesmo número de séries da última vez. */
export function ensureDraftEntry(draft, exercise, latestRecord) {
  if (draft.entries[exercise.id]) return draft.entries[exercise.id];
  const setCount = Math.max(1, latestRecord?.sets.length ?? exercise.sets ?? 3);
  draft.entries[exercise.id] = { name: exercise.name, kind: kindOf(exercise), sets: Array.from({ length: setCount }, emptySet) };
  return draft.entries[exercise.id];
}

export function goToExercise(draft, index, latestRecordOf) {
  draft.index = Math.min(Math.max(0, index), draft.exercises.length - 1);
  const exercise = currentExercise(draft);
  ensureDraftEntry(draft, exercise, latestRecordOf(exercise));
}

export function addSet(entry) {
  const last = entry.sets.at(-1);
  entry.sets.push({ kg: last?.kg ?? '', reps: '' });
}

export function removeSet(entry, index) {
  if (entry.sets.length > 1) entry.sets.splice(index, 1);
}

/** Séries digitadas -> números. Exercícios por tempo não têm carga (reps = segundos). */
function normalizeSets(sets, kind) {
  return sets
    .map(set => ({ kg: kind === 'time' ? 0 : parseDecimal(set.kg) ?? 0, reps: Math.round(parseDecimal(set.reps) ?? 0) }))
    .filter(set => set.reps > 0);
}

/** Converte o rascunho em sessão. Retorna null se nenhuma série foi registrada. */
export function draftToSession(draft, now = Date.now()) {
  const entries = draft.exercises
    .map(exercise => ({ exercise, entry: draft.entries[exercise.id] }))
    .filter(({ entry }) => entry)
    .map(({ exercise, entry }) => ({
      exerciseId: exercise.id, name: exercise.name, kind: kindOf(exercise), sets: normalizeSets(entry.sets, kindOf(exercise)),
    }))
    .filter(entry => entry.sets.length > 0);

  if (!entries.length) return null;

  return {
    id: draft.id,
    workoutId: draft.workoutId,
    workoutName: draft.workoutName,
    date: draft.date,
    location: draft.location,
    startedAt: draft.startedAt,
    finishedAt: now,
    entries,
  };
}
