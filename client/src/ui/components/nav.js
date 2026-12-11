import { html } from '../../lib/html.js';
import { Icon } from './icons.js';

export const TABS = Object.freeze([
  { route: 'workouts', label: 'Treinos', icon: Icon.dumbbell },
  { route: 'dashboard', label: 'Progresso', icon: Icon.chart },
  { route: 'history', label: 'Histórico', icon: Icon.clock },
]);

export const bottomNav = activeTab => html`
  <nav class="nav">
    ${TABS.map(tab => html`
      <button class="nav-item ${tab.route === activeTab ? 'on' : ''}" data-action="nav:tab" data-arg="${tab.route}">
        ${tab.icon}<span>${tab.label}</span>
      </button>`)}
  </nav>`;

/** Ações compartilhadas de navegação. */
export const navigationView = {
  name: 'navigation',
  actions: {
    'nav:tab': (ctx, route) => ctx.navigate({ name: route }),
  },
};
