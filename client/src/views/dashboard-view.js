import { html } from '../lib/html.js';
import { formatDuration, formatNumber, formatShortDate } from '../lib/format.js';
import { parseISODate, todayISO } from '../lib/dates.js';
import { LOCATIONS, locationOf } from '../domain/locations.js';
import { exerciseProgress, periodStart, recordsByExercise, summarizeTraining, weeklyFrequency } from '../domain/progress.js';
import { deltaBadge, emptyState, metricUnit, pageHeader, repsOrTime, segmented, setLabel } from '../ui/components/common.js';
import { Icon } from '../ui/components/icons.js';
import { locationIcon } from '../ui/components/location.js';
import { chartLegend, lineChart } from '../ui/charts/line-chart.js';
import { barChart } from '../ui/charts/bar-chart.js';

const PERIODS = [{ value: 30, label: '30d' }, { value: 90, label: '90d' }, { value: 365, label: '1 ano' }, { value: 0, label: 'Tudo' }];
const LOCATION_FILTERS = [
  { value: 'all', label: 'Todos', ariaLabel: 'Todos os locais' },
  ...Object.values(LOCATIONS).map(l => ({ value: l.id, label: locationIcon(l.id), ariaLabel: l.label })),
];

/* ---------- seções ---------- */

const filters = settings => html`
  <div class="filters">
    ${segmented({ options: PERIODS, value: settings.periodDays, action: 'dash:period' })}
    ${segmented({ options: LOCATION_FILTERS, value: settings.location, action: 'dash:location' })}
  </div>`;

const kpi = (value, label) => html`<div class="kpi"><div class="kpi-v">${value}</div><div class="kpi-l">${label}</div></div>`;

const kpiRow = summary => html`
  <div class="kpis">
    ${kpi(summary.sessionCount, 'treinos')}
    ${kpi(formatNumber(summary.perWeek, 1), 'por semana')}
    ${kpi(html`${formatNumber(summary.volume / 1000, 1)}<small>t</small>`, 'volume total')}
    ${kpi(html`${summary.streakWeeks}<small>sem</small>`, 'sequência')}
  </div>`;

const setsTooltip = point => html`<b>${formatShortDate(point.date, { withYear: true })}</b> · ${locationOf(point.location).label}<br>${point.sets.map((set, i) => html`${i ? html`<span class="muted"> · </span>` : ''}${setLabel(set, point.kind)}`)}`;

function progressCharts(progress, charts) {
  const { points, bodyweight } = progress;
  const timed = progress.kind === 'time';
  const unit = metricUnit(progress);
  const formatMetric = value => (timed ? formatDuration(value) : `${formatNumber(value, 2)} ${unit}`);
  const series = bodyweight
    ? [{ name: timed ? 'Tempo máximo (s)' : 'Máx. repetições', className: 's1' }]
    : [{ name: 'Carga máxima', className: 's1' }, { name: '1RM estimado', className: 's2', dashed: true }];

  const linePoints = points.map(p => ({
    time: parseISODate(p.date).getTime(),
    date: p.date,
    values: bodyweight ? [p.stats.maxReps] : [p.stats.maxKg, Math.round(p.stats.estimated1RM * 10) / 10],
    tooltip: setsTooltip(p),
  }));

  const volumeBars = points.map(p => ({
    label: formatShortDate(p.date),
    value: bodyweight ? p.stats.totalReps : p.stats.volume,
    tooltip: html`<b>${formatShortDate(p.date, { withYear: true })}</b><br>${bodyweight ? `${repsOrTime(p.stats.totalReps, p.kind)} no total` : `${formatNumber(p.stats.volume, 0)} kg de volume`}<br><span class="muted">${p.stats.setCount} séries</span>`,
  }));

  return html`
    <div class="mini-kpis">
      <div><div class="muted xs">Atual</div><b>${formatMetric(progress.current)}</b></div>
      <div><div class="muted xs">Recorde</div><b>${formatMetric(progress.best)}</b></div>
      <div><div class="muted xs">Evolução</div><b>${deltaBadge(progress.delta, unit, { percent: progress.deltaPercent })}</b></div>
    </div>
    <div class="chart-title">${timed ? 'Tempo máximo por treino (segundos)' : bodyweight ? 'Repetições máximas por treino' : 'Carga por treino (kg)'}</div>
    ${chartLegend(series)}
    ${lineChart({ points: linePoints, series, unit }, charts)}
    ${bodyweight ? '' : html`<p class="muted xs">1RM estimado pela fórmula de Epley: carga × (1 + reps/30).</p>`}
    <div class="chart-title mt">${timed ? 'Tempo total por treino (segundos)' : bodyweight ? 'Repetições totais por treino' : 'Volume por treino (kg × reps)'}</div>
    ${barChart({ bars: volumeBars }, charts)}
    ${progressTable(progress)}`;
}

const progressTable = ({ points, bodyweight, kind }) => html`
  <details class="data-table">
    <summary>Ver dados em tabela</summary>
    <div class="table-wrap"><table class="htable">
      <thead><tr><th>Data</th><th>Séries</th>${bodyweight ? html`<th>${kind === 'time' ? 'Máx tempo' : 'Máx reps'}</th>` : html`<th>Máx</th><th>1RM est.</th><th>Volume</th>`}</tr></thead>
      <tbody>${[...points].reverse().map(p => html`
        <tr>
          <td class="dcell">${formatShortDate(p.date, { withYear: true })}</td>
          <td>${p.sets.map((set, i) => html`${i ? ' · ' : ''}${setLabel(set, kind)}`)}</td>
          ${bodyweight
            ? html`<td>${kind === 'time' ? formatDuration(p.stats.maxReps) : p.stats.maxReps}</td>`
            : html`<td>${formatNumber(p.stats.maxKg, 2)}</td><td>${formatNumber(p.stats.estimated1RM, 1)}</td><td>${formatNumber(p.stats.volume, 0)}</td>`}
        </tr>`)}
      </tbody>
    </table></div>
  </details>`;

function exerciseSection({ catalog, selected, log, since, charts }) {
  const progress = exerciseProgress(log.exerciseHistory(selected.name).filter(h => h.date >= since));
  return html`
    <section class="card chart-card">
      <label class="field m0"><span>Exercício</span>
        <select data-input="dash:exercise">
          ${catalog.map(item => html`<option value="${item.key}" ${item.key === selected.key ? 'selected' : ''}>${item.name}</option>`)}
        </select>
      </label>
      ${progress.points.length
        ? progressCharts(progress, charts)
        : html`<p class="muted sm pad">Sem registros deste exercício no período.</p>`}
    </section>`;
}

function weeklySection(sessions, today, charts) {
  const bars = weeklyFrequency(sessions, { weeks: 12, today }).map(week => ({
    label: formatShortDate(week.weekStart),
    value: week.count,
    tooltip: html`<b>Semana de ${formatShortDate(week.weekStart)}</b><br>${week.count} treino${week.count === 1 ? '' : 's'}`,
  }));
  return html`
    <section class="card chart-card">
      <div class="chart-title m0">Treinos por semana · últimas 12 semanas</div>
      ${barChart({ bars, integerAxis: true }, charts)}
    </section>`;
}

function recordsSection(log, since) {
  const rows = recordsByExercise(log, { since });
  return html`
    <section class="card">
      <div class="section-t m0 pad-b">Recordes e evolução no período</div>
      <div class="table-wrap"><table class="htable pr-table">
        <thead><tr><th>Exercício</th><th>Recorde</th><th>Evolução</th></tr></thead>
        <tbody>${rows.map(row => html`
          <tr class="clickable" data-action="dash:pick" data-arg="${row.key}">
            <td>${row.name}</td>
            <td>${row.bodyweight ? repsOrTime(row.best.stats.maxReps, row.kind) : setLabel(row.best.stats.topSet)}<div class="muted xs">${formatShortDate(row.best.date, { withYear: true })}</div></td>
            <td>${deltaBadge(row.delta, metricUnit(row))}</td>
          </tr>`)}
        </tbody>
      </table></div>
    </section>`;
}

/* ---------- view ---------- */

const updateSettings = (ctx, patch) => ctx.store.update(state => ({ dashboard: { ...state.dashboard, ...patch } }));

export const dashboardView = {
  name: 'dashboard',
  tab: 'dashboard',

  render(ctx) {
    const { state, repo, charts } = ctx;
    const settings = state.dashboard;
    const header = html`${pageHeader('Progresso', repo)}${filters(settings)}`;

    if (ctx.log.isEmpty) {
      return html`<main class="page">${header}${emptyState({ icon: Icon.chart, title: 'Sem dados ainda.', text: 'Finalize seu primeiro treino para ver gráficos de progressão.' })}</main>`;
    }

    const today = todayISO();
    const since = periodStart(settings.periodDays, today);
    const log = settings.location === 'all' ? ctx.log : ctx.log.filter(s => s.location === settings.location);
    const catalog = log.exerciseCatalog();
    if (!catalog.length) return html`<main class="page">${header}${emptyState({ title: 'Nenhum treino neste local.' })}</main>`;

    const selected = catalog.find(item => item.key === settings.exerciseKey) ?? catalog[0];
    const summary = summarizeTraining({
      periodSessions: log.sessions.filter(s => s.date >= since),
      allSessions: log.sessions,
      periodDays: settings.periodDays,
      today,
    });

    return html`
      <main class="page">
        ${header}
        ${kpiRow(summary)}
        ${exerciseSection({ catalog, selected, log, since, charts })}
        ${weeklySection(log.sessions, today, charts)}
        ${recordsSection(log, since)}
      </main>`;
  },

  actions: {
    'dash:period': (ctx, value) => updateSettings(ctx, { periodDays: Number(value) }),
    'dash:location': (ctx, value) => updateSettings(ctx, { location: value }),
    'dash:pick'(ctx, key) {
      updateSettings(ctx, { exerciseKey: key });
      window.scrollTo(0, 0);
    },
  },

  inputs: {
    'dash:exercise': (ctx, key) => updateSettings(ctx, { exerciseKey: key }),
  },
};
