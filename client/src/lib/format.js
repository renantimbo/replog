import { daysBetween, parseISODate, todayISO } from './dates.js';

export const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Converte texto digitado ("52,5", "40") em número; vazio/inválido vira null. */
export function parseDecimal(value) {
  if (value === '' || value == null) return null;
  const parsed = parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatNumber(value, maxDecimals = 1) {
  if (value == null || !Number.isFinite(value)) return '–';
  return value.toLocaleString('pt-BR', { maximumFractionDigits: maxDecimals });
}

/** Número para preencher um campo de texto (usa vírgula decimal). */
export const toInputValue = value => (value ? String(value).replace('.', ',') : '');

export function formatShortDate(iso, { withYear = false } = {}) {
  const [year, month, day] = iso.split('-');
  return withYear ? `${day}/${month}/${year.slice(2)}` : `${day}/${month}`;
}

/** Data completa no formato brasileiro: 10/12/2026. */
export function formatDate(iso) {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

/** "qui, 10/12/2026" */
export const formatWeekdayDate = iso => `${weekdayOf(iso)}, ${formatDate(iso)}`;

/** Duração em segundos: "45s", "1min", "1min30s". */
export function formatDuration(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '–';
  const total = Math.round(seconds);
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${minutes}min${String(rest).padStart(2, '0')}s` : `${minutes}min`;
}

export function formatRelativeDay(iso, today = todayISO()) {
  const days = daysBetween(iso, today);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  return `há ${days} dias`;
}

export function formatMonthYear(isoMonth) {
  const [year, month] = isoMonth.split('-');
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

export const weekdayOf = iso => WEEKDAYS[parseISODate(iso).getDay()];

export const plural = (count, singular, pluralForm = `${singular}s`) => (count === 1 ? singular : pluralForm);
