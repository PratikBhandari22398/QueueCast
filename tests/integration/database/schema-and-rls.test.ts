import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../../../src/types/database";
import { evaluateStagingIsolation } from "../../helpers/staging-guard";

const stagingConfig = evaluateStagingIsolation({
  APP_ENV: process.env.APP_ENV,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  TEST_SUPABASE_URL: process.env.TEST_SUPABASE_URL,
  TEST_SUPABASE_PUBLISHABLE_KEY: process.env.TEST_SUPABASE_PUBLISHABLE_KEY,
  TEST_SUPABASE_ANON_KEY: process.env.TEST_SUPABASE_ANON_KEY,
  TEST_SUPABASE_SECRET_KEY: process.env.TEST_SUPABASE_SECRET_KEY,
  TEST_SUPABASE_SERVICE_ROLE_KEY: process.env.TEST_SUPABASE_SERVICE_ROLE_KEY,
});

const testUrl = stagingConfig.testUrl;
const testAnonKey = stagingConfig.testPublishableKey;
const testServiceRoleKey = stagingConfig.testSecretKey;
const canRunDbTests = stagingConfig.canRun;

function createAuthedClient(accessToken: string): SupabaseClient<Database> {
  if (!testUrl || !testAnonKey) {
    throw new Error(
      "TEST_SUPABASE_URL and TEST_SUPABASE_PUBLISHABLE_KEY (or TEST_SUPABASE_ANON_KEY) are required."
    );
  }
  return createClient<Database>(testUrl, testAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

describe.runIf(canRunDbTests)("Phase 1 Database Schema, Atomic Functions & RLS", () => {
  let serviceClient: SupabaseClient<Database>;
  const createdUserIds: string[] = [];
  const createdQueueIds: string[] = [];

  let adminId = "";
  let staffAssignedId = "";
  let staffUnassignedId = "";
  let studentApproved1Id = "";
  let studentApproved2Id = "";
  let studentApproved3Id = "";
  let studentApproved4Id = "";
  let studentPendingId = "";

  let adminClient: SupabaseClient<Database>;
  let staffAssignedClient: SupabaseClient<Database>;
  let staffUnassignedClient: SupabaseClient<Database>;
  let student1Client: SupabaseClient<Database>;
  let student2Client: SupabaseClient<Database>;
  let student3Client: SupabaseClient<Database>;
  let student4Client: SupabaseClient<Database>;
  let studentPendingClient: SupabaseClient<Database>;
  let anonClient: SupabaseClient<Database>;

  let activeQueueId = "";
  let inactiveQueueId = "";
  const concurrentStudentIdBySeq = new Map<number, string>();
  const studentClientById = new Map<string, SupabaseClient<Database>>();

  const testRunTag = `qc_test_${Date.now()}`;
  const testPassword = `QcTest!${Date.now()}_Pass`;

  async function provisionUser(params: {
    email: string;
    fullName: string;
    role: "student" | "staff" | "admin";
    approvalStatus: "pending" | "approved" | "rejected";
    studentIdNumber?: string;
  }): Promise<{ userId: string; client: SupabaseClient<Database> }> {
    const { data: created, error: createError } = await serviceClient.auth.admin.createUser({
      email: params.email,
      password: testPassword,
      email_confirm: true,
    });
    if (createError || !created.user) {
      throw new Error(`Failed creating test user ${params.email}: ${createError?.message}`);
    }

    const userId = created.user.id;
    createdUserIds.push(userId);

    const { error: profileError } = await serviceClient.from("profiles").insert({
      id: userId,
      full_name: params.fullName,
      college_email: params.email,
      role: params.role,
      approval_status: params.approvalStatus,
    });
    if (profileError) {
      throw profileError;
    }

    if (params.role === "student" && params.studentIdNumber) {
      const { error: verError } = await serviceClient.from("student_verifications").insert({
        student_id: userId,
        student_id_number: params.studentIdNumber,
        department: "Testing",
        decision: params.approvalStatus,
      });
      if (verError) {
        throw verError;
      }
    }

    const signInClient = createClient<Database>(testUrl!, testAnonKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: signedIn, error: signInError } = await signInClient.auth.signInWithPassword({
      email: params.email,
      password: testPassword,
    });
    if (signInError || !signedIn.session) {
      throw new Error(`Failed signing in ${params.email}: ${signInError?.message}`);
    }

    return {
      userId,
      client: createAuthedClient(signedIn.session.access_token),
    };
  }

  beforeAll(async () => {
    serviceClient = createClient<Database>(testUrl!, testServiceRoleKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    anonClient = createClient<Database>(testUrl!, testAnonKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const admin = await provisionUser({
      email: `${testRunTag}_admin@example.edu`,
      fullName: "Test Admin",
      role: "admin",
      approvalStatus: "approved",
    });
    adminId = admin.userId;
    adminClient = admin.client;

    const staffA = await provisionUser({
      email: `${testRunTag}_staff_a@example.edu`,
      fullName: "Test Staff Assigned",
      role: "staff",
      approvalStatus: "approved",
    });
    staffAssignedId = staffA.userId;
    staffAssignedClient = staffA.client;

    const staffB = await provisionUser({
      email: `${testRunTag}_staff_b@example.edu`,
      fullName: "Test Staff Unassigned",
      role: "staff",
      approvalStatus: "approved",
    });
    staffUnassignedId = staffB.userId;
    staffUnassignedClient = staffB.client;

    const s1 = await provisionUser({
      email: `${testRunTag}_s1@example.edu`,
      fullName: "Student One",
      role: "student",
      approvalStatus: "approved",
      studentIdNumber: `${testRunTag}_ID1`,
    });
    studentApproved1Id = s1.userId;
    student1Client = s1.client;

    const s2 = await provisionUser({
      email: `${testRunTag}_s2@example.edu`,
      fullName: "Student Two",
      role: "student",
      approvalStatus: "approved",
      studentIdNumber: `${testRunTag}_ID2`,
    });
    studentApproved2Id = s2.userId;
    student2Client = s2.client;
    studentClientById.set(studentApproved2Id, student2Client);

    const s3 = await provisionUser({
      email: `${testRunTag}_s3@example.edu`,
      fullName: "Student Three",
      role: "student",
      approvalStatus: "approved",
      studentIdNumber: `${testRunTag}_ID3`,
    });
    studentApproved3Id = s3.userId;
    student3Client = s3.client;
    studentClientById.set(studentApproved3Id, student3Client);

    const s4 = await provisionUser({
      email: `${testRunTag}_s4@example.edu`,
      fullName: "Student Four",
      role: "student",
      approvalStatus: "approved",
      studentIdNumber: `${testRunTag}_ID4`,
    });
    studentApproved4Id = s4.userId;
    student4Client = s4.client;
    studentClientById.set(studentApproved4Id, student4Client);

    const pending = await provisionUser({
      email: `${testRunTag}_pending@example.edu`,
      fullName: "Student Pending",
      role: "student",
      approvalStatus: "pending",
      studentIdNumber: `${testRunTag}_IDP`,
    });
    studentPendingId = pending.userId;
    studentPendingClient = pending.client;

    const prefixActive = `T${String(Date.now()).slice(-6)}A`;
    const prefixInactive = `T${String(Date.now()).slice(-6)}B`;

    const { data: qActive, error: qActiveErr } = await serviceClient
      .from("queues")
      .insert({
        name: "Test Active Queue",
        office_name: "Test Office",
        ticket_prefix: prefixActive,
        is_active: true,
        created_by: adminId,
      })
      .select()
      .single();
    if (qActiveErr) throw qActiveErr;
    activeQueueId = qActive.id;
    createdQueueIds.push(activeQueueId);

    const { data: qInactive, error: qInactiveErr } = await serviceClient
      .from("queues")
      .insert({
        name: "Test Inactive Queue",
        office_name: "Test Office",
        ticket_prefix: prefixInactive,
        is_active: false,
        created_by: adminId,
      })
      .select()
      .single();
    if (qInactiveErr) throw qInactiveErr;
    inactiveQueueId = qInactive.id;
    createdQueueIds.push(inactiveQueueId);

    const { error: assignErr } = await serviceClient.from("staff_assignments").insert({
      staff_id: staffAssignedId,
      queue_id: activeQueueId,
      assigned_by: adminId,
    });
    if (assignErr) throw assignErr;
  }, 60_000);

  afterAll(async () => {
    for (const qId of createdQueueIds) {
      await serviceClient.from("queues").update({ current_ticket_id: null }).eq("id", qId);
      await serviceClient.from("queues").delete().eq("id", qId);
    }
    for (const uId of createdUserIds) {
      await serviceClient.auth.admin.deleteUser(uId);
    }
  }, 60_000);

  it("enforces schema constraints and foreign key integrity", async () => {
    const { error: badPrefixErr } = await serviceClient.from("queues").insert({
      name: "Bad Prefix Queue",
      office_name: "Office",
      ticket_prefix: "bad-prefix!",
      created_by: adminId,
    });
    expect(badPrefixErr).toBeTruthy();

    const { error: badFkErr } = await serviceClient.from("staff_assignments").insert({
      staff_id: staffAssignedId,
      queue_id: "00000000-0000-0000-0000-000000000000",
      assigned_by: adminId,
    });
    expect(badFkErr).toBeTruthy();

    const { error: dupAssignErr } = await serviceClient.from("staff_assignments").insert({
      staff_id: staffAssignedId,
      queue_id: activeQueueId,
      assigned_by: adminId,
    });
    expect(dupAssignErr).toBeTruthy();
  }, 30_000);

  it("blocks unauthenticated and pending students from joining queues and reading queues", async () => {
    const { error: anonErr } = await anonClient.rpc("join_queue_atomic", {
      p_queue_id: activeQueueId,
    });
    expect(anonErr).toBeTruthy();

    const { error: pendingJoinErr } = await studentPendingClient.rpc("join_queue_atomic", {
      p_queue_id: activeQueueId,
    });
    expect(pendingJoinErr).toBeTruthy();

    const { data: pendingQueues } = await studentPendingClient.from("queues").select("id");
    expect(pendingQueues ?? []).toHaveLength(0);

    const { error: inactiveJoinErr } = await student1Client.rpc("join_queue_atomic", {
      p_queue_id: inactiveQueueId,
    });
    expect(inactiveJoinErr).toBeTruthy();
  }, 30_000);

  it("prevents duplicate active tickets on sequential and concurrent joins by the same student", async () => {
    const results = await Promise.all([
      student1Client.rpc("join_queue_atomic", { p_queue_id: activeQueueId }),
      student1Client.rpc("join_queue_atomic", { p_queue_id: activeQueueId }),
    ]);

    const successes = results.filter((r) => !r.error && r.data);
    const failures = results.filter((r) => Boolean(r.error));

    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    expect(successes[0]?.data?.sequence_number).toBe(1);
  }, 30_000);

  it("assigns unique sequential ticket numbers under concurrent multi-student joins", async () => {
    const results = await Promise.all([
      student2Client.rpc("join_queue_atomic", { p_queue_id: activeQueueId }),
      student3Client.rpc("join_queue_atomic", { p_queue_id: activeQueueId }),
      student4Client.rpc("join_queue_atomic", { p_queue_id: activeQueueId }),
    ]);

    for (const res of results) {
      expect(res.error).toBeNull();
      expect(res.data).toBeTruthy();
      concurrentStudentIdBySeq.set(res.data!.sequence_number, res.data!.student_id);
    }

    const sequences = results.map((r) => r.data!.sequence_number).sort((a, b) => a - b);
    expect(sequences).toEqual([2, 3, 4]);
  }, 30_000);

  it("triggers two_ahead notification when exactly two waiting students are ahead without duplicates", async () => {
    // Waiting students currently: seq 1 (s1), plus seq 2, 3, 4 assigned across s2/s3/s4.
    // Calling next moves seq 1 to 'called'; the student holding seq 4 has 2 waiting ahead.
    const seq4StudentId = concurrentStudentIdBySeq.get(4);
    expect(seq4StudentId).toBeTruthy();
    const seq4Client = studentClientById.get(seq4StudentId!);
    expect(seq4Client).toBeTruthy();

    const { data: callData, error: callErr } = await staffAssignedClient.rpc(
      "call_next_ticket_atomic",
      { p_queue_id: activeQueueId }
    );
    expect(callErr).toBeNull();
    expect(callData).toBeTruthy();

    const { data: seq4Notifs } = await seq4Client!
      .from("notifications")
      .select("*")
      .eq("queue_id", activeQueueId)
      .eq("type", "two_ahead");
    expect(seq4Notifs).toHaveLength(1);
  }, 30_000);

  it("prevents unassigned staff from calling, completing, or skipping tickets and prevents concurrent double-call", async () => {
    const { error: unassignedCallErr } = await staffUnassignedClient.rpc(
      "call_next_ticket_atomic",
      { p_queue_id: activeQueueId }
    );
    expect(unassignedCallErr).toBeTruthy();

    // Ticket seq 1 is currently 'called'. Calling next again must fail with conflict.
    const { error: secondCallErr } = await staffAssignedClient.rpc("call_next_ticket_atomic", {
      p_queue_id: activeQueueId,
    });
    expect(secondCallErr).toBeTruthy();

    // Complete seq 1
    const { data: s1Ticket } = await student1Client
      .from("queue_tickets")
      .select("id")
      .eq("queue_id", activeQueueId)
      .eq("sequence_number", 1)
      .single();
    expect(s1Ticket).toBeTruthy();

    const { error: unassignedCompleteErr } = await staffUnassignedClient.rpc(
      "complete_ticket_atomic",
      { p_ticket_id: s1Ticket!.id }
    );
    expect(unassignedCompleteErr).toBeTruthy();

    const { data: completed, error: completeErr } = await staffAssignedClient.rpc(
      "complete_ticket_atomic",
      { p_ticket_id: s1Ticket!.id }
    );
    expect(completeErr).toBeNull();
    expect(completed?.status).toBe("completed");

    // Concurrent call-next from assigned staff & admin: exactly one succeeds for seq 2.
    const parallelCalls = await Promise.all([
      staffAssignedClient.rpc("call_next_ticket_atomic", { p_queue_id: activeQueueId }),
      adminClient.rpc("call_next_ticket_atomic", { p_queue_id: activeQueueId }),
    ]);
    const callSuccesses = parallelCalls.filter((r) => !r.error);
    expect(callSuccesses).toHaveLength(1);
  }, 30_000);

  it("handles skip_ticket_atomic and lets skipped student rejoin at end with a new ticket", async () => {
    const seq2StudentId = concurrentStudentIdBySeq.get(2);
    expect(seq2StudentId).toBeTruthy();
    const seq2Client = studentClientById.get(seq2StudentId!);
    expect(seq2Client).toBeTruthy();

    const { data: s2Ticket } = await seq2Client!
      .from("queue_tickets")
      .select("id")
      .eq("queue_id", activeQueueId)
      .eq("sequence_number", 2)
      .single();
    expect(s2Ticket).toBeTruthy();

    const { data: skipped, error: skipErr } = await staffAssignedClient.rpc("skip_ticket_atomic", {
      p_ticket_id: s2Ticket!.id,
    });
    expect(skipErr).toBeNull();
    expect(skipped?.status).toBe("skipped");

    const { data: rejoinTicket, error: rejoinErr } = await seq2Client!.rpc("join_queue_atomic", {
      p_queue_id: activeQueueId,
    });
    expect(rejoinErr).toBeNull();
    expect(rejoinTicket?.sequence_number).toBe(5);
    expect(rejoinTicket?.status).toBe("waiting");
  }, 30_000);

  it("enforces RLS isolation across students, staff, and admins", async () => {
    // Student 1 cannot read Student 2's tickets or notifications
    const { data: otherTickets } = await student1Client
      .from("queue_tickets")
      .select("*")
      .eq("student_id", studentApproved2Id);
    expect(otherTickets ?? []).toHaveLength(0);

    // Student cannot directly insert into queue_tickets
    const { error: directInsertErr } = await student1Client.from("queue_tickets").insert({
      queue_id: activeQueueId,
      student_id: studentApproved1Id,
      ticket_code: "HACK-999",
      sequence_number: 999,
    });
    expect(directInsertErr).toBeTruthy();

    // Pending student cannot escalate role to admin or approval_status to approved
    const { error: roleEscalateErr } = await studentPendingClient
      .from("profiles")
      .update({ role: "admin" })
      .eq("id", studentPendingId);
    expect(roleEscalateErr).toBeTruthy();

    const { error: statusEscalateErr } = await studentPendingClient
      .from("profiles")
      .update({ approval_status: "approved" })
      .eq("id", studentPendingId);
    expect(statusEscalateErr).toBeTruthy();

    const { data: pendingProfileAfter } = await serviceClient
      .from("profiles")
      .select("role, approval_status")
      .eq("id", studentPendingId)
      .single();
    expect(pendingProfileAfter).toEqual({ role: "student", approval_status: "pending" });

    // Staff cannot read student_verifications or audit_logs
    const { data: staffVer } = await staffAssignedClient.from("student_verifications").select("*");
    expect(staffVer ?? []).toHaveLength(0);

    const { data: staffAudits } = await staffAssignedClient.from("audit_logs").select("*");
    expect(staffAudits ?? []).toHaveLength(0);

    // Admin can read audit_logs
    const { data: adminAudits, error: adminAuditErr } = await adminClient
      .from("audit_logs")
      .select("id")
      .limit(5);
    expect(adminAuditErr).toBeNull();
    expect((adminAudits ?? []).length).toBeGreaterThan(0);

    // Unused staffUnassignedId sanity check
    expect(staffUnassignedId).toBeTruthy();
  }, 30_000);

  it("enforces 0004 hardening: blocks helper RPC enumeration, locks protected profile columns, allows full_name update, notifies 3rd joiner without duplicates, and rejects case-insensitive duplicates", async () => {
    // 1. Student cannot enumerate another user's admin status
    const { error: enumAdminErr } = await student1Client.rpc("is_admin", {
      p_user_id: adminId,
    });
    expect(enumAdminErr).toBeTruthy();

    // 2. Student cannot inspect another user's staff assignment
    const { error: enumStaffErr } = await student1Client.rpc("is_staff_assigned_to_queue", {
      p_user_id: staffAssignedId,
      p_queue_id: activeQueueId,
    });
    expect(enumStaffErr).toBeTruthy();

    // 3. Admin can perform legitimate checks
    const { data: adminSelfCheck, error: adminSelfErr } = await adminClient.rpc("is_admin", {
      p_user_id: adminId,
    });
    expect(adminSelfErr).toBeNull();
    expect(adminSelfCheck).toBe(true);

    const { data: adminStaffCheck, error: adminStaffErr } = await adminClient.rpc(
      "is_staff_assigned_to_queue",
      {
        p_user_id: staffAssignedId,
        p_queue_id: activeQueueId,
      }
    );
    expect(adminStaffErr).toBeNull();
    expect(adminStaffCheck).toBe(true);

    // 4. Student cannot modify protected profile columns (college_email, role, approval_status, created_at)
    const { error: emailTamperErr } = await student1Client
      .from("profiles")
      .update({ college_email: `${testRunTag}_spoofed@example.edu` })
      .eq("id", studentApproved1Id);
    expect(emailTamperErr).toBeTruthy();

    const { error: createdAtTamperErr } = await student1Client
      .from("profiles")
      .update({ created_at: "2020-01-01T00:00:00Z" })
      .eq("id", studentApproved1Id);
    expect(createdAtTamperErr).toBeTruthy();

    // 5. Student can still update permitted display field (full_name)
    const updatedName = "Student One Updated";
    const { data: updatedProfile, error: nameUpdateErr } = await student1Client
      .from("profiles")
      .update({ full_name: updatedName })
      .eq("id", studentApproved1Id)
      .select("full_name")
      .single();
    expect(nameUpdateErr).toBeNull();
    expect(updatedProfile?.full_name).toBe(updatedName);

    // 6. Fresh queue: 3rd student receives two_ahead on join before anyone is called, without duplicates
    const prefixTwoAhead = `T${String(Date.now()).slice(-5)}2A`;
    const { data: twoAheadQueue, error: qErr } = await serviceClient
      .from("queues")
      .insert({
        name: "Two-Ahead Join Queue",
        office_name: "Test Office",
        ticket_prefix: prefixTwoAhead,
        is_active: true,
        created_by: adminId,
      })
      .select()
      .single();
    expect(qErr).toBeNull();
    createdQueueIds.push(twoAheadQueue!.id);

    await serviceClient.from("staff_assignments").insert({
      staff_id: staffAssignedId,
      queue_id: twoAheadQueue!.id,
      assigned_by: adminId,
    });

    const j1 = await student1Client.rpc("join_queue_atomic", { p_queue_id: twoAheadQueue!.id });
    const j2 = await student2Client.rpc("join_queue_atomic", { p_queue_id: twoAheadQueue!.id });
    const j3 = await student3Client.rpc("join_queue_atomic", { p_queue_id: twoAheadQueue!.id });
    expect(j1.error).toBeNull();
    expect(j2.error).toBeNull();
    expect(j3.error).toBeNull();

    const { data: s3TwoAheadBeforeCall } = await student3Client
      .from("notifications")
      .select("*")
      .eq("queue_id", twoAheadQueue!.id)
      .eq("ticket_id", j3.data!.id)
      .eq("type", "two_ahead");
    expect(s3TwoAheadBeforeCall).toHaveLength(1);

    // Joining a 4th student and calling 1st must not duplicate s3's two_ahead alert
    const j4 = await student4Client.rpc("join_queue_atomic", { p_queue_id: twoAheadQueue!.id });
    expect(j4.error).toBeNull();

    const callFirst = await staffAssignedClient.rpc("call_next_ticket_atomic", {
      p_queue_id: twoAheadQueue!.id,
    });
    expect(callFirst.error).toBeNull();

    const { data: s3TwoAheadAfter } = await student3Client
      .from("notifications")
      .select("*")
      .eq("queue_id", twoAheadQueue!.id)
      .eq("ticket_id", j3.data!.id)
      .eq("type", "two_ahead");
    expect(s3TwoAheadAfter).toHaveLength(1);

    // Complete first ticket safely under consistent lock order
    const completeFirst = await staffAssignedClient.rpc("complete_ticket_atomic", {
      p_ticket_id: j1.data!.id,
    });
    expect(completeFirst.error).toBeNull();

    // 7. Case-insensitive duplicate email & student ID rejected
    const { error: dupCaseEmailErr } = await serviceClient.from("profiles").insert({
      id: studentApproved1Id,
      full_name: "Dup Email",
      college_email: `  ${testRunTag}_S1@EXAMPLE.EDU `,
    });
    expect(dupCaseEmailErr).toBeTruthy();

    const { error: dupCaseIdErr } = await serviceClient.from("student_verifications").insert({
      student_id: adminId,
      student_id_number: ` ${testRunTag.toLowerCase()}_id1 `,
    });
    expect(dupCaseIdErr).toBeTruthy();
  }, 30_000);

  it("enforces 0005 SECURITY DEFINER authorization fixes, admin/service role preservation, and internal RPC grants", async () => {
    // 1. Admin can legitimately manage another user's role & approval_status
    const { data: promotedByAdmin, error: adminPromoteErr } = await adminClient
      .from("profiles")
      .update({ role: "staff", approval_status: "approved" })
      .eq("id", studentPendingId)
      .select("role, approval_status")
      .single();
    expect(adminPromoteErr).toBeNull();
    expect(promotedByAdmin).toEqual({ role: "staff", approval_status: "approved" });

    // 2. Legitimate service_role operations still work (restore pending student profile & query helpers)
    const { data: restoredByService, error: serviceRestoreErr } = await serviceClient
      .from("profiles")
      .update({ role: "student", approval_status: "pending" })
      .eq("id", studentPendingId)
      .select("role, approval_status")
      .single();
    expect(serviceRestoreErr).toBeNull();
    expect(restoredByService).toEqual({ role: "student", approval_status: "pending" });

    const { data: serviceAdminCheck, error: serviceAdminErr } = await serviceClient.rpc(
      "is_admin",
      {
        p_user_id: adminId,
      }
    );
    expect(serviceAdminErr).toBeNull();
    expect(serviceAdminCheck).toBe(true);

    // 3. Direct calls to notify_two_ahead_for_queue are blocked for anon and authenticated clients
    const callInternalNotifyRpc = async (client: SupabaseClient<Database>, queueId: string) => {
      const rpcInvoker = client.rpc.bind(client) as unknown as (
        fn: string,
        args: { p_queue_id: string }
      ) => Promise<{ data: unknown; error: { message?: string; code?: string } | null }>;
      return rpcInvoker("notify_two_ahead_for_queue", { p_queue_id: queueId });
    };

    const { error: anonNotifyErr } = await callInternalNotifyRpc(anonClient, activeQueueId);
    expect(anonNotifyErr).toBeTruthy();

    const { error: studentNotifyErr } = await callInternalNotifyRpc(student1Client, activeQueueId);
    expect(studentNotifyErr).toBeTruthy();

    const { error: staffNotifyErr } = await callInternalNotifyRpc(
      staffAssignedClient,
      activeQueueId
    );
    expect(staffNotifyErr).toBeTruthy();
  }, 30_000);
});
