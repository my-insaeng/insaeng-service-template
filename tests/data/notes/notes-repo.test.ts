import { fileURLToPath } from "node:url";
import { afterAll } from "vitest";
import { createNotesRepo } from "../../../src/data/notes/notes-repo.js";
import { createDbSource } from "../../../src/data/sources/db/db-source.js";
import { runMigrationSource } from "../../../src/data/sources/db/migration-source.js";
import { describeNotesRepoContract } from "../../support/notes/notes-repo-contract.js";
import { freshDatabase } from "../../support/fresh-database.js";

const migrationsDir = fileURLToPath(
  new URL("../../../migrations", import.meta.url),
);

const silentLogger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

const databaseUrl = await freshDatabase();
await runMigrationSource({
  databaseUrl,
  dir: migrationsDir,
  logger: silentLogger,
});

const pool = createDbSource(databaseUrl);
afterAll(() => pool.end());

describeNotesRepoContract("Postgres", async () => {
  await pool.query("TRUNCATE notes");
  return createNotesRepo(pool);
});
