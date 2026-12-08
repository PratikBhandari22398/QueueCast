import { handleApiError, okResponse } from "@/lib/api/response";
import { requireApprovedStudent } from "@/lib/auth/rbac";
import { listActiveQueuesForApprovedStudent } from "@/services/queue.service";

export async function GET() {
  try {
    const student = await requireApprovedStudent();
    const queues = await listActiveQueuesForApprovedStudent(student.profile.id);
    return okResponse({ queues }, "Active campus queues retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
