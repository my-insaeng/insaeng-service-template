import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { HTTPException } from "hono/http-exception";
import type { Logger } from "pino";
import {
  problem,
  problemContentType,
  ProblemSchema,
  validationProblemHook,
} from "./problem.js";

export const apiInfo = {
  title: "insaeng-service-template",
  version: "0.1.0",
} as const;

export interface AppDeps {
  logger: Logger;
  ready: () => boolean | Promise<boolean>;
}

const StatusSchema = z
  .object({ status: z.enum(["ok", "ready", "not_ready"]) })
  .openapi("Status");

const problemResponse = (description: string) => ({
  description,
  content: { [problemContentType]: { schema: ProblemSchema } },
});

const healthzRoute = createRoute({
  method: "get",
  path: "/healthz",
  tags: ["health"],
  summary: "Liveness probe",
  responses: {
    200: {
      description: "The process is up",
      content: { "application/json": { schema: StatusSchema } },
    },
    500: problemResponse("Unexpected error"),
  },
});

const readyzRoute = createRoute({
  method: "get",
  path: "/readyz",
  tags: ["health"],
  summary: "Readiness probe",
  responses: {
    200: {
      description: "Dependencies are ready",
      content: { "application/json": { schema: StatusSchema } },
    },
    503: {
      description: "Dependencies are not ready",
      content: { "application/json": { schema: StatusSchema } },
    },
    500: problemResponse("Unexpected error"),
  },
});

export function createApp({ logger, ready }: AppDeps): OpenAPIHono {
  const app = new OpenAPIHono({ defaultHook: validationProblemHook });

  app.use(async (c, next) => {
    const startedAt = performance.now();
    await next();
    logger.info(
      {
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
      },
      "request",
    );
  });

  app.openapi(healthzRoute, (c) => c.json({ status: "ok" as const }, 200));

  app.openapi(readyzRoute, async (c) =>
    (await ready())
      ? c.json({ status: "ready" as const }, 200)
      : c.json({ status: "not_ready" as const }, 503),
  );

  app.doc31("/openapi.json", {
    openapi: "3.1.0",
    info: apiInfo,
  });

  app.notFound((c) =>
    problem(c, {
      status: 404,
      detail: `No route for ${c.req.method} ${c.req.path}`,
    }),
  );

  app.onError((error, c) => {
    if (error instanceof HTTPException && error.status < 500) {
      return problem(c, { status: error.status, detail: error.message });
    }
    logger.error(
      { err: error, method: c.req.method, path: c.req.path },
      "unhandled error",
    );
    return problem(c, {
      status: 500,
      detail: "An unexpected error occurred.",
    });
  });

  return app;
}
