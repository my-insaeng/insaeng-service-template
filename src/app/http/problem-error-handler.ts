import { STATUS_CODES } from "node:http";
import { z } from "@hono/zod-openapi";
import type { Hook } from "@hono/zod-openapi";
import type { Context, Env } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export const problemContentType = "application/problem+json";

export const ProblemSchema = z
  .object({
    type: z.string(),
    title: z.string(),
    status: z.number().int(),
    detail: z.string(),
    instance: z.string(),
    errors: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional(),
  })
  .openapi("Problem");

export type Problem = z.infer<typeof ProblemSchema>;

export function problemResponse(description: string) {
  return {
    description,
    content: { [problemContentType]: { schema: ProblemSchema } },
  };
}

export interface ProblemInput {
  status: ContentfulStatusCode;
  detail: string;
  errors?: Problem["errors"];
}

export function problem(c: Context, input: ProblemInput): Response {
  const body: Problem = {
    type: "about:blank",
    title: STATUS_CODES[input.status] ?? "Error",
    status: input.status,
    detail: input.detail,
    instance: c.req.path,
    ...(input.errors === undefined ? {} : { errors: input.errors }),
  };
  return c.body(JSON.stringify(body), input.status, {
    "Content-Type": problemContentType,
  });
}

export const validationProblemHook: Hook<unknown, Env, string, unknown> = (
  result,
  c,
) => {
  if (result.success) {
    return undefined;
  }
  return problem(c, {
    status: 400,
    detail: `Invalid request ${result.target}`,
    errors: result.error.issues.map((issue) => ({
      path: issue.path.map(String).join("."),
      message: issue.message,
    })),
  });
};
