#!/bin/sh
set -eu

CERT_DIR=/certs

if [ ! -f "$CAROOT/rootCA.pem" ] || [ ! -f "$CAROOT/rootCA-key.pem" ]; then
    echo "mkcert CA not found in $CAROOT. Run 'mkcert -install' on the host once." >&2
    exit 1
fi

if [ ! -f "$CERT_DIR/localhost.pem" ] || [ ! -f "$CERT_DIR/localhost-key.pem" ]; then
    mkcert -cert-file "$CERT_DIR/localhost.pem" -key-file "$CERT_DIR/localhost-key.pem" localhost 127.0.0.1 ::1
    chmod 644 "$CERT_DIR/localhost.pem" "$CERT_DIR/localhost-key.pem"
fi

exec caddy "$@"
