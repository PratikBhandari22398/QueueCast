import { handleRegistrationReview } from "@/lib/api/route-action-helpers";

export async function POST(_request: Request, context: { params: Promise<{ userId: string }> }) {
  return handleRegistrationReview(null, context.params, "approved");
}
