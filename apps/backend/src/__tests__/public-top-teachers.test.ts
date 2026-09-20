import "./env";
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../app";
import { SubscriptionPlan, TenantStatus } from "@riwaq/database";
import { prisma, resetDatabase } from "./setup";

describe("Public Top Rated Teachers Endpoint", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("GET /api/v1/public/top-teachers returns active teachers with stats", async () => {
    // 1. Create Tenant A with active status and a published course
    const tenantA = await prisma.tenant.create({
      data: {
        name: "Future Academy",
        subdomain: "future-test",
        plan: SubscriptionPlan.PRO,
        status: TenantStatus.ACTIVE,
      },
    });

    await prisma.user.create({
      data: {
        email: "teacher-a@example.com",
        firstName: "أحمد",
        lastName: "السيد",
        role: "TENANT_ADMIN",
        tenantId: tenantA.id,
      },
    });

    const course = await prisma.course.create({
      data: {
        title: "فيزياء 3 ثانوي",
        price: 250,
        isPublished: true,
        tenantId: tenantA.id,
      },
    });

    // Ratings are aggregated from real CourseReview rows (not denormalized
    // counters). One review per student, so seed five students:
    // (5+5+5+5+4)/5 = 4.8.
    const ratings = [5, 5, 5, 5, 4];
    for (let i = 0; i < ratings.length; i++) {
      const student = await prisma.user.create({
        data: {
          email: `student-${i}@example.com`,
          firstName: "طالب",
          lastName: `${i}`,
          role: "STUDENT",
          tenantId: tenantA.id,
        },
      });
      await prisma.courseReview.create({
        data: {
          rating: ratings[i],
          studentId: student.id,
          studentName: `${student.firstName} ${student.lastName}`,
          courseId: course.id,
          tenantId: tenantA.id,
        },
      });
    }

    // 2. Create Tenant B suspended (should NOT be returned)
    const tenantB = await prisma.tenant.create({
      data: {
        name: "Suspended Academy",
        subdomain: "suspended-test",
        plan: SubscriptionPlan.FREE,
        status: TenantStatus.SUSPENDED,
      },
    });

    await prisma.user.create({
      data: {
        email: "teacher-b@example.com",
        firstName: "محمود",
        lastName: "علي",
        role: "TENANT_ADMIN",
        tenantId: tenantB.id,
      },
    });

    // 3. Make Request
    const res = await request(app)
      .get("/api/v1/public/top-teachers")
      .expect(200);

    assert.ok(Array.isArray(res.body.teachers));
    assert.strictEqual(res.body.teachers.length, 1);
    const topTeacher = res.body.teachers[0];
    assert.strictEqual(topTeacher.subdomain, "future-test");
    assert.strictEqual(topTeacher.teacherName, "أحمد السيد");
    assert.strictEqual(topTeacher.totalCourses, 1);
    assert.strictEqual(topTeacher.avgRating, 4.8);
    assert.strictEqual(topTeacher.totalReviews, 5);
  });
});
