import { NetworkError } from '../../data/api-client.js';

/** Diálogos nativos atrás de uma interface (fácil de trocar ou simular em testes). */
export const browserDialogs = {
  confirm: message => window.confirm(message),
  alert: message => window.alert(message),
  error(error) {
    console.error(error);
    window.alert(error instanceof NetworkError
      ? 'Sem conexão com o servidor. Tente novamente quando estiver online.'
      : `Algo deu errado: ${error.message}`);
  },
};
