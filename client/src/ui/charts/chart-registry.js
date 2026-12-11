/**
 * Guarda, por renderização, o modelo de cada gráfico (posições x e tooltips)
 * para que a interação possa ser ligada depois que o HTML entra na página.
 */
export class ChartRegistry {
  #models = new Map();
  #seq = 0;

  register(model) {
    const id = `chart-${++this.#seq}`;
    this.#models.set(id, model);
    return id;
  }

  get(id) { return this.#models.get(id); }
}

function nearestIndex(xs, x) {
  let best = 0;
  xs.forEach((value, i) => { if (Math.abs(value - x) < Math.abs(xs[best] - x)) best = i; });
  return best;
}

/** Tooltip + destaque ao tocar/passar o dedo ou mouse sobre o gráfico. */
function bindChart(element, model) {
  const svg = element.querySelector('svg');
  const tooltip = element.querySelector('.tip');

  const show = event => {
    const rect = svg.getBoundingClientRect();
    const index = nearestIndex(model.xs, ((event.clientX - rect.left) / rect.width) * model.width);
    model.highlight(svg, index);
    tooltip.innerHTML = model.tooltips[index];
    tooltip.style.display = 'block';
    const x = (model.xs[index] / model.width) * rect.width;
    tooltip.style.left = `${Math.max(0, Math.min(rect.width - tooltip.offsetWidth, x - tooltip.offsetWidth / 2))}px`;
  };
  const hide = () => {
    tooltip.style.display = 'none';
    model.clear(svg);
  };

  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') hide(); });
  return { element, hide };
}

let bound = [];
document.addEventListener('pointerdown', event => {
  bound.forEach(chart => { if (!chart.element.contains(event.target)) chart.hide(); });
});

export function bindChartInteractions(root, registry) {
  bound = [...root.querySelectorAll('[data-chart]')]
    .map(element => [element, registry.get(element.dataset.chart)])
    .filter(([, model]) => model)
    .map(([element, model]) => bindChart(element, model));
}
