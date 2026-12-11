/**
 * Cria um usuário ou redefine a senha (funciona mesmo com o cadastro fechado).
 *   npm run create-user -- <usuario>            (pede a senha)
 *   npm run create-user -- <usuario> --reset    (redefine a senha e encerra as sessões)
 */
import { createInterface } from 'node:readline/promises';
import { loadConfig } from '../src/config.js';
import { openDatabase } from '../src/db/database.js';
import { createServices } from '../src/app.js';

const [username, flag] = process.argv.slice(2);
if (!username) {
  console.error('Uso: npm run create-user -- <usuario> [--reset]');
  process.exit(1);
}

const prompt = createInterface({ input: process.stdin, output: process.stdout });
const password = await prompt.question('Senha (mín. 8 caracteres): ');
prompt.close();
if (password.length < 8) {
  console.error('Senha muito curta.');
  process.exit(1);
}

const config = loadConfig();
const db = openDatabase(config.databasePath);
const { auth } = createServices({ db, config });

try {
  if (flag === '--reset') {
    await auth.changePassword(username, password);
    console.log(`Senha de "${username}" redefinida.`);
  } else {
    await auth.createUser(username, password);
    console.log(`Usuário "${username}" criado.`);
  }
} catch (error) {
  console.error(`Erro: ${error.code ?? error.message}`);
  process.exitCode = 1;
} finally {
  db.close();
}
