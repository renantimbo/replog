import fs from 'node:fs/promises';
import path from 'node:path';

const FILE_PATTERN = /^replog-\d{8}-\d{6}\.db$/;

const timestamp = date => date.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);

/**
 * Cópias consistentes do banco SQLite (API de backup online: não trava o app)
 * com retenção das N mais recentes.
 */
export class BackupService {
  #db;
  #directory;
  #keep;
  #clock;
  #logger;

  constructor({ db, directory, keep, clock = () => new Date(), logger = console }) {
    this.#db = db;
    this.#directory = directory;
    this.#keep = keep;
    this.#clock = clock;
    this.#logger = logger;
  }

  async run() {
    await fs.mkdir(this.#directory, { recursive: true });
    const file = path.join(this.#directory, `replog-${timestamp(this.#clock())}.db`);
    await this.#db.backup(file);
    const removed = await this.prune();
    this.#logger.info({ file, removed }, 'backup concluído');
    return file;
  }

  async list() {
    const files = await fs.readdir(this.#directory).catch(() => []);
    return files.filter(name => FILE_PATTERN.test(name)).sort().reverse();
  }

  /** Remove os backups além dos `keep` mais recentes. */
  async prune() {
    const old = (await this.list()).slice(this.#keep);
    await Promise.all(old.map(name => fs.rm(path.join(this.#directory, name))));
    return old.length;
  }

  /** Executa agora e depois a cada intervalo. Retorna uma função para parar. */
  schedule(intervalMs) {
    const runSafely = () => this.run().catch(error => this.#logger.error({ err: error }, 'falha no backup'));
    runSafely();
    const timer = setInterval(runSafely, intervalMs);
    timer.unref();
    return () => clearInterval(timer);
  }
}
