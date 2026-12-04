import { afterEach, describe, expect, it, vi } from "vitest";
import { main } from "../src/main.js";

describe("main", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs a startup message", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

    const message = main();

    expect(message).toBe("insaeng-service-template started");
    expect(log).toHaveBeenCalledExactlyOnceWith(message);
  });
});
