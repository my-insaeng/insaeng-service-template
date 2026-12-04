import pg from "pg";
import type { z } from "zod";

export function createPool(url: string): pg.Pool {
  return new pg.Pool({ connectionString: url });
}

export async function query<Row>(
  pool: pg.Pool,
  text: string,
  values: readonly unknown[],
  rowSchema: z.ZodType<Row>,
): Promise<Row[]> {
  const result = await pool.query(text, [...values]);
  return result.rows.map((row) => rowSchema.parse(row));
}
