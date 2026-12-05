import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { validationErrorHandler } from "../problem-error-handler.js";
import { problemResponseSchema } from "../problem-schema.js";

export type ReadinessCheck = () => boolean | Promise<boolean>;

const HealthStatusSchema = z
  .object({ status: z.literal("ok") })
  .openapi("HealthStatus");

const ReadyStatusSchema = z
  .object({ status: z.enum(["ready", "not_ready"]) })
  .openapi("ReadyStatus");

const unexpected = problemResponseSchema("Unexpected error");

const healthzOperation = createRoute({
  method: "get",
  path: "/healthz",
  tags: ["health"],
  summary: "Liveness probe",
  responses: {
    200: {
      description: "The process is up",
      content: { "application/json": { schema: HealthStatusSchema } },
    },
    500: unexpected,
  },
});

const readyzOperation = createRoute({
  method: "get",
  path: "/readyz",
  tags: ["health"],
  summary: "Readiness probe",
  responses: {
    200: {
      description: "Dependencies are ready",
      content: { "application/json": { schema: ReadyStatusSchema } },
    },
    503: {
      description: "Dependencies are not ready",
      content: { "application/json": { schema: ReadyStatusSchema } },
    },
    500: unexpected,
  },
});

export function healthRoute(ready: ReadinessCheck): OpenAPIHono {
  const routes = new OpenAPIHono({ defaultHook: validationErrorHandler });
  routes.openapi(healthzOperation, (c) =>
    c.json({ status: "ok" as const }, 200),
  );
  routes.openapi(readyzOperation, async (c) =>
    (await ready())
      ? c.json({ status: "ready" as const }, 200)
      : c.json({ status: "not_ready" as const }, 503),
  );
  return routes;
}
