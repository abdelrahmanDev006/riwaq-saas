import { prisma, NotificationType } from "@riwaq/database";
import { trackBackgroundTask } from "./backgroundTasks";

export interface CreateNotificationParams {
  userId: string;
  tenantId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
}

export const createNotification = (params: CreateNotificationParams) => trackBackgroundTask((async () => {
  try {
    return await prisma.notification.create({
      data: {
        userId: params.userId,
        tenantId: params.tenantId,
        type: params.type,
        title: params.title,
        message: params.message,
        link: params.link,
      },
    });
  } catch (err) {
    console.error("Failed to create notification:", err);
    return null;
  }
})());

export const notifyTenantStaff = (
  tenantId: string,
  params: Omit<CreateNotificationParams, "userId" | "tenantId">
) => trackBackgroundTask((async () => {
  try {
    const staffUsers = await prisma.user.findMany({
      where: {
        tenantId,
        role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] },
        isSuspended: false,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (staffUsers.length === 0) return;

    await prisma.notification.createMany({
      data: staffUsers.map((u) => ({
        userId: u.id,
        tenantId,
        type: params.type,
        title: params.title,
        message: params.message,
        link: params.link,
      })),
    });
  } catch (err) {
    console.error("Failed to notify tenant staff:", err);
  }
})());
