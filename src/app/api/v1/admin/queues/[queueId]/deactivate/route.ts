import { handleQueueActivationToggle } from "@/lib/api/route-action-helpers";

export async function POST(_request: Request, context: { params: Promise<{ queueId: string }> }) {
  return handleQueueActivationToggle(context.params, false);
}
