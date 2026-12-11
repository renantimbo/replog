import { html } from '../lib/html.js';
import { Icon } from '../ui/components/icons.js';
import { describeAuthError } from '../application/account-service.js';

export const loginView = {
  name: 'login',

  render({ state }) {
    const registering = state.signupOpen;
    return html`
      <main class="page auth">
        <div class="auth-brand"><span class="brand-mark lg">${Icon.logo}</span><div>Rep<b>Log</b></div></div>
        <p class="muted center">${registering ? 'Crie sua conta para salvar seus treinos na nuvem.' : 'Entre para acessar seus treinos.'}</p>
        <form class="card pad auth-form" data-submit="auth:submit" data-arg="${registering ? 'register' : 'login'}">
          <label class="field"><span>Usuário</span>
            <input name="username" type="text" autocomplete="username" autocapitalize="none" required minlength="3"></label>
          <label class="field"><span>Senha</span>
            <input name="password" type="password" autocomplete="${registering ? 'new-password' : 'current-password'}" required minlength="8"></label>
          ${state.authError ? html`<p class="form-error">${state.authError}</p>` : ''}
          <button class="btn primary block lg mt-s" type="submit">${registering ? 'Criar conta' : 'Entrar'}</button>
        </form>
      </main>`;
  },

  actions: {
    async 'auth:submit'(ctx, formData, form) {
      const username = String(formData.get('username')).trim();
      const password = String(formData.get('password'));
      const register = form.dataset.arg === 'register';
      try {
        const user = register ? await ctx.account.register(username, password) : await ctx.account.login(username, password);
        ctx.store.update({ user, authError: null });
        ctx.navigate({ name: 'workouts' });
      } catch (error) {
        ctx.store.update({ authError: describeAuthError(error) });
      }
    },
  },
};

export const loadingView = {
  name: 'loading',
  render: () => html`<main class="page loading"><div class="spinner" aria-label="Carregando"></div></main>`,
};
