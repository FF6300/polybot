import { redactSecrets } from "../config/safety.js";

type LogLevel = "debug" | "info" | "warn" | "error";

function write(level: LogLevel, scope: string, message: string, metadata?: Record<string, unknown>) {
  const line = {
    level,
    scope,
    message,
    metadata: metadata ? redactSecrets(metadata) : undefined,
    time: new Date().toISOString()
  };
  const output = JSON.stringify(line);
  if (level === "error") console.error(output);
  else if (level === "warn") console.warn(output);
  else console.log(output);
}

export const logger = {
  debug: (scope: string, message: string, metadata?: Record<string, unknown>) => write("debug", scope, message, metadata),
  info: (scope: string, message: string, metadata?: Record<string, unknown>) => write("info", scope, message, metadata),
  warn: (scope: string, message: string, metadata?: Record<string, unknown>) => write("warn", scope, message, metadata),
  error: (scope: string, message: string, metadata?: Record<string, unknown>) => write("error", scope, message, metadata)
};
