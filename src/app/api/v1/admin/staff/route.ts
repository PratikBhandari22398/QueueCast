import { handleApiError, okResponse } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/rbac";
import { listEligibleStaffMembers } from "@/services/queue.service";

export async function GET() {
  try {
    await requireAdmin();
    const staff = await listEligibleStaffMembers();
    return okResponse({ staff }, "Eligible office staff retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
