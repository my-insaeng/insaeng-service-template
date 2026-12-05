import { STATUS_CODES } from "node:http";
import type { Hook } from "@hono/zod-openapi";
import type { Context, Env } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { Problem } from "./problem-schema.js";

const problemContentType = "application/problem+json";

type ProblemErrors = Problem["errors"];

interface ProblemInput {
  status: ContentfulStatusCode;
  detail: string;
  errors?: ProblemErrors;
}

export class ProblemException extends HTTPException {
  constructor(
    status: ContentfulStatusCode,
    detail: string,
    readonly errors?: ProblemErrors,
  ) {
    super(status, { message: detail });
  }
}

function problem(c: Context, input: ProblemInput): Response {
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

export function problemErrorHandler(error: Error, c: Context): Response {
  if (error instanceof HTTPException && error.status < 500) {
    return problem(c, {
      status: error.status,
      detail: error.message,
      ...(error instanceof ProblemException && { errors: error.errors }),
    });
  }
  return problem(c, {
    status: 500,
    detail: "An unexpected error occurred.",
  });
}

export const validationErrorHandler: Hook<unknown, Env, string, unknown> = (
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
