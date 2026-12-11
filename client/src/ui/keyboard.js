/** Enter num campo numérico do treino pula para o próximo (carga -> reps -> próxima série). */
export function enableEnterToAdvance(selector = '.num-in') {
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || !event.target.matches?.(selector)) return;
    event.preventDefault();
    const fields = [...document.querySelectorAll(selector)];
    const next = fields[fields.indexOf(event.target) + 1];
    if (next) next.focus();
    else event.target.blur();
  });
}
