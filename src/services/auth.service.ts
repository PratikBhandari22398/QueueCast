import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseServiceRoleClient } from "@/lib/db/supabase-admin";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getClientEnv } from "@/lib/env/client";
import { hasSupabaseAdminSecret } from "@/lib/env/server";
import { AppError } from "@/lib/errors/app-error";
import { studentIdNumberSchema, type RegisterInput } from "@/lib/validation/auth";
import type { Database, ProfileRow } from "@/types";

export interface RegistrationResult {
  userId: string;
  role: "student";
  approvalStatus: "pending";
  emailConfirmationRequired: boolean;
}

function isUniqueConstraintError(
  error: { code?: string | undefined; message?: string | undefined } | null
): boolean {
  if (!error) return false;
  return (
    error.code === "23505" ||
    Boolean(error.message?.toLowerCase().includes("duplicate")) ||
    Boolean(error.message?.toLowerCase().includes("already registered"))
  );
}

function mapSignUpError(error: {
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

async function provisionVerificationRow(
  client: SupabaseClient<Database>,
  params: {
    userId: string;
    studentIdNumber: string;
    department?: string | undefined;
  }
): Promise<void> {
  const { error: verificationError } = await client.from("student_verifications").insert({
    student_id: params.userId,
    student_id_number: params.studentIdNumber,
    department: params.department ?? null,
    decision: "pending",
  });

  if (verificationError) {
    if (isUniqueConstraintError(verificationError)) {
      throw new AppError(
        "This Student ID number is already registered with another account.",
        409,
        "CONFLICT"
      );
    }
    throw new AppError("Unable to create student verification record.", 500, "INTERNAL_ERROR");
  }
}

async function provisionWithClient(
  client: SupabaseClient<Database>,
  params: {
    userId: string;
    fullName: string;
    collegeEmail: string;
    studentIdNumber: string;
    department?: string | undefined;
  }
): Promise<void> {
  const { error: profileError } = await client.from("profiles").insert({
    id: params.userId,
    full_name: params.fullName,
    college_email: params.collegeEmail,
    role: "student",
    approval_status: "pending",
  });

  if (profileError) {
    if (isUniqueConstraintError(profileError)) {
      throw new AppError("An account with this college email already exists.", 409, "CONFLICT");
    }
    throw new AppError("Unable to create student profile.", 500, "INTERNAL_ERROR");
  }

  await provisionVerificationRow(client, {
    userId: params.userId,
    studentIdNumber: params.studentIdNumber,
    department: params.department,
  });
}

function extractValidatedStudentMetadata(authUser: User): {
  email: string;
  fullName: string;
  studentIdNumber: string;
  department?: string | undefined;
} | null {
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

export async function registerStudentAccount(input: RegisterInput): Promise<RegistrationResult> {
  const supabase = await createSupabaseServerClient();
  const { NEXT_PUBLIC_APP_URL } = getClientEnv();
  const hasAdminSecret = hasSupabaseAdminSecret();

  if (hasAdminSecret) {
    const adminClient = createSupabaseServiceRoleClient();

    const [{ data: existingEmail }, { data: existingStudentId }] = await Promise.all([
      adminClient
        .from("profiles")
        .select("id")
        .ilike("college_email", input.collegeEmail)
        .maybeSingle(),
      adminClient
        .from("student_verifications")
        .select("id")
        .ilike("student_id_number", input.studentIdNumber)
        .maybeSingle(),
    ]);

    if (existingEmail) {
      throw new AppError("An account with this college email already exists.", 409, "CONFLICT");
    }
    if (existingStudentId) {
      throw new AppError(
        "This Student ID number is already registered with another account.",
        409,
        "CONFLICT"
      );
    }
  }

  const { data, error } = await supabase.auth.signUp({
    email: input.collegeEmail,
    password: input.password,
    options: {
      emailRedirectTo: `${NEXT_PUBLIC_APP_URL}/auth/callback?next=/student/profile`,
      // Store only non-privileged student onboarding metadata; never store or trust role/approval.
      data: {
        full_name: input.fullName,
        student_id_number: input.studentIdNumber,
        department: input.department ?? null,
      },
    },
  });

  if (error) {
    throw mapSignUpError(error);
  }

  const authUser = data.user;
  if (!authUser) {
    throw new AppError("Registration did not return a valid user.", 500, "INTERNAL_ERROR");
  }

  // Supabase returns an empty identities array when email already exists and confirmation is enabled.
  if (Array.isArray(authUser.identities) && authUser.identities.length === 0) {
    throw new AppError("An account with this college email already exists.", 409, "CONFLICT");
  }

  if (data.session || hasAdminSecret) {
    const targetClient = hasAdminSecret ? createSupabaseServiceRoleClient() : supabase;
    try {
      await provisionWithClient(targetClient, {
        userId: authUser.id,
        fullName: input.fullName,
        collegeEmail: input.collegeEmail,
        studentIdNumber: input.studentIdNumber,
        department: input.department,
      });
    } catch (provisionErr) {
      if (data.session) {
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      }
      if (hasAdminSecret) {
        const adminClient = createSupabaseServiceRoleClient();
        await adminClient.auth.admin.deleteUser(authUser.id).catch(() => undefined);
      }
      throw provisionErr;
    }
  }

  return {
    userId: authUser.id,
    role: "student",
    approvalStatus: "pending",
    emailConfirmationRequired: !data.session,
  };
}

/**
 * Ensures an authenticated student who completed email confirmation has both
 * their pending profile and verification records created under RLS.
 */
export async function ensureStudentProfileFromAuthUser(
  supabase: SupabaseClient<Database>,
  authUser: User
): Promise<ProfileRow | null> {
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  if (existingProfile) {
    if (existingProfile.role === "student") {
      const { data: existingVerification } = await supabase
        .from("student_verifications")
        .select("id")
        .eq("student_id", authUser.id)
        .maybeSingle();

      if (!existingVerification) {
        const metadata = extractValidatedStudentMetadata(authUser);
        if (metadata) {
          await provisionVerificationRow(supabase, {
            userId: authUser.id,
            studentIdNumber: metadata.studentIdNumber,
            department: metadata.department,
          });
        }
      }
    }
    return existingProfile;
  }

  const metadata = extractValidatedStudentMetadata(authUser);
  if (!metadata) {
    return null;
  }

  await provisionWithClient(supabase, {
    userId: authUser.id,
    fullName: metadata.fullName,
    collegeEmail: metadata.email,
    studentIdNumber: metadata.studentIdNumber,
    department: metadata.department,
  });

  const { data: createdProfile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  return createdProfile ?? null;
}
