import { html } from '../lib/html.js';
import { formatDate, formatNumber, formatShortDate, formatWeekdayDate } from '../lib/format.js';
import { locationOf } from '../domain/locations.js';
import { todayISO } from '../lib/dates.js';
import { ExerciseKind, kindOf } from '../domain/exercise-kinds.js';
import {
  addSet, countPendingExercises, currentExercise, draftToSession, goToExercise,
  hasLoggedSets, isLastExercise, removeSet, setsFromRecord,
} from '../domain/draft.js';
import { analyzeSession } from '../domain/records.js';
import { emptyState, segmented, setLabel, topBar } from '../ui/components/common.js';
import { Icon } from '../ui/components/icons.js';
import { locationIcon, locationTag } from '../ui/components/location.js';

const HISTORY_ROWS = 6;

/* ---------- partes da tela ---------- */

function exerciseChips(draft) {
  return html`
    <div class="chips scroll-x">
      ${draft.exercises.map((exercise, i) => {
        const done = hasLoggedSets(draft.entries[exercise.id]);
        return html`<button class="chip ${i === draft.index ? 'on' : ''} ${done ? 'done' : ''}" data-action="session:goto" data-arg="${i}"><span class="chip-n">${done ? Icon.check : i + 1}</span>${exercise.name}</button>`;
      })}
    </div>`;
}

function historyTable(records, showLocation, kind) {
  const columns = Math.max(...records.map(r => r.sets.length));
  return html`
    <div class="table-wrap">
      <table class="htable">
        <thead><tr><th>Data</th>${Array.from({ length: columns }, (_, i) => html`<th>${i + 1}ª</th>`)}</tr></thead>
        <tbody>
          ${records.map((record, row) => html`
            <tr class="${row === 0 ? 'latest' : ''}">
              <td class="dcell">${formatShortDate(record.date, { withYear: true })}${showLocation ? html`<span class="dcell-loc">${locationIcon(record.location)}</span>` : ''}</td>
              ${Array.from({ length: columns }, (_, i) => html`<td>${record.sets[i] ? setLabel(record.sets[i], kind) : html`<span class="muted">·</span>`}</td>`)}
            </tr>`)}
        </tbody>
      </table>
    </div>`;
}

function historySection(draft, exercise, { log, state }) {
  const location = locationOf(draft.location);
  const onlyHere = state.historyScope === 'local';
  const records = log.exerciseHistory(exercise.name, { location: onlyHere ? draft.location : null }).slice(0, HISTORY_ROWS);
  return html`
    <section class="card">
      <div class="card-head">
        <div class="section-t m0">Histórico</div>
        ${segmented({
          size: 'sm',
          action: 'session:scope',
          value: state.historyScope,
          options: [{ value: 'local', label: location.label }, { value: 'all', label: 'Todos' }],
        })}
      </div>
      ${records.length
        ? historyTable(records, !onlyHere, kindOf(exercise))
        : html`<p class="muted sm pad">Primeira vez${onlyHere ? ' neste local' : ''}. ${kindOf(exercise) === ExerciseKind.TIME ? 'Registre o tempo de cada série abaixo.' : 'Registre a carga e as repetições de cada série abaixo.'}</p>`}
    </section>`;
}

function repsSetRow(set, index, previous) {
  return html`
    <div class="set-grid">
      <span class="set-n">${index + 1}ª</span>
      <input class="num-in" type="text" inputmode="decimal" value="${set.kg}" data-input="set:kg" data-arg="${index}"
        placeholder="${previous?.kg ? formatNumber(previous.kg, 2) : 'kg'}" aria-label="Carga da série ${index + 1}">
      <input class="num-in" type="number" inputmode="numeric" pattern="[0-9]*" value="${set.reps}" data-input="set:reps" data-arg="${index}"
        placeholder="${previous ? previous.reps : 'reps'}" aria-label="Repetições da série ${index + 1}">
      <button class="icon-btn sm" data-action="set:remove" data-arg="${index}" aria-label="Remover série">${Icon.close}</button>
    </div>`;
}

function timeSetRow(set, index, previous) {
  return html`
    <div class="set-grid timed">
      <span class="set-n">${index + 1}ª</span>
      <input class="num-in" type="number" inputmode="numeric" pattern="[0-9]*" value="${set.reps}" data-input="set:reps" data-arg="${index}"
        placeholder="${previous ? previous.reps : 'seg'}" aria-label="Tempo em segundos da série ${index + 1}">
      <button class="icon-btn sm" data-action="set:remove" data-arg="${index}" aria-label="Remover série">${Icon.close}</button>
    </div>`;
}

function setRow(set, index, reference, kind) {
  const previous = reference?.sets[index];
  const row = kind === ExerciseKind.TIME ? timeSetRow(set, index, previous) : repsSetRow(set, index, previous);
  return html`
    ${row}
    ${previous ? html`<button class="set-ref" data-action="set:fill" data-arg="${index}">últ.: ${setLabel(previous, kind)} <span class="muted">· tocar para repetir</span></button>` : ''}`;
}

function todaySection(entry, reference, kind, date) {
  const timed = kind === ExerciseKind.TIME;
  return html`
    <section class="card">
      <div class="card-head">
        <div class="section-t m0">${date === todayISO() ? 'Hoje · ' : ''}<span class="muted">${formatWeekdayDate(date)}</span></div>
        ${reference ? html`<button class="btn ghost sm" data-action="set:fill-all">Repetir última vez</button>` : ''}
      </div>
      ${timed
        ? html`<div class="set-grid timed set-grid-head"><span>Série</span><span>Tempo (segundos)</span><span></span></div>`
        : html`<div class="set-grid set-grid-head"><span>Série</span><span>Carga (kg)</span><span>Reps</span><span></span></div>`}
      ${entry.sets.map((set, i) => setRow(set, i, reference, kind))}
      <button class="btn ghost block sm mt-s" data-action="set:add">${Icon.plus} Adicionar série</button>
      <p class="muted xs mt-s">${timed ? 'Ex.: 45 para 45 segundos, 90 para 1min30s.' : 'Exercício com peso corporal? Deixe a carga em branco.'}</p>
    </section>`;
}

function footer(draft) {
  const last = isLastExercise(draft);
  return html`
    <div class="sess-foot">
      <button class="btn outline" data-action="session:prev" ${draft.index === 0 ? 'disabled' : ''} aria-label="Exercício anterior">${Icon.back}</button>
      ${last
        ? html`<button class="btn primary grow" data-action="session:finish">${Icon.check} Finalizar treino</button>`
        : html`<button class="btn primary grow" data-action="session:next">Próximo exercício ${Icon.next}</button>`}
    </div>
    ${last ? '' : html`<button class="finish-early" data-action="session:finish">Finalizar treino agora</button>`}`;
}

/** Data do treino (dd/mm/aaaa); tocar abre o calendário para corrigir. */
const dateButton = date => html`
  <label class="date-btn">
    ${Icon.calendar}<span>${formatDate(date)}</span>
    <input type="date" value="${date}" data-input="session:date" data-action="session:pick-date" aria-label="Data do treino">
  </label>`;

/* ---------- helpers de ação ---------- */

const currentEntry = draft => draft.entries[currentExercise(draft).id];

function moveTo(ctx, index) {
  ctx.drafts.update(draft => goToExercise(draft, index, exercise => ctx.log.latestExerciseRecord(exercise.name, draft.location)));
  ctx.navigate({ name: 'session' });
}

function editEntry(ctx, mutate) {
  ctx.drafts.update(draft => mutate(currentEntry(draft), draft));
  ctx.render();
}

const referenceFor = (ctx, draft) => ctx.log.latestExerciseRecord(currentExercise(draft).name, draft.location);

function finish(ctx) {
  const draft = ctx.drafts.current;
  const pending = countPendingExercises(draft);
  if (pending && !ctx.dialogs.confirm(`${pending} exercício(s) sem nenhuma série registrada. Finalizar mesmo assim?`)) return;

  const session = draftToSession(draft);
  if (!session) {
    if (!ctx.dialogs.confirm('Nenhuma série foi preenchida. Descartar este treino?')) return;
    ctx.drafts.clear();
    ctx.navigate({ name: 'workouts', location: draft.location });
    return;
  }

  const analysis = analyzeSession(session, ctx.log); // compara com o histórico anterior
  ctx.repo.saveSession(session);
  ctx.drafts.clear();
  ctx.store.update({ summary: { sessionId: session.id, ...analysis } });
  ctx.navigate({ name: 'summary' });
}

/* ---------- view ---------- */

export const sessionView = {
  name: 'session',

  render(ctx) {
    const draft = ctx.drafts.current;
    if (!draft) {
      return html`${topBar({ title: 'Treino', backAction: 'nav:tab', backArg: 'workouts' })}
        <main class="page">${emptyState({ title: 'Nenhum treino em andamento.' })}</main>`;
    }
    const exercise = currentExercise(draft);
    const progress = ((draft.index + 1) / draft.exercises.length) * 100;

    return html`
      ${topBar({
        title: draft.workoutName,
        subtitle: locationTag(draft.location),
        backAction: 'session:exit',
        right: dateButton(draft.date),
      })}
      <div class="progress"><div class="progress-bar" style="width:${progress}%"></div></div>
      ${exerciseChips(draft)}
      <main class="page sess">
        <div class="ex-head">
          <div class="muted xs upper">Exercício ${draft.index + 1} de ${draft.exercises.length}</div>
          <h2>${exercise.name}</h2>
          ${exercise.notes ? html`<div class="muted sm">${exercise.notes}</div>` : ''}
        </div>
        ${historySection(draft, exercise, ctx)}
        ${todaySection(draft.entries[exercise.id], referenceFor(ctx, draft), kindOf(exercise), draft.date)}
      </main>
      ${footer(draft)}`;
  },

  actions: {
    'session:exit': ctx => ctx.navigate({ name: 'workouts', location: ctx.drafts.current.location }),
    'session:goto': (ctx, index) => moveTo(ctx, Number(index)),
    'session:prev': ctx => moveTo(ctx, ctx.drafts.current.index - 1),
    'session:next': ctx => moveTo(ctx, ctx.drafts.current.index + 1),
    'session:scope': (ctx, scope) => ctx.store.update({ historyScope: scope }),
    'session:pick-date'(ctx, _arg, input) {
      try { input.showPicker(); } catch { input.focus(); }
    },
    'session:finish': finish,

    'set:add': ctx => editEntry(ctx, entry => addSet(entry)),
    'set:remove': (ctx, index) => editEntry(ctx, entry => removeSet(entry, Number(index))),
    'set:fill': (ctx, index) => editEntry(ctx, (entry, draft) => {
      const reference = referenceFor(ctx, draft);
      if (reference?.sets[index]) entry.sets[index] = setsFromRecord(reference)[index];
    }),
    'set:fill-all': ctx => editEntry(ctx, (entry, draft) => {
      const reference = referenceFor(ctx, draft);
      if (reference) entry.sets = setsFromRecord(reference);
    }),
  },

  inputs: {
    'set:kg': (ctx, value, index) => updateSetField(ctx, Number(index), 'kg', value),
    'set:reps': (ctx, value, index) => updateSetField(ctx, Number(index), 'reps', value),
    'session:date'(ctx, value) {
      if (!value) return;
      ctx.drafts.update(draft => { draft.date = value; });
      ctx.render();
    },
  },
};

/** Salva o campo sem re-renderizar (manteria o foco do teclado) e atualiza só o chip. */
function updateSetField(ctx, index, field, value) {
  ctx.drafts.update(draft => { currentEntry(draft).sets[index][field] = value; });
  const draft = ctx.drafts.current;
  document.querySelector(`.chip[data-arg="${draft.index}"]`)?.classList.toggle('done', hasLoggedSets(currentEntry(draft)));
}
