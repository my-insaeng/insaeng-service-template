# CLAUDE.md

An insaeng TypeScript service, built from insaeng-service-template. It follows the canonical [insaeng service architecture](https://github.com/my-insaeng/insaeng-service-config/blob/main/ARCHITECTURE.md).

## Code rules

- Write no comments in code. Name things so the code explains itself.
- Pin every dependency to an exact version. `.npmrc` sets `save-exact=true`, so `pnpm add` does this.

## Naming

The canonical [ARCHITECTURE.md](https://github.com/my-insaeng/insaeng-service-config/blob/main/ARCHITECTURE.md) owns these conventions; if it differs, it wins.

- Data sources, repos, use cases and routes live in `*-source.ts`, `*-repo.ts`, `*-use-case.ts` and `*-route.ts` files, and their exported values end with `Source`, `Repo`, `UseCase` or `Route`, optionally with a `create` prefix: `createDbSource`, `createNotesRepo`, `createNoteUseCase`, `notesRoute`.
- Every file under `src/app/` is named for its kind the same way: `app-config.ts` (`loadAppConfig`), `http-server.ts` (`createHttpServer`), `http-runner.ts`, `*-schema.ts`, `*-middleware.ts` and `*-error-handler.ts`.
- Types, interfaces and classes need no suffix. A file exports only its kind, and helpers that fit no kind stay unexported in the file that uses them.
- Entities live in `*-entity.ts` files, and their exports keep plain names: `Note`, `NotFound`.
- One route file per feature: `src/app/http/<feature>/<feature>-route.ts`, with `<feature>-schema.ts` and `<feature>-error-handler.ts` beside it.
- Tests mirror the file they test: `tests/<path>.test.ts` tests `src/<path>.ts`, and `tests/scripts/<path>.test.ts` tests `scripts/<path>.ts`. Shared helpers go in `tests/support/` and fixtures in `tests/fixtures/`.
