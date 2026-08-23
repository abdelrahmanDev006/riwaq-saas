import { Request, Response } from "express";
import { prisma, TicketCategory, TicketPriority, TicketStatus } from "@riwaq/database";

export const createTicket = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "غير مصرح" });
      return;
    }

    const { subject, description, category, priority, attachmentUrl, targetTenantId } = req.body;

    if (!subject || typeof subject !== "string" || subject.trim().length < 3) {
      res.status(400).json({ error: "يرجى إدخال عنوان واضح للتذكرة (3 أحرف على الأقل)" });
      return;
    }

    if (!description || typeof description !== "string" || description.trim().length < 5) {
      res.status(400).json({ error: "يرجى كتابة تفاصيل المشكلة أو الاستفسار بالتفصيل" });
      return;
    }

    const validCategory = Object.values(TicketCategory).includes(category) ? category : TicketCategory.GENERAL;
    const validPriority = Object.values(TicketPriority).includes(priority) ? priority : TicketPriority.MEDIUM;

    // Generate readable Ticket Number
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const datePrefix = new Date().toISOString().slice(2, 7).replace("-", "");
    const ticketNumber = `TCK-${datePrefix}-${randomSuffix}`;

    // Tenant Context & Target Destination:
    // If target === "PLATFORM", it is a direct confidential ticket to Super Admin (tenantId is null)
    let tenantId: string | null = null;
    if (req.body.target !== "PLATFORM") {
      tenantId = user.tenantId || targetTenantId || req.tenant?.id || null;
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber,
        subject: subject.trim(),
        description: description.trim(),
        category: validCategory,
        priority: validPriority,
        status: TicketStatus.OPEN,
        attachmentUrl: attachmentUrl || null,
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
    console.error("Error creating support ticket:", error);
    res.status(500).json({ error: "حدث خطأ أثناء إنشاء تذكرة الدعم" });
  }
};

export const getTickets = async (req: Request, res: Response): Promise<void> => {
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
    } else if (user.role === "TENANT_ADMIN" || user.role === "INSTRUCTOR") {
      if (scope === "students") {
        where.tenantId = user.tenantId;
        where.user = { role: "STUDENT" };
      } else if (scope === "platform") {
        where.userId = user.id;
      } else {
        where.OR = [
          { tenantId: user.tenantId },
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
    } else if (user.role === "TENANT_ADMIN" || user.role === "INSTRUCTOR") {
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

    res.json({
      tickets,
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
    console.error("Error fetching support tickets:", error);
    res.status(500).json({ error: "حدث خطأ أثناء جلب تذاكر الدعم" });
  }
};

export const getTicketById = async (req: Request, res: Response): Promise<void> => {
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
    const isTenantStaff = (user.role === "TENANT_ADMIN" || user.role === "INSTRUCTOR") && ticket.tenantId === user.tenantId;

    if (!isSuperAdmin && !isAuthor && !isTenantStaff) {
      res.status(403).json({ error: "ليس لديك صلاحية لعرض هذه التذكرة" });
      return;
    }

    res.json({ ticket });
  } catch (error: any) {
    console.error("Error fetching ticket details:", error);
    res.status(500).json({ error: "حدث خطأ أثناء جلب تفاصيل التذكرة" });
  }
};

export const addMessageToTicket = async (req: Request, res: Response): Promise<void> => {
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

    const ticket = await prisma.supportTicket.findUnique({
      where: { id },
    });

    if (!ticket) {
      res.status(404).json({ error: "تذكرة الدعم غير موجودة" });
      return;
    }

    // Authorization
    const isSuperAdmin = user.role === "SUPER_ADMIN";
    const isAuthor = ticket.userId === user.id;
    const isTenantStaff = (user.role === "TENANT_ADMIN" || user.role === "INSTRUCTOR") && ticket.tenantId === user.tenantId;

    if (!isSuperAdmin && !isAuthor && !isTenantStaff) {
      res.status(403).json({ error: "ليس لديك صلاحية للرد على هذه التذكرة" });
      return;
    }

    const isStaff = isSuperAdmin || (user.role === "TENANT_ADMIN" || user.role === "INSTRUCTOR");
    const isStaffReply = isSuperAdmin ? true : (isStaff && !isAuthor);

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
          attachmentUrl: attachmentUrl || null,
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
    console.error("Error adding message to ticket:", error);
    res.status(500).json({ error: "حدث خطأ أثناء إرسال الرد" });
  }
};

export const updateTicketStatus = async (req: Request, res: Response): Promise<void> => {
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
    });

    if (!ticket) {
      res.status(404).json({ error: "تذكرة الدعم غير موجودة" });
      return;
    }

    const isSuperAdmin = user.role === "SUPER_ADMIN";
    const isAuthor = ticket.userId === user.id;
    const isTenantStaff = (user.role === "TENANT_ADMIN" || user.role === "INSTRUCTOR") && ticket.tenantId === user.tenantId;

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
    console.error("Error updating ticket status:", error);
    res.status(500).json({ error: "حدث خطأ أثناء تحديث التذكرة" });
  }
};

export const rateTicket = async (req: Request, res: Response): Promise<void> => {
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
    console.error("Error rating ticket:", error);
    res.status(500).json({ error: "حدث خطأ أثناء حفظ التقييم" });
  }
};
