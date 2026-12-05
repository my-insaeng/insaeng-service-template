import { pino } from "pino";
import { describe, expect, it } from "vitest";
import { startHttpRunner } from "../../../src/app/http/http-runner.js";
import { createHttpServer } from "../../../src/app/http/http-server.js";

describe("startHttpRunner", () => {
  it("listens on an ephemeral port and stops cleanly", async () => {
    const app = createHttpServer({
      logger: pino({ level: "silent" }),
      ready: () => true,
    });
    const server = await startHttpRunner(app, 0);
    expect(server.port).toBeGreaterThan(0);

    const response = await fetch(
      `http://127.0.0.1:${String(server.port)}/healthz`,
    );
    expect(response.status).toBe(200);

    await server.stop();
    await expect(
      fetch(`http://127.0.0.1:${String(server.port)}/healthz`),
    ).rejects.toThrow();
  });

  it("rejects when the port is taken", async () => {
    const app = createHttpServer({
      logger: pino({ level: "silent" }),
      ready: () => true,
    });
    const first = await startHttpRunner(app, 0);
    await expect(startHttpRunner(app, first.port)).rejects.toThrow(
      /EADDRINUSE/,
    );
    await first.stop();
  });
});
