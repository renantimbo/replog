#!/usr/bin/env bash
# Envia o código para a VPS e reconstrói o container. Rode da raiz do projeto:
#   bash deploy/deploy.sh
# Usa o alias "hostinger-vps" do ~/.ssh/config. Não envia data/ nem .env (ficam na VPS).
set -euo pipefail
HOST=${HOST:-hostinger-vps}
DIR=${DIR:-apps/replog}

tar czf - --exclude=node_modules --exclude=data --exclude=.env --exclude=test \
  package.json package-lock.json Dockerfile .dockerignore docker-compose.vps.yml \
  .env.example server client deploy \
  | ssh "$HOST" "mkdir -p $DIR/data && cd $DIR && tar xzf - && \
      ( [ -f .env ] || cp .env.example .env ) && \
      docker compose -f docker-compose.vps.yml up -d --build && \
      for i in \$(seq 1 20); do curl -fsS http://127.0.0.1:3100/api/health && exit 0; sleep 1; done; \
      docker logs --tail 50 replog; exit 1"
echo
echo "Deploy ok."
