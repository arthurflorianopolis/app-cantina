#!/bin/bash
# Renova o certificado se faltar 30 dias ou menos.
# Abre a política da cantina só durante a validação e devolve a origem anterior.
set -euo pipefail

cert="/etc/letsencrypt/live/cantina.saocarlos.ifsc.edu.br/cert.pem"
env_file="/etc/cantina/fortigate.env"
firewall="/usr/local/sbin/cantina-firewall.py"

if [ ! -f "$cert" ] || [ ! -f "$env_file" ]; then
  echo "certificado ou acesso do FortiGate ausente" >&2
  exit 1
fi

fim=$(date -d "$(openssl x509 -enddate -noout -in "$cert" | cut -d= -f2)" +%s)
dias=$(( (fim - $(date +%s)) / 86400 ))
if [ "$dias" -gt 30 ]; then
  echo "certificado valido por ${dias} dias"
  exit 0
fi

set -a
# shellcheck disable=SC1090
. "$env_file"
set +a

aberto=0
restaurar() {
  if [ "$aberto" = 1 ]; then
    python3 "$firewall" restaurar || true
  fi
}
trap restaurar EXIT

python3 "$firewall" abrir
aberto=1
certbot renew --quiet --no-random-sleep-on-renew --cert-name cantina.saocarlos.ifsc.edu.br
