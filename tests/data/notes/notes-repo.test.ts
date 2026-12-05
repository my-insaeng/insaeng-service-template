import { fileURLToPath } from "node:url";
import { afterAll } from "vitest";
import { createPostgresNotesRepo } from "../../../src/data/notes/repo.js";
import { createPool } from "../../../src/data/sources/db/client.js";
import { migrate } from "../../../src/data/sources/db/migrate.js";
import { describeNotesRepoContract } from "../../domain/notes/notes-repo-contract.js";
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
await migrate({ databaseUrl, dir: migrationsDir, logger: silentLogger });

const pool = createPool(databaseUrl);
afterAll(() => pool.end());

describeNotesRepoContract("Postgres", async () => {
  await pool.query("TRUNCATE notes");
  return createPostgresNotesRepo(pool);
});
