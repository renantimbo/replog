import { loadConfig } from './config.js';
import { openDatabase } from './db/database.js';
import { buildApp, createServices } from './app.js';
import { BackupService } from './services/backup-service.js';

const HOUR_MS = 3_600_000;

const config = loadConfig();
const db = openDatabase(config.databasePath);
const services = createServices({ db, config });
const app = await buildApp({ config, services, logger: { level: config.logLevel } });

const backups = new BackupService({ db, directory: config.backupDir, keep: config.backupKeep, logger: app.log });
const stopBackups = config.backupIntervalHours > 0 ? backups.schedule(config.backupIntervalHours * HOUR_MS) : () => {};
const tokenCleanup = setInterval(() => services.auth.purgeExpiredTokens(), 24 * HOUR_MS);
tokenCleanup.unref();

async function shutdown(signal) {
  app.log.info({ signal }, 'encerrando');
  stopBackups();
  clearInterval(tokenCleanup);
  await app.close();
  db.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ host: config.host, port: config.port });
