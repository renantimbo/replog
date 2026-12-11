#!/usr/bin/env bash
# Roda uma vez na VPS, com sudo:  sudo bash ~/apps/replog/deploy/setup-nginx.sh
set -euo pipefail
DOMAIN=replog.adyrenan.online
HERE="$(cd "$(dirname "$0")" && pwd)"

cp "$HERE/nginx-replog.conf" "/etc/nginx/sites-available/$DOMAIN"
ln -sf "/etc/nginx/sites-available/$DOMAIN" "/etc/nginx/sites-enabled/$DOMAIN"
nginx -t
systemctl reload nginx
certbot --nginx -d "$DOMAIN" --non-interactive --redirect
echo "Pronto: https://$DOMAIN"
