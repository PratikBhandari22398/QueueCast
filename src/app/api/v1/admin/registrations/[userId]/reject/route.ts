import { handleRegistrationReview } from "@/lib/api/route-action-helpers";

export async function POST(request: Request, context: { params: Promise<{ userId: string }> }) {
  return handleRegistrationReview(request, context.params, "rejected");
}
