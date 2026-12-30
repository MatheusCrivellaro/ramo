#!/bin/sh
# Instala ou atualiza o sistema no servidor. Uso: sh deploy/servidor.sh usuario@ip [chave-ssh]
# Envia o último commit desta pasta. O site é montado aqui, porque o Node não cabe numa máquina de 512 MB.
set -eu
destino=${1:?informe usuario@ip}
chave=${2:-$HOME/.ssh/ramo_lightsail}
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "Há mudanças sem commit: elas não iriam para o servidor."; exit 1; }
no_servidor() { ssh -i "$chave" -o ConnectTimeout=10 "$destino" "$@"; }

no_servidor 'test -s ramo/.env' || { echo "Falta o arquivo ramo/.env no servidor (veja docs/publicar.md)."; exit 1; }
valor() { no_servidor "sed -n 's/^$1=//p' ramo/.env" | tr -d '\r' | sed 's/^"\(.*\)"$/\1/'; }

echo "Montando o site..."
VITE_PUBLIC_HOST=$(valor DOMINIO); VITE_SUPPORT_EMAIL=$(valor EMAIL_SUPORTE)
VITE_LEGAL_NAME=$(valor EMPRESA_NOME); VITE_LEGAL_ID=$(valor EMPRESA_DOCUMENTO); VITE_LEGAL_ADDRESS=$(valor EMPRESA_ENDERECO)
export VITE_PUBLIC_HOST VITE_SUPPORT_EMAIL VITE_LEGAL_NAME VITE_LEGAL_ID VITE_LEGAL_ADDRESS
unset VITE_API_URL
(cd frontend && npm ci --silent --no-audit --no-fund && npm run build >/dev/null)

echo "Enviando..."
git -c core.autocrlf=false archive HEAD backend-py deploy docker-compose.yml frontend/Caddyfile |
  no_servidor 'cd ramo && rm -rf backend-py deploy frontend site && tar -x && mkdir site && mv frontend/Caddyfile site/'
tar -C frontend -c dist | no_servidor 'tar -x -C ramo/site'

echo "Ligando..."
no_servidor 'cd ramo && export COMPOSE_FILE=docker-compose.yml:deploy/servidor.yml && docker compose up -d --build --wait --wait-timeout 300 && docker image prune -f >/dev/null && docker compose ps'
