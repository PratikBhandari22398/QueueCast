import { handleApiError, okResponse } from "@/lib/api/response";
import { requireStaff } from "@/lib/auth/rbac";
import { listStaffAssignedQueues } from "@/services/staff.service";

export async function GET() {
  try {
    const staff = await requireStaff();
    const queues = await listStaffAssignedQueues(staff.profile.id);
    return okResponse({ queues }, "Assigned staff queues retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
