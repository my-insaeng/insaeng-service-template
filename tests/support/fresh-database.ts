import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, inject } from "vitest";

async function withAdmin(
  adminUrl: string,
  run: (client: pg.Client) => Promise<unknown>,
) {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    await run(client);
  } finally {
    await client.end();
  }
}

/**
 * Creates an empty database on the shared Postgres container, drops it after
 * the current test file, and returns its connection URL. Call it at the top
 * level of a test file so the `afterAll` registers during collection.
 */
export async function freshDatabase(): Promise<string> {
  const adminUrl = inject("postgresAdminUrl");
  const name = `test_${randomUUID().replaceAll("-", "")}`;

  await withAdmin(adminUrl, (client) =>
    client.query(`CREATE DATABASE "${name}"`),
  );
  afterAll(() =>
    withAdmin(adminUrl, (client) =>
      client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`),
    ),
  );

  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  return url.toString();
}
