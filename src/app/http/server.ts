import { OpenAPIHono } from "@hono/zod-openapi";
import { HTTPException } from "hono/http-exception";
import type { Logger } from "pino";
import { problem, validationProblemHook } from "./problem.js";
import { healthzRoute } from "./routes/healthz-route.js";
import { readyzRoute } from "./routes/readyz-route.js";
import type { ReadinessCheck } from "./routes/readyz-route.js";

export const apiInfo = {
  title: "insaeng-service-template",
  version: "0.1.0",
} as const;

export interface AppDeps {
  logger: Logger;
  ready: ReadinessCheck;
  routes?: readonly OpenAPIHono[];
}

export function createApp({
  logger,
  ready,
  routes = [],
}: AppDeps): OpenAPIHono {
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

  app.route("/", healthzRoute());
  app.route("/", readyzRoute(ready));
  for (const featureRoutes of routes) {
    app.route("/", featureRoutes);
  }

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
