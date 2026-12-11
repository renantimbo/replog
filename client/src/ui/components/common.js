import { html } from '../../lib/html.js';
import { formatDuration, formatNumber, parseDecimal } from '../../lib/format.js';
import { ExerciseKind } from '../../domain/exercise-kinds.js';
import { SyncStatus } from '../../data/training-repository.js';
import { Icon } from './icons.js';

/**
 * "52kg × 10", "PC × 12" (peso corporal) ou "45s" (exercício por tempo).
 * Aceita números ou texto digitado.
 */
export function setLabel(set, kind = ExerciseKind.REPS) {
  if (!set) return '';
  const reps = parseDecimal(set.reps);
  if (kind === ExerciseKind.TIME) return reps == null ? '–' : formatDuration(reps);
  const kg = parseDecimal(set.kg);
  const weight = kg ? html`${formatNumber(kg, 2)}<small>kg</small>` : html`<small>PC</small>`;
  return html`${weight}<span class="x">×</span>${reps ?? '–'}`;
}

/** Métrica de exercícios sem carga: "12 reps" ou "1min30s". */
export const repsOrTime = (value, kind) => (kind === ExerciseKind.TIME ? formatDuration(value) : `${value} reps`);

/** Unidade da métrica principal de progressão. */
export const metricUnit = ({ kind, bodyweight }) => (kind === ExerciseKind.TIME ? 's' : bodyweight ? 'reps' : 'kg');

const SYNC_LABELS = {
  [SyncStatus.SYNCED]: 'Sincronizado',
  [SyncStatus.PENDING]: 'Sincronizando…',
  [SyncStatus.OFFLINE]: 'Offline · salvo no aparelho',
  [SyncStatus.UNAUTHORIZED]: 'Sessão expirada',
};

export const syncBadge = repo => html`
  <span class="sync sync-${repo.status}" title="${repo.pendingCount} alteração(ões) pendente(s)">
    <i></i>${SYNC_LABELS[repo.status]}
  </span>`;

export const brand = () => html`<div class="brand"><span class="brand-mark">${Icon.logo}</span><span>Rep<b>Log</b></span></div>`;

export const pageHeader = (title, repo, { subtitle = '' } = {}) => html`
  <header class="page-head">
    <div class="row between">${brand()}${repo ? syncBadge(repo) : ''}</div>
    <h1>${title}</h1>
    ${subtitle ? html`<p class="page-sub">${subtitle}</p>` : ''}
  </header>`;

export const topBar = ({ title, subtitle = '', backAction, backArg = '', right = '' }) => html`
  <header class="topbar">
    <button class="icon-btn" data-action="${backAction}" data-arg="${backArg}" aria-label="Voltar">${Icon.back}</button>
    <div class="topbar-title"><div>${title}</div>${subtitle ? html`<div class="muted xs">${subtitle}</div>` : ''}</div>
    ${right}
  </header>`;

export const emptyState = ({ icon = '', title, text = '' }) => html`
  <div class="empty">
    ${icon ? html`<div class="empty-icon">${icon}</div>` : ''}
    <p><b>${title}</b></p>
    ${text ? html`<p class="muted">${text}</p>` : ''}
  </div>`;

/** Controle segmentado. options: [{ value, label, ariaLabel? }] */
export const segmented = ({ options, value, action, size = '' }) => html`
  <div class="seg ${size}">
    ${options.map(option => html`
      <button class="${String(option.value) === String(value) ? 'on' : ''}" data-action="${action}" data-arg="${option.value}"
        ${option.ariaLabel ? html`aria-label="${option.ariaLabel}"` : ''}>${option.label}</button>`)}
  </div>`;

/** Variação com seta colorida (verde para cima, vermelho para baixo). */
export function deltaBadge(delta, unit, { percent = null } = {}) {
  if (delta == null) return html`<span class="muted">–</span>`;
  const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
  const arrow = delta > 0 ? Icon.arrowUp : delta < 0 ? Icon.arrowDown : '';
  const amount = delta ? `${formatNumber(Math.abs(delta), 2)} ${unit}` : 'estável';
  const pct = percent ? ` (${formatNumber(Math.abs(percent), 0)}%)` : '';
  return html`<span class="delta ${direction}">${arrow}${amount}${pct}</span>`;
}
