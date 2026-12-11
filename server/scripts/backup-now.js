/** Gera um backup imediato do banco:  npm run backup */
import { loadConfig } from '../src/config.js';
import { openDatabase } from '../src/db/database.js';
import { BackupService } from '../src/services/backup-service.js';

const config = loadConfig();
const db = openDatabase(config.databasePath);
const file = await new BackupService({ db, directory: config.backupDir, keep: config.backupKeep, logger: { info() {} } }).run();
db.close();
console.log(`Backup salvo em ${file}`);
