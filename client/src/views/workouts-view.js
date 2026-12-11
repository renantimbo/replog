import { html } from '../lib/html.js';
import { formatRelativeDay, plural } from '../lib/format.js';
import { LOCATIONS, isLocation, locationOf } from '../domain/locations.js';
import { countPendingExercises } from '../domain/draft.js';
import { createWorkout, workoutsAt } from '../domain/workout.js';
import { emptyState, pageHeader, syncBadge } from '../ui/components/common.js';
import { Icon } from '../ui/components/icons.js';
import { locationIcon } from '../ui/components/location.js';
import { startWorkout } from './start-workout.js';

/*
 * Rota: { name: 'workouts', location? }
 * Sem local: escolha entre Academia e Casa (primeira tela do app).
 * Com local: só os treinos cadastrados para ele; tocar num treino já o inicia.
 */

function draftBanner(draft) {
  if (!draft) return '';
  const location = locationOf(draft.location);
  const done = draft.exercises.length - countPendingExercises(draft);
  return html`
    <div class="banner">
      <div>
        <div class="banner-t">Treino em andamento</div>
        <div class="muted sm">${draft.workoutName} · ${location.label} · ${done} de ${draft.exercises.length} exercícios</div>
      </div>
      <div class="row gap end">
        <button class="btn ghost sm" data-action="draft:discard">Descartar</button>
        <button class="btn primary sm" data-action="draft:resume">Continuar</button>
      </div>
    </div>`;
}

function legacyBanner(legacy) {
  if (!legacy) return '';
  return html`
    <div class="banner info">
      <div>
        <div class="banner-t">Dados salvos neste aparelho</div>
        <div class="muted">${legacy.workouts.length} treinos e ${legacy.sessions.length} registros da versão anterior do app.</div>
      </div>
      <div class="row gap end">
        <button class="btn ghost sm" data-action="legacy:discard">Descartar</button>
        <button class="btn primary sm" data-action="legacy:import">Enviar para a conta</button>
      </div>
    </div>`;
}

/* ---------- escolha do local ---------- */

function locationCard(location, { repo, log }) {
  const count = workoutsAt(repo.workouts, location.id).length;
  const last = log.sessions.find(session => session.location === location.id);
  return html`
    <button class="loc-card" data-action="workouts:location" data-arg="${location.id}">
      <span class="loc-card-icon ${location.id}">${locationIcon(location.id)}</span>
      <span class="grow">
        <span class="loc-card-name">${location.label}</span>
        <span class="muted sm">${count} ${plural(count, 'treino')}${last ? ` · último ${formatRelativeDay(last.date)}` : ''}</span>
      </span>
      <span class="chev">${Icon.next}</span>
    </button>`;
}

const renderLocationPicker = ctx => html`
  <main class="page">
    ${pageHeader('Onde vai treinar hoje?', ctx.repo, { subtitle: 'Escolha o local para ver os treinos dele.' })}
    ${legacyBanner(ctx.legacy.read())}
    ${draftBanner(ctx.drafts.current)}
    <div class="list">${Object.values(LOCATIONS).map(location => locationCard(location, ctx))}</div>
  </main>`;

/* ---------- treinos do local ---------- */

function workoutCard(workout, log) {
  const last = log.lastSessionOfWorkout(workout.id);
  const count = workout.exercises.length;
  const lastInfo = last ? ` · último ${formatRelativeDay(last.date)}` : ' · nunca realizado';
  return html`
    <div class="wcard">
      <button class="wcard-main" data-action="workout:start" data-arg="${workout.id}">
        <span class="grow">
          <span class="wcard-name">${workout.name}</span>
          <span class="muted sm">${count} ${plural(count, 'exercício')}${lastInfo}</span>
        </span>
        <span class="play" aria-hidden="true">${Icon.play}</span>
      </button>
      <button class="icon-btn sm" data-action="workout:open" data-arg="${workout.id}" aria-label="Ver e editar ${workout.name}">${Icon.edit}</button>
    </div>`;
}

function renderWorkoutList(ctx, locationId) {
  const location = locationOf(locationId);
  const workouts = workoutsAt(ctx.repo.workouts, locationId);
  return html`
    <main class="page">
      <header class="page-head">
        <div class="row between">
          <button class="btn ghost sm back-link" data-action="workouts:pick-location">${Icon.back} Trocar local</button>
          ${syncBadge(ctx.repo)}
        </div>
        <h1>${location.label}</h1>
      </header>
      ${draftBanner(ctx.drafts.current)}
      ${workouts.length
        ? html`<div class="section-t">Escolha o treino de hoje</div><div class="group">${workouts.map(w => workoutCard(w, ctx.log))}</div>`
        : emptyState({ icon: Icon.dumbbell, title: `Nenhum treino para ${location.label}.`, text: 'Crie os treinos que você faz neste local e adicione os exercícios de cada um.' })}
      <button class="btn block outline mt" data-action="workout:new">${Icon.plus} Novo treino em ${location.label}</button>
    </main>`;
}

export const workoutsView = {
  name: 'workouts',
  tab: 'workouts',

  render(ctx) {
    const { location } = ctx.state.route;
    return isLocation(location) ? renderWorkoutList(ctx, location) : renderLocationPicker(ctx);
  },

  actions: {
    'workouts:location': (ctx, location) => ctx.navigate({ name: 'workouts', location }),
    'workouts:pick-location': ctx => ctx.navigate({ name: 'workouts' }),

    'workout:new'(ctx) {
      const workout = createWorkout(ctx.repo.workouts.length, ctx.state.route.location);
      ctx.navigate({ name: 'workout', id: workout.id, form: workout, isNew: true });
    },
    'workout:open': (ctx, id) => ctx.navigate({ name: 'workout', id }),
    'workout:start'(ctx, id) {
      const workout = ctx.repo.workouts.find(w => w.id === id);
      if (workout) startWorkout(ctx, workout);
    },

    'draft:resume': ctx => ctx.navigate({ name: 'session' }),
    'draft:discard'(ctx) {
      if (!ctx.dialogs.confirm('Descartar o treino em andamento? Os dados preenchidos serão perdidos.')) return;
      ctx.drafts.clear();
      ctx.render();
    },
    'legacy:import'(ctx) {
      const data = ctx.legacy.read();
      if (!data) return;
      data.workouts.forEach(workout => ctx.repo.saveWorkout(workout));
      data.sessions.forEach(session => ctx.repo.saveSession(session));
      ctx.legacy.discard();
      ctx.dialogs.alert('Dados enviados para a sua conta.');
    },
    'legacy:discard'(ctx) {
      if (!ctx.dialogs.confirm('Apagar os dados da versão anterior guardados neste aparelho?')) return;
      ctx.legacy.discard();
      ctx.render();
    },
  },
};
