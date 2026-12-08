import { z } from "zod";
import { handleApiError, okResponse } from "@/lib/api/response";
import { requireAdmin } from "@/lib/auth/rbac";
import { listManagedUsers } from "@/services/user-admin.service";

const querySchema = z.object({
  role: z.enum(["all", "student", "staff", "admin"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.parse({
      role: searchParams.get("role") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const result = await listManagedUsers({
      roleFilter: parsed.role,
      page: parsed.page,
      limit: parsed.limit,
    });
    return okResponse(result, "User directory retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
