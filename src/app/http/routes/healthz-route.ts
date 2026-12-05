import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { problemResponse, validationProblemHook } from "../problem.js";

const HealthStatusSchema = z
  .object({ status: z.literal("ok") })
  .openapi("HealthStatus");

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
    500: problemResponse("Unexpected error"),
  },
});

export function healthzRoute(): OpenAPIHono {
  const routes = new OpenAPIHono({ defaultHook: validationProblemHook });
  routes.openapi(healthzOperation, (c) =>
    c.json({ status: "ok" as const }, 200),
  );
  return routes;
}
