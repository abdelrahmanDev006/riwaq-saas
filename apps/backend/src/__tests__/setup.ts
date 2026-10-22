import "./env";

import { PrismaClient, UserRole } from "@riwaq/database";
import bcrypt from "bcrypt";
import request from "supertest";

let testClientIdCounter = 0;

export const TEST_DATABASE_URL = process.env.DATABASE_URL!;

// Import app and prisma only after env vars are configured by ./env.
import { app } from "../app";
import { prisma } from "@riwaq/database";

export { prisma };

export type TestAgent = ReturnType<typeof request.agent>;

export const createAgent = (): TestAgent => {
  const agent = request.agent(app);
  // In test mode, use a unique client ID per agent so that rate limiters do not
  // share state across independent tests.
  const clientId = `test-client-${++testClientIdCounter}`;
  agent.set("x-test-client-id", clientId);
  return agent;
};

import { drainBackgroundTasks } from "../utils/backgroundTasks";

import { cacheClear } from "../utils/cache";

export const resetDatabase = async (): Promise<void> => {
  await drainBackgroundTasks();
  cacheClear();
  // TRUNCATE ... CASCADE keeps working when new models are added — no more
  // hand-maintained deletion order that silently misses tables.
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE "AuditLog", "PlatformSettings", "Notification", "SupportMessage", "SupportTicket", "RefreshToken", "PasswordResetToken", "EmailJob", "QuizResult", "QuizOption", "QuizQuestion", "Quiz", "LessonProgress", "LessonLike", "LessonComment", "CourseReview", "Enrollment", "RefundRequest", "PaymentReceipt", "SubscriptionPayment", "TenantSubscription", "Coupon", "Attachment", "Lesson", "Module", "Course", "User", "Tenant" RESTART IDENTITY CASCADE`
  );
};

import { generateStudentCode } from "../utils/studentCode";

export interface SeedResult {
  tenantA: { id: string; subdomain: string };
  tenantB: { id: string; subdomain: string };
  tenantAdminA: { id: string; email: string; password: string };
  tenantAdminB: { id: string; email: string; password: string };
  instructorA: { id: string; email: string; password: string };
  studentA: { id: string; email: string; password: string };
  studentB: { id: string; email: string; password: string };
  courseA: { id: string; price: number };
  courseB: { id: string; price: number };
  moduleA: { id: string; courseId: string };
  lessonA: { id: string };
}

const DEFAULT_PASSWORD = "SecurePassword123!";

export const seedTestData = async (): Promise<SeedResult> => {
  await resetDatabase();
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  const tenantA = await prisma.tenant.create({
    data: { name: "Tenant A", subdomain: "tenant-a", status: "ACTIVE", plan: "PRO" },
  });

  const tenantB = await prisma.tenant.create({
    data: { name: "Tenant B", subdomain: "tenant-b", status: "ACTIVE", plan: "PRO" },
  });

  const tenantAdminA = await prisma.user.create({
    data: {
      email: "admin@tenant-a.test",
      passwordHash,
      firstName: "Admin",
      lastName: "A",
      role: "TENANT_ADMIN",
      tenantId: tenantA.id,
    },
  });

  const tenantAdminB = await prisma.user.create({
    data: {
      email: "admin@tenant-b.test",
      passwordHash,
      firstName: "Admin",
      lastName: "B",
      role: "TENANT_ADMIN",
      tenantId: tenantB.id,
    },
  });

  const instructorA = await prisma.user.create({
    data: {
      email: "instructor@tenant-a.test",
      passwordHash,
      firstName: "Instructor",
      lastName: "A",
      role: "INSTRUCTOR",
      tenantId: tenantA.id,
      permissions: [
        "manage_courses",
        "manage_quizzes",
        "manage_payments",
        "view_students",
        "manage_coupons",
      ],
    },
  });

  const studentA = await prisma.user.create({
    data: {
      email: "student@tenant-a.test",
      passwordHash,
      firstName: "Student",
      phone:"01012345678",
      lastName: "A",
      role: "STUDENT",
      tenantId: tenantA.id,
      studentCode: await generateStudentCode(),
    },
  });

  const studentB = await prisma.user.create({
    data: {
      email: "student@tenant-b.test",
      passwordHash,
      firstName: "Student",
      phone:"01012345678",
      lastName: "B",
      role: "STUDENT",
      tenantId: tenantB.id,
      studentCode: await generateStudentCode(),
    },
  });

  const courseA = await prisma.course.create({
    data: {
      title: "Course A",
      description: "Course A description",
      price: 100,
      isPublished: true,
      tenantId: tenantA.id,
    },
  });

  const courseB = await prisma.course.create({
    data: {
      title: "Course B",
      description: "Course B description",
      price: 200,
      isPublished: true,
      tenantId: tenantB.id,
    },
  });

  const moduleA = await prisma.module.create({
    data: { title: "Module A", order: 0, courseId: courseA.id, tenantId: tenantA.id },
  });

  const lessonA = await prisma.lesson.create({
    data: {
      title: "Lesson A",
      description: "Lesson A description",
      videoUrl: null,
      isFreePreview: false,
      order: 0,
      moduleId: moduleA.id,
      tenantId: tenantA.id,
    },
  });

  return {
    tenantA: { id: tenantA.id, subdomain: tenantA.subdomain },
    tenantB: { id: tenantB.id, subdomain: tenantB.subdomain },
    tenantAdminA: { id: tenantAdminA.id, email: tenantAdminA.email, password: DEFAULT_PASSWORD },
    tenantAdminB: { id: tenantAdminB.id, email: tenantAdminB.email, password: DEFAULT_PASSWORD },
    instructorA: { id: instructorA.id, email: instructorA.email, password: DEFAULT_PASSWORD },
    studentA: { id: studentA.id, email: studentA.email, password: DEFAULT_PASSWORD },
    studentB: { id: studentB.id, email: studentB.email, password: DEFAULT_PASSWORD },
    courseA: { id: courseA.id, price: Number(courseA.price) },
    courseB: { id: courseB.id, price: Number(courseB.price) },
    moduleA: { id: moduleA.id, courseId: moduleA.courseId },
    lessonA: { id: lessonA.id },
  };
};

export const login = async (
  agent: TestAgent,
  email: string,
  password: string,
  tenantSubdomain?: string
): Promise<void> => {
  const res = await agent
    .post("/api/v1/auth/login")
    .set(tenantSubdomain ? "x-tenant-subdomain" : "x-no-tenant", tenantSubdomain || "")
    .send({ email, password });

  if (res.status !== 200) {
    throw new Error(`Login failed for ${email}: ${res.body.error || res.status}`);
  }
};

export const loginSuperAdmin = async (agent: TestAgent, email: string, password: string, pin = "123456"): Promise<void> => {
  const res = await agent.post("/api/v1/admin/login").send({ email, password, pin });
  if (res.status !== 200) {
    throw new Error(`Super admin login failed for ${email}: ${res.body.error || res.status}`);
  }
};

export const createSuperAdmin = async (email: string, password: string) => {
  const passwordHash = await bcrypt.hash(password, 10);
  return prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName: "Super",
      lastName: "Admin",
      role: "SUPER_ADMIN",
    },
  });
};

/** Paid-plan limit tests must use ACTIVE billing rather than an implicit fresh trial. */
export const activateTenantPlan = async (tenantId: string): Promise<void> => {
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { plan: true } });
  const data = { plan: tenant.plan, status: "ACTIVE" as const, trialEndsAt: null,
    currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000) };
  await prisma.tenantSubscription.upsert({ where: { tenantId }, create: { tenantId, ...data }, update: data });
};
