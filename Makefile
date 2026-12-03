.PHONY: dev up down restart logs ps psql migrate fresh

dev: up

up:
	docker compose up -d --build --wait
	cargo build
	npm run build
	@mkdir -p storage/logs
	@launchctl list com.laravel-rust.dev >/dev/null 2>&1 || launchctl submit -l com.laravel-rust.dev -o "$(CURDIR)/storage/logs/dev.log" -e "$(CURDIR)/storage/logs/dev-error.log" -- /usr/bin/env PATH="$(PATH)" /bin/sh -c 'cd "$$1" && exec npm run dev' sh "$(CURDIR)"

down:
	@if launchctl list com.laravel-rust.dev >/dev/null 2>&1; then launchctl remove com.laravel-rust.dev; fi
	docker compose down

restart: down up

logs:
	docker compose logs -f

ps:
	docker compose ps

psql: up
	docker compose exec postgres psql -U postgres -d laravel

migrate: up
	laravel migrate

fresh: up
	laravel migrate:fresh
