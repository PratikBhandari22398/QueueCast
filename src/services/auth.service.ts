import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseServiceRoleClient } from "@/lib/db/supabase-admin";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { getClientEnv } from "@/lib/env/client";
import { hasSupabaseAdminSecret } from "@/lib/env/server";
import { AppError } from "@/lib/errors/app-error";
import type { RegisterInput } from "@/lib/validation/auth";
import {
  extractValidatedStudentMetadata,
  isUniqueConstraintError,
  mapSignUpError,
  provisionVerificationRow,
} from "@/services/auth-provisioning.service";
import type { Database, ProfileRow } from "@/types";

export interface RegistrationResult {
  userId: string;
  role: "student";
  approvalStatus: "pending";
  emailConfirmationRequired: boolean;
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

async function syncMissingVerificationRecord(
  supabase: SupabaseClient<Database>,
  authUser: User
): Promise<void> {
  const { data: existingVerification } = await supabase
    .from("student_verifications")
    .select("id")
    .eq("student_id", authUser.id)
    .maybeSingle();

  if (existingVerification) {
    return;
  }

  const metadata = extractValidatedStudentMetadata(authUser);
  if (!metadata) {
    return;
  }

  await provisionVerificationRow(supabase, {
    userId: authUser.id,
    studentIdNumber: metadata.studentIdNumber,
    department: metadata.department,
  });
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
      await syncMissingVerificationRecord(supabase, authUser);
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
