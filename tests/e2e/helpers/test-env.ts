export interface IsolatedE2ECredentials {
  adminEmail: string;
  adminPassword: string;
  staffEmail: string;
  staffPassword: string;
  studentEmail: string;
  studentPassword: string;
}

export interface MultiActorE2ECredentials {
  pendingStudentEmail: string;
  pendingStudentPassword: string;
  student2Email: string;
  student2Password: string;
}

const REQUIRED_CORE_E2E_VARS = [
  "E2E_TEST_ENABLED",
  "E2E_ADMIN_EMAIL",
  "E2E_ADMIN_PASSWORD",
  "E2E_STAFF_EMAIL",
  "E2E_STAFF_PASSWORD",
  "E2E_STUDENT_EMAIL",
  "E2E_STUDENT_PASSWORD",
] as const;

const REQUIRED_MULTI_ACTOR_E2E_VARS = [
  "E2E_PENDING_STUDENT_EMAIL",
  "E2E_PENDING_STUDENT_PASSWORD",
  "E2E_STUDENT_2_EMAIL",
  "E2E_STUDENT_2_PASSWORD",
] as const;

export function assertStagingOnlyE2EEnvironment(): void {
  if (process.env.APP_ENV === "production") {
    throw new Error("Refusing to execute automated E2E accounts when APP_ENV=production.");
  }

  const testUrl = process.env.TEST_SUPABASE_URL?.trim();
  const publicUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (testUrl && publicUrl && testUrl !== publicUrl) {
    throw new Error(
      "Refusing to run staging E2E workflows: NEXT_PUBLIC_SUPABASE_URL does not match TEST_SUPABASE_URL."
    );
  }
}

export function getMissingCoreE2ECredentialVars(): string[] {
  const missing: string[] = [];
  if (process.env.E2E_TEST_ENABLED !== "true") {
    missing.push("E2E_TEST_ENABLED=true");
  }
  for (const name of REQUIRED_CORE_E2E_VARS.slice(1)) {
    if (!process.env[name]?.trim()) {
      missing.push(name);
    }
  }
  return missing;
}

export function getMissingMultiActorE2ECredentialVars(): string[] {
  const missing = getMissingCoreE2ECredentialVars();
  for (const name of REQUIRED_MULTI_ACTOR_E2E_VARS) {
    if (!process.env[name]?.trim()) {
      missing.push(name);
    }
  }
  return missing;
}

export function getIsolatedE2ECredentials(): IsolatedE2ECredentials | null {
  assertStagingOnlyE2EEnvironment();

  if (getMissingCoreE2ECredentialVars().length > 0) {
    return null;
  }

  return {
    adminEmail: process.env.E2E_ADMIN_EMAIL!.trim(),
    adminPassword: process.env.E2E_ADMIN_PASSWORD!,
    staffEmail: process.env.E2E_STAFF_EMAIL!.trim(),
    staffPassword: process.env.E2E_STAFF_PASSWORD!,
    studentEmail: process.env.E2E_STUDENT_EMAIL!.trim(),
    studentPassword: process.env.E2E_STUDENT_PASSWORD!,
  };
}

export function getMultiActorE2ECredentials(): MultiActorE2ECredentials | null {
  assertStagingOnlyE2EEnvironment();

  if (getMissingMultiActorE2ECredentialVars().length > 0) {
    return null;
  }

  return {
    pendingStudentEmail: process.env.E2E_PENDING_STUDENT_EMAIL!.trim(),
    pendingStudentPassword: process.env.E2E_PENDING_STUDENT_PASSWORD!,
    student2Email: process.env.E2E_STUDENT_2_EMAIL!.trim(),
    student2Password: process.env.E2E_STUDENT_2_PASSWORD!,
  };
}
