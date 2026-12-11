import { createId } from '../lib/id.js';
import { kindOf } from './exercise-kinds.js';
import { normalizeLocation } from './locations.js';

export const DEFAULT_SET_COUNT = 3;
export const MAX_SET_COUNT = 20;

export const blankExercise = (sets = DEFAULT_SET_COUNT) => ({ id: createId(), name: '', sets, notes: '', kind: 'reps' });

/** Novo treino de um local, com nome sugerido "Treino A", "Treino B"… */
export function createWorkout(existingCount, location) {
  const letter = String.fromCharCode(65 + (existingCount % 26));
  return {
    id: createId(),
    name: `Treino ${letter}`,
    location: normalizeLocation(location),
    position: existingCount,
    exercises: [blankExercise()],
  };
}

export const workoutLocation = workout => normalizeLocation(workout?.location);

export const workoutsAt = (workouts, location) =>
  workouts.filter(workout => workoutLocation(workout) === location)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

export function addExercise(workout) {
  const last = workout.exercises.at(-1);
  workout.exercises.push(blankExercise(last?.sets ?? DEFAULT_SET_COUNT));
}

export function moveExercise(workout, index, offset) {
  const target = index + offset;
  if (target < 0 || target >= workout.exercises.length) return;
  const list = workout.exercises;
  [list[index], list[target]] = [list[target], list[index]];
}

export const parseSetCount = value => {
  const count = parseInt(value, 10);
  return count >= 1 && count <= MAX_SET_COUNT ? count : null;
};

/** Versão pronta para salvar: nomes aparados, exercícios sem nome removidos. */
export function cleanWorkout(workout) {
  return {
    id: workout.id,
    name: workout.name.trim() || 'Treino sem nome',
    location: workoutLocation(workout),
    position: workout.position ?? 0,
    exercises: workout.exercises
      .filter(exercise => exercise.name.trim())
      .map(exercise => ({
        id: exercise.id,
        name: exercise.name.trim(),
        sets: exercise.sets,
        notes: (exercise.notes || '').trim(),
        kind: kindOf(exercise),
      })),
  };
}

/** Compara ignorando campos ausentes em dados antigos (local e tipo têm valor padrão). */
export const sameWorkout = (a, b) => JSON.stringify(cleanWorkout(a)) === JSON.stringify(cleanWorkout(b));
