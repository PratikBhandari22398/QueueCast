import { z } from "zod";
import { handleApiError, okResponse } from "@/lib/api/response";
import { requireStudent } from "@/lib/auth/rbac";
import { getStudentTicketHistory } from "@/services/ticket.service";

const historyQuerySchema = z.object({
  status: z.enum(["all", "waiting", "called", "completed", "skipped"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export async function GET(request: Request) {
  try {
    const student = await requireStudent();
    const { searchParams } = new URL(request.url);
    const parsed = historyQuerySchema.parse({
      status: searchParams.get("status") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const history = await getStudentTicketHistory(
      student.profile.id,
      parsed.page,
      parsed.limit,
      parsed.status
    );
    return okResponse(history, "Ticket history retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
