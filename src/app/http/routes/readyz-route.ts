import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { problemResponse, validationProblemHook } from "../problem.js";

export type ReadinessCheck = () => boolean | Promise<boolean>;

const ReadyStatusSchema = z
  .object({ status: z.enum(["ready", "not_ready"]) })
  .openapi("ReadyStatus");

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
    500: problemResponse("Unexpected error"),
  },
});

export function readyzRoute(ready: ReadinessCheck): OpenAPIHono {
  const routes = new OpenAPIHono({ defaultHook: validationProblemHook });
  routes.openapi(readyzOperation, async (c) =>
    (await ready())
      ? c.json({ status: "ready" as const }, 200)
      : c.json({ status: "not_ready" as const }, 503),
  );
  return routes;
}
