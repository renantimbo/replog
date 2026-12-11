import { html } from '../../lib/html.js';

/** Painel que sobe da parte de baixo da tela. Os botões dentro dele usam data-action normalmente. */
export class BottomSheet {
  #root;

  constructor(root) { this.#root = root; }

  open(content) {
    this.#root.innerHTML = String(html`
      <div class="sheet-bg" data-action="sheet:close"></div>
      <div class="sheet-body" role="dialog" aria-modal="true">${content}</div>`);
    this.#root.classList.add('open');
  }

  close() {
    this.#root.classList.remove('open');
    this.#root.innerHTML = '';
  }
}

export const sheetView = {
  name: 'sheet',
  actions: { 'sheet:close': ctx => ctx.sheet.close() },
};
