export const DAY_MS = 86_400_000;

const pad2 = n => String(n).padStart(2, '0');

/** Data local no formato YYYY-MM-DD. */
export const toISODate = date => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

export const todayISO = (now = new Date()) => toISODate(now);

export function parseISODate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/** Segunda-feira da semana da data informada. */
export function startOfWeek(date) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return addDays(day, -((day.getDay() + 6) % 7));
}

export const daysBetween = (fromISO, toISO) => Math.round((parseISODate(toISO) - parseISODate(fromISO)) / DAY_MS);
