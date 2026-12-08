import { z } from "zod";
import { handleApiError, okResponse } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/rbac";
import { listStudentVerifications } from "@/services/verification.service";

const querySchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "all"]).default("pending"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.parse({
      status: searchParams.get("status") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const result = await listStudentVerifications(parsed.status, parsed.page, parsed.limit);
    return okResponse(result, "Student registrations retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
