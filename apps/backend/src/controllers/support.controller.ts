import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import { prisma, TicketCategory, TicketPriority, TicketStatus } from "@riwaq/database";
import { isTenantObjectKey, isValidHttpUrl } from "../utils/storage";
import { verifyUploadedObject } from "../utils/uploadVerification";
import { presignStorageKey } from "../utils/presign";
import { logger } from "../utils/logger";

/**
 * Support attachments may be platform-hosted object keys owned by the caller's
 * tenant, or plain http(s) URLs. Anything else (cross-tenant keys, javascript:
 * URLs, protocol-relative values) is rejected.
 */
const presignTicketAttachments = async <
  T extends { attachmentUrl?: string | null; messages?: { attachmentUrl?: string | null }[] }
>(
  ticket: T
): Promise<T> => {
  const presignedAttachment = await presignStorageKey(ticket.attachmentUrl);
  const messages = ticket.messages
    ? await Promise.all(
        ticket.messages.map(async (message) => ({
          ...message,
          attachmentUrl: (await presignStorageKey(message.attachmentUrl)) ?? message.attachmentUrl,
        }))
      )
    : ticket.messages;
  return {
    ...ticket,
    attachmentUrl: presignedAttachment ?? ticket.attachmentUrl,
    ...(messages ? { messages } : {}),
  };
};

const sanitizeSupportAttachment = (
  value: unknown,
  tenantId: string | null
): { ok: true; value: string | null } | { ok: false } => {
  if (value === undefined || value === null || value === "") return { ok: true, value: null };
  if (typeof value !== "string" || value.length > 2048) return { ok: false };
  const trimmed = value.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return isValidHttpUrl(trimmed) ? { ok: true, value: trimmed } : { ok: false };
  }
  if (tenantId && isTenantObjectKey(trimmed, tenantId, "support")) {
    return { ok: true, value: trimmed };
  }
  return { ok: false };
};

const canManageAcademySupport = (user: NonNullable<Request["user"]>): boolean =>
  user.role === "TENANT_ADMIN" ||
  (user.role === "INSTRUCTOR" && (user.permissions ?? []).includes("manage_support"));

export const createTicket = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "غير مصرح" });
      return;
    }

    const { subject, description, category, priority, attachmentUrl } = req.body;

    if (!subject || typeof subject !== "string" || subject.trim().length < 3) {
      res.status(400).json({ error: "يرجى إدخال عنوان واضح للتذكرة (3 أحرف على الأقل)" });
      return;
    }

    if (subject.trim().length > 200) {
      res.status(400).json({ error: "عنوان التذكرة يتجاوز الحد المسموح (200 حرف)" });
      return;
    }

    if (!description || typeof description !== "string" || description.trim().length < 5) {
      res.status(400).json({ error: "يرجى كتابة تفاصيل المشكلة أو الاستفسار بالتفصيل" });
      return;
    }

    if (description.trim().length > 5000) {
      res.status(400).json({ error: "تفاصيل التذكرة تتجاوز الحد المسموح (5000 حرف)" });
      return;
    }

    const validCategory = Object.values(TicketCategory).includes(category) ? category : TicketCategory.GENERAL;
    const validPriority = Object.values(TicketPriority).includes(priority) ? priority : TicketPriority.MEDIUM;

    // Collision-resistant readable ticket number (8 hex chars ≈ 4 billion).
    const randomSuffix = crypto.randomBytes(4).toString("hex").toUpperCase();
    const datePrefix = new Date().toISOString().slice(2, 7).replace("-", "");
    const ticketNumber = `TCK-${datePrefix}-${randomSuffix}`;

    // Tenant Context & Target Destination:
    // If target === "PLATFORM", it is a direct confidential ticket to Super Admin (tenantId is null)
    let tenantId: string | null = null;
    if (req.body.target !== "PLATFORM") {
      tenantId = req.tenant?.id || user.tenantId || null;
    }

    const attachment = sanitizeSupportAttachment(attachmentUrl, tenantId);
    if (!attachment.ok) {
      res.status(400).json({ error: "مرفق التذكرة غير صالح." });
      return;
    }

    if (attachment.value && !attachment.value.startsWith("http")) {
      const objectCheck = await verifyUploadedObject(attachment.value, {
        maxBytes: 15 * 1024 * 1024,
        allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"],
      });
      if (!objectCheck.ok) {
        res.status(400).json({ error: objectCheck.error });
        return;
      }
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber,
        subject: subject.trim(),
        description: description.trim(),
        category: validCategory,
        priority: validPriority,
        status: TicketStatus.OPEN,
        attachmentUrl: attachment.value,
        userId: user.id,
        tenantId,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          },
        },
        tenant: {
          select: {
            id: true,
            name: true,
            subdomain: true,
          },
        },
      },
    });

    res.status(201).json({
      message: "تم إنشاء تذكرة الدعم الفني بنجاح",
      ticket,
    });
  } catch (error: any) {
    logger.error("Error creating support ticket", { error: error instanceof Error ? error.message : String(error) });
    next(error);
  }
};

export const getTickets = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "غير مصرح" });
      return;
    }

    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string, 10) || 20));
    const skip = (page - 1) * limit;

    const status = req.query.status as string;
    const category = req.query.category as string;
    const q = req.query.q as string;
    const scope = req.query.scope as string;

    const where: any = {};

    // Role-based Access Isolation
    if (user.role === "SUPER_ADMIN") {
      if (req.query.tenantId) {
        where.tenantId = String(req.query.tenantId);
      }
      if (scope === "teachers") {
        where.user = { role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] } };
      } else if (scope === "students") {
        where.user = { role: "STUDENT" };
      } else if (scope === "urgent") {
        where.priority = { in: [TicketPriority.HIGH, TicketPriority.URGENT] };
        where.status = { not: TicketStatus.CLOSED };
      }
    } else if (canManageAcademySupport(user)) {
      if (scope === "students") {
        where.tenantId = user.tenantId;
        where.user = { role: "STUDENT" };
      } else if (scope === "platform") {
        where.userId = user.id;
      } else {
        where.OR = [
          { tenantId: user.tenantId, user: { role: "STUDENT" } },
          { userId: user.id },
        ];
      }
    } else {
      where.userId = user.id;
    }

    if (status && Object.values(TicketStatus).includes(status as TicketStatus)) {
      where.status = status as TicketStatus;
    }

    if (category && Object.values(TicketCategory).includes(category as TicketCategory)) {
      where.category = category as TicketCategory;
    }

    if (q && q.trim()) {
      const term = q.trim();
      where.AND = where.AND || [];
      where.AND.push({
        OR: [
          { ticketNumber: { contains: term, mode: "insensitive" } },
          { subject: { contains: term, mode: "insensitive" } },
          { description: { contains: term, mode: "insensitive" } },
          { user: { firstName: { contains: term, mode: "insensitive" } } },
          { user: { lastName: { contains: term, mode: "insensitive" } } },
          { user: { email: { contains: term, mode: "insensitive" } } },
          { tenant: { name: { contains: term, mode: "insensitive" } } },
          { tenant: { subdomain: { contains: term, mode: "insensitive" } } },
        ],
      });
    }

    let studentsCount = 0;
    let platformCount = 0;
    let adminStats: any = null;

    if (user.role === "SUPER_ADMIN") {
      const [
        teachersC,
        studentsC,
        openC,
        inProgressC,
        resolvedC,
        closedC,
        urgentC,
        totalAllC,
      ] = await Promise.all([
        prisma.supportTicket.count({ where: { user: { role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] } } } }),
        prisma.supportTicket.count({ where: { user: { role: "STUDENT" } } }),
        prisma.supportTicket.count({ where: { status: TicketStatus.OPEN } }),
        prisma.supportTicket.count({ where: { status: TicketStatus.IN_PROGRESS } }),
        prisma.supportTicket.count({ where: { status: TicketStatus.RESOLVED } }),
        prisma.supportTicket.count({ where: { status: TicketStatus.CLOSED } }),
        prisma.supportTicket.count({
          where: {
            priority: { in: [TicketPriority.HIGH, TicketPriority.URGENT] },
            status: { not: TicketStatus.CLOSED },
          },
        }),
        prisma.supportTicket.count(),
      ]);

      adminStats = {
        teachersCount: teachersC,
        studentsCount: studentsC,
        openCount: openC,
        inProgressCount: inProgressC,
        resolvedCount: resolvedC,
        closedCount: closedC,
        urgentCount: urgentC,
        totalAllCount: totalAllC,
      };
    } else if (canManageAcademySupport(user)) {
      const [sCount, pCount] = await Promise.all([
        prisma.supportTicket.count({
          where: {
            tenantId: user.tenantId,
            user: { role: "STUDENT" },
          },
        }),
        prisma.supportTicket.count({
          where: {
            userId: user.id,
          },
        }),
      ]);
      studentsCount = sCount;
      platformCount = pCount;
    }

    const [total, tickets] = await Promise.all([
      prisma.supportTicket.count({ where }),
      prisma.supportTicket.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              avatarUrl: true,
            },
          },
          tenant: {
            select: {
              id: true,
              name: true,
              subdomain: true,
            },
          },
          _count: {
            select: {
              messages: true,
            },
          },
        },
      }),
    ]);

    const presignedTickets = await Promise.all(tickets.map((ticket) => presignTicketAttachments(ticket)));
    res.json({
      tickets: presignedTickets,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        ...(user.role === "SUPER_ADMIN" ? { adminStats } : {}),
        ...(user.role === "TENANT_ADMIN" || user.role === "INSTRUCTOR"
          ? { studentsCount, platformCount }
          : {}),
      },
    });
  } catch (error: any) {
    logger.error("Error fetching support tickets", { error: error instanceof Error ? error.message : String(error) });
    next(error);
  }
};

export const getTicketById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "غير مصرح" });
      return;
    }

    const id = String(req.params.id);

    const ticket = await prisma.supportTicket.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            role: true,
            avatarUrl: true,
          },
        },
        tenant: {
          select: {
            id: true,
            name: true,
            subdomain: true,
          },
        },
        assignedTo: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        messages: {
          orderBy: { createdAt: "asc" },
          include: {
            sender: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                role: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    if (!ticket) {
      res.status(404).json({ error: "تذكرة الدعم غير موجودة" });
      return;
    }

    // Access authorization check
    const isSuperAdmin = user.role === "SUPER_ADMIN";
    const isAuthor = ticket.userId === user.id;
    const isTenantStaff = canManageAcademySupport(user) && ticket.user.role === "STUDENT" &&
      Boolean(ticket.tenantId) &&
      ticket.tenantId === user.tenantId;

    if (!isSuperAdmin && !isAuthor && !isTenantStaff) {
      res.status(403).json({ error: "ليس لديك صلاحية لعرض هذه التذكرة" });
      return;
    }

    res.json({ ticket: await presignTicketAttachments(ticket) });
  } catch (error: any) {
    logger.error("Error fetching ticket details", { error: error instanceof Error ? error.message : String(error) });
    next(error);
  }
};

export const addMessageToTicket = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "غير مصرح" });
      return;
    }

    const id = String(req.params.id);
    const { message, attachmentUrl } = req.body;

    if ((!message || typeof message !== "string" || !message.trim()) && !attachmentUrl) {
      res.status(400).json({ error: "يرجى كتابة نص الرسالة أو إرفاق صورة" });
      return;
    }

    if (typeof message === "string" && message.length > 5000) {
      res.status(400).json({ error: "نص الرسالة يتجاوز الحد المسموح (5000 حرف)" });
      return;
    }

    const ticket = await prisma.supportTicket.findUnique({
      where: { id },
      include: { user: { select: { role: true } } },
    });

    if (!ticket) {
      res.status(404).json({ error: "تذكرة الدعم غير موجودة" });
      return;
    }

    // Authorization
    const isSuperAdmin = user.role === "SUPER_ADMIN";
    const isAuthor = ticket.userId === user.id;
    const isTenantStaff = canManageAcademySupport(user) && ticket.user.role === "STUDENT" &&
      Boolean(ticket.tenantId) &&
      ticket.tenantId === user.tenantId;

    if (!isSuperAdmin && !isAuthor && !isTenantStaff) {
      res.status(403).json({ error: "ليس لديك صلاحية للرد على هذه التذكرة" });
      return;
    }

    const isStaff = isSuperAdmin || isTenantStaff;
    const isStaffReply = isSuperAdmin ? true : (isStaff && !isAuthor);

    // Validate the attachment against the ticket's own tenant context, never
    // against a client-supplied value.
    const attachment = sanitizeSupportAttachment(attachmentUrl, ticket.tenantId ?? null);
    if (!attachment.ok) {
      res.status(400).json({ error: "مرفق الرسالة غير صالح." });
      return;
    }

    if (attachment.value && !attachment.value.startsWith("http")) {
      const objectCheck = await verifyUploadedObject(attachment.value, {
        maxBytes: 15 * 1024 * 1024,
        allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"],
      });
      if (!objectCheck.ok) {
        res.status(400).json({ error: objectCheck.error });
        return;
      }
    }

    // Determine status update on reply
    let nextStatus = ticket.status;
    if (ticket.status === TicketStatus.CLOSED || ticket.status === TicketStatus.RESOLVED) {
      nextStatus = TicketStatus.IN_PROGRESS;
    } else if (ticket.status === TicketStatus.OPEN && isStaffReply) {
      nextStatus = TicketStatus.IN_PROGRESS;
    }

    const [newMessage] = await prisma.$transaction([
      prisma.supportMessage.create({
        data: {
          ticketId: id,
          senderId: user.id,
          message: (message || "").trim(),
          attachmentUrl: attachment.value,
          isStaffReply,
        },
        include: {
          sender: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              role: true,
              avatarUrl: true,
            },
          },
        },
      }),
      prisma.supportTicket.update({
        where: { id },
        data: {
          status: nextStatus,
          updatedAt: new Date(),
        },
      }),
    ]);

    res.status(201).json({
      message: "تم إرسال الرد بنجاح",
      reply: newMessage,
      status: nextStatus,
    });
  } catch (error: any) {
    logger.error("Error adding message to ticket", { error: error instanceof Error ? error.message : String(error) });
    next(error);
  }
};

export const updateTicketStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "غير مصرح" });
      return;
    }

    const id = String(req.params.id);
    const { status, priority, category } = req.body;

    const ticket = await prisma.supportTicket.findUnique({
      where: { id },
      include: { user: { select: { role: true } } },
    });

    if (!ticket) {
      res.status(404).json({ error: "تذكرة الدعم غير موجودة" });
      return;
    }

    const isSuperAdmin = user.role === "SUPER_ADMIN";
    const isAuthor = ticket.userId === user.id;
    const isTenantStaff = canManageAcademySupport(user) && ticket.user.role === "STUDENT" &&
      Boolean(ticket.tenantId) &&
      ticket.tenantId === user.tenantId;

    if (!isSuperAdmin && !isAuthor && !isTenantStaff) {
      res.status(403).json({ error: "غير مصرح بتعديل التذكرة" });
      return;
    }

    const dataToUpdate: any = { updatedAt: new Date() };

    if (status) {
      if (!Object.values(TicketStatus).includes(status)) {
        res.status(400).json({ error: "حالة التذكرة غير صالحة" });
        return;
      }
      // Workflow transitions belong to staff only — the ticket author must not
      // be able to resolve/close/advance their own ticket.
      if (!isSuperAdmin && !isTenantStaff) {
        res.status(403).json({ error: "غير مصرح لك بتغيير حالة التذكرة" });
        return;
      }
      dataToUpdate.status = status as TicketStatus;
      dataToUpdate.closedAt = (status === TicketStatus.CLOSED || status === TicketStatus.RESOLVED) ? new Date() : null;
    }

    if (priority && isSuperAdmin) {
      if (Object.values(TicketPriority).includes(priority)) {
        dataToUpdate.priority = priority as TicketPriority;
      }
    }

    if (category && isSuperAdmin) {
      if (Object.values(TicketCategory).includes(category)) {
        dataToUpdate.category = category as TicketCategory;
      }
    }

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: dataToUpdate,
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            avatarUrl: true,
          },
        },
        tenant: {
          select: {
            id: true,
            name: true,
            subdomain: true,
          },
        },
      },
    });

    res.json({
      message: "تم تحديث التذكرة بنجاح",
      ticket: updated,
    });
  } catch (error: any) {
    logger.error("Error updating ticket status", { error: error instanceof Error ? error.message : String(error) });
    next(error);
  }
};

export const rateTicket = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "غير مصرح" });
      return;
    }

    const id = String(req.params.id);
    const { rating, feedback } = req.body;

    const ratingNum = parseInt(rating, 10);
    if (isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      res.status(400).json({ error: "التقييم يجب أن يكون بين 1 و 5 نجوم" });
      return;
    }

    const ticket = await prisma.supportTicket.findUnique({
      where: { id },
    });

    if (!ticket) {
      res.status(404).json({ error: "تذكرة الدعم غير موجودة" });
      return;
    }

    // Only ticket creator can rate
    if (ticket.userId !== user.id) {
      res.status(403).json({ error: "يمكن لصاحب التذكرة فقط تقييم مستوى الخدمة" });
      return;
    }

    // Rating is a one-time action on a resolved/closed ticket.
    if (ticket.rating !== null && ticket.rating !== undefined) {
      res.status(409).json({ error: "تم تقييم هذه التذكرة مسبقاً" });
      return;
    }

    if (ticket.status !== TicketStatus.RESOLVED && ticket.status !== TicketStatus.CLOSED) {
      res.status(400).json({ error: "يمكن تقييم التذكرة بعد حلها أو إغلاقها فقط" });
      return;
    }

    if (feedback !== undefined && feedback !== null && String(feedback).length > 2000) {
      res.status(400).json({ error: "الملاحظات تتجاوز الحد المسموح (2000 حرف)" });
      return;
    }

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: {
        rating: ratingNum,
        feedback: feedback ? String(feedback).trim() : null,
      },
    });

    res.json({
      message: "شكراً لتقييمك، نسعى دائماً لتقديم أفضل خدمة!",
      ticket: updated,
    });
  } catch (error: any) {
    logger.error("Error rating ticket", { error: error instanceof Error ? error.message : String(error) });
    next(error);
  }
};
