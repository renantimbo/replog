import { TrainingLog } from '../domain/training-log.js';
import { ChartRegistry, bindChartInteractions } from './charts/chart-registry.js';
import { bottomNav } from './components/nav.js';

/**
 * Casca da aplicação: escolhe a view pela rota, renderiza e encaminha eventos.
 *
 * Cada view é um objeto { name, tab?, render(ctx), actions?, inputs?, onLeave? }.
 * No HTML:  data-action="nome" data-arg="x"   -> actions[nome](ctx, arg, elemento)
 *           data-input="nome"  data-arg="x"   -> inputs[nome](ctx, valor, arg, elemento)
 *           <form data-submit="nome">         -> actions[nome](ctx, FormData, form)
 * Novas telas entram registrando uma view; a App não precisa mudar.
 */
export class App {
  #root;
  #views = new Map();
  #actions = new Map();
  #inputs = new Map();
  #services;
  #renderQueued = false;
  #scrollToTop = false;
  #log = { sessions: null, value: null };

  constructor({ root, views, services }) {
    this.#root = root;
    this.#services = services;
    views.forEach(view => this.#registerView(view));
  }

  #registerView(view) {
    this.#views.set(view.name, view);
    this.#register(this.#actions, view.actions);
    this.#register(this.#inputs, view.inputs);
  }

  #register(registry, handlers = {}) {
    for (const [name, handler] of Object.entries(handlers)) {
      if (registry.has(name)) throw new Error(`Handler duplicado: ${name}`);
      registry.set(name, handler);
    }
  }

  /** Contexto entregue a views e handlers. */
  get context() {
    return {
      ...this.#services,
      state: this.#services.store.state,
      log: this.#trainingLog(),
      navigate: (route, options) => this.navigate(route, options),
      render: () => this.scheduleRender(),
    };
  }

  #trainingLog() {
    const { sessions } = this.#services.repo;
    if (this.#log.sessions !== sessions) this.#log = { sessions, value: new TrainingLog(sessions) };
    return this.#log.value;
  }

  get #currentView() {
    return this.#views.get(this.#services.store.state.route.name);
  }

  /** Troca de rota. runLeaveHooks=false pula o onLeave da tela atual (ex.: após excluir o item). */
  navigate(route, { scrollTop = true, runLeaveHooks = true } = {}) {
    if (runLeaveHooks) this.#currentView?.onLeave?.(this.context);
    this.#scrollToTop = scrollTop;
    this.#services.store.update({ route });
  }

  start() {
    document.addEventListener('click', event => this.#onClick(event));
    document.addEventListener('input', event => this.#onInput(event));
    document.addEventListener('submit', event => this.#onSubmit(event));
    this.#services.store.subscribe(() => this.scheduleRender());
    this.#services.repo.subscribe(() => this.scheduleRender());
    this.render();
  }

  scheduleRender() {
    if (this.#renderQueued) return;
    this.#renderQueued = true;
    queueMicrotask(() => { this.#renderQueued = false; this.render(); });
  }

  render() {
    const view = this.#currentView;
    if (!view) return;
    const charts = new ChartRegistry();
    const markup = String(view.render({ ...this.context, charts }));
    const nav = view.tab ? String(bottomNav(view.tab)) : '';

    this.#root.innerHTML = markup + nav;
    document.body.classList.toggle('has-nav', Boolean(view.tab));
    document.body.dataset.view = view.name;
    bindChartInteractions(this.#root, charts);

    if (this.#scrollToTop) window.scrollTo(0, 0);
    this.#scrollToTop = false;
  }

  #run(handler, ...args) {
    Promise.resolve()
      .then(() => handler(this.context, ...args))
      .catch(error => this.#services.dialogs.error(error));
  }

  #onClick(event) {
    const element = event.target.closest('[data-action]');
    if (!element || element.disabled) return;
    const handler = this.#actions.get(element.dataset.action);
    if (!handler) return;
    event.preventDefault();
    this.#run(handler, element.dataset.arg, element);
  }

  #onInput(event) {
    const element = event.target;
    const handler = element.dataset?.input && this.#inputs.get(element.dataset.input);
    if (handler) this.#run(handler, element.value, element.dataset.arg, element);
  }

  #onSubmit(event) {
    const form = event.target;
    const handler = form.dataset?.submit && this.#actions.get(form.dataset.submit);
    if (!handler) return;
    event.preventDefault();
    this.#run(handler, new FormData(form), form);
  }
}
