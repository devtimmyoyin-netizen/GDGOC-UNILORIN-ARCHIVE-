# Build Archive contributor instructions

This file is the single source of truth for AI coding agents. Follow it together with the requirements in [docs/PRD.md](docs/PRD.md).

## Project summary

Build Archive is a public archive of projects built during GDGoC programmes. Visitors browse by programme and tenure; contributors sign in to submit projects. The selected application stack is not yet known or configured.

## Architecture and folder map

The intended application architecture is not selected. Record the decision and component boundaries in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before adding runtime code.

- `docs/PRD.md` — product requirements and delivery phases
- `docs/ARCHITECTURE.md` — architecture and stack decision
- `docs/API.md` — backend/frontend API handoff contract
- `.github/` — contribution templates, ownership, and workflow placeholders
- `.github/rulesets/` — branch-protection ruleset payloads

## Commands

No install, dev, test, lint, or build commands exist yet because no stack or dependency manifest is present. After choosing a stack, update this section and `README.md` with the exact commands.

## Coding conventions

- Keep changes focused on one linked issue and meet its acceptance criteria.
- Follow the established language/framework conventions once the stack is selected.
- Validate user input and return clear errors; preserve existing project versions.
- Update the API contract and docs when behavior or interfaces change.
- Never add credentials, secret values, generated build output, or local uploads.

## Branch and PR rules

- Branch from `dev` with `feat/<issue#>-short-name`, `fix/...`, or `docs/...`.
- Use Conventional Commits.
- Never force push.
- Never commit directly to `main` or `dev`.
- Always open a PR to `dev`; only a `dev` → `main` PR releases to production.
- Always link the issue with `Closes #<number>` and keep each change scoped to one issue.
- Run lint and tests before finishing when they are configured; report unavailable checks explicitly.
- Obtain review approval and resolve all conversations before merging.
- Require one approval, dismiss stale approvals, resolve conversations, and preserve linear history as configured by the branch rulesets.

## Hard rules

- Never force push.
- Never commit directly to `main` or `dev`.
- Never commit secrets.
- Always open a PR to `dev` for work.
- Always link the issue.
- Keep changes scoped to one issue.
- Run lint and tests before finishing when configured.

## Out of scope

Do not implement comments, likes or public voting, notifications, analytics, or messaging. These are explicitly out of scope in the PRD.
