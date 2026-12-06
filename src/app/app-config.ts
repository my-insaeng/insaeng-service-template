import { z } from "zod";

const logLevels = [
  "fatal",
  "error",
  "warn",
  "info",
  "debug",
  "trace",
  "silent",
] as const;

const nodeEnvs = ["development", "test", "production"] as const;

const envSchema = z.object({
  PORT: z.coerce.number().int().min(0).max(65_535).default(3000),
  DATABASE_URL: z.url(),
  LOG_LEVEL: z.enum(logLevels).default("info"),
  NODE_ENV: z.enum(nodeEnvs).default("development"),
});

export interface AppConfig {
  port: number;
  databaseUrl: string;
  logLevel: (typeof logLevels)[number];
  nodeEnv: (typeof nodeEnvs)[number];
}

function formatIssues(error: z.ZodError): string {
  const lines = error.issues.map((issue) => {
    const path = issue.path.map(String).join(".") || "(root)";
    return `- ${path}: ${issue.message}`;
  });
  return ["Invalid config:", ...lines].join("\n");
}

export class EnvAppConfig implements AppConfig {
  readonly port: number;
  readonly databaseUrl: string;
  readonly logLevel: (typeof logLevels)[number];
  readonly nodeEnv: (typeof nodeEnvs)[number];

  constructor(env: NodeJS.ProcessEnv) {
    const result = envSchema.safeParse(env);
    if (!result.success) {
      throw new Error(formatIssues(result.error), { cause: result.error });
    }
    const { PORT, DATABASE_URL, LOG_LEVEL, NODE_ENV } = result.data;
    this.port = PORT;
    this.databaseUrl = DATABASE_URL;
    this.logLevel = LOG_LEVEL;
    this.nodeEnv = NODE_ENV;
  }
}
