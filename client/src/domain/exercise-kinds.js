/**
 * Como um exercício é medido:
 *  - reps: carga (kg) × repetições;
 *  - time: duração em segundos (prancha, isometria…). O tempo fica no campo `reps` da série
 *    e a carga é sempre 0, então todas as estatísticas por série continuam valendo.
 */
export const ExerciseKind = Object.freeze({ REPS: 'reps', TIME: 'time' });

export const EXERCISE_KINDS = Object.freeze([
  { id: ExerciseKind.REPS, label: 'Carga × reps' },
  { id: ExerciseKind.TIME, label: 'Por tempo' },
]);

export const kindOf = item => (item?.kind === ExerciseKind.TIME ? ExerciseKind.TIME : ExerciseKind.REPS);

export const isTimed = item => kindOf(item) === ExerciseKind.TIME;
