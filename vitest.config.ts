import { configDefaults, defineConfig } from "vitest/config";

const scriptTests = "tests/scripts/**/*.test.ts";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "scripts",
          include: [scriptTests],
        },
      },
      {
        test: {
          name: "service",
          include: ["tests/**/*.test.ts"],
          exclude: [...configDefaults.exclude, scriptTests],
          globalSetup: ["tests/support/postgres.ts"],
        },
      },
    ],
  },
});
