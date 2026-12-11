import { html } from '../lib/html.js';
import { formatDate } from '../lib/format.js';
import { LOCATIONS } from '../domain/locations.js';
import { EXERCISE_KINDS, isTimed, kindOf } from '../domain/exercise-kinds.js';
import { addExercise, cleanWorkout, moveExercise, parseSetCount, sameWorkout, workoutLocation } from '../domain/workout.js';
import { emptyState, segmented, setLabel, topBar } from '../ui/components/common.js';
import { sessionCard } from '../ui/components/session-card.js';
import { Icon } from '../ui/components/icons.js';
import { locationIcon, locationTag } from '../ui/components/location.js';
import { startWorkout } from './start-workout.js';

/*
 * Rota: { name: 'workout', id, form?, isNew? }
 * `form` é uma cópia editável do treino (modo edição). Os campos alteram a cópia
 * sem re-renderizar; ela é salva ao sair do modo edição ou da tela (onLeave).
 */

const RECENT_SESSIONS = 10;

const savedWorkout = ctx => ctx.repo.workouts.find(w => w.id === ctx.state.route.id) ?? null;
const form = ctx => ctx.state.route.form;

const exerciseMeta = exercise =>
  [`${exercise.sets} séries`, isTimed(exercise) ? 'por tempo' : '', exercise.notes].filter(Boolean).join(' · ');

function exerciseSummary(exercise, index, log) {
  const last = log.exerciseHistory(exercise.name)[0];
  return html`
    <div class="ex-row">
      <span class="ex-num">${index + 1}</span>
      <div class="grow">
        <div class="ex-name">${exercise.name}</div>
        <div class="muted sm">${exerciseMeta(exercise)}</div>
      </div>
      <div class="ex-last">
        ${last
          ? html`<div class="ex-last-v">${setLabel(last.stats.topSet, kindOf(exercise))}</div><div class="muted xs">${formatDate(last.date)}</div>`
          : html`<span class="muted xs">sem registro</span>`}
      </div>
    </div>`;
}

function exerciseEditor(exercise, index, total) {
  return html`
    <div class="card ex-edit">
      <div class="ex-edit-top">
        <span class="ex-num">${index + 1}</span>
        <input type="text" class="grow" value="${exercise.name}" data-input="exercise:name" data-arg="${index}" placeholder="Nome do exercício">
      </div>
      <div class="ex-edit-bottom">
        <label class="mini"><span>Séries</span>
          <input type="number" inputmode="numeric" min="1" max="20" value="${exercise.sets}" data-input="exercise:sets" data-arg="${index}"></label>
        <label class="mini grow"><span>Registro</span>
          <select data-input="exercise:kind" data-arg="${index}">
            ${EXERCISE_KINDS.map(kind => html`<option value="${kind.id}" ${kind.id === kindOf(exercise) ? 'selected' : ''}>${kind.label}</option>`)}
          </select></label>
      </div>
      <label class="mini"><span>Obs. (opcional)</span>
        <input type="text" value="${exercise.notes}" data-input="exercise:notes" data-arg="${index}" placeholder="ex.: 8-12 reps, banco 30°"></label>
      <div class="ex-edit-actions">
        <button class="icon-btn sm" data-action="exercise:up" data-arg="${index}" ${index === 0 ? 'disabled' : ''} aria-label="Subir">${Icon.up}</button>
        <button class="icon-btn sm" data-action="exercise:down" data-arg="${index}" ${index === total - 1 ? 'disabled' : ''} aria-label="Descer">${Icon.down}</button>
        <button class="icon-btn sm danger" data-action="exercise:remove" data-arg="${index}" aria-label="Remover">${Icon.trash}</button>
      </div>
    </div>`;
}

function renderEditor(workout) {
  return html`
    ${topBar({ title: 'Editar treino', backAction: 'workout:back', right: html`<button class="btn ghost sm" data-action="workout:done">Concluir</button>` })}
    <main class="page">
      <label class="field"><span>Nome do treino</span>
        <input type="text" value="${workout.name}" data-input="workout:name" placeholder="Ex.: Push — Peito e Tríceps"></label>
      <div class="field"><span>Local</span>
        ${segmented({
          action: 'workout:location',
          value: workoutLocation(workout),
          options: Object.values(LOCATIONS).map(l => ({ value: l.id, label: html`${locationIcon(l.id)}${l.label}` })),
        })}
      </div>
      <div class="section-t">Exercícios</div>
      <div class="list">${workout.exercises.map((exercise, i) => exerciseEditor(exercise, i, workout.exercises.length))}</div>
      <button class="btn block outline mt" data-action="exercise:add">${Icon.plus} Adicionar exercício</button>
      <button class="btn block danger-ghost mt-l" data-action="workout:delete">Excluir treino</button>
    </main>`;
}

function workoutSessions(workout, log) {
  const sessions = log.sessions.filter(session => session.workoutId === workout.id);
  if (!sessions.length) return '';
  return html`
    <div class="section-t mt-l">Registros por data</div>
    ${sessions.slice(0, RECENT_SESSIONS).map(session => sessionCard(session, { showWorkoutName: false }))}
    ${sessions.length > RECENT_SESSIONS ? html`<p class="muted xs center">Os registros mais antigos estão na aba Histórico.</p>` : ''}`;
}

function renderDetail(workout, log) {
  const hasExercises = workout.exercises.length > 0;
  return html`
    ${topBar({
      title: workout.name,
      subtitle: locationTag(workoutLocation(workout)),
      backAction: 'workout:back',
      right: html`<button class="btn ghost sm" data-action="workout:edit">Editar</button>`,
    })}
    <main class="page">
      ${hasExercises
        ? html`<div class="section-t">Exercícios</div><div class="group">${workout.exercises.map((exercise, i) => exerciseSummary(exercise, i, log))}</div>`
        : emptyState({ title: 'Este treino ainda não tem exercícios.', text: html`Toque em <b>Editar</b> para adicioná-los.` })}
      ${workoutSessions(workout, log)}
      <div class="sticky-cta">
        <button class="btn primary block lg" data-action="workout:start-current" ${hasExercises ? '' : 'disabled'}>${Icon.play} Iniciar treino</button>
      </div>
    </main>`;
}

const backToList = (ctx, workout) => ctx.navigate({ name: 'workouts', location: workoutLocation(workout) });

export const workoutDetailView = {
  name: 'workout',
  tab: 'workouts',

  render(ctx) {
    const workout = form(ctx) ?? savedWorkout(ctx);
    if (!workout) return html`${topBar({ title: 'Treino', backAction: 'workout:back' })}<main class="page">${emptyState({ title: 'Treino não encontrado.' })}</main>`;
    return form(ctx) ? renderEditor(workout) : renderDetail(workout, ctx.log);
  },

  /** Persiste a edição ao sair da tela ou do modo edição. */
  onLeave(ctx) {
    const editing = form(ctx);
    if (!editing) return;
    const cleaned = cleanWorkout(editing);
    const saved = savedWorkout(ctx);
    if (!saved || !sameWorkout(cleaned, saved)) ctx.repo.saveWorkout(cleaned);
  },

  actions: {
    'workout:back': ctx => backToList(ctx, form(ctx) ?? savedWorkout(ctx)),
    'workout:edit': ctx => ctx.navigate({ ...ctx.state.route, form: structuredClone(savedWorkout(ctx)) }, { scrollTop: false }),
    'workout:done': ctx => ctx.navigate({ name: 'workout', id: ctx.state.route.id }, { scrollTop: false }),
    'workout:start-current'(ctx) {
      const workout = savedWorkout(ctx);
      if (workout) startWorkout(ctx, workout);
    },
    'workout:location'(ctx, location) {
      form(ctx).location = location;
      ctx.render();
    },

    'workout:delete'(ctx) {
      const workout = form(ctx);
      if (!ctx.dialogs.confirm(`Excluir "${workout.name}"? Os registros já feitos continuam no histórico.`)) return;
      if (savedWorkout(ctx)) ctx.repo.deleteWorkout(ctx.state.route.id);
      ctx.navigate({ name: 'workouts', location: workoutLocation(workout) }, { runLeaveHooks: false });
    },

    'exercise:add'(ctx) {
      addExercise(form(ctx));
      ctx.render();
      queueMicrotask(() => [...document.querySelectorAll('[data-input="exercise:name"]')].at(-1)?.focus());
    },
    'exercise:remove'(ctx, index) {
      const exercise = form(ctx).exercises[index];
      if (exercise.name && !ctx.dialogs.confirm(`Remover "${exercise.name}" deste treino? (o histórico é mantido)`)) return;
      form(ctx).exercises.splice(Number(index), 1);
      ctx.render();
    },
    'exercise:up'(ctx, index) { moveExercise(form(ctx), Number(index), -1); ctx.render(); },
    'exercise:down'(ctx, index) { moveExercise(form(ctx), Number(index), 1); ctx.render(); },
  },

  inputs: {
    'workout:name': (ctx, value) => { form(ctx).name = value; },
    'exercise:name': (ctx, value, index) => { form(ctx).exercises[index].name = value; },
    'exercise:notes': (ctx, value, index) => { form(ctx).exercises[index].notes = value; },
    'exercise:kind': (ctx, value, index) => { form(ctx).exercises[index].kind = kindOf({ kind: value }); },
    'exercise:sets': (ctx, value, index) => {
      const count = parseSetCount(value);
      if (count) form(ctx).exercises[index].sets = count;
    },
  },
};
