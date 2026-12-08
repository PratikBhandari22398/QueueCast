/**
 * Isolated Development-Only Seed Script
 * ---------------------------------------------------------------------------
 * Creates synthetic test users (Admin, Staff, Approved/Pending Students) and
 * sample campus queues in a development Supabase project.
 *
 * SAFETY GUARD: Explicitly refuses to run outside APP_ENV=development.
 * Never run against production or store real student PII here.
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";

async function main() {
  const appEnv = process.env.APP_ENV ?? "development";
  if (appEnv !== "development" || process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run dev seed outside APP_ENV=development.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  }

  const supabase = createClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const devPassword = process.env.DEV_SEED_PASSWORD;
  if (!devPassword || devPassword.length < 12) {
    throw new Error(
      "Set DEV_SEED_PASSWORD (>= 12 characters) in your local environment before seeding."
    );
  }

  const seedUsers = [
    {
      email: "admin.dev@example.edu",
      fullName: "Dev Campus Admin",
      role: "admin" as const,
      approvalStatus: "approved" as const,
    },
    {
      email: "staff.exam@example.edu",
      fullName: "Dev Exam Staff",
      role: "staff" as const,
      approvalStatus: "approved" as const,
    },
    {
      email: "student.approved@example.edu",
      fullName: "Dev Approved Student",
      role: "student" as const,
      approvalStatus: "approved" as const,
      studentIdNumber: "DEV-2026-0001",
      department: "Computer Science",
    },
    {
      email: "student.pending@example.edu",
      fullName: "Dev Pending Student",
      role: "student" as const,
      approvalStatus: "pending" as const,
      studentIdNumber: "DEV-2026-0002",
      department: "Electrical Engineering",
    },
  ];

  const createdIds = new Map<string, string>();

  for (const account of seedUsers) {
    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email: account.email,
      password: devPassword,
      email_confirm: true,
    });

    let userId = created.user?.id;
    if (createError && !userId) {
      const { data: listed } = await supabase.auth.admin.listUsers();
      userId = listed.users.find((u) => u.email === account.email)?.id;
    }

    if (!userId) {
      throw new Error(`Unable to provision dev user ${account.email}: ${createError?.message}`);
    }

    createdIds.set(account.email, userId);

    const { error: profileError } = await supabase.from("profiles").upsert({
      id: userId,
      full_name: account.fullName,
      college_email: account.email,
      role: account.role,
      approval_status: account.approvalStatus,
    });

    if (profileError) {
      throw profileError;
    }

    if (account.role === "student" && account.studentIdNumber) {
      const { error: verError } = await supabase.from("student_verifications").upsert(
        {
          student_id: userId,
          student_id_number: account.studentIdNumber,
          department: account.department,
          decision: account.approvalStatus,
          reviewed_by:
            account.approvalStatus === "approved"
              ? (createdIds.get("admin.dev@example.edu") ?? null)
              : null,
          reviewed_at: account.approvalStatus === "approved" ? new Date().toISOString() : null,
        },
        { onConflict: "student_id" }
      );
      if (verError) {
        throw verError;
      }
    }
  }

  const adminId = createdIds.get("admin.dev@example.edu");
  const staffId = createdIds.get("staff.exam@example.edu");
  if (!adminId || !staffId) {
    throw new Error("Required dev admin/staff IDs missing.");
  }

  const { data: examQueue, error: queueError } = await supabase
    .from("queues")
    .upsert(
      {
        name: "Examination Form Desk",
        office_name: "Examination Cell",
        description: "Submission and verification of semester examination forms.",
        ticket_prefix: "EXM",
        is_active: true,
        created_by: adminId,
      },
      { onConflict: "ticket_prefix" }
    )
    .select()
    .single();

  if (queueError) {
    throw queueError;
  }

  const { error: assignError } = await supabase.from("staff_assignments").upsert(
    {
      staff_id: staffId,
      queue_id: examQueue.id,
      assigned_by: adminId,
    },
    { onConflict: "staff_id,queue_id" }
  );

  if (assignError) {
    throw assignError;
  }

  console.log("Development seed completed safely for isolated dev environment.");
}

main().catch((err) => {
  console.error("Dev seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
