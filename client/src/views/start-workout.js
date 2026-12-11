import { createId } from '../lib/id.js';
import { createDraft, goToExercise } from '../domain/draft.js';
import { workoutLocation } from '../domain/workout.js';

/**
 * Inicia (ou retoma) um treino no local em que ele foi cadastrado
 * e abre direto o primeiro exercício.
 */
export function startWorkout(ctx, workout) {
  const current = ctx.drafts.current;
  if (current?.workoutId === workout.id) return ctx.navigate({ name: 'session' });
  if (!workout.exercises.length) {
    return ctx.navigate({ name: 'workout', id: workout.id, form: structuredClone(workout) });
  }
  if (current && !ctx.dialogs.confirm(`O treino "${current.workoutName}" está em andamento. Descartá-lo e iniciar este?`)) return;

  const location = workoutLocation(workout);
  const draft = createDraft(workout, location, { id: createId() });
  goToExercise(draft, 0, exercise => ctx.log.latestExerciseRecord(exercise.name, location));
  ctx.drafts.start(draft);
  ctx.store.update({ historyScope: 'local' });
  ctx.navigate({ name: 'session' });
}
