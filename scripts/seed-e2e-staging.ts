/**
 * Isolated Staging-Only E2E Account Provisioning Helper
 * ---------------------------------------------------------------------------
 * Creates or reconciles the five synthetic E2E accounts on the isolated
 * QueueCast staging Supabase project and persists local E2E credentials strictly
 * into `.env.local` (after verifying `.gitignore` excludes `.env*.local`).
 *
 * STRICT SAFETY GUARDS:
 *  - Requires APP_ENV=test and NODE_ENV !== production.
 *  - Validates exact staging URL (https://sjtkxvksgdnfcvtbelti.supabase.co).
 *  - Uses ONLY TEST_SUPABASE_URL + TEST_SUPABASE_SECRET_KEY.
 *  - Refuses to overwrite non-synthetic emails outside `.test` domain.
 *  - Never logs passwords, API keys, or tokens.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type User } from "@supabase/supabase-js";
import type { ApprovalStatus, Database, UserRole } from "../src/types/database";

const VERIFIED_STAGING_URL = "https://sjtkxvksgdnfcvtbelti.supabase.co";

interface SyntheticAccountSpec {
  emailEnvKey:
    | "E2E_ADMIN_EMAIL"
    | "E2E_STAFF_EMAIL"
    | "E2E_STUDENT_EMAIL"
    | "E2E_PENDING_STUDENT_EMAIL"
    | "E2E_STUDENT_2_EMAIL";
  passwordEnvKey:
    | "E2E_ADMIN_PASSWORD"
    | "E2E_STAFF_PASSWORD"
    | "E2E_STUDENT_PASSWORD"
    | "E2E_PENDING_STUDENT_PASSWORD"
    | "E2E_STUDENT_2_PASSWORD";
  defaultEmail: string;
  fullName: string;
  role: UserRole;
  approvalStatus: ApprovalStatus;
  studentIdNumber?: string;
  department?: string;
}

const ACCOUNT_SPECS: readonly SyntheticAccountSpec[] = [
  {
    emailEnvKey: "E2E_ADMIN_EMAIL",
    passwordEnvKey: "E2E_ADMIN_PASSWORD",
    defaultEmail: "e2e.admin@example.test",
    fullName: "E2E Staging Admin",
    role: "admin",
    approvalStatus: "approved",
  },
  {
    emailEnvKey: "E2E_STAFF_EMAIL",
    passwordEnvKey: "E2E_STAFF_PASSWORD",
    defaultEmail: "e2e.staff@example.test",
    fullName: "E2E Staging Staff",
    role: "staff",
    approvalStatus: "approved",
  },
  {
    emailEnvKey: "E2E_STUDENT_EMAIL",
    passwordEnvKey: "E2E_STUDENT_PASSWORD",
    defaultEmail: "e2e.student1@example.test",
    fullName: "E2E Approved Student One",
    role: "student",
    approvalStatus: "approved",
    studentIdNumber: "E2E-STG-0001",
    department: "Computer Science",
  },
  {
    emailEnvKey: "E2E_PENDING_STUDENT_EMAIL",
    passwordEnvKey: "E2E_PENDING_STUDENT_PASSWORD",
    defaultEmail: "e2e.pending@example.test",
    fullName: "E2E Pending Student",
    role: "student",
    approvalStatus: "pending",
    studentIdNumber: "E2E-STG-0002",
    department: "Electrical Engineering",
  },
  {
    emailEnvKey: "E2E_STUDENT_2_EMAIL",
    passwordEnvKey: "E2E_STUDENT_2_PASSWORD",
    defaultEmail: "e2e.student2@example.test",
    fullName: "E2E Approved Student Two",
    role: "student",
    approvalStatus: "approved",
    studentIdNumber: "E2E-STG-0003",
    department: "Mechanical Engineering",
  },
];

function normalizeUrl(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/\/+$/, "").toLowerCase();
}

function parseEnvFile(filePath: string): Map<string, string> {
  const entries = new Map<string, string>();
  if (!fs.existsSync(filePath)) {
    return entries;
  }
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (match && match[1] && match[2] !== undefined) {
      entries.set(match[1], match[2]);
    }
  }
  return entries;
}

function generateStrongPassword(): string {
  return `QcE2E_${crypto.randomBytes(18).toString("base64url")}!9Aa`;
}

function assertGitignoreExcludesEnvLocal(repoRoot: string): void {
  const gitignorePath = path.join(repoRoot, ".gitignore");
  if (!fs.existsSync(gitignorePath)) {
    throw new Error("FAIL_CLOSED: .gitignore file is missing.");
  }
  const content = fs.readFileSync(gitignorePath, "utf8");
  const lines = content.split(/\r?\n/).map((line) => line.trim());
  if (!lines.includes(".env*.local") && !lines.includes(".env.local")) {
    throw new Error("FAIL_CLOSED: .gitignore does not exclude .env.local / .env*.local.");
  }
}

function upsertEnvLocalKeys(envPath: string, updates: Record<string, string>): void {
  const raw = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  const lines = raw.length > 0 ? raw.split(/\r?\n/) : [];
  const remaining = new Map(Object.entries(updates));

  const nextLines = lines.map((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    const key = match?.[1];
    if (key && remaining.has(key)) {
      const value = remaining.get(key) ?? "";
      remaining.delete(key);
      return `${key}=${value}`;
    }
    return line;
  });

  if (remaining.size > 0) {
    if (nextLines.length > 0 && nextLines[nextLines.length - 1] !== "") {
      nextLines.push("");
    }
    for (const [key, value] of remaining.entries()) {
      nextLines.push(`${key}=${value}`);
    }
  }

  fs.writeFileSync(envPath, `${nextLines.join("\n").replace(/\n*$/, "\n")}`, "utf8");
}

async function listAllStagingUsers(
  supabase: ReturnType<typeof createClient<Database>>
): Promise<User[]> {
  const users: User[] = [];
  let page = 1;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) {
      throw new Error(`Failed listing staging users: ${error.message}`);
    }
    users.push(...data.users);
    if (data.users.length < 200) {
      break;
    }
    page += 1;
  }
  return users;
}

async function main() {
  const repoRoot = process.cwd();
  const envLocalPath = path.join(repoRoot, ".env.local");
  const fileEnv = parseEnvFile(envLocalPath);

  const appEnv = (process.env.APP_ENV ?? "").trim();
  if (appEnv !== "test" || process.env.NODE_ENV === "production") {
    throw new Error(
      "FAIL_CLOSED: APP_ENV must explicitly be 'test' and NODE_ENV must not be 'production'."
    );
  }

  const testUrl = normalizeUrl(process.env.TEST_SUPABASE_URL ?? fileEnv.get("TEST_SUPABASE_URL"));
  const testPublishableKey = (
    process.env.TEST_SUPABASE_PUBLISHABLE_KEY ??
    fileEnv.get("TEST_SUPABASE_PUBLISHABLE_KEY") ??
    ""
  ).trim();
  const testSecretKey = (
    process.env.TEST_SUPABASE_SECRET_KEY ??
    fileEnv.get("TEST_SUPABASE_SECRET_KEY") ??
    ""
  ).trim();
  const mainUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? fileEnv.get("NEXT_PUBLIC_SUPABASE_URL")
  );

  if (testUrl !== VERIFIED_STAGING_URL) {
    throw new Error(
      `FAIL_CLOSED: TEST_SUPABASE_URL must equal ${VERIFIED_STAGING_URL}. Refusing execution.`
    );
  }
  if (mainUrl && mainUrl === testUrl) {
    throw new Error(
      "FAIL_CLOSED: NEXT_PUBLIC_SUPABASE_URL matches TEST_SUPABASE_URL. Refusing execution."
    );
  }
  if (!testPublishableKey) {
    throw new Error("FAIL_CLOSED: TEST_SUPABASE_PUBLISHABLE_KEY is required.");
  }
  if (!testSecretKey || testSecretKey.startsWith("sb_publishable_")) {
    throw new Error("FAIL_CLOSED: Valid server TEST_SUPABASE_SECRET_KEY is required.");
  }

  assertGitignoreExcludesEnvLocal(repoRoot);

  const supabase = createClient<Database>(testUrl, testSecretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const existingUsers = await listAllStagingUsers(supabase);
  const existingByEmail = new Map<string, User>();
  for (const user of existingUsers) {
    if (user.email) {
      existingByEmail.set(user.email.trim().toLowerCase(), user);
    }
  }

  const resolvedCredentials: Record<string, string> = {};
  const userIdsByRoleKey = new Map<string, string>();

  for (const spec of ACCOUNT_SPECS) {
    const email = (
      process.env[spec.emailEnvKey] ??
      fileEnv.get(spec.emailEnvKey) ??
      spec.defaultEmail
    )
      .trim()
      .toLowerCase();

    if (!email.endsWith(".test")) {
      throw new Error(
        `FAIL_CLOSED: ${spec.emailEnvKey} must belong to reserved .test synthetic domain.`
      );
    }

    const password = (
      process.env[spec.passwordEnvKey] ??
      fileEnv.get(spec.passwordEnvKey) ??
      generateStrongPassword()
    ).trim();

    if (password.length < 12) {
      throw new Error(`FAIL_CLOSED: ${spec.passwordEnvKey} must be at least 12 characters.`);
    }

    resolvedCredentials[spec.emailEnvKey] = email;
    resolvedCredentials[spec.passwordEnvKey] = password;

    const existing = existingByEmail.get(email);
    let userId: string;

    if (existing) {
      const { error: updateErr } = await supabase.auth.admin.updateUserById(existing.id, {
        password,
        email_confirm: true,
        user_metadata: { full_name: spec.fullName },
      });
      if (updateErr) {
        throw new Error(`Failed reconciling staging user (${spec.role}): ${updateErr.message}`);
      }
      userId = existing.id;
    } else {
      const { data: created, error: createErr } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: spec.fullName },
      });
      if (createErr || !created.user) {
        throw new Error(
          `Failed creating synthetic staging user (${spec.role}): ${createErr?.message}`
        );
      }
      userId = created.user.id;
    }

    userIdsByRoleKey.set(spec.emailEnvKey, userId);

    const { error: profileErr } = await supabase.from("profiles").upsert(
      {
        id: userId,
        full_name: spec.fullName,
        college_email: email,
        role: spec.role,
        approval_status: spec.approvalStatus,
      },
      { onConflict: "id" }
    );
    if (profileErr) {
      throw new Error(`Failed upserting staging profile (${spec.role}): ${profileErr.message}`);
    }

    if (spec.role === "student" && spec.studentIdNumber) {
      const adminId = userIdsByRoleKey.get("E2E_ADMIN_EMAIL") ?? null;
      const { error: verErr } = await supabase.from("student_verifications").upsert(
        {
          student_id: userId,
          student_id_number: spec.studentIdNumber,
          department: spec.department ?? null,
          decision: spec.approvalStatus,
          reviewed_by: spec.approvalStatus === "approved" ? adminId : null,
          rejection_reason: null,
          reviewed_at: spec.approvalStatus === "approved" ? new Date().toISOString() : null,
        },
        { onConflict: "student_id" }
      );
      if (verErr) {
        throw new Error(
          `Failed upserting verification record (${spec.emailEnvKey}): ${verErr.message}`
        );
      }
    }
  }

  // Verify all five synthetic accounts in Postgres before enabling E2E_TEST_ENABLED=true
  const verifiedIds = Array.from(userIdsByRoleKey.values());
  const { data: verifiedProfiles, error: verifyProfilesErr } = await supabase
    .from("profiles")
    .select("id, college_email, role, approval_status")
    .in("id", verifiedIds);

  if (verifyProfilesErr || !verifiedProfiles || verifiedProfiles.length !== ACCOUNT_SPECS.length) {
    throw new Error("FAIL_CLOSED: Post-provisioning profile count mismatch on staging.");
  }

  const profileById = new Map(verifiedProfiles.map((p) => [p.id, p]));
  for (const spec of ACCOUNT_SPECS) {
    const uid = userIdsByRoleKey.get(spec.emailEnvKey);
    const prof = uid ? profileById.get(uid) : undefined;
    if (!prof || prof.role !== spec.role || prof.approval_status !== spec.approvalStatus) {
      throw new Error(`FAIL_CLOSED: Profile verification mismatch for ${spec.emailEnvKey}.`);
    }
    console.log(
      `[OK] ${spec.emailEnvKey} -> email=${prof.college_email} role=${prof.role} approval_status=${prof.approval_status}`
    );
  }

  resolvedCredentials.E2E_TEST_ENABLED = "true";
  upsertEnvLocalKeys(envLocalPath, resolvedCredentials);
  console.log(
    "Staging E2E accounts verified and saved locally to .env.local with E2E_TEST_ENABLED=true."
  );
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : "Unknown provisioning error.";
  console.error(message);
  process.exit(1);
});
