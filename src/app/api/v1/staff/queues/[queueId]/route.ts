import { handleApiError, okResponse } from "@/lib/api/response";
import { requireStaff } from "@/lib/auth/rbac";
import { uuidParamSchema } from "@/lib/validation/auth";
import { getStaffQueueDetail } from "@/services/staff.service";

export async function GET(_request: Request, context: { params: Promise<{ queueId: string }> }) {
  try {
    const { queueId } = await context.params;
    const validQueueId = uuidParamSchema.parse(queueId);
    const staff = await requireStaff(validQueueId);

    const detail = await getStaffQueueDetail(staff.profile.id, validQueueId);
    return okResponse(detail, "Staff queue detail retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
