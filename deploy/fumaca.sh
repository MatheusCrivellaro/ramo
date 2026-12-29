#!/bin/sh
# Teste rápido de um ambiente no ar. Uso: sh deploy/fumaca.sh [https://seudominio]
set -eu
base=${1:-https://localhost}
k=''; case "$base" in https://localhost*) k=-k ;; esac
confere() { # descrição, código esperado, argumentos do curl
  desc=$1; esperado=$2; shift 2
  cod=$(curl $k -s -o /dev/null -w '%{http_code}' "$@")
  [ "$cod" = "$esperado" ] && echo "ok   $desc" || { echo "ERRO $desc: veio $cod, esperava $esperado"; exit 1; }
}
contem() { # descrição, texto, caminho
  curl $k -s "$base$3" | grep -q "$2" && echo "ok   $1" || { echo "ERRO $1: faltou \"$2\""; exit 1; }
}
# Recém-ligado, o Caddy ainda pode estar criando o certificado.
curl $k -s -o /dev/null --retry 15 --retry-delay 2 --retry-all-errors "$base/" || { echo "ERRO sem conexão com $base"; exit 1; }
confere "site" 200 "$base/"
confere "planos" 200 "$base/planos"
contem "home chega pronta, sem JavaScript" "<h1>Seu negócio" /
contem "planos tem HTML próprio" "<title>Planos e preços" /planos
contem "loja recebe a casca, não a home" '<div id="root"></div>' /cafejardim
contem "robots aponta o sitemap" "Sitemap: https://" /robots.txt
contem "denúncia tem HTML próprio" "<title>Denunciar" /denunciar
curl $k -s -A WhatsApp/2 "$base/doces-da-lu" | grep -q 'property="og:image"' && echo "ok   exemplo compartilhado tem prévia" || { echo "ERRO exemplo sem prévia no WhatsApp"; exit 1; }
confere "sitemap" 200 "$base/sitemap.xml"
confere "API e banco" 200 "$base/api/v1/public/slugs/teste-de-fumaca"
confere "painel exige login" 401 "$base/api/v1/me"
confere "webhook sem assinatura é recusado" 401 -X POST -H 'Content-Type: application/json' -d '{}' "$base/api/v1/public/webhooks/mercadopago?type=payment&data.id=1"
confere "domínio desconhecido não ganha certificado" 404 "$base/api/v1/public/tls-check?domain=desconhecido.example.com"
