import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, toPublicErrorPayload } from "@/lib/errors/app-error";
import { logger } from "@/lib/logger";

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("Request body must be valid JSON.", 400, "BAD_REQUEST");
  }
}

export function okResponse<T>(data: T, message: string, status = 200) {
  return NextResponse.json(
    {
      success: true as const,
      data,
      message,
    },
    { status }
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return NextResponse.json(
      {
        success: false as const,
        error: "Validation Error",
        message: firstIssue?.message ?? "Invalid request input.",
        code: "VALIDATION_ERROR" as const,
        issues: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 422 }
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(toPublicErrorPayload(error), { status: error.statusCode });
  }

  // Never leak stack traces, internal paths, or database errors to clients.
  logger.error("api_unhandled_error", {
    error: error instanceof Error ? error : String(error),
  });
  return NextResponse.json(toPublicErrorPayload(error), { status: 500 });
}
