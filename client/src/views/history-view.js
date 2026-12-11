import { html } from '../lib/html.js';
import { formatMonthYear } from '../lib/format.js';
import { todayISO } from '../lib/dates.js';
import { createBackup, normalizeBackup } from '../domain/backup.js';
import { emptyState, pageHeader } from '../ui/components/common.js';
import { sessionCard } from '../ui/components/session-card.js';
import { Icon } from '../ui/components/icons.js';
import { downloadJson, pickJsonFile } from '../ui/files.js';

/** Sessões agrupadas por mês, com o título do mês antes de cada grupo. */
function sessionsByMonth(sessions) {
  const groups = new Map();
  for (const session of sessions) {
    const month = session.date.slice(0, 7);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month).push(session);
  }
  return [...groups].map(([month, items]) => html`
    <div class="section-t">${formatMonthYear(month)}</div>
    ${items.map(session => sessionCard(session))}`);
}

const accountSection = (user, repo) => html`
  <div class="section-t mt-l">Conta e backup</div>
  <div class="card pad">
    <div class="row between">
      <div><b>${user?.username ?? ''}</b><div class="muted xs">${repo.pendingCount ? `${repo.pendingCount} alteração(ões) aguardando envio` : 'Dados salvos no servidor'}</div></div>
      <button class="btn ghost sm" data-action="account:logout">Sair</button>
    </div>
    <p class="muted sm">O servidor faz backups automáticos. Você também pode baixar uma cópia ou restaurar um arquivo.</p>
    <div class="row gap wrap mt-s">
      <button class="btn outline sm" data-action="backup:export">Baixar backup</button>
      <button class="btn outline sm" data-action="backup:import">Restaurar backup</button>
    </div>
  </div>`;

export const historyView = {
  name: 'history',
  tab: 'history',

  render({ log, repo, state }) {
    return html`
      <main class="page">
        ${pageHeader('Histórico', repo)}
        ${log.isEmpty
          ? emptyState({ title: 'Nenhum treino registrado ainda.', text: 'Os treinos finalizados aparecem aqui.' })
          : sessionsByMonth(log.sessions)}
        ${accountSection(state.user, repo)}
      </main>`;
  },

  actions: {
    'history:delete'(ctx, id) {
      if (ctx.dialogs.confirm('Excluir este registro de treino?')) ctx.repo.deleteSession(id);
    },

    'backup:export'(ctx) {
      const backup = createBackup({ workouts: ctx.repo.workouts, sessions: ctx.repo.sessions });
      downloadJson(backup, `replog-backup-${todayISO()}.json`);
    },

    async 'backup:import'(ctx) {
      const content = await pickJsonFile();
      if (!content) return;
      let data;
      try {
        data = normalizeBackup(content);
      } catch (error) {
        ctx.dialogs.alert(error.message);
        return;
      }
      const question = `Restaurar backup com ${data.workouts.length} treinos e ${data.sessions.length} registros? Os dados atuais da conta serão substituídos.`;
      if (!ctx.dialogs.confirm(question)) return;
      await ctx.repo.replaceAll(data);
      ctx.dialogs.alert('Backup restaurado.');
    },

    async 'account:logout'(ctx) {
      const warning = ctx.repo.pendingCount
        ? 'Há alterações ainda não enviadas ao servidor e elas serão perdidas. Sair mesmo assim?'
        : 'Sair da conta neste aparelho?';
      if (!ctx.dialogs.confirm(warning)) return;
      await ctx.account.logout();
      ctx.store.update({ user: null, signupOpen: false });
      ctx.navigate({ name: 'login' });
    },
  },
};
