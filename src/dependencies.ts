import { randomUUID } from "node:crypto";
import type { OpenAPIHono } from "@hono/zod-openapi";
import pino from "pino";
import type { Logger } from "pino";
import type pg from "pg";
import type { Config } from "./app/config.js";
import { notesRoutes } from "./app/http/notes/routes.js";
import { createApp } from "./app/http/server.js";
import { createPostgresNotesRepo } from "./data/notes/repo.js";
import { createPool } from "./data/sources/db/client.js";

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
  const pool = createPool(databaseUrl);
  pool.on("error", (error) => {
    logger.warn({ err: error }, "idle database client failed");
  });
  return pool;
}

export function createDependencies(config: Config): Dependencies {
  // External
  const clock = { now: () => new Date() };
  const ids = { next: () => randomUUID() };
  const logger = pino({ level: config.logLevel });

  // Data
  const pool = createDatabasePool(config.databaseUrl, logger);

  // Domain

  // App
  const app = createApp({
    logger,
    ready: () => isDatabaseReachable(pool),
    routes: [notesRoutes({ repo: createPostgresNotesRepo(pool), clock, ids })],
  });

  return { logger, app, close: () => pool.end() };
}
