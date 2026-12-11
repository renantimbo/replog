import { html } from '../../lib/html.js';
import { locationOf, normalizeLocation } from '../../domain/locations.js';
import { Icon } from './icons.js';

/** Ícone do local (a camada de domínio só conhece id e nome). */
export const locationIcon = id => (normalizeLocation(id) === 'home' ? Icon.home : Icon.dumbbell);

/** Ícone + nome, para linhas de metadados e subtítulos. */
export const locationTag = id => html`<span class="loc-tag">${locationIcon(id)}${locationOf(id).label}</span>`;
