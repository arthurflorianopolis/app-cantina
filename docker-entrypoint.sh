#!/bin/sh
set -e
npx prisma db push --skip-generate
if [ "$CANTINA_MODO_TESTE" = "1" ]; then
  npx prisma db seed
else
  rm -f /data/hoje-simulado
  npx tsx prisma/bootstrap.ts
fi

if [ ! -f /data/saml/sp.key ] || [ ! -f /data/saml/sp.crt ]; then
  mkdir -p /data/saml
  openssl req -x509 -newkey rsa:2048 -nodes \
    -keyout /data/saml/sp.key -out /data/saml/sp.crt -days 3650 \
    -subj "/CN=cantina.saocarlos.ifsc.edu.br/O=IFSC/OU=Cantina Sao Carlos" \
    -addext "subjectAltName=DNS:cantina.saocarlos.ifsc.edu.br"
  chmod 600 /data/saml/sp.key
fi

if [ ! -f /data/tls.crt ]; then
  openssl req -x509 -newkey rsa:2048 -nodes \
    -keyout /data/tls.key -out /data/tls.crt -days 3650 \
    -subj "/CN=172.16.110.6" \
    -addext "subjectAltName=IP:172.16.110.6,DNS:cantina-ifsc"
fi

node /app/https-proxy.mjs &
exec npm start
