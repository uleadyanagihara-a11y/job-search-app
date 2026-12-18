# Project Development Rules

## Project environment

- This project uses Laravel Sail.
- Run PHP, Artisan, Composer, and other PHP-related commands through Laravel Sail unless there is a specific reason not to.
- Inspect relevant existing code before making changes.
- After changes, run appropriate tests when possible.
- Do not read `.env` unless necessary.

## Project conventions

- Job Search App is a Laravel 13 API with Sanctum cookie authentication and a Vue 3 / TypeScript SPA in `frontend/`. Laravel serves the API and the email verification callback.
- Before editing `app/`, `routes/`, `bootstrap/`, `config/`, `database/`, `lang/`, or `tests/`, read [the Laravel rules](.claude/rules/laravel.md). Before editing `frontend/`, read [the SPA rules](.claude/rules/frontend.md). The Markdown bodies apply regardless of which assistant is running.
- Write or update [the API contract](docs/domain-api-contract.md) before implementing changes to business endpoints, statuses, or codes. Enforce authorization in API Policies and register new API routes in `ApiEndpointContractTest`.
- Use [the domain design](docs/domain-design.md) for milestone scope and [the API conventions](docs/inertia-removal-migration.md) for shared response, auth, test, and router behavior.
- User-facing text is Japanese only. Follow [the CI rules](docs/development.md#6-ci) for untrusted PRs, including read-only permissions, no secrets, and a timeout.
- Run npm in Compose's `frontend` service only, for example `docker compose run --rm --no-deps frontend npm run test:run`. Test API changes with `./vendor/bin/sail test` and format PHP with `./vendor/bin/sail pint`. See [development commands](CLAUDE.md#コマンド) and [environment troubleshooting](docs/development.md).

## Review before proposing a commit

- For API contract changes or implementations of a contracted endpoint, run the relevant tests first. Then ask `php-reviewer` to review Laravel changes and `frontend-reviewer` to review SPA changes. Use both in parallel when both areas change.
- At the start of a session, run `git branch -r --contains HEAD` (after `git fetch` if network access is available; otherwise say the remote refs may be stale). If the current branch is already merged into `origin/main` and has uncommitted changes, tell the user before continuing.
- Codex's project permission profiles disable network access and cannot reach the Docker socket; approving an escalated command does not lift this. If a GitHub, website, or Docker command fails for this reason, do not retry it. Report what remains unverified so it can be handed to Claude Code. See [Codex permissions](docs/development.md#10-codex-のレビューと権限).
- In Codex, run reviewers in a separate read-only session or with a read-only permission profile selected for the whole review session. Subagents inherit the parent session's permissions. Do not delegate from a write-enabled session when read-only enforcement is required.
- Review the exact diff to be committed. Before proposing the commit, verify it still matches the reviewed diff, address findings and re-review affected changes, or explain to the user why a finding was left open. If an independent review cannot run, disclose it and request the user's decision before proposing the commit.

## Normal development

- Normal code inspection and code edits may be performed automatically.
- Safe local tests and static analysis may be run automatically.
- Read-only Git commands such as `git status` and `git diff` may be run automatically.
- Do not ask for confirmation for ordinary code reading, editing, or safe local tests.

## Network and dependencies

- Do not enable or broaden network access without explicit user approval.
- Never add, remove, or update Composer or npm packages without explicit user approval.

## Git

- Before `git commit`, run `git status` and review the relevant diff.
- Summarize the changes and show the proposed commit message.
- Wait for explicit user approval before committing.
- Never run `git push`. Show the exact push command to the user instead.

## Destructive operations

- Never delete files or directories without explicit user approval.
- Treat `git reset`, `git clean`, `git restore`, force operations, database deletion, and Docker volume deletion as sensitive operations requiring approval.

## Production

- Never modify, deploy to, migrate, restart, or connect to production without explicit user approval.
