import { addDays, DAY_MS, parseISODate, startOfWeek, toISODate } from '../lib/dates.js';
import { isBodyweight, primaryMetric, sessionVolume } from './set-stats.js';

/** Primeiro dia incluído num período de N dias (0 = desde sempre). */
export const periodStart = (periodDays, today) =>
  (periodDays ? toISODate(new Date(parseISODate(today).getTime() - periodDays * DAY_MS)) : '0000-00-00');

/** Semanas consecutivas com treino, contando a atual (ou a anterior, se a atual ainda está vazia). */
export function computeWeekStreak(sessions, today) {
  const weeks = new Set(sessions.map(s => toISODate(startOfWeek(parseISODate(s.date)))));
  let cursor = startOfWeek(parseISODate(today));
  if (!weeks.has(toISODate(cursor))) cursor = addDays(cursor, -7);
  let streak = 0;
  while (weeks.has(toISODate(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -7);
  }
  return streak;
}

/**
 * Indicadores gerais.
 * @param periodSessions sessões dentro do período
 * @param allSessions    todas as sessões (base da sequência de semanas)
 */
export function summarizeTraining({ periodSessions, allSessions, periodDays, today }) {
  const firstDate = periodSessions.map(s => s.date).sort()[0] ?? today;
  const spanDays = periodDays || Math.max(7, (parseISODate(today) - parseISODate(firstDate)) / DAY_MS + 1);
  return {
    sessionCount: periodSessions.length,
    perWeek: periodSessions.length / Math.max(1, spanDays / 7),
    volume: periodSessions.reduce((sum, s) => sum + sessionVolume(s), 0),
    streakWeeks: computeWeekStreak(allSessions, today),
  };
}

export function weeklyFrequency(sessions, { weeks = 12, today }) {
  const currentWeek = startOfWeek(parseISODate(today));
  return Array.from({ length: weeks }, (_, i) => {
    const start = toISODate(addDays(currentWeek, -7 * (weeks - 1 - i)));
    const end = toISODate(addDays(parseISODate(start), 7));
    return { weekStart: start, count: sessions.filter(s => s.date >= start && s.date < end).length };
  });
}

/**
 * Série histórica de um exercício (mais antiga primeiro) e o resumo da evolução.
 * @param history registros de TrainingLog.exerciseHistory (mais recente primeiro)
 */
export function exerciseProgress(history) {
  const points = [...history].reverse();
  const bodyweight = isBodyweight(points.map(p => p.stats));
  const kind = points.at(-1)?.kind ?? 'reps';
  if (!points.length) return { points, kind, bodyweight, current: null, best: null, delta: 0, deltaPercent: 0 };

  const metric = point => primaryMetric(point.stats, bodyweight);
  const first = metric(points[0]);
  const current = metric(points.at(-1));
  const delta = current - first;
  return {
    points,
    kind,
    bodyweight,
    current,
    best: Math.max(...points.map(metric)),
    delta,
    deltaPercent: first ? (delta / first) * 100 : 0,
  };
}

/** Recorde histórico e evolução no período de cada exercício. */
export function recordsByExercise(log, { since }) {
  return log.exerciseCatalog().map(({ key, name }) => {
    const history = log.exerciseHistory(name);
    const bodyweight = isBodyweight(history.map(h => h.stats));
    const metric = h => primaryMetric(h.stats, bodyweight);

    const best = history.reduce((top, h) => (metric(h) > metric(top) || (metric(h) === metric(top) && h.date < top.date) ? h : top));
    const inPeriod = history.filter(h => h.date >= since);
    const delta = inPeriod.length >= 2 ? metric(inPeriod[0]) - metric(inPeriod.at(-1)) : null;

    return { key, name, kind: history[0].kind, bodyweight, best, delta };
  });
}
