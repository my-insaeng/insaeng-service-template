import { randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import pino from "pino";
import type { Logger } from "pino";
import type pg from "pg";
import { loadConfig } from "./app/config.js";
import { notesRoutes } from "./app/http/notes/routes.js";
import { serve } from "./app/http/serve.js";
import { createApp } from "./app/http/server.js";
import { createPostgresNotesRepo } from "./data/notes/repo.js";
import { createPool } from "./data/sources/db/client.js";
import { migrate } from "./data/sources/db/migrate.js";

const migrationsDir = fileURLToPath(new URL("../migrations", import.meta.url));

const systemClock = { now: () => new Date() };
const randomIds = { next: () => randomUUID() };

export interface Service {
  port: number;
  stop: () => Promise<void>;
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

export async function main(
  env: NodeJS.ProcessEnv = process.env,
): Promise<Service> {
  const config = loadConfig(env);
  const logger = pino({ level: config.logLevel });
  const pool = createDatabasePool(config.databaseUrl, logger);

  try {
    await migrate({
      databaseUrl: config.databaseUrl,
      dir: migrationsDir,
      logger,
    });
    const app = createApp({
      logger,
      ready: () => isDatabaseReachable(pool),
      routes: [
        notesRoutes({
          repo: createPostgresNotesRepo(pool),
          clock: systemClock,
          ids: randomIds,
        }),
      ],
    });
    const server = await serve(app, config.port);
    logger.info({ port: server.port }, "listening");

    return {
      port: server.port,
      stop: async () => {
        await server.stop();
        await pool.end();
        logger.info("stopped");
      },
    };
  } catch (error) {
    await pool.end();
    throw error;
  }
}

function isEntryPoint(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  return import.meta.url === pathToFileURL(realpathSync(entry)).href;
}

function stopOnSignals(service: Service, logger: Logger): void {
  const shutdown = (signal: NodeJS.Signals) => {
    logger.info({ signal }, "shutting down");
    service.stop().then(
      () => process.exit(0),
      (error: unknown) => {
        logger.fatal({ err: error }, "shutdown failed");
        process.exit(1);
      },
    );
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

if (isEntryPoint()) {
  const processLogger = pino();
  main().then(
    (service) => {
      stopOnSignals(service, processLogger);
    },
    (error: unknown) => {
      processLogger.fatal({ err: error }, "startup failed");
      process.exit(1);
    },
  );
}
