import { z } from "@hono/zod-openapi";
import { createMiddleware } from "hono/factory";
import { problem, problemResponse } from "./problem.js";

export const callerHeader = "x-user-id";

export const CallerHeadersSchema = z.object({
  [callerHeader]: z
    .string()
    .min(1)
    .openapi({
      param: { name: callerHeader, in: "header" },
      description: "Placeholder caller identity until authentication exists",
      example: "alice",
    }),
});

export const unauthorizedResponse = problemResponse(
  `Missing ${callerHeader} header`,
);

export const requireCaller = createMiddleware(async (c, next) => {
  if ((c.req.header(callerHeader) ?? "").trim() === "") {
    return problem(c, {
      status: 401,
      detail: `The ${callerHeader} header is required`,
    });
  }
  await next();
  return undefined;
});
