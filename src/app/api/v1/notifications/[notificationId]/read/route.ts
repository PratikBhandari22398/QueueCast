import { handleApiError, okResponse } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/lib/auth/rbac";
import { uuidParamSchema } from "@/lib/validation/auth";
import { markNotificationAsRead } from "@/services/notification.service";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ notificationId: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { notificationId } = await context.params;
    const validNotificationId = uuidParamSchema.parse(notificationId);

    const notification = await markNotificationAsRead({
      userId: user.profile.id,
      notificationId: validNotificationId,
    });

    return okResponse({ notification }, "Notification marked as read.", 200);
  } catch (error) {
    return handleApiError(error);
  }
}
