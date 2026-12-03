# Build Archive

GDGoC Project Archive Platform: a public archive for projects built during GDGoC programmes, with contributor submissions and a project showcase. See the [PRD](docs/PRD.md).

## Stack and setup

The application stack has not been selected. This repository currently contains planning and setup files only; there are no runtime dependencies or app commands yet.

```sh
git clone https://github.com/Opeoluwa-Muritala/GDGOC-UNILORIN-ARCHIVE-.git
cd GDGOC-UNILORIN-ARCHIVE-
```

Choose and document the stack in [Architecture](docs/ARCHITECTURE.md) before adding application code. There are currently no application environment variables; see `.env.example`.

## Run, test, lint, and build

Not configured until the application stack is selected. Do not infer commands or environment variables. Update this section and `AGENTS.md` with the chosen commands.

## Branch and deploy flow

Work from `dev` using `feat/<issue#>-short-name`, `fix/...`, or `docs/...` branches. Open all change PRs to `dev`; only a `dev` → `main` PR releases to production. Never push directly to `main` or `dev`. Staging is intended to deploy from `dev`, but its target is not selected yet; see the [staging workflow](.github/workflows/staging.yml) and its TODO.

> TODO: choose a staging host and configure its deployment credentials before replacing the placeholder workflow with a real deployment.

Ruleset payloads for `main` and `dev` are in `.github/rulesets/`; storing them does not activate repository protection. Add lint, build, and test status checks when stack-specific CI is available.

## Project docs

- [Product requirements](docs/PRD.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API contract](docs/API.md)
- [Contribution guide](CONTRIBUTING.md)
- [AI agent instructions](AGENTS.md)
