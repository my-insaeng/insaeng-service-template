import { fileURLToPath } from "node:url";
import pg from "pg";
import { describe, expect, it, vi } from "vitest";
import { runMigrationSource } from "../../../../src/data/sources/db/migration-source.js";
import { freshDatabase } from "../../../support/fresh-database.js";

const fixtures = (name: string) =>
  fileURLToPath(
    new URL(`../../../fixtures/migrations/${name}`, import.meta.url),
  );

const ordered = fixtures("ordered");
const newerOnly = fixtures("newer-only");

const silentLogger = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });

async function appliedNames(databaseUrl: string): Promise<string[]> {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const result = await client.query<{ name: string }>(
      "SELECT name FROM pgmigrations ORDER BY id",
    );
    return result.rows.map(({ name }) => name);
  } finally {
    await client.end();
  }
}

const concurrentDatabase = await freshDatabase();
const outOfOrderDatabase = await freshDatabase();
const rerunDatabase = await freshDatabase();

describe("runMigrationSource", () => {
  it("applies each migration exactly once across concurrent calls", async () => {
    const options = {
      databaseUrl: concurrentDatabase,
      dir: ordered,
      logger: silentLogger(),
    };

    const results = await Promise.all([
      runMigrationSource(options),
      runMigrationSource(options),
    ]);

    expect(results.flat().toSorted()).toEqual([
      "1_create_widgets",
      "2_create_gadgets",
    ]);
    expect(await appliedNames(concurrentDatabase)).toEqual([
      "1_create_widgets",
      "2_create_gadgets",
    ]);
  });

  it("rejects an older migration added after a newer one was applied", async () => {
    const logger = silentLogger();
    await runMigrationSource({
      databaseUrl: outOfOrderDatabase,
      dir: newerOnly,
      logger,
    });

    await expect(
      runMigrationSource({
        databaseUrl: outOfOrderDatabase,
        dir: ordered,
        logger,
      }),
    ).rejects.toThrow(
      "Not run migration 1_create_widgets is preceding already run migration 2_create_gadgets",
    );
    expect(await appliedNames(outOfOrderDatabase)).toEqual([
      "2_create_gadgets",
    ]);
  });

  it("applies nothing when rerun", async () => {
    const options = {
      databaseUrl: rerunDatabase,
      dir: ordered,
      logger: silentLogger(),
    };
    await runMigrationSource(options);

    expect(await runMigrationSource(options)).toEqual([]);
    expect(await appliedNames(rerunDatabase)).toEqual([
      "1_create_widgets",
      "2_create_gadgets",
    ]);
  });
});
