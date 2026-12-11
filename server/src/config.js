import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const bool = (value, fallback) => (value == null || value === '' ? fallback : ['1', 'true', 'yes'].includes(value.toLowerCase()));
const int = (value, fallback) => (Number.isInteger(Number(value)) && value !== '' && value != null ? Number(value) : fallback);

/** Configuração a partir de variáveis de ambiente (ver .env.example). */
export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const dataDir = path.resolve(ROOT, env.DATA_DIR || 'data');
  return Object.freeze({
    production,
    host: env.HOST || '0.0.0.0',
    port: int(env.PORT, 3000),
    databasePath: path.resolve(dataDir, env.DATABASE_FILE || 'replog.db'),
    backupDir: path.resolve(dataDir, 'backups'),
    backupIntervalHours: int(env.BACKUP_INTERVAL_HOURS, 24),
    backupKeep: int(env.BACKUP_KEEP, 14),
    allowSignup: bool(env.ALLOW_SIGNUP, false),
    sessionDays: int(env.SESSION_DAYS, 90),
    cookieSecure: bool(env.COOKIE_SECURE, production),
    trustProxy: bool(env.TRUST_PROXY, production),
    staticDir: path.resolve(ROOT, 'client'),
    logLevel: env.LOG_LEVEL || (production ? 'info' : 'debug'),
  });
}
