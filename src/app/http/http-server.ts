import { OpenAPIHono } from "@hono/zod-openapi";
import { HTTPException } from "hono/http-exception";
import type { Logger } from "pino";
import { healthRoute, type ReadinessCheck } from "./health/health-route.js";
import {
  problemErrorHandler,
  validationErrorHandler,
} from "./problem-error-handler.js";

const apiInfo = {
  title: "insaeng-service-template",
  version: "0.1.0",
} as const;

export interface HttpServerDeps {
  logger: Logger;
  ready: ReadinessCheck;
  routes?: readonly OpenAPIHono[];
}

export function createHttpServer({
  logger,
  ready,
  routes = [],
}: HttpServerDeps): OpenAPIHono {
  const app = new OpenAPIHono({ defaultHook: validationErrorHandler });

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

  app.route("/", healthRoute(ready));
  for (const featureRoutes of routes) {
    app.route("/", featureRoutes);
  }

  app.doc31("/openapi.json", {
    openapi: "3.1.0",
    info: apiInfo,
  });

  app.notFound((c) =>
    problemErrorHandler(
      new HTTPException(404, {
        message: `No route for ${c.req.method} ${c.req.path}`,
      }),
      c,
    ),
  );

  app.onError((error, c) => {
    const response = problemErrorHandler(error, c);
    if (response.status >= 500) {
      logger.error(
        { err: error, method: c.req.method, path: c.req.path },
        "unhandled error",
      );
    }
    return response;
  });

  return app;
}
