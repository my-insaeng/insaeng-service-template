import { execFile } from "node:child_process";
import {
  access,
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));

const skippedRoots = new Set(["node_modules", ".git", "dist", ".cache"]);

const sampleName = "acme-billing";

const commandTimeout = 120_000;

interface RunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

function run(
  command: string,
  args: readonly string[],
  cwd: string,
): Promise<RunResult> {
  return new Promise((resolve) => {
    execFile(
      command,
      args,
      { cwd, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const exitCode =
          error === null ? 0 : typeof error.code === "number" ? error.code : 1;
        resolve({ exitCode, stdout, stderr });
      },
    );
  });
}

function bin(dir: string, name: string): string {
  return path.join(dir, "node_modules", ".bin", name);
}

function runBootstrap(dir: string, args: readonly string[]) {
  return run(bin(dir, "tsx"), ["scripts/bootstrap.ts", ...args], dir);
}

async function repoFiles(): Promise<string[]> {
  const { stdout } = await run(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    repoRoot,
  );
  return stdout
    .split("\0")
    .filter(
      (file) => file !== "" && !skippedRoots.has(file.split("/")[0] ?? ""),
    );
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function copyRepo(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "bootstrap-"));
  for (const file of await repoFiles()) {
    const source = path.join(repoRoot, file);
    if (!(await exists(source))) {
      continue;
    }
    const target = path.join(dir, file);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(source, target);
  }
  await symlink(
    path.join(repoRoot, "node_modules"),
    path.join(dir, "node_modules"),
  );
  return dir;
}

describe("pnpm bootstrap", () => {
  let dir: string;
  let invalidName: RunResult;
  let packageNameAfterInvalidName: string;
  let bootstrap: RunResult;

  const read = (file: string) => readFile(path.join(dir, file), "utf8");
  const present = (file: string) => exists(path.join(dir, file));
  const packageJson = async () =>
    JSON.parse(await read("package.json")) as {
      name: string;
      scripts: Record<string, string>;
    };

  beforeAll(async () => {
    dir = await copyRepo();
    invalidName = await runBootstrap(dir, ["Acme_Billing"]);
    packageNameAfterInvalidName = (await packageJson()).name;
    bootstrap = await runBootstrap(dir, [sampleName]);
  }, commandTimeout);

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("rejects a name that is not a kebab-case npm package name", () => {
    expect(invalidName.exitCode).not.toBe(0);
    expect(invalidName.stderr).toContain(
      "<name> is a kebab-case npm package name",
    );
    expect(packageNameAfterInvalidName).toBe("insaeng-service-template");
  });

  it("reports what it changed", () => {
    expect(bootstrap.exitCode).toBe(0);
    expect(bootstrap.stdout).toContain(`Bootstrapped ${sampleName}:`);
  });

  it.each([
    "src/domain/notes",
    "src/data/notes",
    "src/app/http/notes",
    "src/app/http/caller.ts",
    "schema/notes.sql",
    "tests/domain/notes",
    "tests/data/notes",
    "tests/app/http/notes",
    "scripts/bootstrap.ts",
    "tests/scripts/bootstrap.test.ts",
  ])("removes %s", async (file) => {
    expect(await present(file)).toBe(false);
  });

  it("removes the notes migration and keeps migrations/.gitkeep", async () => {
    expect(await readdir(path.join(dir, "migrations"))).toEqual([".gitkeep"]);
  });

  it("empties schema/index.sql", async () => {
    expect(await read("schema/index.sql")).toBe("");
  });

  it("renames the package and drops the bootstrap script", async () => {
    const { name, scripts } = await packageJson();

    expect(name).toBe(sampleName);
    expect(scripts).not.toHaveProperty("bootstrap");
  });

  it("renames the OpenAPI title", async () => {
    expect(await read("src/app/http/server.ts")).toContain(
      `title: "${sampleName}"`,
    );
  });

  it("rewrites the README for the service, keeping Scripts", async () => {
    const readme = await read("README.md");

    expect(readme.startsWith(`# ${sampleName}\n`)).toBe(true);
    expect(readme).toContain("## Scripts");
    expect(readme).not.toContain("## Start a service");
    expect(readme).not.toContain("## Bootstrap");
    expect(readme).not.toContain("insaeng-service-template");
  });

  it("unwires notes from src/dependencies.ts and keeps its sections", async () => {
    const dependencies = await read("src/dependencies.ts");

    for (const section of ["External", "Data", "Domain", "App"]) {
      expect(dependencies).toContain(`  // ${section}\n`);
    }
    expect(dependencies).not.toMatch(/notes|randomUUID|\bclock\b|\bids\b/i);
  });

  it(
    "leaves a project that typechecks and lints cleanly",
    async () => {
      const [typecheck, lint] = await Promise.all([
        run(bin(dir, "tsc"), ["--noEmit"], dir),
        run(bin(dir, "eslint"), ["."], dir),
      ]);

      expect(typecheck).toMatchObject({ exitCode: 0, stdout: "" });
      expect(lint).toMatchObject({ exitCode: 0, stdout: "" });
    },
    commandTimeout,
  );

  it("refuses to run a second time and changes nothing", async () => {
    const script = path.join(dir, "scripts", "bootstrap.ts");
    await copyFile(path.join(repoRoot, "scripts", "bootstrap.ts"), script);
    const packageJsonBefore = await read("package.json");

    try {
      const secondRun = await runBootstrap(dir, ["other-name"]);

      expect(secondRun.exitCode).not.toBe(0);
      expect(secondRun.stderr).toContain("already gone");
      expect(await read("package.json")).toBe(packageJsonBefore);
    } finally {
      await rm(script);
    }
  });
});
