import { handleApiError, okResponse } from "@/lib/api/response";
import { requireApprovedStudent } from "@/lib/auth/rbac";
import { getRejoinableSkippedTickets, getStudentActiveTickets } from "@/services/ticket.service";

export async function GET() {
  try {
    const student = await requireApprovedStudent();
    const [tickets, rejoinableSkipped] = await Promise.all([
      getStudentActiveTickets(student.profile.id),
      getRejoinableSkippedTickets(student.profile.id),
    ]);
    return okResponse({ tickets, rejoinableSkipped }, "Active tickets retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
