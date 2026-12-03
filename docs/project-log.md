# Project Log

Chronological record of every change made in this project, newest first.

Every change to this application — code, configuration, infrastructure, or agent instructions — must be recorded here in the same task that makes it. See `AGENTS.md` for the rule.

## Format

Each entry starts with `## YYYY-MM-DD — Title` and contains:

- **Context** — the problem or request that triggered the change.
- **Decision** — what was chosen and why.
- **Changes** — files added or modified.
- **Verification** — commands run and what they returned.

## 2026-12-02 — Background development startup

**Context**

The development stack previously required a separate foreground command and an open terminal after starting the containers.

**Decision**

Use `make up` to build the Docker image, Rust application, and frontend, then run the existing development processes under macOS `launchctl`. Keep `make dev` as an alias and stop the background job with `make down`. The submitted job lasts for the current macOS login session.

**Changes**

- `Makefile` — build and start the complete stack in the background; stop it with `make down`.
- `AGENTS.md` and `docs/local-https.md` — document the new workflow and log locations.
- Added this entry.

**Verification**

- `make up` built the Caddy image, Rust application, and frontend; both containers became healthy.
- HTTPS requests to `/up` and Vite's `/@vite/client` returned HTTP 200; the queue worker was running.
- `make down` removed the launchctl job and stopped both containers; the application and Vite ports were no longer listening.
- Two subsequent `make up` runs succeeded with one queue worker; the stack was left running.

## 2026-12-02 — Docker-managed local HTTPS

**Context**

The user wants HTTPS as the primary local URL with HTTP as a fallback, and wants all mkcert work to run at the Docker level so `make up` provisions everything. `laravel-rust` 0.1.4 serves HTTP only, so TLS has to terminate in a proxy. The user also asked for the HTTPS setup to be documented in its own file under `docs/`.

**Decision**

- Add a Caddy service built from `docker/caddy/Dockerfile`. Its entrypoint generates `storage/certs/localhost.pem` and `localhost-key.pem` with mkcert on first start, using the host CA mounted read-only from `FORWARD_MKCERT_CAROOT`.
- Caddy serves the HTTPS entry point on `https://localhost:${FORWARD_HTTPS_PORT}` (`12120`) and proxies to the Rust server on `${FORWARD_APP_PORT}` (`12121`). The Rust server keeps serving HTTP directly as the fallback.
- Serve Vite over HTTPS with the same certificates on `FORWARD_VITE_PORT` (`12123`) when `FORWARD_VITE_HTTPS=true`, so an HTTPS page does not load mixed-content assets.
- Point `APP_URL` at the HTTPS entry point and trust the Docker proxy ranges in `src/app.rs` so `X-Forwarded-Proto` is honored.
- Set `SESSION_SECURE_COOKIE=false` so sessions also work over the HTTP fallback.
- Ignore `storage/certs` in Git and document the whole setup in `docs/local-https.md`.

**Changes**

- `docker/caddy/Dockerfile`, `docker/caddy/entrypoint.sh`, `docker/caddy/Caddyfile` — Caddy image, certificate generation, and reverse proxy configuration.
- `compose.yaml` — added the Caddy service, HTTPS port mapping, certificate volume, CA mount, and health check.
- `.env` and `.env.example` — added `FORWARD_HTTPS_PORT`, `FORWARD_VITE_HTTPS`, `FORWARD_CERT_DIR`, and `FORWARD_MKCERT_CAROOT`; switched `APP_URL` to HTTPS; added `SESSION_SECURE_COOKIE=false`.
- `vite.config.ts` — reads the certificate files and serves Vite over HTTPS.
- `src/app.rs` — trusts the local Docker proxy ranges.
- `.gitignore` — ignores `/storage/certs`.
- `Makefile` — `make logs` now follows every Compose service.
- `AGENTS.md` — documented the HTTPS entry point, certificates, and Caddy workflow.
- `docs/local-https.md` — architecture, ports, workflow, regeneration, and troubleshooting.
- Added this entry.

**Verification**

- `docker compose config --quiet` passed.
- Removing `storage/certs` and running `docker compose up -d --build --wait` built the Caddy image, generated both certificates inside the container, and reported Caddy healthy.
- `curl https://localhost:12120/up` returned HTTP `200` with the trusted mkcert certificate, and `curl http://127.0.0.1:12121/up` returned HTTP `200` as the fallback.
- `npm run dev:vite` reported `Local: https://localhost:12123/` and `APP_URL: https://localhost:12120`; the HTTPS request reached Vite.
- `npm run types:check` and `cargo clippy --all-targets` passed.

## 2026-12-02 — `FORWARD_*` variables for every host port

**Context**

The user wanted every host port to follow the same `FORWARD_*` naming pattern already used by `FORWARD_DB_PORT`, including the application, Vite, and Reverb, and all default values to be custom ports in the `12xxx` range. The previous change configured framework-native variables (`SERVER_PORT`, `REVERB_PORT`) directly, which did not match that convention.

**Decision**

- Keep one block of `FORWARD_*` variables in `.env` and `.env.example`: `FORWARD_DB_PORT=12220`, `FORWARD_APP_PORT=12121`, `FORWARD_VITE_PORT=12123`, `FORWARD_REVERB_PORT=12124`, and `FORWARD_REVERB_SERVER_PORT=12124`.
- Derive the framework variables from that block: `SERVER_PORT`, `REVERB_PORT`, and `REVERB_SERVER_PORT`. `APP_URL` and `DATABASE_URL` also derive from the matching `FORWARD_*` value, so changing one variable moves both the listener and the URLs.
- Read `FORWARD_VITE_PORT` in `vite.config.ts` through `loadEnv` and pass it to Vite's `server.port`.
- Use `12220` for the database because Docker Desktop already listens on `12222`.
- Leave `FORWARD_*` values as the only port knobs; application code and Compose keep using the derived variables.

**Changes**

- `.env` — added the `FORWARD_*` block, derived `SERVER_PORT`, `APP_URL`, `REVERB_PORT`, and `REVERB_SERVER_PORT` from it, and removed the duplicate database port entry.
- `.env.example` — the same variables for new checkouts.
- `vite.config.ts` — read `FORWARD_VITE_PORT` and pass it to the Vite server.
- `AGENTS.md` — documented the `FORWARD_*` rule and the default ports.
- Added this entry.

**Verification**

- `docker compose config --quiet` passed, and `docker compose up -d --wait` recreated PostgreSQL as `127.0.0.1:12220->5432` and reported it healthy.
- `laravel migrate:status` reported all three migrations as run through the new port.
- `cargo run -- serve` printed `http://127.0.0.1:12121`, and `curl http://127.0.0.1:12121/up` returned HTTP `200`.
- `npm run dev:vite` reported `Local: http://localhost:12123/` and `APP_URL: http://localhost:12121`.
- `npm run types:check` passed.

## 2026-12-02 — Custom application and Reverb ports

**Context**

With `FORWARD_DB_PORT` already configurable, the user asked for a custom, non-standard port for the Laravel application itself and wanted to stop using `8080` for Laravel. The framework listens on `SERVER_PORT` and builds generated URLs from `APP_URL`, while the Vite plugin reads `APP_URL` too, so the listener and the URL must come from the same value. `8080` in `.env` was `REVERB_PORT` only, not the application port.

**Decision**

- Set `SERVER_PORT=12121` and derive `APP_URL=http://localhost:${SERVER_PORT}`. `SERVER_PORT` is declared first so `dotenvy` expands it as it reads the file, matching the existing `FORWARD_DB_PORT` pattern.
- Move Reverb off `8080` as well: `REVERB_PORT=12122` for the advertised URL and `REVERB_SERVER_PORT=12122` for the listening address. They stay independent from the application port.
- Keep the application on the host; this port needs no Compose mapping.

**Changes**

- `.env` — added `SERVER_PORT=12121`, derived `APP_URL` from it, and changed the Reverb ports to `12122`.
- `.env.example` — the same variables for new checkouts.
- `AGENTS.md` — documented the application and Reverb port variables.
- Added this entry.

**Verification**

- `lsof` reported ports `12121` and `12122` free before choosing them.
- `cargo run -- serve` printed `Server running at http://127.0.0.1:12121`, and `curl http://127.0.0.1:12121/up` returned HTTP `200`.
- `npm run dev:vite` printed `APP_URL: http://localhost:12121`, so the frontend plugin follows the same port.
- `laravel migrate:status` still reported all three migrations as run.

## 2026-12-02 — Configurable forwarded database port

**Context**

Publishing PostgreSQL on host port `5432` can fail when another project already uses that port. The user asked for the `FORWARD_*` environment variable pattern used in another project (for example `FORWARD_DB_PORT=12222`), where the host-side port is configurable and Docker Compose uses it. Only the database is containerized in this project, so only one forwarded port is needed.

**Decision**

- Add a single `FORWARD_DB_PORT` variable with default `5432`.
- Use it on the host side of the Compose port mapping: `127.0.0.1:${FORWARD_DB_PORT:-5432}:5432`.
- Derive `DATABASE_URL` from the same variable: `postgres://postgres@127.0.0.1:${FORWARD_DB_PORT}/laravel`. laravel-rust reads `.env` through `dotenvy`, which expands `${VAR}`, so the application and Compose always follow the same value.
- Keep shell environment precedence consistent: both Compose and `dotenvy` prefer an exported `FORWARD_DB_PORT` over the value in `.env`.
- Do not add forwarded ports for the application, Vite, or other services; they run on the host and need no mapping.

**Changes**

- `.env` — added `FORWARD_DB_PORT=5432` and switched `DATABASE_URL` to use `${FORWARD_DB_PORT}`.
- `.env.example` — the same variables for new checkouts.
- `compose.yaml` — the host port now comes from `${FORWARD_DB_PORT:-5432}`.
- `AGENTS.md` — documented the `FORWARD_*` rule and that `FORWARD_DB_PORT` is the only forwarded port today.
- Added this entry.

**Verification**

- Baseline: `docker compose up -d --wait` published `127.0.0.1:5432->5432` and `laravel migrate:status` reported all three migrations as run.
- Custom port: changing only `FORWARD_DB_PORT=25432` and running `docker compose up -d --wait` recreated the container as `127.0.0.1:25432->5432`; `laravel migrate:status` connected through the new port and reported the same migrations.
- Reverting `FORWARD_DB_PORT=5432` recreated the container back on `127.0.0.1:5432->5432`, and `laravel migrate:status` still succeeded.
- Data persisted across both port changes because the `pgdata` volume is unchanged.

## 2026-12-02 — PostgreSQL in Docker Compose and `make dev`

**Context**

`laravel migrate` failed with:

```
couldn't connect to database `postgres` at `127.0.0.1:5432`; make sure the database server is running:
error communicating with database: Connection refused (os error 61)
```

The machine had only the `libpq` client (`psql`, `pg_ctl`, `initdb`) installed; no PostgreSQL server was listening on port `5432`. The error message names `postgres` because that is the connection name from `DB_CONNECTION=postgres`, not the database name (`laravel`). The initial fix was a manually created `laravel-rust-postgres` container, which worked but was not reproducible for anyone else opening the project.

**Decision**

- Run PostgreSQL in Docker through `compose.yaml` instead of installing a local server.
- Use the latest stable major version, `postgres:19-alpine`, matching the CI service image pattern (`postgres:*-alpine`).
- Keep the application on the host and only containerize the database, so Rust builds, hot reload, and debugging keep working as before.
- Match the existing `DATABASE_URL` (`postgres://postgres@127.0.0.1/laravel`): user `postgres`, database `laravel`, port `5432`, trust authentication, published only on `127.0.0.1`.
- Make `laravel dev` start the database automatically through the npm `predev` lifecycle script, and add a `make dev` target for an explicit one-command workflow.

**Changes**

- Added `compose.yaml` with the `postgres` service, a health check, and a named `pgdata` volume.
- Added `Makefile` with `dev`, `up`, `down`, `restart`, `logs`, `ps`, `psql`, `migrate`, and `fresh` targets.
- Updated `package.json` with `"predev": "docker compose up -d --wait"`, which runs before `npm run dev` and therefore before `laravel dev`.
- Updated `AGENTS.md` with the local environment commands and the project log rule.
- Added this log.
- Replaced the manually created `laravel-rust-postgres` container with the Compose-managed `laravel-rust-postgres-1` container.

**Verification**

- `docker compose up -d --wait` — PostgreSQL 19 started and reported healthy on `127.0.0.1:5432`.
- `make migrate` — `0001_01_01_000000_create_users_table`, `0001_01_01_000001_create_cache_table`, and `0001_01_01_000002_create_jobs_table` ran successfully.
- `docker compose exec postgres psql -U postgres -d laravel -c '\dt'` — `users`, `sessions`, `cache`, `cache_locks`, `jobs`, `failed_jobs`, `job_batches`, `job_batch_jobs`, and `migrations` are present.
- `docker compose config --quiet` — the Compose file is valid.
- `npm run predev` — starts or reuses the healthy PostgreSQL container.
- `make dev` — server answered `200` at `http://127.0.0.1:8000/up` within about 10 seconds; the queue worker and Vite started as well, and all processes stopped cleanly on `SIGTERM`.
- `laravel dev` was probed with a stub `npm` on `PATH` and invokes `npm run dev`, so the `predev` hook starts the database first.

**Notes**

- The previous PostgreSQL 18 data volume `laravel-rust-pgdata` is no longer used, because PostgreSQL 19 cannot start on a PostgreSQL 18 data directory. Migrations were re-run on the new volume. The old volume can be removed with `docker volume rm laravel-rust-pgdata` once its contents are no longer needed.
