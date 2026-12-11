# RepLog

App para registrar treinos e acompanhar a progressão de carga. O front-end é um PWA instalável no celular que funciona offline. O back-end é Node.js com SQLite, com login e backup automático.

## Estrutura

```
client/                  PWA (ES modules, sem build)
  src/lib/               utilitários puros: datas, formatação, html seguro
  src/domain/            regras de negócio puras (estatísticas, recordes, rascunho do treino…)
  src/data/              acesso a dados: API, cache local, fila offline (Outbox), repositório
  src/application/       casos de uso (conta: login, logout, restaurar sessão)
  src/ui/                infraestrutura de interface: App (rotas/eventos), store, componentes, gráficos
  src/views/             uma tela por arquivo (render + ações)
  src/main.js            raiz de composição: cria e injeta as dependências
server/
  src/db/                conexão SQLite + migrações versionadas
  src/repositories/      SQL por agregado (usuários, tokens, treinos, sessões)
  src/services/          regras do servidor (auth, treinos, backup)
  src/http/              schemas de validação, autenticação, rotas, tratamento de erros
  src/app.js             monta serviços e a aplicação Fastify
  src/main.js            inicia servidor, backups agendados e desligamento limpo
  scripts/               criar usuário / redefinir senha, backup manual
test/                    testes do domínio (cliente) e da API (servidor)
```

### Como os dados fluem

- **Offline-first.** As telas leem do cache local. Cada alteração entra numa fila (`Outbox`) e é enviada ao servidor por `PUT`/`DELETE` idempotentes. Sem internet, ela fica na fila e é reenviada quando a conexão volta. O indicador no topo mostra o estado: *Sincronizado*, *Sincronizando…* ou *Offline*.
- **O treino em andamento** fica só no aparelho, salvo a cada série digitada, e só vai para o servidor quando é finalizado.
- **Ids gerados no cliente.** No banco, as chaves incluem o `user_id`, então cada usuário tem seu próprio espaço de ids e um não consegue mexer nos dados do outro.

## Desenvolvimento

```bash
npm install
npm test          # testes do domínio e da API
npm run dev       # http://localhost:3000 (recarrega ao salvar)
```

Para rodar local, crie um `.env` com `COOKIE_SECURE=false`. O banco fica em `data/replog.db`. Na primeira vez, a tela de login oferece **Criar conta**.

## Deploy atual: replog.adyrenan.online

A VPS (`hostinger-vps` no `~/.ssh/config`) já tem nginx nas portas 80/443. Por isso o app roda só com `docker-compose.vps.yml`, escutando em `127.0.0.1:3100`, e o nginx faz o proxy.

- **Código e dados na VPS:** `~/apps/replog`. O `.env` e a pasta `data/` (banco e backups) ficam só lá.
- **Atualizar pelo GitHub (padrão):** todo push na `main` de [renantimbo/replog](https://github.com/renantimbo/replog) roda os testes e, se passarem, faz o deploy (`.github/workflows/deploy.yml`). Pull requests só rodam os testes. O workflow precisa dos secrets `VPS_HOST`, `VPS_USER` e `VPS_SSH_KEY` em *Settings → Secrets and variables → Actions*.
- **Atualizar manualmente** (da raiz do projeto, no PC): `bash deploy/deploy.sh`. É o mesmo script que o GitHub usa: envia o código, reconstrói o container e confere o `/api/health`.
- **nginx + HTTPS** (uma vez só, com a senha do sudo): `ssh -t hostinger-vps 'sudo bash ~/apps/replog/deploy/setup-nginx.sh'`
- **Logs:** `ssh hostinger-vps docker logs -f replog`

## Deploy numa VPS nova (Hostinger)

Pré-requisitos: uma VPS Ubuntu e um domínio ou subdomínio. O HTTPS é obrigatório para instalar o app no celular e para o cookie de login.

1. **DNS:** crie um registro `A` (ex.: `treino.seudominio.com.br`) apontando para o IP da VPS.
2. **Docker na VPS** (pule se o template da Hostinger já vier com Docker):
   ```bash
   curl -fsSL https://get.docker.com | sh
   ```
3. **Copie o projeto** para a VPS (`git clone` do seu repositório ou `scp -r`), sem `node_modules` e `data`.
4. **Configure e suba:**
   ```bash
   cd replog
   cp .env.example .env && nano .env        # ajuste DOMAIN
   mkdir -p data && sudo chown 1000:1000 data
   docker compose up -d --build
   ```
5. Abra `https://SEU_DOMINIO`, crie sua conta (o primeiro usuário sempre pode) e, no celular, use **Adicionar à tela inicial**.

Se o firewall estiver ativo, libere as portas 80 e 443 (`sudo ufw allow 80,443/tcp`). Se a VPS já tiver outro serviço nessas portas (outro proxy, painel), remova o serviço `caddy` do compose e aponte o proxy existente para `app:3000`.

**Atualizar o app:** `git pull && docker compose up -d --build`. O banco e os backups em `data/` são preservados.

**Logs:** `docker compose logs -f app`

### Usuários

O cadastro fica fechado depois do primeiro usuário (`ALLOW_SIGNUP=false`). Para criar outro usuário ou redefinir uma senha:

```bash
docker compose exec app node server/scripts/create-user.js maria
docker compose exec app node server/scripts/create-user.js renan --reset
```

## Backups

| Camada | Onde | Como |
|---|---|---|
| Automático no servidor | `data/backups/replog-AAAAMMDD-HHMMSS.db` | a cada `BACKUP_INTERVAL_HOURS` (padrão 24h), mantendo os `BACKUP_KEEP` mais recentes (padrão 14) |
| Manual | idem | `docker compose exec app node server/scripts/backup-now.js` |
| Pelo app | arquivo `.json` baixado no celular/PC | aba **Histórico → Conta e backup → Baixar backup** |
| Fora da VPS (recomendado) | seu PC / nuvem | veja abaixo |

Os backups usam a API de backup online do SQLite: a cópia é consistente mesmo com o app em uso.

**Cópia fora da VPS.** Um backup que só existe na VPS se perde junto com ela. Opções:
- Ative os **snapshots/backups semanais da VPS** no painel da Hostinger.
- Puxe os arquivos para o seu PC de tempos em tempos: `scp usuario@IP_DA_VPS:~/replog/data/backups/*.db ./backups-replog/`
- Ou agende o `rclone` na VPS para enviar `data/backups` a um Google Drive/S3.

**Restaurar um backup do servidor:**
```bash
docker compose stop app
cp data/backups/replog-20261210-030000.db data/replog.db
rm -f data/replog.db-wal data/replog.db-shm
docker compose start app
```

**Restaurar um `.json`:** aba **Histórico → Restaurar backup**. Isso substitui os dados da conta. O mesmo botão aceita arquivos exportados pela primeira versão do app.

## Dados da versão anterior

Quem usava a primeira versão (dados só no navegador) vê, ao entrar, o aviso **"Dados salvos neste aparelho → Enviar para a conta"**, que copia tudo para o servidor.
