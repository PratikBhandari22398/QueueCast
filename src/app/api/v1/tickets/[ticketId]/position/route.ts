import { handleApiError, okResponse } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/lib/auth/rbac";
import { uuidParamSchema } from "@/lib/validation/auth";
import { getTicketPositionForActor } from "@/services/ticket.service";

export async function GET(_request: Request, context: { params: Promise<{ ticketId: string }> }) {
  try {
    await requireAuthenticatedUser();
    const { ticketId } = await context.params;
    const validTicketId = uuidParamSchema.parse(ticketId);

    const ticket = await getTicketPositionForActor(validTicketId);
    return okResponse({ ticket }, "Ticket position metrics retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
