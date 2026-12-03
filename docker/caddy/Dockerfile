FROM caddy:2-alpine

ARG TARGETARCH

RUN apk add --no-cache ca-certificates curl \
    && curl -fsSL "https://github.com/FiloSottile/mkcert/releases/download/v1.4.4/mkcert-v1.4.4-linux-${TARGETARCH}" -o /usr/local/bin/mkcert \
    && chmod +x /usr/local/bin/mkcert

ENV CAROOT=/root/.local/share/mkcert

COPY entrypoint.sh /usr/local/bin/caddy-entrypoint
COPY Caddyfile /etc/caddy/Caddyfile

RUN chmod +x /usr/local/bin/caddy-entrypoint

ENTRYPOINT ["/usr/local/bin/caddy-entrypoint"]
CMD ["run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
