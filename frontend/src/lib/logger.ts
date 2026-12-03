// Logger du frontend : messages horodatés et classés par niveau,
// visibles dans la console du navigateur (F12 > Console).
//
// Niveau minimum réglable avec NEXT_PUBLIC_LOG_LEVEL (debug, info, warn, error).
// Par défaut : "debug" en développement, "info" en production.

type LogLevel = "debug" | "info" | "warn" | "error";

const LEVELS: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const MIN_LEVEL: LogLevel =
  (process.env.NEXT_PUBLIC_LOG_LEVEL as LogLevel | undefined) ??
  (process.env.NODE_ENV === "production" ? "info" : "debug");

function write(level: LogLevel, message: string, data?: unknown): void {
  if (LEVELS[level] < LEVELS[MIN_LEVEL]) return;

  const line = `[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}`;
  const output =
    level === "error" ? console.error
    : level === "warn" ? console.warn
    : level === "info" ? console.info
    : console.debug;

  if (data === undefined) output(line);
  else output(line, data);
}

export const logger = {
  debug: (message: string, data?: unknown) => write("debug", message, data),
  info: (message: string, data?: unknown) => write("info", message, data),
  warn: (message: string, data?: unknown) => write("warn", message, data),
  error: (message: string, data?: unknown) => write("error", message, data),
};

// Identifiant court (8 caractères) envoyé au backend dans l'en-tête
// X-Request-ID : la même requête se retrouve dans les logs des deux côtés.
export function newRequestId(): string {
  return Math.random().toString(16).slice(2, 10).padEnd(8, "0");
}
