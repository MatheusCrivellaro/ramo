#!/bin/sh
# Volta o banco e as fotos para o dia escolhido. Substitui os dados atuais.
# Uso, na raiz do projeto: sh deploy/restaurar.sh 2026-12-31
set -eu
dia=${1:?informe o dia, por exemplo: sh deploy/restaurar.sh 2026-12-31}
[ -f "backups/banco-$dia.dump" ] && [ -f "backups/fotos-$dia.tar.gz" ] || { echo "Não há backup de $dia em backups/"; exit 1; }
printf 'Isto substitui todos os dados atuais pelos de %s. Digite SIM para continuar: ' "$dia"
read -r ok
[ "$ok" = SIM ] || { echo "Nada foi alterado."; exit 1; }
docker compose stop web api
docker compose exec -T db pg_restore -U ramo -d ramo --clean --if-exists --no-owner --single-transaction < "backups/banco-$dia.dump"
docker compose run --rm --no-deps -T --user root --entrypoint sh api -c 'tar -xzf - -C /dados/arquivos' < "backups/fotos-$dia.tar.gz"
docker compose up -d
echo "Pronto: dados de $dia restaurados."
