import { handleStaffTicketTransition } from "@/lib/api/route-action-helpers";

export async function POST(_request: Request, context: { params: Promise<{ ticketId: string }> }) {
  return handleStaffTicketTransition(context.params, "complete");
}
