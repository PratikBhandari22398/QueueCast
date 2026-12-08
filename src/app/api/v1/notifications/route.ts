import { z } from "zod";
import { handleApiError, okResponse } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/lib/auth/rbac";
import { listUserNotifications } from "@/services/notification.service";

const notificationQuerySchema = z.object({
  unread: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(request.url);
    const parsed = notificationQuerySchema.parse({
      unread: searchParams.get("unread") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    const result = await listUserNotifications(
      user.profile.id,
      parsed.unread,
      parsed.page,
      parsed.limit
    );
    return okResponse(result, "Notifications retrieved.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
