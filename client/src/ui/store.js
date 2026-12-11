/** Estado da interface com notificação de mudanças. */
export function createStore(initialState) {
  let state = initialState;
  const listeners = new Set();

  return {
    get state() { return state; },

    /** Aceita um objeto parcial ou uma função (estadoAtual) => parcial. */
    update(patch) {
      const partial = typeof patch === 'function' ? patch(state) : patch;
      state = { ...state, ...partial };
      listeners.forEach(listener => listener(state));
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const initialState = () => ({
  route: { name: 'loading' },
  user: null,
  signupOpen: false,
  authError: null,
  historyScope: 'local',            // tabela de histórico do exercício: 'local' | 'all'
  dashboard: { periodDays: 90, location: 'all', exerciseKey: null },
  summary: null,                    // resultado do último treino finalizado
  legacyDismissed: false,
});
