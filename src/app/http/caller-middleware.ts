import type { z } from "@hono/zod-openapi";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { CallerHeadersSchema } from "./caller-schema.js";

const callerHeader = "x-user-id" satisfies keyof z.infer<
  typeof CallerHeadersSchema
>;

export const callerMiddleware = createMiddleware(async (c, next) => {
  if ((c.req.header(callerHeader) ?? "").trim() === "") {
    throw new HTTPException(401, {
      message: `The ${callerHeader} header is required`,
    });
  }
  await next();
});
