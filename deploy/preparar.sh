#!/bin/sh
# Cria o .env com senhas fortes já geradas. Rode uma vez, na raiz do projeto.
set -eu
[ -f .env ] && { echo "O .env já existe; nada foi alterado."; exit 1; }
umask 077
sed -e "s|^DB_PASSWORD=.*|DB_PASSWORD=$(openssl rand -hex 24)|" \
    -e "s|^APP_JWT_SECRET=.*|APP_JWT_SECRET=$(openssl rand -hex 48)|" \
    -e "s|^APP_ANALYTICS_SALT=.*|APP_ANALYTICS_SALT=$(openssl rand -hex 24)|" .env.example > .env
echo "Pronto. Agora abra o .env e preencha o que está em branco."
