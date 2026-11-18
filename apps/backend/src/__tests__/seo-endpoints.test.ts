import "./env";
import { describe, it, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../app";
import { SubscriptionPlan, TenantStatus } from "@riwaq/database";
import { prisma, resetDatabase, seedTestData, createAgent, login } from "./setup";

const TEST_PASSWORD = "SecurePassword123!";

describe("SEO Endpoints and Customization", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  after(async () => {
    await prisma.$disconnect();
  });

  it("returns metaTitle and metaDescription for public tenant and course", async () => {
    const tenant = await prisma.tenant.create({
      data: {
        name: "Eagle Academy",
        subdomain: "eagle-test",
        plan: SubscriptionPlan.PRO,
        status: TenantStatus.ACTIVE,
        metaTitle: "أكاديمية النسر | أقوى شروحات الفيزياء للثانوية العامة",
        metaDescription: "انضم إلى أكاديمية النسر وتدرب على أحدث أفكار امتحانات الفيزياء.",
      },
    });

    await prisma.user.create({
      data: {
        email: "eagle-teacher@example.com",
        firstName: "أحمد",
        lastName: "النسر",
        role: "TENANT_ADMIN",
        tenantId: tenant.id,
      },
    });

    const course = await prisma.course.create({
      data: {
        title: "الفيزياء الحديثة",
        price: 350,
        isPublished: true,
        tenantId: tenant.id,
        metaTitle: "كورس الفيزياء الحديثة 2026 | م/ أحمد النسر",
        metaDescription: "شرح شامل للفيزياء الحديثة مع تدريبات تفاعلية على كل فصل.",
      },
    });

    // 1. Check public tenant endpoint
    const tenantRes = await request(app).get("/api/v1/public/tenants/eagle-test");
    assert.equal(tenantRes.status, 200);
    assert.equal(tenantRes.body.tenant.metaTitle, "أكاديمية النسر | أقوى شروحات الفيزياء للثانوية العامة");
    assert.equal(tenantRes.body.tenant.metaDescription, "انضم إلى أكاديمية النسر وتدرب على أحدث أفكار امتحانات الفيزياء.");

    // 2. Check public course endpoint
    const courseRes = await request(app).get(`/api/v1/public/tenants/eagle-test/courses/${course.id}`);
    assert.equal(courseRes.status, 200);
    assert.equal(courseRes.body.course.metaTitle, "كورس الفيزياء الحديثة 2026 | م/ أحمد النسر");
    assert.equal(courseRes.body.course.metaDescription, "شرح شامل للفيزياء الحديثة مع تدريبات تفاعلية على كل فصل.");
    assert.equal(courseRes.body.tenant.metaTitle, "أكاديمية النسر | أقوى شروحات الفيزياء للثانوية العامة");
  });

  it("filters sitemap-data by tenant subdomain", async () => {
    const tenantA = await prisma.tenant.create({
      data: {
        name: "Tenant Alpha",
        subdomain: "alpha-sitemap",
        status: TenantStatus.ACTIVE,
      },
    });

    const tenantB = await prisma.tenant.create({
      data: {
        name: "Tenant Beta",
        subdomain: "beta-sitemap",
        status: TenantStatus.ACTIVE,
      },
    });

    await prisma.course.create({
      data: {
        title: "Course Alpha",
        price: 100,
        isPublished: true,
        tenantId: tenantA.id,
      },
    });

    await prisma.course.create({
      data: {
        title: "Course Beta",
        price: 200,
        isPublished: true,
        tenantId: tenantB.id,
      },
    });

    const resA = await request(app).get("/api/v1/public/sitemap-data?subdomain=alpha-sitemap");
    assert.equal(resA.status, 200);
    assert.equal(resA.body.tenants.length, 1);
    assert.equal(resA.body.tenants[0].subdomain, "alpha-sitemap");
    assert.equal(resA.body.tenants[0].courses.length, 1);
    assert.equal(resA.body.tenants[0].courses[0].title, "Course Alpha");

    const resB = await request(app).get("/api/v1/public/sitemap-data?subdomain=beta-sitemap");
    assert.equal(resB.status, 200);
    assert.equal(resB.body.tenants.length, 1);
    assert.equal(resB.body.tenants[0].subdomain, "beta-sitemap");
    assert.equal(resB.body.tenants[0].courses.length, 1);
    assert.equal(resB.body.tenants[0].courses[0].title, "Course Beta");
  });

  it("allows teacher to update academy and course SEO settings with validation", async () => {
    const data = await seedTestData();
    const agent = createAgent();
    await login(agent, data.tenantAdminA.email, TEST_PASSWORD, data.tenantA.subdomain);

    // 1. Update Tenant SEO settings
    const updateTenantRes = await agent
      .put("/api/v1/tenant/settings")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        metaTitle: "أكاديمية المستقبل | شرح الكيمياء",
        metaDescription: "وصف مخصص لأكاديمية المستقبل للظهور في محركات البحث.",
      });
    assert.equal(updateTenantRes.status, 200);

    const getSettingsRes = await agent
      .get("/api/v1/tenant/settings")
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(getSettingsRes.status, 200);
    assert.equal(getSettingsRes.body.tenant.metaTitle, "أكاديمية المستقبل | شرح الكيمياء");
    assert.equal(getSettingsRes.body.tenant.metaDescription, "وصف مخصص لأكاديمية المستقبل للظهور في محركات البحث.");

    // 2. Reject metaTitle over 70 characters
    const invalidTitleRes = await agent
      .put("/api/v1/tenant/settings")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        metaTitle: "أ".repeat(75),
      });
    assert.equal(invalidTitleRes.status, 400);

    // 3. Update Course SEO settings
    const updateCourseRes = await agent
      .put(`/api/v1/courses/${data.courseA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        metaTitle: "كورس الكيمياء العضوية 2026",
        metaDescription: "أفضل شرح للكيمياء العضوية مع حل اختبارات دورية.",
      });
    assert.equal(updateCourseRes.status, 200);
    assert.equal(updateCourseRes.body.course.metaTitle, "كورس الكيمياء العضوية 2026");
    assert.equal(updateCourseRes.body.course.metaDescription, "أفضل شرح للكيمياء العضوية مع حل اختبارات دورية.");
  });
});
