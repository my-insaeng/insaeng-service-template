import { readFile } from "node:fs/promises";
import { Writable } from "node:stream";
import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import {
  Forbidden,
  Unauthenticated,
  type Principal,
} from "@insaeng/auth/domain";
import { pino } from "pino";
import { describe, expect, it } from "vitest";
import { HealthRoute } from "../../../src/app/http/health/health-route.js";
import {
  HonoHttpServer,
  type HttpRoute,
} from "../../../src/app/http/http-server.js";

const packageJson = JSON.parse(
  await readFile(new URL("../../../package.json", import.meta.url), "utf8"),
) as { name: string };

interface LogLine {
  level: number;
  msg: string;
  method?: string;
  path?: string;
  status?: number;
  durationMs?: number;
  err?: { message: string };
}

function testLogger() {
  const lines: LogLine[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      lines.push(JSON.parse(chunk.toString()) as LogLine);
      callback();
    },
  });
  return { logger: pino({ level: "info" }, stream), lines };
}

const principal: Principal = { kind: "user", id: "alice", roles: [] };
const goodToken = "good-token";
const authorized = { headers: { Authorization: `Bearer ${goodToken}` } };
const security = [{ insaeng: [] }];

class TeapotRoute implements HttpRoute {
  register(app: OpenAPIHono): void {
    const routes = new OpenAPIHono();
    routes.onError((_error, c) => c.json({ handledBy: "teapot" }, 418));
    routes.openapi(
      createRoute({
        method: "get",
        path: "/teapot",
        security,
        responses: { 200: { description: "Never answered" } },
      }),
      () => {
        throw new Error("short and stout");
      },
    );
    app.route("/", routes);
  }
}

class ThrowingRoute implements HttpRoute {
  constructor(private readonly error: Error) {}

  register(app: OpenAPIHono): void {
    app.openapi(
      createRoute({
        method: "get",
        path: "/throws",
        security,
        responses: { 200: { description: "Never answered" } },
      }),
      () => {
        throw this.error;
      },
    );
  }
}

class PassThroughRoute implements HttpRoute {
  register(app: OpenAPIHono): void {
    app.all("/public/*", (c) => this.handle(c.req.raw));
  }

  private handle(request: Request): Response {
    return Response.json({
      method: request.method,
      path: new URL(request.url).pathname,
    });
  }
}

function buildApp(
  ready: () => boolean | Promise<boolean> = () => true,
  routes: readonly HttpRoute[] = [],
  publicRoutes: readonly HttpRoute[] = [],
) {
  const { logger, lines } = testLogger();
  const server = new HonoHttpServer({
    logger,
    verifyAccessToken: {
      execute: (token) =>
        token === goodToken
          ? Promise.resolve(principal)
          : Promise.reject(new Unauthenticated()),
    },
    publicRoutes: [new HealthRoute(ready), ...publicRoutes],
    routes,
  });
  return { app: server.app, lines };
}

const problemContentType = "application/problem+json";

describe("HonoHttpServer", () => {
  it("lists every health and feature operation in the OpenAPI document", async () => {
    const { app } = buildApp(
      () => true,
      [new TeapotRoute()],
      [new PassThroughRoute()],
    );
    const response = await app.request("/openapi.json");
    const document = (await response.json()) as {
      paths: Record<string, Record<string, unknown>>;
    };
    expect(document.paths).toEqual({
      "/healthz": { get: expect.anything() as unknown },
      "/readyz": { get: expect.anything() as unknown },
      "/teapot": { get: expect.anything() as unknown },
    });
  });

  it("lets a feature route answer its errors with its own handler", async () => {
    const { app, lines } = buildApp(() => true, [new TeapotRoute()]);
    const response = await app.request("/teapot", authorized);
    expect(response.status).toBe(418);
    expect(await response.json()).toEqual({ handledBy: "teapot" });
    expect(lines.some((line) => line.msg === "unhandled error")).toBe(false);
  });

  it("answers /healthz with 200", async () => {
    const { app } = buildApp();
    const response = await app.request("/healthz");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("answers /readyz with 200 when ready", async () => {
    const { app } = buildApp(() => true);
    const response = await app.request("/readyz");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ready" });
  });

  it("answers /readyz with 503 when not ready", async () => {
    const { app } = buildApp(() => Promise.resolve(false));
    const response = await app.request("/readyz");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "not_ready" });
  });

  it("serves an OpenAPI 3.1 document listing the probes", async () => {
    const { app } = buildApp();
    const response = await app.request("/openapi.json");
    expect(response.status).toBe(200);
    const document = (await response.json()) as {
      openapi: string;
      info: { title: string; version: string };
      paths: Record<string, { get?: { responses: Record<string, unknown> } }>;
    };
    expect(document.openapi).toBe("3.1.0");
    expect(document.info).toEqual({
      title: packageJson.name,
      version: "0.1.0",
    });
    expect(
      Object.keys(document.paths["/healthz"]?.get?.responses ?? {}),
    ).toContain("200");
    expect(
      Object.keys(document.paths["/readyz"]?.get?.responses ?? {}),
    ).toEqual(expect.arrayContaining(["200", "503"]));
  });

  it("keeps the probes and the OpenAPI document public", async () => {
    const { app } = buildApp(() => true, [new TeapotRoute()]);
    for (const path of ["/healthz", "/readyz", "/openapi.json"]) {
      expect((await app.request(path)).status).toBe(200);
    }
  });

  it("answers a public non-OpenAPI route without a bearer token", async () => {
    const { app } = buildApp(
      () => true,
      [new TeapotRoute()],
      [new PassThroughRoute()],
    );
    for (const method of ["GET", "POST"]) {
      const response = await app.request("/public/sign-in", { method });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        method,
        path: "/public/sign-in",
      });
    }
  });

  it("still requires a bearer token for feature routes beside public routes", async () => {
    const { app } = buildApp(
      () => true,
      [new TeapotRoute()],
      [new PassThroughRoute()],
    );
    const response = await app.request("/teapot");
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe("Bearer");
  });

  it("answers a feature route without a bearer token with a 401 problem", async () => {
    const { app } = buildApp(() => true, [new TeapotRoute()]);
    const response = await app.request("/teapot");
    expect(response.status).toBe(401);
    expect(response.headers.get("content-type")).toBe(problemContentType);
    expect(response.headers.get("www-authenticate")).toBe("Bearer");
  });

  it("answers a rejected bearer token with a 401 problem", async () => {
    const { app } = buildApp(() => true, [new TeapotRoute()]);
    const response = await app.request("/teapot", {
      headers: { Authorization: "Bearer forged" },
    });
    expect(response.status).toBe(401);
  });

  it("answers Forbidden from a feature with a 403 problem", async () => {
    const { app, lines } = buildApp(
      () => true,
      [new ThrowingRoute(new Forbidden("notes:delete"))],
    );
    const response = await app.request("/throws", authorized);
    expect(response.status).toBe(403);
    expect(response.headers.get("content-type")).toBe(problemContentType);
    expect(await response.json()).toMatchObject({
      status: 403,
      detail: "The caller may not notes:delete",
      instance: "/throws",
    });
    expect(lines.some((line) => line.msg === "unhandled error")).toBe(false);
  });

  it("answers Unauthenticated from a feature with a 401 problem", async () => {
    const { app } = buildApp(
      () => true,
      [new ThrowingRoute(new Unauthenticated())],
    );
    const response = await app.request("/throws", authorized);
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe("Bearer");
  });

  it("describes the bearer security scheme in the OpenAPI document", async () => {
    const { app } = buildApp();
    const response = await app.request("/openapi.json");
    const document = (await response.json()) as {
      components: { securitySchemes: Record<string, unknown> };
    };
    expect(document.components.securitySchemes).toEqual({
      insaeng: expect.objectContaining({
        type: "http",
        scheme: "bearer",
      }) as unknown,
    });
  });

  it("answers unknown routes without a bearer token with a 401 problem", async () => {
    const { app } = buildApp();
    const response = await app.request("/nope");
    expect(response.status).toBe(401);
    expect(response.headers.get("content-type")).toBe(problemContentType);
  });

  it("answers unknown routes with a 404 problem", async () => {
    const { app } = buildApp();
    const response = await app.request("/nope", authorized);
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toBe(problemContentType);
    expect(await response.json()).toEqual({
      type: "about:blank",
      title: "Not Found",
      status: 404,
      detail: "No route for GET /nope",
      instance: "/nope",
    });
  });

  it("answers a thrown error with a 500 problem that hides the cause", async () => {
    const { app, lines } = buildApp();
    app.get("/boom", () => {
      throw new Error("database password is hunter2");
    });
    const response = await app.request("/boom", authorized);
    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toBe(problemContentType);
    const body = await response.text();
    expect(body).not.toContain("hunter2");
    expect(body).not.toContain("at ");
    expect(JSON.parse(body)).toEqual({
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
      detail: "An unexpected error occurred.",
      instance: "/boom",
    });
    expect(
      lines.find((line) => line.msg === "unhandled error")?.err?.message,
    ).toBe("database password is hunter2");
  });

  it("answers invalid input with a 400 problem from the default hook", async () => {
    const { app } = buildApp();
    app.openapi(
      createRoute({
        method: "get",
        path: "/echo",
        request: { query: z.object({ count: z.coerce.number().int() }) },
        responses: { 200: { description: "Echo" } },
      }),
      (c) => c.json({ count: c.req.valid("query").count }, 200),
    );
    const response = await app.request("/echo?count=abc", authorized);
    expect(response.status).toBe(400);
    expect(response.headers.get("content-type")).toBe(problemContentType);
    const body = (await response.json()) as {
      title: string;
      status: number;
      instance: string;
      errors: { path: string }[];
    };
    expect(body).toMatchObject({
      title: "Bad Request",
      status: 400,
      instance: "/echo",
    });
    expect(body.errors.map((error) => error.path)).toEqual(["count"]);
  });

  it("answers a failing readiness check with a 500 problem", async () => {
    const { app } = buildApp(() => {
      throw new Error("pool exploded");
    });
    const response = await app.request("/readyz");
    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toBe(problemContentType);
    expect(await response.text()).not.toContain("pool exploded");
  });

  it("logs method, path, status and duration for each request", async () => {
    const { app, lines } = buildApp(() => false);
    await app.request("/readyz");
    const requestLine = lines.find((line) => line.msg === "request");
    expect(requestLine).toMatchObject({
      method: "GET",
      path: "/readyz",
      status: 503,
    });
    expect(requestLine?.durationMs).toBeGreaterThanOrEqual(0);
  });
});
