# Laravel for Rust Application

This is a full-stack Laravel for Rust application with an Inertia + React + TypeScript + Tailwind frontend.

## Project Layout

- `src/app.rs` — Application configuration (`Application::configure()`), migrations, auth, routing, and middleware.
- `src/routes/` — Route definitions (`web.rs`, `api.rs`, `channels.rs`).
- `src/http/handlers/` — Request handlers organized by resource.
- `src/http/middleware/` — Application middleware (including `HandleInertiaRequests`).
- `src/models/` — Database models and factories.
- `src/config/` — Application configuration structs.
- `src/console/` — Console commands.
- `src/events/` & `src/listeners/` — Application events and listeners.
- `database/migrations/` — SQL migrations.
- `resources/js/pages/` — Inertia React page components.
- `tests/` — Feature and direct component tests (`#[laravel::test]`).
- `compose.yaml` — Local PostgreSQL and Caddy services used for development.
- `docker/caddy/` — Caddy image, entrypoint, and Caddyfile for local HTTPS.
- `docs/local-https.md` — Local HTTPS architecture, ports, and troubleshooting.
- `docs/project-log.md` — Required log of every project change.

## Commands

- Start development in the background (PostgreSQL, server, queue worker, Vite): `make up` (`make dev` is an alias)
- Manage local containers (PostgreSQL and Caddy): `make up` / `make down` / `make restart` / `make logs` / `make ps`
- Open a database shell: `make psql`
- Run migrations: `make migrate` (or `laravel migrate` while the database is running)

- Run tests: `cargo test` (filter by name, e.g. `cargo test posts`)
- Run app commands: `laravel <command>` (e.g. `laravel route:list`, `laravel list`, `laravel migrate`), or `cargo run -- <command>` if the `laravel` CLI is not installed
- Lint Rust: `cargo clippy --all-targets`
- Format Rust: `cargo fmt`
- Typecheck frontend: `npm run types:check`
- Lint/format frontend: `npm run check` / `npm run check:fix`
- Build frontend assets: `npm run build` (or `npm run build:ssr` for SSR)

## Local Environment

- PostgreSQL runs in Docker through `compose.yaml`; do not install or depend on a local PostgreSQL server.
- The application runs on the host, not in a container, so Rust builds, hot reload, and debugging keep working.
- The compose file uses `postgres:19-alpine` (latest stable major) and trust authentication published only on `127.0.0.1`.
- Every host port comes from a `FORWARD_*` variable in `.env`; never hardcode a port in `compose.yaml`, `vite.config.ts`, or application config. The defaults live in the `12xxx` range.
- `FORWARD_DB_PORT` (`12220`) drives both the Compose port mapping and `DATABASE_URL`, so changing that one value moves the database without editing anything else.
- `FORWARD_HTTPS_PORT` (`12120`) is the public HTTPS entry point served by Caddy. `APP_URL` uses it, and Caddy proxies to the Rust server.
- `FORWARD_APP_PORT` (`12121`) drives `SERVER_PORT` and remains the direct HTTP fallback. Changing it moves both the listener and the upstream Caddy target. The application runs on the host, so this port is not published through Compose.
- `FORWARD_VITE_PORT` (`12123`) is read by `vite.config.ts` and passed to the Vite dev server, which serves HTTPS with the certificates from `FORWARD_CERT_DIR` when `FORWARD_VITE_HTTPS=true`.
- `FORWARD_MKCERT_CAROOT` is the host mkcert CA directory mounted into the Caddy container. The container's entrypoint generates `storage/certs/localhost.pem` and `localhost-key.pem` on first start, so `make up` alone provisions HTTPS. `mkcert -install` on the host is the only one-time prerequisite.
- `storage/certs` is ignored by Git and excluded from the Vite watcher.
- `FORWARD_REVERB_PORT` (`12124`) drives `REVERB_PORT`, and `FORWARD_REVERB_SERVER_PORT` (`12124`) drives `REVERB_SERVER_PORT`, the address Reverb binds to.
- `make up` builds and starts PostgreSQL, Caddy, the Rust server, the queue worker, and Vite. Host processes run under macOS `launchctl`; `make down` stops them and the containers. Their output is written to `storage/logs/dev.log` and `storage/logs/dev-error.log`.
- When upgrading the PostgreSQL major version, change the image tag and run migrations on a fresh volume, because an existing data directory cannot be opened by a newer major version.

## Conventions

- Check the installed framework docs first. Never guess Laravel for Rust APIs from Laravel PHP or other Rust frameworks—use the `writing-laravel-rust-apps` skill to locate and read the exact Markdown docs for the installed `laravel-rust` version.
- Check sibling files before adding new code and match the application's existing patterns. Be disciplined about creating new folders—organize cleanly by domain, keep a model's factory and policy in the same file as the model, and group small sets of events or listeners together rather than splitting every type into its own file.
- Keep handlers lean and resource-oriented, using standard CRUD actions (`index`, `show`, `create`, `store`, `edit`, `update`, `destroy`). When an operation doesn't fit those verbs, create a focused sub-resource handler module rather than adding custom verb functions to an existing resource.
- Write expressive, direct, idiomatic Rust. Favor clear domain names, short cohesive functions, and shallow structure over layers of indirection (no speculative repositories or abstract wrappers). Use comments sparingly—only for a non-obvious *why*, never to narrate what the code does.
- Keep tests straightforward and focused on app behavior. Write HTTP feature tests (`app.get`, `app.post`, etc.) with subsystem fakes (`queue::fake`, `mail::fake`, etc.), and test jobs, listeners, and scheduled logic directly in their own test files. Verify changes with real tests rather than throwaway scripts, and do not test framework behavior itself.

## Project Log

Every change in this project must be recorded in `docs/project-log.md` in the same task that makes it. This applies to code, configuration, infrastructure, tests, and agent instructions.

- Add a new entry at the top of the log, following the format described in the file. Never rewrite or delete earlier entries.
- Each entry records the context or problem, the decision and its reasoning, the files touched, and how the change was verified.
- Keep the log in English.
- `CLAUDE.md` imports this file with `@AGENTS.md`, so Claude Code and Codex-compatible agents read the same rules.

## Skills

Load the relevant skill under `.agents/skills/` when working on these areas:

- `writing-laravel-rust-apps` — Locating version-matched framework docs, application structure, resource handlers, action functions, and Rust style.
- `database-and-models` — Models, typed queries, relationships, forward-only migrations, schema builder, and factories.
- `validation-and-input` — Typed request bodies (`Valid<T>`), query structs (`Query<T>`), authorization hooks, and custom rules.
- `auth-and-authorization` — Session/request authentication, auth pages, `#[policy]` structs, and permission checks.
- `queues-and-workflows` — Queued jobs, durable workflows, events, listeners, and scheduled tasks.
- `testing-laravel-rust-apps` — Writing feature tests, database/factory/seeder setup, faking subsystems, and testing jobs and scheduled code directly.
- `inertia-frontend` — Building Inertia v3 + React + TypeScript pages, forms, shared props, and Vite Plus assets.
