import { readFile } from "node:fs/promises";
import { Writable } from "node:stream";
import { createRoute, z } from "@hono/zod-openapi";
import { pino } from "pino";
import { describe, expect, it } from "vitest";
import { createHttpServer } from "../../../src/app/http/http-server.js";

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

function buildApp(ready: () => boolean | Promise<boolean> = () => true) {
  const { logger, lines } = testLogger();
  return { app: createHttpServer({ logger, ready }), lines };
}

const problemContentType = "application/problem+json";

describe("createHttpServer", () => {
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

  it("answers unknown routes with a 404 problem", async () => {
    const { app } = buildApp();
    const response = await app.request("/nope");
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
    const response = await app.request("/boom");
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
    const response = await app.request("/echo?count=abc");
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
