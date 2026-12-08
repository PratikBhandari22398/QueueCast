const REDACTED_KEYS = new Set([
  "password",
  "pass",
  "token",
  "access_token",
  "refresh_token",
  "secret",
  "apikey",
  "api_key",
  "authorization",
  "cookie",
  "set-cookie",
  "email",
  "college_email",
  "collegeemail",
  "student_id",
  "studentidnumber",
  "student_id_number",
  "full_name",
  "fullname",
]);

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export type LogLevel = "info" | "warn" | "error";

export interface LogMetadata {
  [key: string]: unknown;
}

/**
 * Redacts email addresses, secret keys, tokens, and PII fields recursively before logging.
 */
export function sanitizeLogValue(value: unknown, depth = 0): unknown {
  if (depth > 4) {
    return "[Truncated]";
  }
  if (typeof value === "string") {
    return value.replace(EMAIL_PATTERN, "[REDACTED_EMAIL]");
  }
  if (value === null || value === undefined || typeof value !== "object") {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message.replace(EMAIL_PATTERN, "[REDACTED_EMAIL]"),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeLogValue(item, depth + 1));
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      sanitized[key] = "[REDACTED]";
    } else {
      sanitized[key] = sanitizeLogValue(entry, depth + 1);
    }
  }
  return sanitized;
}

function emitLog(level: LogLevel, event: string, meta?: LogMetadata): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    service: "queuecast",
    event,
    ...(meta ? { meta: sanitizeLogValue(meta) } : {}),
  };

  const serialized = JSON.stringify(payload);
  if (level === "error") {
    console.error(serialized);
  } else if (level === "warn") {
    console.warn(serialized);
  } else {
    console.info(serialized);
  }
}

/**
 * Structured PII-safe server logger used across API handlers, services, and audit persistence.
 */
export const logger = {
  info(event: string, meta?: LogMetadata): void {
    emitLog("info", event, meta);
  },
  warn(event: string, meta?: LogMetadata): void {
    emitLog("warn", event, meta);
  },
  error(event: string, meta?: LogMetadata): void {
    emitLog("error", event, meta);
  },
};
