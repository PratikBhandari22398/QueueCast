/**
 * QueueCast — Traditional Idempotent Seed Script
 * -----------------------------------------------------------------------------
 * Supports BOTH traditional `.env` and Next.js `.env.local` files automatically.
 * Supports BOTH `SUPABASE_SECRET_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.
 * Pass `--staging` to explicitly target `TEST_SUPABASE_*` in APP_ENV=test.
 *
 * Seeds verified campus demo accounts (Admin, Staff, Approved Students, Pending
 * Student), 4 campus queues (including Bonafide Certificate Desk), staff
 * assignments, active running tickets, two-ahead notifications, and audit logs.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const DEFAULT_DEMO_PASSWORD = "QueueCastDemo!2026";
const VERIFIED_STAGING_URL = "https://sjtkxvksgdnfcvtbelti.supabase.co";

function parseEnvFile(filePath) {
  const map = new Map();
  if (!fs.existsSync(filePath)) {
    return map;
  }
  const raw = fs.readFileSync(filePath, "utf8");
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    map.set(key, value);
  }
  return map;
}

function loadEnvHierarchy(repoRoot) {
  const baseEnv = parseEnvFile(path.join(repoRoot, ".env"));
  const localEnv = parseEnvFile(path.join(repoRoot, ".env.local"));
  const merged = new Map([...baseEnv.entries(), ...localEnv.entries()]);
  for (const [key, value] of merged.entries()) {
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function cleanSecret(value) {
  const trimmed = (value ?? "").trim();
  if (
    !trimmed ||
    trimmed.includes("your_server_only_") ||
    trimmed.includes("your_supabase_") ||
    trimmed.includes("your-project-ref") ||
    trimmed.includes("replace_with_")
  ) {
    return "";
  }
  return trimmed;
}

function resolveSeedConfig(useStaging) {
  const appEnv = (process.env.APP_ENV ?? "development").trim();
  if (appEnv === "production" || process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run demo seed inside production (APP_ENV/NODE_ENV=production).");
  }

  if (useStaging) {
    const url = cleanSecret(process.env.TEST_SUPABASE_URL).replace(/\/+$/, "");
    const secretKey = cleanSecret(process.env.TEST_SUPABASE_SECRET_KEY);
    const publishableKey = cleanSecret(process.env.TEST_SUPABASE_PUBLISHABLE_KEY);
    if (url.toLowerCase() !== VERIFIED_STAGING_URL) {
      throw new Error(`--staging requires TEST_SUPABASE_URL=${VERIFIED_STAGING_URL}.`);
    }
    if (!secretKey) {
      throw new Error("TEST_SUPABASE_SECRET_KEY is required when seeding --staging.");
    }
    return { url, secretKey, publishableKey };
  }

  const url = cleanSecret(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
  const secretKey = cleanSecret(
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const publishableKey = cleanSecret(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!url) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing in .env or .env.local.");
  }
  if (!secretKey) {
    throw new Error(
      "SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) is missing in .env / .env.local.\n" +
        "Add your Supabase service_role/secret key OR run supabase/seed.sql directly in Supabase Dashboard -> SQL Editor."
    );
  }
  return { url, secretKey, publishableKey };
}

function resolveAccountPassword(role, useDemoFallback) {
  const envFallback = cleanSecret(process.env.DEV_SEED_PASSWORD);
  const roleSpecific =
    role === "admin"
      ? cleanSecret(process.env.DEMO_ADMIN_PASSWORD)
      : role === "staff"
        ? cleanSecret(process.env.DEMO_STAFF_PASSWORD)
        : cleanSecret(process.env.DEMO_STUDENT_PASSWORD);

  const chosen = roleSpecific || envFallback || (useDemoFallback ? DEFAULT_DEMO_PASSWORD : "");
  if (!chosen || chosen.length < 8) {
    throw new Error(`Missing valid password (min 8 chars) for demo ${role} seed account.`);
  }
  return chosen;
}

async function listAllUsers(supabase) {
  const users = [];
  let page = 1;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      throw new Error(`Failed listing Supabase Auth users: ${error.message}`);
    }
    users.push(...data.users);
    if (data.users.length < 200) {
      break;
    }
    page += 1;
  }
  return users;
}

async function upsertSeedUsers(supabase, allowDefaultPassword) {
  const demoAdminEmail =
    cleanSecret(process.env.DEMO_ADMIN_EMAIL).toLowerCase() || "demo.admin@queuecast.edu";
  const demoStaffEmail =
    cleanSecret(process.env.DEMO_STAFF_EMAIL).toLowerCase() || "demo.staff@queuecast.edu";
  const demoStudentEmail =
    cleanSecret(process.env.DEMO_STUDENT_EMAIL).toLowerCase() || "demo.student@queuecast.edu";

  const specs = [
    {
      key: "admin",
      email: demoAdminEmail,
      password: resolveAccountPassword("admin", allowDefaultPassword),
      fullName: "Dr. Arvind Kulkarni",
      role: "admin",
      approvalStatus: "approved",
    },
    {
      key: "staff",
      email: demoStaffEmail,
      password: resolveAccountPassword("staff", allowDefaultPassword),
      fullName: "Prof. Meera Deshmukh",
      role: "staff",
      approvalStatus: "approved",
    },
    {
      key: "student",
      email: demoStudentEmail,
      password: resolveAccountPassword("student", allowDefaultPassword),
      fullName: "Aarav Sharma",
      role: "student",
      approvalStatus: "approved",
      studentIdNumber: "CS2026-0104",
      department: "Computer Science",
    },
    {
      key: "peer1",
      email: "riya.patel@queuecast.edu",
      password: resolveAccountPassword("student", allowDefaultPassword),
      fullName: "Riya Patel",
      role: "student",
      approvalStatus: "approved",
      studentIdNumber: "CS2026-0101",
      department: "Computer Science",
    },
    {
      key: "peer2",
      email: "kabir.verma@queuecast.edu",
      password: resolveAccountPassword("student", allowDefaultPassword),
      fullName: "Kabir Verma",
      role: "student",
      approvalStatus: "approved",
      studentIdNumber: "EC2026-0102",
      department: "Electronics Engineering",
    },
    {
      key: "peer3",
      email: "ananya.singh@queuecast.edu",
      password: resolveAccountPassword("student", allowDefaultPassword),
      fullName: "Ananya Singh",
      role: "student",
      approvalStatus: "approved",
      studentIdNumber: "ME2026-0103",
      department: "Mechanical Engineering",
    },
    {
      key: "pending",
      email: "neha.pending@queuecast.edu",
      password: resolveAccountPassword("student", allowDefaultPassword),
      fullName: "Neha Joshi",
      role: "student",
      approvalStatus: "pending",
      studentIdNumber: "IT2026-0199",
      department: "Information Technology",
    },
  ];

  const existingUsers = await listAllUsers(supabase);
  const existingByEmail = new Map(
    existingUsers.filter((u) => u.email).map((u) => [u.email.trim().toLowerCase(), u])
  );

  const ids = new Map();
  const credentials = new Map();

  for (const spec of specs) {
    const existing = existingByEmail.get(spec.email);
    let userId;
    if (existing) {
      const { error } = await supabase.auth.admin.updateUserById(existing.id, {
        password: spec.password,
        email_confirm: true,
        user_metadata: { full_name: spec.fullName },
      });
      if (error) {
        throw new Error(`Failed updating auth user ${spec.email}: ${error.message}`);
      }
      userId = existing.id;
    } else {
      const { data, error } = await supabase.auth.admin.createUser({
        email: spec.email,
        password: spec.password,
        email_confirm: true,
        user_metadata: { full_name: spec.fullName },
      });
      if (error || !data.user) {
        throw new Error(`Failed creating auth user ${spec.email}: ${error?.message}`);
      }
      userId = data.user.id;
    }

    ids.set(spec.key, userId);
    credentials.set(spec.key, { email: spec.email, password: spec.password, role: spec.role });

    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: userId,
        full_name: spec.fullName,
        college_email: spec.email,
        role: spec.role,
        approval_status: spec.approvalStatus,
      },
      { onConflict: "id" }
    );
    if (profileError) {
      throw new Error(`Profile upsert failed for ${spec.email}: ${profileError.message}`);
    }

    if (spec.role === "student" && spec.studentIdNumber) {
      const adminId = ids.get("admin") ?? null;
      const { error: verError } = await supabase.from("student_verifications").upsert(
        {
          student_id: userId,
          student_id_number: spec.studentIdNumber,
          department: spec.department,
          decision: spec.approvalStatus,
          reviewed_by: spec.approvalStatus === "approved" ? adminId : null,
          reviewed_at: spec.approvalStatus === "approved" ? new Date().toISOString() : null,
          rejection_reason: null,
        },
        { onConflict: "student_id" }
      );
      if (verError) {
        throw new Error(`Verification upsert failed for ${spec.email}: ${verError.message}`);
      }
    }
  }

  return { ids, credentials };
}

async function seedCampusQueues(supabase, adminId, staffId) {
  const queueSpecs = [
    {
      name: "Bonafide Certificate Desk",
      office_name: "Student Affairs Block A, Room 104",
      description:
        "Issues signed bonafide certificates, fee structure statements, and student enrollment letters.",
      ticket_prefix: "BON",
      is_active: true,
      created_by: adminId,
    },
    {
      name: "Exam Form Submission",
      office_name: "Examination Cell, Window 2",
      description:
        "Semester examination form verification, ATKT scrutiny, and hall ticket endorsement.",
      ticket_prefix: "EXM",
      is_active: true,
      created_by: adminId,
    },
    {
      name: "HOD Office",
      office_name: "CS Department, 2nd Floor, Room 208",
      description:
        "Head of Department academic approvals, internship NOC letters, and credit sign-offs.",
      ticket_prefix: "HOD",
      is_active: true,
      created_by: adminId,
    },
    {
      name: "Admission Form Submission",
      office_name: "Admissions Block B, Counter 1",
      description:
        "New academic intake enrollment check and original document verification (Admin toggle demo).",
      ticket_prefix: "ADM",
      is_active: false,
      created_by: adminId,
    },
  ];

  const queueByPrefix = new Map();
  for (const q of queueSpecs) {
    const { data, error } = await supabase
      .from("queues")
      .upsert(q, { onConflict: "ticket_prefix" })
      .select()
      .single();
    if (error || !data) {
      throw new Error(`Queue upsert failed (${q.ticket_prefix}): ${error?.message}`);
    }
    queueByPrefix.set(q.ticket_prefix, data);

    const { error: assignErr } = await supabase.from("staff_assignments").upsert(
      {
        staff_id: staffId,
        queue_id: data.id,
        assigned_by: adminId,
      },
      { onConflict: "staff_id,queue_id" }
    );
    if (assignErr) {
      throw new Error(`Staff assignment failed (${q.ticket_prefix}): ${assignErr.message}`);
    }
  }

  return queueByPrefix;
}

async function seedTicketsIfQueueEmpty(supabase, queue, ticketDefs, staffId) {
  const { count, error: countErr } = await supabase
    .from("queue_tickets")
    .select("id", { count: "exact", head: true })
    .eq("queue_id", queue.id);
  if (countErr) {
    throw new Error(`Ticket check failed for ${queue.ticket_prefix}: ${countErr.message}`);
  }
  if ((count ?? 0) > 0) {
    return null;
  }

  const inserted = [];
  for (const def of ticketDefs) {
    const now = Date.now();
    const wasProcessed =
      def.status === "called" || def.status === "completed" || def.status === "skipped";
    const { data, error } = await supabase
      .from("queue_tickets")
      .insert({
        queue_id: queue.id,
        student_id: def.studentId,
        ticket_code: `${queue.ticket_prefix}-${String(def.seq).padStart(3, "0")}`,
        sequence_number: def.seq,
        status: def.status,
        called_at: wasProcessed ? new Date(now - (10 - def.seq) * 60_000).toISOString() : null,
        completed_at: def.status === "completed" ? new Date(now - 5 * 60_000).toISOString() : null,
        skipped_at: def.status === "skipped" ? new Date(now - 4 * 60_000).toISOString() : null,
        processed_by: wasProcessed ? staffId : null,
      })
      .select()
      .single();
    if (error || !data) {
      throw new Error(`Ticket seed failed (${queue.ticket_prefix}-${def.seq}): ${error?.message}`);
    }
    inserted.push(data);
  }

  const calledRow = inserted.find((t) => t.status === "called") ?? null;
  const maxSeq = ticketDefs.reduce((m, t) => Math.max(m, t.seq), 0);
  const { error: qUpdErr } = await supabase
    .from("queues")
    .update({
      next_sequence_number: maxSeq + 1,
      current_ticket_id: calledRow ? calledRow.id : null,
      current_ticket_code: calledRow ? calledRow.ticket_code : null,
    })
    .eq("id", queue.id);
  if (qUpdErr) {
    throw new Error(`Queue pointer update failed (${queue.ticket_prefix}): ${qUpdErr.message}`);
  }

  return inserted;
}

async function seedLiveQueueFlow(supabase, ids, queueByPrefix) {
  const bon = queueByPrefix.get("BON");
  const exm = queueByPrefix.get("EXM");
  const hod = queueByPrefix.get("HOD");
  const studentId = ids.get("student");
  const peer1Id = ids.get("peer1");
  const peer2Id = ids.get("peer2");
  const peer3Id = ids.get("peer3");
  const adminId = ids.get("admin");
  const staffId = ids.get("staff");

  const bonTickets = await seedTicketsIfQueueEmpty(
    supabase,
    bon,
    [
      { seq: 1, studentId: peer3Id, status: "completed" },
      { seq: 2, studentId: peer1Id, status: "called" },
      { seq: 3, studentId: peer2Id, status: "waiting" },
      { seq: 4, studentId: peer3Id, status: "waiting" },
      { seq: 5, studentId, status: "waiting" },
    ],
    staffId
  );

  await seedTicketsIfQueueEmpty(
    supabase,
    exm,
    [
      { seq: 1, studentId: peer1Id, status: "called" },
      { seq: 2, studentId: peer2Id, status: "waiting" },
    ],
    staffId
  );

  const hodTickets = await seedTicketsIfQueueEmpty(
    supabase,
    hod,
    [
      { seq: 1, studentId, status: "skipped" },
      { seq: 2, studentId: peer3Id, status: "called" },
      { seq: 3, studentId: peer1Id, status: "waiting" },
    ],
    staffId
  );

  if (bonTickets) {
    const demoBonTicket = bonTickets.find(
      (t) => t.student_id === studentId && t.status === "waiting"
    );
    if (demoBonTicket) {
      await supabase.from("notifications").upsert(
        {
          user_id: studentId,
          queue_id: bon.id,
          ticket_id: demoBonTicket.id,
          type: "two_ahead",
          message: `Two students remain ahead for ${demoBonTicket.ticket_code} at ${bon.name}. Proceed toward ${bon.office_name}.`,
          is_read: false,
        },
        { onConflict: "ticket_id,type" }
      );
    }
  }

  if (hodTickets) {
    const skippedHodTicket = hodTickets.find(
      (t) => t.student_id === studentId && t.status === "skipped"
    );
    if (skippedHodTicket) {
      await supabase.from("notifications").upsert(
        {
          user_id: studentId,
          queue_id: hod.id,
          ticket_id: skippedHodTicket.id,
          type: "skipped",
          message: `Your ticket ${skippedHodTicket.ticket_code} at ${hod.name} was marked Skipped / No-Show. Rejoin to receive a new ticket at the end of the line.`,
          is_read: false,
        },
        { onConflict: "ticket_id,type" }
      );
    }
  }

  const { count: auditCount } = await supabase
    .from("audit_logs")
    .select("id", { count: "exact", head: true });
  if ((auditCount ?? 0) === 0) {
    await supabase.from("audit_logs").insert([
      {
        actor_id: adminId,
        action: "queue_activated",
        target_type: "queue",
        target_id: bon.id,
        metadata: { queueName: bon.name, source: "seed" },
      },
      {
        actor_id: adminId,
        action: "student_verification_approved",
        target_type: "student_verification",
        target_id: studentId,
        metadata: { studentIdNumber: "CS2026-0104", source: "seed" },
      },
    ]);
  }
}

async function verifyDemoLogins(url, publishableKey, credentials) {
  if (!publishableKey) {
    process.stdout.write(
      "Skipping live signInWithPassword verification (publishable key not configured).\n"
    );
    return;
  }
  const client = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  for (const key of ["admin", "staff", "student", "pending"]) {
    const cred = credentials.get(key);
    const { data, error } = await client.auth.signInWithPassword({
      email: cred.email,
      password: cred.password,
    });
    if (error || !data.user) {
      throw new Error(`Sign-in verification failed for ${cred.email}: ${error?.message}`);
    }
    await client.auth.signOut({ scope: "local" }).catch(() => undefined);
    process.stdout.write(`[LOGIN OK] ${cred.role.padEnd(7)} -> ${cred.email}\n`);
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  loadEnvHierarchy(process.cwd());
  const useStaging = args.has("--staging");
  const { url, secretKey, publishableKey } = resolveSeedConfig(useStaging);

  const supabase = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { ids, credentials } = await upsertSeedUsers(supabase, true);
  const queueByPrefix = await seedCampusQueues(supabase, ids.get("admin"), ids.get("staff"));
  await seedLiveQueueFlow(supabase, ids, queueByPrefix);
  await verifyDemoLogins(url, publishableKey, credentials);

  process.stdout.write(`\nQueueCast seed completed successfully against: ${url}\n`);
  process.stdout.write(
    "Seeded Queues: BON (Bonafide), EXM (Exam Form), HOD (HOD Office), ADM (Paused)\n"
  );
}

main().catch((err) => {
  console.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
