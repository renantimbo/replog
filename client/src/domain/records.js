import { computeSetStats, isBodyweight } from './set-stats.js';
import { kindOf } from './exercise-kinds.js';

const isBetterTopSet = (a, b) => a.maxKg > b.maxKg || (a.maxKg === b.maxKg && a.topSet.reps > b.topSet.reps);

function findRecord(entry, stats, previousStats) {
  if (isBodyweight([stats, ...previousStats])) {
    const previousBest = Math.max(...previousStats.map(s => s.maxReps));
    return stats.maxReps > previousBest
      ? { name: entry.name, kind: kindOf(entry), bodyweight: true, current: { reps: stats.maxReps }, previous: { reps: previousBest } }
      : null;
  }
  const previousBest = previousStats.reduce((best, s) => (isBetterTopSet(s, best) ? s : best));
  return stats.maxKg > previousBest.maxKg
    ? { name: entry.name, kind: kindOf(entry), bodyweight: false, current: stats.topSet, previous: previousBest.topSet }
    : null;
}

function findImprovement(entry, stats, lastSameLocation) {
  if (!lastSameLocation) return null;
  const last = lastSameLocation.stats;
  if (stats.maxKg > last.maxKg) return { name: entry.name, kind: kindOf(entry), kg: stats.maxKg - last.maxKg };
  if (stats.maxKg === last.maxKg && stats.totalReps > last.totalReps) return { name: entry.name, kind: kindOf(entry), reps: stats.totalReps - last.totalReps };
  return null;
}

/**
 * Compara uma sessão recém-finalizada com o histórico anterior a ela.
 * records: recordes pessoais (qualquer local). improvements: evolução vs. última vez no mesmo local.
 */
export function analyzeSession(session, logBefore) {
  const records = [];
  const improvements = [];

  for (const entry of session.entries) {
    const history = logBefore.exerciseHistory(entry.name);
    if (!history.length) continue;
    const stats = computeSetStats(entry.sets);

    const record = findRecord(entry, stats, history.map(h => h.stats));
    if (record) records.push(record);

    const lastSameLocation = history.find(h => h.location === session.location);
    const improvement = findImprovement(entry, stats, lastSameLocation);
    if (improvement) improvements.push(improvement);
  }
  return { records, improvements };
}
