/**
 * Template tag que escapa automaticamente os valores interpolados.
 *   html`<b>${userText}</b>`      -> userText é escapado
 *   html`<div>${otherHtml}</div>` -> fragmentos SafeHtml entram como estão
 *   raw(trustedMarkup)            -> marca uma string confiável (ex.: SVG fixo)
 */
class SafeHtml {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ESCAPES[char]);

export const raw = markup => new SafeHtml(String(markup));

function renderValue(value) {
  if (value == null || value === false) return '';
  if (Array.isArray(value)) return value.map(renderValue).join('');
  if (value instanceof SafeHtml) return value.value;
  return escapeHtml(value);
}

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((value, i) => { out += renderValue(value) + strings[i + 1]; });
  return new SafeHtml(out);
}
