import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors/app-error";
import { studentIdNumberSchema } from "@/lib/validation/auth";
import type { Database } from "@/types";

export interface ValidatedStudentMetadata {
  email: string;
  fullName: string;
  studentIdNumber: string;
  department?: string | undefined;
}

export function isUniqueConstraintError(
  error: { code?: string | undefined; message?: string | undefined } | null
): boolean {
  if (!error) {
    return false;
  }
  return (
    error.code === "23505" ||
    Boolean(error.message?.toLowerCase().includes("duplicate")) ||
    Boolean(error.message?.toLowerCase().includes("already registered"))
  );
}

export function mapSignUpError(error: {
  code?: string | undefined;
  message?: string | undefined;
}): AppError {
  if (isUniqueConstraintError(error)) {
    return new AppError("An account with this college email already exists.", 409, "CONFLICT");
  }
  const msg = error.message?.toLowerCase() ?? "";
  if (msg.includes("password")) {
    return new AppError(
      "Password does not meet security requirements. Choose a stronger password.",
      422,
      "VALIDATION_ERROR"
    );
  }
  if (msg.includes("rate limit") || error.code === "over_email_send_rate_limit") {
    return new AppError(
      "Registration email limit reached. Please wait a few minutes and try again.",
      429,
      "RATE_LIMITED"
    );
  }
  return new AppError(
    "Unable to complete registration. Please check your details and try again.",
    400,
    "BAD_REQUEST"
  );
}

export function extractValidatedStudentMetadata(authUser: User): ValidatedStudentMetadata | null {
  const email = authUser.email?.trim().toLowerCase();
  const metadata = (authUser.user_metadata ?? {}) as Record<string, unknown>;
  const rawFullName = typeof metadata.full_name === "string" ? metadata.full_name.trim() : "";
  const rawStudentId =
    typeof metadata.student_id_number === "string" ? metadata.student_id_number : "";
  const rawDepartment =
    typeof metadata.department === "string" && metadata.department.trim().length > 0
      ? metadata.department.trim()
      : undefined;

  if (!email || rawFullName.length < 2) {
    return null;
  }

  const parsedId = studentIdNumberSchema.safeParse(rawStudentId);
  if (!parsedId.success) {
    return null;
  }

  return {
    email,
    fullName: rawFullName,
    studentIdNumber: parsedId.data,
    department: rawDepartment,
  };
}

export async function provisionVerificationRow(
  client: SupabaseClient<Database>,
  params: { userId: string; studentIdNumber: string; department?: string | undefined }
): Promise<void> {
  const { error } = await client.from("student_verifications").insert({
    student_id: params.userId,
    student_id_number: params.studentIdNumber,
    department: params.department ?? null,
    decision: "pending",
  });

  if (error) {
    if (isUniqueConstraintError(error)) {
      throw new AppError(
        "This Student ID number is already registered with another account.",
        409,
        "CONFLICT"
      );
    }
    throw new AppError("Unable to create student verification record.", 500, "INTERNAL_ERROR");
  }
}
