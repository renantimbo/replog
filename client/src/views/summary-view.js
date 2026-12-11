import { html } from '../lib/html.js';
import { formatDuration, formatNumber, formatWeekdayDate } from '../lib/format.js';
import { sessionSetCount, sessionVolume } from '../domain/set-stats.js';
import { repsOrTime, setLabel } from '../ui/components/common.js';
import { Icon } from '../ui/components/icons.js';
import { locationTag } from '../ui/components/location.js';

const MAX_PLAUSIBLE_MINUTES = 300;

function durationMinutes(session) {
  if (!session.startedAt || !session.finishedAt) return 0;
  const minutes = Math.round((session.finishedAt - session.startedAt) / 60_000);
  return minutes > 0 && minutes < MAX_PLAUSIBLE_MINUTES ? minutes : 0;
}

const kpi = (value, label) => html`<div class="kpi"><div class="kpi-v">${value}</div><div class="kpi-l">${label}</div></div>`;

const recordValue = record => (record.bodyweight ? repsOrTime(record.current.reps, record.kind) : setLabel(record.current));
const previousValue = record => (record.bodyweight ? repsOrTime(record.previous.reps, record.kind) : setLabel(record.previous));

function improvementText(item) {
  if (item.kg) return `+${formatNumber(item.kg, 2)} kg`;
  return item.kind === 'time' ? `+${formatDuration(item.reps)}` : `+${item.reps} reps`;
}

export const summaryView = {
  name: 'summary',

  render({ state, repo }) {
    const summary = state.summary;
    const session = summary && repo.sessions.find(s => s.id === summary.sessionId);
    if (!session) return html`<main class="page summary"><button class="btn primary block" data-action="summary:close">Voltar</button></main>`;

    const minutes = durationMinutes(session);
    return html`
      <main class="page summary">
        <div class="sum-check"><span>${Icon.check}</span></div>
        <h1>Treino concluído!</h1>
        <p class="muted sum-meta">${session.workoutName} · ${locationTag(session.location)} · ${formatWeekdayDate(session.date)}</p>
        <div class="kpis">
          ${kpi(session.entries.length, 'exercícios')}
          ${kpi(sessionSetCount(session), 'séries')}
          ${sessionVolume(session) ? kpi(html`${formatNumber(sessionVolume(session) / 1000, 2)}<small>t</small>`, 'volume') : ''}
          ${minutes ? kpi(html`${minutes}<small>min</small>`, 'duração') : ''}
        </div>
        ${summary.records.length ? html`
          <div class="section-t"><span class="section-ic gold">${Icon.trophy}</span>Novos recordes</div>
          <div class="group">${summary.records.map(record => html`
            <div class="pr-row">
              <div class="grow"><b>${record.name}</b><div class="muted xs">antes: ${previousValue(record)}</div></div>
              <div class="pr-v">${recordValue(record)}</div>
            </div>`)}
          </div>` : ''}
        ${summary.improvements.length ? html`
          <div class="section-t">Evolução vs. última vez</div>
          <div class="group">${summary.improvements.map(item => html`
            <div class="pr-row"><div class="grow">${item.name}</div><div class="delta up">${Icon.arrowUp}${improvementText(item)}</div></div>`)}
          </div>` : ''}
        <button class="btn primary block lg mt-l" data-action="summary:close">Fechar</button>
      </main>`;
  },

  actions: {
    'summary:close'(ctx) {
      const session = ctx.repo.sessions.find(s => s.id === ctx.state.summary?.sessionId);
      ctx.store.update({ summary: null });
      ctx.navigate({ name: 'workouts', location: session?.location });
    },
  },
};
