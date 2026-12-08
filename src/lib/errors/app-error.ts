export type AppErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "RATE_LIMITED"
  | "CONFIGURATION_ERROR"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: AppErrorCode;

  constructor(message: string, statusCode = 500, code: AppErrorCode = "INTERNAL_ERROR") {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function toPublicErrorPayload(error: unknown): {
  success: false;
  error: string;
  message: string;
  code: AppErrorCode;
} {
  if (error instanceof AppError) {
    return {
      success: false,
      error: error.name,
      message: error.message,
      code: error.code,
    };
  }

  return {
    success: false,
    error: "Internal Server Error",
    message: "An unexpected error occurred. Please try again later.",
    code: "INTERNAL_ERROR",
  };
}
