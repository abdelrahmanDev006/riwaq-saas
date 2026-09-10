import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getTenantId, getParam, getPagination, paginationMeta } from "../utils/request";

export const getNotifications = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    const tenantId = getTenantId(req);

    if (!userId || !tenantId) {
      res.status(401).json({ error: "Unauthorized or tenant context missing." });
      return;
    }

    const { page, limit, offset } = getPagination(req, 20, 50);

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId, tenantId },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.notification.count({ where: { userId, tenantId } }),
      prisma.notification.count({ where: { userId, tenantId, isRead: false } }),
    ]);

    res.json({
      notifications,
      unreadCount,
      meta: paginationMeta(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
};

export const markNotificationAsRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    const tenantId = getTenantId(req);
    const notificationId = getParam(req, "id");

    if (!userId || !tenantId || !notificationId) {
      res.status(400).json({ error: "Missing required parameters." });
      return;
    }

    const notification = await prisma.notification.findFirst({
      where: { id: notificationId, userId, tenantId },
    });

    if (!notification) {
      res.status(404).json({ error: "Notification not found." });
      return;
    }

    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });

    res.json({ message: "Notification marked as read.", notification: updated });
  } catch (error) {
    next(error);
  }
};

export const markAllNotificationsAsRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    const tenantId = getTenantId(req);

    if (!userId || !tenantId) {
      res.status(401).json({ error: "Unauthorized or tenant context missing." });
      return;
    }

    await prisma.notification.updateMany({
      where: { userId, tenantId, isRead: false },
      data: { isRead: true },
    });

    res.json({ message: "All notifications marked as read." });
  } catch (error) {
    next(error);
  }
};

export const deleteNotification = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    const tenantId = getTenantId(req);
    const notificationId = getParam(req, "id");

    if (!userId || !tenantId || !notificationId) {
      res.status(400).json({ error: "Missing required parameters." });
      return;
    }

    const notification = await prisma.notification.findFirst({
      where: { id: notificationId, userId, tenantId },
    });

    if (!notification) {
      res.status(404).json({ error: "Notification not found." });
      return;
    }

    await prisma.notification.delete({
      where: { id: notificationId },
    });

    res.json({ message: "Notification deleted successfully." });
  } catch (error) {
    next(error);
  }
};
