import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import {
  createDbSource,
  queryDbSource,
} from "../../../../src/data/sources/db/db-source.js";
import { freshDatabase } from "../../../support/fresh-database.js";

const pool = createDbSource(await freshDatabase());
afterAll(() => pool.end());

const widgetRow = z.object({ id: z.number().int(), name: z.string() });

describe("queryDbSource", () => {
  it("returns rows parsed by the row schema", async () => {
    const rows = await queryDbSource(
      pool,
      "SELECT $1::integer AS id, $2::text AS name",
      [7, "sprocket"],
      widgetRow,
    );

    expect(rows).toEqual([{ id: 7, name: "sprocket" }]);
  });

  it("throws when a row fails the row schema", async () => {
    await expect(
      queryDbSource(
        pool,
        "SELECT $1::text AS id, $2::text AS name",
        ["seven", "sprocket"],
        widgetRow,
      ),
    ).rejects.toThrow(z.ZodError);
  });
});
