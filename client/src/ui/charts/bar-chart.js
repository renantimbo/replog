import { html, raw } from '../../lib/html.js';
import { formatNumber } from '../../lib/format.js';
import { niceScale } from './scale.js';

const W = 340, H = 150, LEFT = 34, RIGHT = 8, TOP = 10, BOTTOM = 22, GAP = 2, MAX_BAR = 28;

const tickLabel = value => (value >= 10_000 ? `${formatNumber(value / 1000, 1)}k` : formatNumber(value, 1));

/** Retângulo com só os cantos de cima arredondados. */
function barPath(x0, width, yTop, yBase) {
  const r = Math.min(4, width / 2, yBase - yTop);
  return `M${x0},${yBase}V${yTop + r}Q${x0},${yTop} ${x0 + r},${yTop}H${x0 + width - r}Q${x0 + width},${yTop} ${x0 + width},${yTop + r}V${yBase}Z`;
}

/**
 * bars: [{ label, value, tooltip: SafeHtml }]
 * integerAxis: eixo só com inteiros (ex.: contagem de treinos)
 */
export function barChart({ bars, className = 's1', integerAxis = false }, registry) {
  const max = Math.max(...bars.map(b => b.value), integerAxis ? 3 : 1);
  let { high, ticks } = niceScale(0, max, integerAxis ? Math.min(3, max) : 3);
  if (integerAxis) ticks = ticks.filter(Number.isInteger);

  const y = value => TOP + (1 - value / high) * (H - TOP - BOTTOM);
  const slot = (W - LEFT - RIGHT) / bars.length;
  const barWidth = Math.min(MAX_BAR, slot - GAP);
  const labelEvery = Math.ceil(bars.length / 4);
  const xs = bars.map((_, i) => LEFT + slot * i + slot / 2);

  const grid = ticks.map(tick => `
    <line class="grid" x1="${LEFT}" x2="${W - RIGHT}" y1="${y(tick)}" y2="${y(tick)}"/>
    <text class="axis" x="${LEFT - 6}" y="${y(tick) + 3.5}" text-anchor="end">${tickLabel(tick)}</text>`).join('');

  const marks = bars.map((bar, i) => {
    const shape = bar.value > 0 ? `<path class="bar ${className}" data-index="${i}" d="${barPath(xs[i] - barWidth / 2, barWidth, y(bar.value), y(0))}"/>` : '';
    const showLabel = i % labelEvery === (bars.length - 1) % labelEvery;
    const label = showLabel ? `<text class="axis" x="${xs[i]}" y="${H - 6}" text-anchor="middle">${bar.label}</text>` : '';
    return shape + label;
  }).join('');

  const svg = `
    <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Gráfico de barras">
      ${grid}${marks}
      <line class="base" x1="${LEFT}" x2="${W - RIGHT}" y1="${y(0)}" y2="${y(0)}"/>
      <rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>
    </svg>`;

  const id = registry.register({
    width: W,
    xs,
    tooltips: bars.map(b => String(b.tooltip)),
    highlight(svgEl, index) {
      svgEl.querySelectorAll('.bar').forEach(el => el.classList.toggle('dim', Number(el.dataset.index) !== index));
    },
    clear(svgEl) {
      svgEl.querySelectorAll('.bar').forEach(el => el.classList.remove('dim'));
    },
  });

  return html`<div class="chart" data-chart="${id}">${raw(svg)}<div class="tip"></div></div>`;
}
