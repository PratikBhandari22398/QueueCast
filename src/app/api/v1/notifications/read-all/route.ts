import { handleApiError, okResponse } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/lib/auth/rbac";
import { markAllNotificationsAsRead } from "@/services/notification.service";

export async function POST() {
  try {
    const user = await requireAuthenticatedUser();
    const result = await markAllNotificationsAsRead(user.profile.id);
    return okResponse(result, "All unread notifications marked as read.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
