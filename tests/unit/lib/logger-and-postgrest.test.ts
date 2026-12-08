import { describe, expect, it, vi } from "vitest";
import { normalizeJoinedRelation, unwrapFirstRow } from "@/lib/db/postgrest";
import { logger, sanitizeLogValue } from "@/lib/logger";

describe("Structured PII-redacting logger and PostgREST normalizers", () => {
  it("redacts emails, secrets, tokens, passwords, and PII keys recursively", () => {
    const sanitized = sanitizeLogValue({
      email: "student@college.edu",
      password: "SuperSecretPassword123",
      token: "eyJhbGciOi...",
      nested: {
        studentIdNumber: "CS2026-1001",
        fullName: "Aarav Sharma",
        safeCount: 4,
        note: "Contact admin@college.edu for help",
      },
      err: new Error("Failure for test@example.edu"),
    }) as Record<string, unknown>;

    expect(sanitized.email).toBe("[REDACTED]");
    expect(sanitized.password).toBe("[REDACTED]");
    expect(sanitized.token).toBe("[REDACTED]");

    const nested = sanitized.nested as Record<string, unknown>;
    expect(nested.studentIdNumber).toBe("[REDACTED]");
    expect(nested.fullName).toBe("[REDACTED]");
    expect(nested.safeCount).toBe(4);
    expect(nested.note).toBe("Contact [REDACTED_EMAIL] for help");

    const err = sanitized.err as { message: string };
    expect(err.message).toBe("Failure for [REDACTED_EMAIL]");
  });

  it("emits JSON logs through logger.info/warn/error with redacted metadata", () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      logger.info("demo_event", { collegeEmail: "leak@college.edu", queueId: "q-1" });
      logger.warn("warn_event", { token: "secret-tok" });
      logger.error("err_event", { reason: "safe" });

      expect(infoSpy).toHaveBeenCalledTimes(1);
      const infoPayload = JSON.parse(String(infoSpy.mock.calls[0]?.[0])) as Record<string, unknown>;
      expect(infoPayload.event).toBe("demo_event");
      expect((infoPayload.meta as Record<string, unknown>).collegeEmail).toBe("[REDACTED]");
      expect((infoPayload.meta as Record<string, unknown>).queueId).toBe("q-1");

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(String(warnSpy.mock.calls[0]?.[0])).not.toContain("secret-tok");
      expect(errorSpy).toHaveBeenCalledTimes(1);
    } finally {
      infoSpy.mockRestore();
      warnSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  it("normalizes PostgREST single rows, arrays, and joined relations safely", () => {
    expect(unwrapFirstRow(null)).toBeNull();
    expect(unwrapFirstRow(undefined)).toBeNull();
    expect(unwrapFirstRow([])).toBeNull();
    expect(unwrapFirstRow([{ id: "1" }])).toEqual({ id: "1" });
    expect(unwrapFirstRow({ id: "2" })).toEqual({ id: "2" });

    expect(normalizeJoinedRelation(null)).toBeNull();
    expect(normalizeJoinedRelation([{ name: "Exam Cell" }])).toEqual({ name: "Exam Cell" });
    expect(normalizeJoinedRelation({ name: "Accounts" })).toEqual({ name: "Accounts" });
  });
});
