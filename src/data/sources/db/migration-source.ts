import { runner } from "node-pg-migrate";

interface LogMethod {
  (obj: object, msg?: string): void;
  (msg: string): void;
}

export interface MigrationLogger {
  info: LogMethod;
  warn: LogMethod;
  error: LogMethod;
}

export interface MigrationSourceOptions {
  databaseUrl: string;
  dir: string;
  logger: MigrationLogger;
}

export async function runMigrationSource({
  databaseUrl,
  dir,
  logger,
}: MigrationSourceOptions): Promise<string[]> {
  const applied = await runner({
    databaseUrl,
    dir,
    logger,
    migrationsTable: "pgmigrations",
    direction: "up",
    advisoryLockMode: "wait",
    checkOrder: true,
  });
  const names = applied.map(({ name }) => name);
  logger.info({ migrations: names }, "migrations applied");
  return names;
}
