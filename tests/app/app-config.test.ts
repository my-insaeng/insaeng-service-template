import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { EnvAppConfig } from "../../src/app/app-config.js";

const databaseUrl = "postgres://app:secret@localhost:5432/app";

function thrown(env: NodeJS.ProcessEnv): Error {
  try {
    new EnvAppConfig(env);
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    throw error;
  }
  throw new Error("expected EnvAppConfig to throw");
}

function errorMessage(env: NodeJS.ProcessEnv): string {
  return thrown(env).message;
}

describe("EnvAppConfig", () => {
  it("returns every field from valid input", () => {
    expect(
      new EnvAppConfig({
        PORT: "8080",
        DATABASE_URL: databaseUrl,
        LOG_LEVEL: "debug",
        NODE_ENV: "production",
      }),
    ).toEqual({
      port: 8080,
      databaseUrl,
      logLevel: "debug",
      nodeEnv: "production",
    });
  });

  it("applies defaults for the optional keys", () => {
    expect(new EnvAppConfig({ DATABASE_URL: databaseUrl })).toEqual({
      port: 3000,
      databaseUrl,
      logLevel: "info",
      nodeEnv: "development",
    });
  });

  it("coerces PORT to an integer", () => {
    const config = new EnvAppConfig({
      PORT: "4000",
      DATABASE_URL: databaseUrl,
    });

    expect(config.port).toBe(4000);
  });

  it.each(["abc", "3000.5", "-1", "65536"])("rejects PORT %s", (port) => {
    expect(errorMessage({ PORT: port, DATABASE_URL: databaseUrl })).toMatch(
      /^- PORT: /m,
    );
  });

  it("ignores unrelated variables", () => {
    expect(
      new EnvAppConfig({ DATABASE_URL: databaseUrl, HOME: "/root" }),
    ).not.toHaveProperty("HOME");
  });

  it("reports every missing or invalid key in one error", () => {
    const message = errorMessage({
      PORT: "not-a-port",
      LOG_LEVEL: "verbose",
      NODE_ENV: "staging",
    });

    expect(message.split("\n")[0]).toBe("Invalid config:");
    expect(message).toMatch(/^- PORT: /m);
    expect(message).toMatch(/^- DATABASE_URL: /m);
    expect(message).toMatch(/^- LOG_LEVEL: /m);
    expect(message).toMatch(/^- NODE_ENV: /m);
  });

  it("rejects a DATABASE_URL that is not a URL", () => {
    expect(errorMessage({ DATABASE_URL: "not a url" })).toMatch(
      /^- DATABASE_URL: /m,
    );
  });

  it("rejects a LOG_LEVEL that pino does not know", () => {
    const message = errorMessage({
      DATABASE_URL: databaseUrl,
      LOG_LEVEL: "verbose",
    });

    expect(message).toMatch(/^- LOG_LEVEL: .*"info"/m);
    expect(message.split("\n")).toHaveLength(2);
  });

  it("keeps the zod error as the cause", () => {
    expect(thrown({}).cause).toBeInstanceOf(ZodError);
  });
});
