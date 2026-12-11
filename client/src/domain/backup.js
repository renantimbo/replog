/**
 * Formato de backup/exportação e conversão de arquivos antigos
 * (versão 1 do app usava `exId` nas entradas e não tinha `position`).
 */
import { kindOf } from './exercise-kinds.js';
import { normalizeLocation } from './locations.js';

export const BACKUP_FORMAT = 'replog-backup';
export const BACKUP_VERSION = 2;

export class InvalidBackupError extends Error {
  constructor() { super('Arquivo de backup inválido.'); this.name = 'InvalidBackupError'; }
}

export function createBackup({ workouts, sessions }, now = new Date()) {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), workouts, sessions };
}

const normalizeWorkout = (workout, position) => ({
  id: String(workout.id),
  name: String(workout.name || 'Treino sem nome'),
  location: normalizeLocation(workout.location),
  position: workout.position ?? position,
  exercises: (workout.exercises || [])
    .filter(exercise => String(exercise.name || '').trim())
    .map(exercise => ({ id: String(exercise.id), name: exercise.name, sets: exercise.sets || 3, notes: exercise.notes || '', kind: kindOf(exercise) })),
});

const normalizeSession = session => ({
  id: String(session.id),
  workoutId: session.workoutId ?? null,
  workoutName: String(session.workoutName || 'Treino'),
  date: session.date,
  location: normalizeLocation(session.location),
  startedAt: session.startedAt || null,
  finishedAt: session.finishedAt || null,
  entries: (session.entries || []).map(entry => ({
    exerciseId: entry.exerciseId ?? entry.exId ?? null,
    name: entry.name,
    kind: kindOf(entry),
    sets: (entry.sets || []).map(set => ({ kg: Number(set.kg) || 0, reps: Math.round(Number(set.reps) || 0) })),
  })),
});

/** Aceita backups novos e antigos; lança InvalidBackupError se não reconhecer. */
export function normalizeBackup(data) {
  if (!data || !Array.isArray(data.workouts) || !Array.isArray(data.sessions)) throw new InvalidBackupError();
  return {
    workouts: data.workouts.map(normalizeWorkout),
    sessions: data.sessions.filter(s => s?.date && s.entries).map(normalizeSession),
  };
}
