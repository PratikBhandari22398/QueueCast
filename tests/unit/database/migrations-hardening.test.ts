import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = path.resolve(__dirname, "../../../supabase/migrations");

function readMigration(filename: string): string {
  return fs.readFileSync(path.join(migrationsDir, filename), "utf8");
}

function extractFunctionBody(sql: string, fnSignatureStart: string): string {
  const startIdx = sql.indexOf(fnSignatureStart);
  if (startIdx === -1) {
    throw new Error(`Function not found: ${fnSignatureStart}`);
  }
  const rest = sql.slice(startIdx);
  const endMarker = rest.indexOf("$$;");
  if (endMarker === -1) {
    throw new Error(`End marker $$; not found for: ${fnSignatureStart}`);
  }
  return rest.slice(0, endMarker + 3);
}

describe("Phase 1.1 Migration 0004 Static Contract Verification", () => {
  it("keeps sequential migration files 0001 through 0005 intact and non-destructive", () => {
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    expect(files).toEqual([
      "0001_initial_schema.sql",
      "0002_atomic_queue_functions.sql",
      "0003_rls_and_realtime.sql",
      "0004_security_and_two_ahead_hardening.sql",
      "0005_fix_security_definer_role_checks.sql",
    ]);

    for (const file of files) {
      const sql = readMigration(file);
      expect(sql).not.toMatch(/\b(DROP\s+TABLE|DROP\s+DATABASE|TRUNCATE|DELETE\s+FROM)\b/i);
    }
  });

  it("restricts is_admin and is_staff_assigned_to_queue against arbitrary UUID enumeration while preserving SECURITY DEFINER and search_path", () => {
    const sql0004 = readMigration("0004_security_and_two_ahead_hardening.sql");

    const isAdminFn = extractFunctionBody(sql0004, "CREATE OR REPLACE FUNCTION public.is_admin");
    expect(isAdminFn).toContain("SECURITY DEFINER");
    expect(isAdminFn).toContain("SET search_path = public, pg_temp");
    expect(isAdminFn).toContain("p_user_id <> v_caller_id");
    expect(isAdminFn).toContain("42501");

    const isStaffFn = extractFunctionBody(
      sql0004,
      "CREATE OR REPLACE FUNCTION public.is_staff_assigned_to_queue"
    );
    expect(isStaffFn).toContain("SECURITY DEFINER");
    expect(isStaffFn).toContain("SET search_path = public, pg_temp");
    expect(isStaffFn).toContain("p_user_id <> v_caller_id");
    expect(isStaffFn).toContain("42501");

    expect(sql0004).toContain("REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC;");
    expect(sql0004).toContain("GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;");
    expect(sql0004).toContain(
      "REVOKE ALL ON FUNCTION public.is_staff_assigned_to_queue(uuid, uuid) FROM PUBLIC;"
    );
    expect(sql0004).toContain(
      "GRANT EXECUTE ON FUNCTION public.is_staff_assigned_to_queue(uuid, uuid) TO authenticated;"
    );
  });

  it("protects id, role, approval_status, college_email, and created_at in guard_profile_privileged_columns", () => {
    const sql0004 = readMigration("0004_security_and_two_ahead_hardening.sql");
    const guardFn = extractFunctionBody(
      sql0004,
      "CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns"
    );

    expect(guardFn).toContain("NEW.id IS DISTINCT FROM OLD.id");
    expect(guardFn).toContain("NEW.role IS DISTINCT FROM OLD.role");
    expect(guardFn).toContain("NEW.approval_status IS DISTINCT FROM OLD.approval_status");
    expect(guardFn).toContain("NEW.college_email IS DISTINCT FROM OLD.college_email");
    expect(guardFn).toContain("NEW.created_at IS DISTINCT FROM OLD.created_at");
    expect(guardFn).not.toContain("NEW.full_name IS DISTINCT FROM OLD.full_name");
  });

  it("triggers notify_two_ahead_for_queue inside join_queue_atomic after ticket insertion", () => {
    const sql0004 = readMigration("0004_security_and_two_ahead_hardening.sql");
    const joinFn = extractFunctionBody(
      sql0004,
      "CREATE OR REPLACE FUNCTION public.join_queue_atomic"
    );

    const insertIdx = joinFn.indexOf("INSERT INTO public.queue_tickets");
    const notifyIdx = joinFn.indexOf("PERFORM public.notify_two_ahead_for_queue(p_queue_id);");

    expect(insertIdx).toBeGreaterThan(-1);
    expect(notifyIdx).toBeGreaterThan(insertIdx);
  });

  it("standardizes parent-before-child FOR UPDATE lock ordering in complete_ticket_atomic and skip_ticket_atomic", () => {
    const sql0004 = readMigration("0004_security_and_two_ahead_hardening.sql");

    for (const fnName of ["complete_ticket_atomic", "skip_ticket_atomic"]) {
      const fnBody = extractFunctionBody(sql0004, `CREATE OR REPLACE FUNCTION public.${fnName}`);
      const lockQueueIdx = fnBody.indexOf(
        "FROM public.queues\n  WHERE id = v_queue_id\n  FOR UPDATE;"
      );
      const lockTicketIdx = fnBody.indexOf(
        "FROM public.queue_tickets\n  WHERE id = p_ticket_id\n    AND queue_id = v_queue_id\n  FOR UPDATE;"
      );

      expect(lockQueueIdx).toBeGreaterThan(-1);
      expect(lockTicketIdx).toBeGreaterThan(lockQueueIdx);
    }
  });

  it("includes duplicate-detection preflight checks before case-insensitive unique indexes", () => {
    const sql0004 = readMigration("0004_security_and_two_ahead_hardening.sql");

    const preflightIdx = sql0004.indexOf("MIGRATION_PREFLIGHT_FAILED");
    const emailIdx = sql0004.indexOf(
      "CREATE UNIQUE INDEX IF NOT EXISTS profiles_college_email_lower_uidx"
    );
    const studentIdIdx = sql0004.indexOf(
      "CREATE UNIQUE INDEX IF NOT EXISTS student_verifications_id_number_upper_uidx"
    );

    expect(preflightIdx).toBeGreaterThan(-1);
    expect(emailIdx).toBeGreaterThan(preflightIdx);
    expect(studentIdIdx).toBeGreaterThan(preflightIdx);
    expect(sql0004).toContain("lower(btrim(college_email))");
    expect(sql0004).toContain("upper(btrim(student_id_number))");
  });

  it("removes unsafe current_user checks in 0005 and revokes direct internal RPC grants", () => {
    const sql0005 = readMigration("0005_fix_security_definer_role_checks.sql");

    const ctxFn = extractFunctionBody(
      sql0005,
      "CREATE OR REPLACE FUNCTION public.is_trusted_db_or_service_context"
    );
    expect(ctxFn).toContain("request.jwt.claim.role");
    expect(ctxFn).toContain("request.jwt.claims");
    expect(ctxFn).toContain("session_user");
    expect(ctxFn).not.toMatch(/\bcurrent_user\b/i);

    for (const fnName of [
      "public.is_admin",
      "public.is_staff_assigned_to_queue",
      "public.guard_profile_privileged_columns",
    ]) {
      const fnBody = extractFunctionBody(sql0005, `CREATE OR REPLACE FUNCTION ${fnName}`);
      expect(fnBody).toContain("SECURITY DEFINER");
      expect(fnBody).toContain("SET search_path = public, pg_temp");
      expect(fnBody).toContain("public.is_trusted_db_or_service_context()");
      expect(fnBody).not.toMatch(/\bcurrent_user\b/i);
    }

    expect(sql0005).toContain(
      "REVOKE ALL ON FUNCTION public.is_trusted_db_or_service_context() FROM PUBLIC, anon, authenticated;"
    );
    expect(sql0005).toContain(
      "REVOKE ALL ON FUNCTION public.notify_two_ahead_for_queue(uuid) FROM PUBLIC, anon, authenticated;"
    );
    expect(sql0005).toContain("REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC, anon;");
    expect(sql0005).toContain(
      "REVOKE ALL ON FUNCTION public.is_staff_assigned_to_queue(uuid, uuid) FROM PUBLIC, anon;"
    );
  });
});
