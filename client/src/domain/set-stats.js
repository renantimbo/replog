/** Fórmula de Epley para estimar a carga máxima de 1 repetição. */
export const estimateOneRepMax = (kg, reps) => (reps > 0 ? kg * (1 + reps / 30) : 0);

/**
 * Estatísticas de um conjunto de séries [{kg, reps}] já normalizadas (números).
 * topSet = série de maior carga (empate: mais repetições).
 */
export function computeSetStats(sets) {
  let topSet = null;
  let volume = 0;
  let totalReps = 0;
  let maxReps = 0;
  let estimated1RM = 0;

  for (const { kg = 0, reps = 0 } of sets) {
    volume += kg * reps;
    totalReps += reps;
    maxReps = Math.max(maxReps, reps);
    estimated1RM = Math.max(estimated1RM, estimateOneRepMax(kg, reps));
    if (!topSet || kg > topSet.kg || (kg === topSet.kg && reps > topSet.reps)) topSet = { kg, reps };
  }

  return { topSet, maxKg: topSet?.kg ?? 0, maxReps, totalReps, volume, estimated1RM, setCount: sets.length };
}

/** Exercício de peso corporal: nenhuma série com carga. */
export const isBodyweight = statsList => statsList.length > 0 && statsList.every(stats => stats.maxKg === 0);

/** Métrica principal de progressão: carga máxima, ou repetições quando é peso corporal. */
export const primaryMetric = (stats, bodyweight) => (bodyweight ? stats.maxReps : stats.maxKg);

export const sessionVolume = session => session.entries.reduce((sum, entry) => sum + computeSetStats(entry.sets).volume, 0);

export const sessionSetCount = session => session.entries.reduce((sum, entry) => sum + entry.sets.length, 0);
