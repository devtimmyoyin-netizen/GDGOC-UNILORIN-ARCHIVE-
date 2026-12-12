# Build Archive

GDGoC Project Archive Platform: a public archive for projects built during GDGoC programmes, with contributor submissions and a project showcase. See the [PRD](docs/PRD.md).

## Stack and setup

The MVP frontend uses Next.js 16, React 19, TypeScript, and Tailwind CSS 4. The API uses Express 5, TypeScript, and PostgreSQL. See [Architecture](docs/ARCHITECTURE.md) and the implemented [API contract](API.md).

```sh
git clone https://github.com/Opeoluwa-Muritala/GDGOC-UNILORIN-ARCHIVE-.git
cd GDGOC-UNILORIN-ARCHIVE-
```

For local development, configure the backend's root `.env` from `.env.example`, including `DATABASE_URL`. Set `NEXT_PUBLIC_API_URL=http://localhost:3000` in `frontend/.env.local` for local API requests. In production, configure `DATABASE_URL` and any other required settings in the hosting provider's environment; the backend start command does not load a local `.env` file.

## Run, test, lint, and build

Start the backend and frontend in separate terminals:

```sh
pnpm --dir backend dev
npm --prefix frontend run dev -- --port 3001
```

The backend defaults to port 3000; the frontend uses port 3001 to avoid a port conflict.

For production, build and start the backend with:

```sh
pnpm --dir backend build
pnpm --dir backend start
```

```sh
npm --prefix frontend run lint
npm --prefix frontend run build
pnpm --dir backend typecheck
```

There is no automated test command configured yet.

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
