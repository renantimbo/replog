import { html } from '../../lib/html.js';
import { formatDate, formatNumber, plural, weekdayOf } from '../../lib/format.js';
import { locationTag } from './location.js';
import { kindOf } from '../../domain/exercise-kinds.js';
import { sessionVolume } from '../../domain/set-stats.js';
import { setLabel } from './common.js';
import { Icon } from './icons.js';

/** Treino realizado, expansível com as séries de cada exercício. */
export function sessionCard(session, { showWorkoutName = true } = {}) {
  const volume = sessionVolume(session);
  const count = session.entries.length;
  return html`
    <details class="card sess-card">
      <summary>
        <div class="date-badge"><b>${session.date.slice(8)}</b><span>${weekdayOf(session.date)}</span></div>
        <div class="grow">
          <div class="ex-name">${showWorkoutName ? session.workoutName : formatDate(session.date)}</div>
          <div class="muted xs">${showWorkoutName ? `${formatDate(session.date)} · ` : ''}${locationTag(session.location)} · ${count} ${plural(count, 'exercício')}${volume ? ` · ${formatNumber(volume / 1000, 2)} t` : ''}</div>
        </div>
        <span class="chev rot">${Icon.down}</span>
      </summary>
      <div class="sess-detail">
        ${session.entries.map(entry => html`
          <div class="sd-row">
            <div class="sd-name">${entry.name}</div>
            <div class="sd-sets">${entry.sets.map(set => html`<span class="pill">${setLabel(set, kindOf(entry))}</span>`)}</div>
          </div>`)}
        <button class="btn danger-ghost sm mt-s" data-action="history:delete" data-arg="${session.id}">${Icon.trash} Excluir este registro</button>
      </div>
    </details>`;
}
