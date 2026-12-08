import { describe, expect, it } from "vitest";
import { maskStudentId } from "@/lib/utils";
import { updateUserRoleSchema } from "@/lib/validation/admin-users";

describe("Phase 5 Student ID Masking & Admin User Role Validation", () => {
  it("masks middle characters of Student IDs while handling short values safely", () => {
    expect(maskStudentId("CS2026-0142")).toBe("CS•••••••42");
    expect(maskStudentId("  REG99  ")).toBe("R•••9");
    expect(maskStudentId("AB12")).toBe("••••");
  });

  it("allows only student or staff roles and blocks admin escalation or extra fields", () => {
    expect(updateUserRoleSchema.parse({ role: "staff" })).toEqual({ role: "staff" });
    expect(updateUserRoleSchema.parse({ role: "student" })).toEqual({ role: "student" });

    expect(() => updateUserRoleSchema.parse({ role: "admin" })).toThrow();
    expect(() =>
      updateUserRoleSchema.parse({ role: "staff", approval_status: "approved" })
    ).toThrow();
  });
});
