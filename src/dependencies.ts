import { randomUUID } from "node:crypto";
import type { OpenAPIHono } from "@hono/zod-openapi";
import pino from "pino";
import type { Logger } from "pino";
import type pg from "pg";
import type { AppConfig } from "./app/app-config.js";
import { notesRoute } from "./app/http/notes/notes-route.js";
import { createHttpServer } from "./app/http/http-server.js";
import { createNotesRepo } from "./data/notes/notes-repo.js";
import { createDbSource } from "./data/sources/db/db-source.js";
import { createNoteUseCase } from "./domain/notes/use-cases/create-note-use-case.js";
import { getNoteUseCase } from "./domain/notes/use-cases/get-note-use-case.js";
import { listNotesUseCase } from "./domain/notes/use-cases/list-notes-use-case.js";
import { removeNoteUseCase } from "./domain/notes/use-cases/remove-note-use-case.js";

export interface Dependencies {
  logger: Logger;
  app: OpenAPIHono;
  close: () => Promise<void>;
}

async function isDatabaseReachable(pool: pg.Pool): Promise<boolean> {
  try {
    await pool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}

function createDatabasePool(databaseUrl: string, logger: Logger): pg.Pool {
  const pool = createDbSource(databaseUrl);
  pool.on("error", (error) => {
    logger.warn({ err: error }, "idle database client failed");
  });
  return pool;
}

export function createDependencies(config: AppConfig): Dependencies {
  // External
  const clock = { now: () => new Date() };
  const ids = { next: () => randomUUID() };
  const logger = pino({ level: config.logLevel });

  // Data
  const pool = createDatabasePool(config.databaseUrl, logger);
  const notesRepo = createNotesRepo(pool);

  // Domain
  const create = createNoteUseCase.bind(null, { repo: notesRepo, clock, ids });
  const list = listNotesUseCase.bind(null, { repo: notesRepo });
  const get = getNoteUseCase.bind(null, { repo: notesRepo });
  const remove = removeNoteUseCase.bind(null, { repo: notesRepo });

  // App
  const app = createHttpServer({
    logger,
    ready: () => isDatabaseReachable(pool),
    routes: [notesRoute({ notes: { create, list, get, remove } })],
  });

  return { logger, app, close: () => pool.end() };
}
