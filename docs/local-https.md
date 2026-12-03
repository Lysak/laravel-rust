# Local HTTPS

The Rust server in `laravel-rust` 0.1.4 listens over HTTP only, so TLS is terminated by Caddy running in Docker. Caddy serves HTTPS as the primary entry point and proxies to the Rust server over HTTP, which stays available as a fallback.

## Architecture

```
browser ──https──> Caddy (Docker) ──http──> Rust server (host)
   │                  :12120                  :12121
   │
   └──────────────http──────────────────────> Rust server (host)
                                               :12121
```

- Caddy is built from `docker/caddy/Dockerfile` and started by Docker Compose.
- `docker/caddy/entrypoint.sh` generates the certificates on first start and then runs Caddy.
- Vite serves the frontend over HTTPS on `:12123` with the same certificates, so an HTTPS page never loads HTTP assets.
- `APP_URL` points at the HTTPS entry point.

## Ports

```markdown
| Variable                     | Default | Used by                          |
| ---------------------------- | ------- | -------------------------------- |
| FORWARD_HTTPS_PORT           | 12120   | Caddy HTTPS entry point          |
| FORWARD_APP_PORT             | 12121   | Rust HTTP server and fallback    |
| FORWARD_VITE_PORT            | 12123   | Vite dev server over HTTPS       |
| FORWARD_REVERB_PORT          | 12124   | Reverb advertised port           |
| FORWARD_REVERB_SERVER_PORT   | 12124   | Reverb listen port               |
| FORWARD_DB_PORT              | 12220   | PostgreSQL published port        |
```

Change the `FORWARD_*` value in `.env`; the framework variables (`SERVER_PORT`, `APP_URL`, `REVERB_PORT`, `REVERB_SERVER_PORT`, `DATABASE_URL`) derive from it.

## Certificates

Certificates are produced by mkcert inside the Caddy container, not on the host:

1. The host mkcert CA directory is mounted read-only at `/root/.local/share/mkcert` through `FORWARD_MKCERT_CAROOT`.
2. On first start, the entrypoint signs `localhost`, `127.0.0.1`, and `::1` and writes `storage/certs/localhost.pem` and `storage/certs/localhost-key.pem`.
3. Caddy and Vite both read those two files.

The CA must exist and be trusted on the host once:

```shell
mkcert -install
```

This is the only host-level mkcert command. After that, `make up`, `make dev`, or `laravel dev` handle certificate generation and renewal automatically.

## Daily workflow

```shell
make up
```

`make up` builds the application and frontend, starts PostgreSQL and Caddy, and launches the Rust server, the queue worker, and Vite in the background through macOS `launchctl`. The terminal can be closed afterward. `make dev` is an alias for `make up`; `make down` stops the host processes and containers. Host process output is available in `storage/logs/dev.log` and `storage/logs/dev-error.log`.

Open the HTTPS entry point:

```
https://localhost:12120
```

The HTTP fallback stays available at `http://localhost:12121`. `SESSION_SECURE_COOKIE=false` keeps sessions usable over that fallback; HTTPS remains the primary URL.

## Regenerating certificates

Certificates are kept in `storage/certs`, which is ignored by Git and excluded from the Vite watcher. To issue them again:

```shell
rm -rf storage/certs
make up
```

Caddy recreates the directory contents on the next start. Use `docker compose up -d --build --wait` after changing `docker/caddy/Dockerfile`, `docker/caddy/Caddyfile`, or `docker/caddy/entrypoint.sh`.

## Troubleshooting

- `mkcert CA not found in /root/.local/share/mkcert` — run `mkcert -install` on the host once, then `make up` again.
- Browser warns about the certificate — confirm the mkcert root CA is trusted in the keychain, then restart the browser.
- Caddy cannot reach the Rust server — check `storage/logs/dev.log` and `storage/logs/dev-error.log`, then inspect `docker compose logs caddy`.
- Port already in use — change the matching `FORWARD_*` value in `.env` and run `make up` again.
- Vite fails to start — make sure `storage/certs/localhost.pem` and `localhost-key.pem` exist; run `make up` to generate them before `npm run dev:vite`.
