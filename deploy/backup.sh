#!/bin/sh
# Uma cópia do banco e das fotos por dia, guardada por 14 dias (prazo prometido na política de privacidade).
# Com COPIA_URL, cada cópia vai também para fora do servidor (docs/publicar.md, "Cópia fora do servidor").
set -u

avisar() {
  echo "ERRO: $1" >&2
  [ -z "${PLANTAO_WEBHOOK:-}" ] || curl -fsS -m 20 -o /dev/null -d "Ramo: $1" "$PLANTAO_WEBHOOK" || true
}

# O nome leva um trecho sorteado, que não fica anotado aqui: quem invadir o servidor não acha a cópia para sobrescrever.
enviar() {
  soma=$(sha256sum "$1" | cut -d' ' -f1 | xxd -r -p | base64)
  sorteio=$(head -c 16 /dev/urandom | xxd -p)
  curl -4 -fsS --retry 5 --retry-delay 30 --retry-all-errors --connect-timeout 20 -m 1800 -o /dev/null \
    -H "x-amz-checksum-sha256: $soma" -T "$1" "$COPIA_URL/$(date +%Y-%m-%d-%H%M)-$sorteio-$2"
}

while true; do
  dia=$(date +%Y-%m-%d)
  if pg_dump -Fc -f "/backups/.banco.tmp" && tar -czf "/backups/.fotos.tmp" -C /arquivos .; then
    mv /backups/.banco.tmp "/backups/banco-$dia.dump"
    mv /backups/.fotos.tmp "/backups/fotos-$dia.tar.gz"
    # Só apaga cópias antigas depois que a de hoje deu certo.
    find /backups -maxdepth 1 -type f \( -name 'banco-*.dump' -o -name 'fotos-*.tar.gz' \) -mtime +13 -delete
    echo "backup de $dia pronto"
    if [ -n "${COPIA_URL:-}" ]; then
      if enviar "/backups/banco-$dia.dump" banco.dump && enviar "/backups/fotos-$dia.tar.gz" fotos.tar.gz; then
        echo "backup de $dia enviado para fora do servidor"
      else
        avisar "a cópia de $dia não saiu do servidor"
      fi
    fi
  else
    avisar "o backup de $dia falhou"
  fi
  sleep 86400
done
