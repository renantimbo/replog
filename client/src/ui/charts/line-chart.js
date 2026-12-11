import { html, raw } from '../../lib/html.js';
import { formatNumber, formatShortDate } from '../../lib/format.js';
import { niceScale, spreadIndices } from './scale.js';

const W = 340, H = 190, LEFT = 34, RIGHT = 34, TOP = 12, BOTTOM = 24;

export const seriesSwatch = series => html`<i class="sw ${series.className} ${series.dashed ? 'dash' : ''}"></i>`;

export const chartLegend = series => (series.length < 2 ? '' : html`
  <div class="legend">${series.map(s => html`<span>${seriesSwatch(s)}${s.name}</span>`)}</div>`);

function buildScales(points) {
  const values = points.flatMap(p => p.values);
  const min = Math.min(...values), max = Math.max(...values);
  const padding = (max - min) * 0.1 || Math.max(1, max * 0.1);
  const { low, high, ticks } = niceScale(Math.max(0, min - padding), max + padding);
  const t0 = points[0].time, t1 = points.at(-1).time;
  const x = time => (t1 === t0 ? LEFT + (W - LEFT - RIGHT) / 2 : LEFT + ((time - t0) / (t1 - t0)) * (W - LEFT - RIGHT));
  const y = value => TOP + (1 - (value - low) / (high - low)) * (H - TOP - BOTTOM);
  return { x, y, ticks };
}

function gridMarkup({ y, ticks }) {
  return ticks.map(tick => `
    <line class="grid" x1="${LEFT}" x2="${W - RIGHT}" y1="${y(tick)}" y2="${y(tick)}"/>
    <text class="axis" x="${LEFT - 6}" y="${y(tick) + 3.5}" text-anchor="end">${formatNumber(tick, 1)}</text>`).join('');
}

function dateAxisMarkup(points, x) {
  const last = points.length - 1;
  return spreadIndices(points.length).map(i => {
    const anchor = last && i === 0 ? 'start' : last && i === last ? 'end' : 'middle';
    return `<text class="axis" x="${x(points[i].time)}" y="${H - 6}" text-anchor="${anchor}">${formatShortDate(points[i].date)}</text>`;
  }).join('');
}

function seriesMarkup(points, series, { x, y }) {
  // desenha de trás para frente, para a série principal ficar por cima
  return [...series].map((s, i) => ({ s, i })).reverse().map(({ s, i }) => {
    const path = points.map((p, k) => `${k ? 'L' : 'M'}${x(p.time).toFixed(1)},${y(p.values[i]).toFixed(1)}`).join('');
    const dots = s.dashed ? '' : points.map(p => `<circle class="dot ${s.className}" cx="${x(p.time)}" cy="${y(p.values[i])}" r="4"/>`).join('');
    return `<path class="line ${s.className} ${s.dashed ? 'dash' : ''}" d="${path}"/>${dots}`;
  }).join('');
}

/**
 * Gráfico de linha temporal.
 * points: [{ time, date, values: [v por série], tooltip: SafeHtml }]
 * series: [{ name, className: 's1'|'s2', dashed? }]
 */
export function lineChart({ points, series, unit }, registry) {
  const scales = buildScales(points);
  const { x, y } = scales;
  const lastPoint = points.at(-1);

  const svg = `
    <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Gráfico de linha">
      ${gridMarkup(scales)}
      ${dateAxisMarkup(points, x)}
      ${seriesMarkup(points, series, scales)}
      <text class="end-label" x="${x(lastPoint.time) + 7}" y="${y(lastPoint.values[0]) + 4}">${formatNumber(lastPoint.values[0], 1)}</text>
      <line class="cross" x1="0" x2="0" y1="${TOP}" y2="${H - BOTTOM}" style="display:none"/>
      ${series.map((s, i) => `<circle class="hl ${s.className}" r="5.5" data-series="${i}" style="display:none"/>`).join('')}
      <rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>
    </svg>`;

  const xs = points.map(p => x(p.time));
  const id = registry.register({
    width: W,
    xs,
    tooltips: points.map(p => String(html`${p.tooltip}${series.length > 1 ? html`
      <div class="tip-vals">${series.map((s, i) => html`<span>${seriesSwatch(s)}${s.name}: <b>${formatNumber(p.values[i], 1)} ${unit}</b></span>`)}</div>` : ''}`)),
    highlight(svgEl, index) {
      const cross = svgEl.querySelector('.cross');
      cross.setAttribute('x1', xs[index]);
      cross.setAttribute('x2', xs[index]);
      cross.style.display = '';
      svgEl.querySelectorAll('.hl').forEach(dot => {
        dot.setAttribute('cx', xs[index]);
        dot.setAttribute('cy', y(points[index].values[Number(dot.dataset.series)]));
        dot.style.display = '';
      });
    },
    clear(svgEl) {
      svgEl.querySelectorAll('.cross, .hl').forEach(el => { el.style.display = 'none'; });
    },
  });

  return html`<div class="chart" data-chart="${id}">${raw(svg)}<div class="tip"></div></div>`;
}
