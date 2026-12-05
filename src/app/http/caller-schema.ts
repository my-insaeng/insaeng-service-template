import { z } from "@hono/zod-openapi";
import { problemResponseSchema } from "./problem-schema.js";

const callerHeader = "x-user-id";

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

export const unauthorizedResponseSchema = problemResponseSchema(
  `Missing ${callerHeader} header`,
);
