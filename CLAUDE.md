# CLAUDE.md

An insaeng TypeScript service on Node 24, built from insaeng-service-template. The layers are summarised in [ARCHITECTURE.md](ARCHITECTURE.md), which links to the canonical architecture.

## Code rules

- Write no comments in code. Name things so the code explains itself.
- Pin every dependency to an exact version. `.npmrc` sets `save-exact=true`, so `pnpm add` does this.
- Keep to the layers:
  - `src/domain/<feature>/` holds only `entity.ts`, `repo.ts` and `use-case.ts`, and imports only other domain code. It must not use frameworks, database drivers, Node I/O modules such as `node:fs`, `node:http` or `node:net`, or the `fetch`, `WebSocket` and `EventSource` globals.
  - `src/data/` imports `data/` and `domain/`, never `app/`. Data sources live in `src/data/sources/<system>/`; repo adapters in `src/data/<feature>/repo.ts`.
  - `src/app/` imports `app/` and `domain/`, never `data/`.
  - `src/main.ts` is the composition root and the only file that imports every layer.
- `@insaeng/eslint-config` enforces the layer rules in `pnpm lint`. Fix a boundary error by moving the code, not by disabling the rule.

## Tests

Tests live in `tests/` and run on Vitest with `pnpm test`. Domain tests use in-memory fakes of the repo ports. Database tests start Postgres with Testcontainers, so Docker must be running.

## Before pushing

```sh
pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

`pnpm lint` runs ESLint and `prettier --check .`; `pnpm format` fixes formatting.
