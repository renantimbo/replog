/** Escala "redonda" (0, 10, 20…) cobrindo [min, max] com ~count divisões. */
export function niceScale(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const rawStep = (max - min) / count;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = [1, 2, 2.5, 5, 10].map(m => m * magnitude).find(s => s >= rawStep);
  const low = Math.floor(min / step) * step;
  const high = Math.ceil(max / step) * step;
  const ticks = [];
  for (let value = low; value <= high + step / 2; value += step) ticks.push(Math.round(value * 1000) / 1000);
  return { low, high, ticks };
}

/** Escolhe até `max` índices distribuídos (sempre inclui o primeiro e o último). */
export function spreadIndices(length, max = 4) {
  if (length <= max) return Array.from({ length }, (_, i) => i);
  return [...new Set(Array.from({ length: max }, (_, i) => Math.round((i * (length - 1)) / (max - 1))))];
}
