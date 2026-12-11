/**
 * Raiz de composição: o único lugar que cria as dependências concretas
 * e as entrega às partes do app.
 */
import { ApiClient } from './data/api-client.js';
import { AuthApi } from './data/auth-api.js';
import { DraftStore } from './data/draft-store.js';
import { JsonStorage } from './data/json-storage.js';
import { LegacyData } from './data/legacy-data.js';
import { Outbox } from './data/outbox.js';
import { SyncStatus, TrainingRepository } from './data/training-repository.js';
import { AccountService } from './application/account-service.js';
import { App } from './ui/app.js';
import { createStore, initialState } from './ui/store.js';
import { BottomSheet, sheetView } from './ui/components/bottom-sheet.js';
import { browserDialogs } from './ui/components/dialogs.js';
import { navigationView } from './ui/components/nav.js';
import { enableEnterToAdvance } from './ui/keyboard.js';
import { loadingView, loginView } from './views/login-view.js';
import { workoutsView } from './views/workouts-view.js';
import { workoutDetailView } from './views/workout-detail-view.js';
import { sessionView } from './views/session-view.js';
import { summaryView } from './views/summary-view.js';
import { historyView } from './views/history-view.js';
import { dashboardView } from './views/dashboard-view.js';

const SYNC_RETRY_MS = 30_000;
const storageKey = name => new JsonStorage(window.localStorage, `replog:${name}`);

const api = new ApiClient();
const repo = new TrainingRepository({ api, cache: storageKey('data'), outbox: new Outbox(storageKey('outbox')) });
const drafts = new DraftStore(storageKey('draft'));
const account = new AccountService({ auth: new AuthApi(api), repo, drafts, userCache: storageKey('user') });
const store = createStore(initialState());

const app = new App({
  root: document.getElementById('app'),
  services: {
    store,
    repo,
    drafts,
    account,
    legacy: new LegacyData(storageKey('v1')),
    sheet: new BottomSheet(document.getElementById('sheet')),
    dialogs: browserDialogs,
  },
  views: [
    navigationView, sheetView, loadingView, loginView, workoutsView,
    workoutDetailView, sessionView, summaryView, historyView, dashboardView,
  ],
});

async function showLogin() {
  store.update({ user: null, signupOpen: await account.isSignupOpen() });
  app.navigate({ name: 'login' }, { runLeaveHooks: false });
}

function keepInSync() {
  window.addEventListener('online', () => repo.sync());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) repo.sync(); });
  setInterval(() => { if (repo.pendingCount) repo.sync(); }, SYNC_RETRY_MS);
  repo.subscribe(() => {
    if (repo.status === SyncStatus.UNAUTHORIZED && store.state.route.name !== 'login') showLogin();
  });
}

async function boot() {
  app.start();
  enableEnterToAdvance();
  keepInSync();

  const user = await account.restore();
  if (!user) return showLogin();

  store.update({ user });
  app.navigate({ name: 'workouts' }); // sempre começa pela escolha do local
  repo.sync();
}

boot();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
