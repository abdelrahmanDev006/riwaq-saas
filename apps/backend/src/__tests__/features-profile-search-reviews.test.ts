import "./env";

import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import { createAgent, login, resetDatabase, seedTestData, prisma, TestAgent } from "./setup";
import { refreshCourseRating } from "../controllers/course.controller";

describe("Profile & Account", () => {
  let data: Awaited<ReturnType<typeof seedTestData>>;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  const asStudent = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    return agent;
  };

  it("GET /auth/me returns avatarUrl and phone", async () => {
    const agent = await asStudent();
    const res = await agent.get("/api/v1/auth/me").set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, data.studentA.email);
    assert.ok("avatarUrl" in res.body.user);
    assert.ok("phone" in res.body.user);
  });

  it("PUT /auth/me updates firstName, lastName and phone", async () => {
    const agent = await asStudent();
    const res = await agent
      .put("/api/v1/auth/me")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ firstName: "Ahmed", lastName: "Mohamed", phone: "01000000000" });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.firstName, "Ahmed");
    assert.equal(res.body.user.lastName, "Mohamed");
    assert.equal(res.body.user.phone, "01000000000");

    const me = await agent.get("/api/v1/auth/me").set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(me.body.user.firstName, "Ahmed");
  });

  it("PUT /auth/me rejects empty names", async () => {
    const agent = await asStudent();
    const res = await agent
      .put("/api/v1/auth/me")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ firstName: "", lastName: "", phone: "" });
    assert.equal(res.status, 400);
  });

  it("POST /auth/me/password rejects wrong current password", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/v1/auth/me/password")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ currentPassword: "wrong-password-123", newPassword: "NewSuperSecurePass123!" });
    assert.equal(res.status, 400);
  });

  it("POST /auth/me/password changes password and old one stops working", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/v1/auth/me/password")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ currentPassword: data.studentA.password, newPassword: "NewSuperSecurePass123!" });
    assert.equal(res.status, 200);

    const oldLogin = createAgent();
    const oldRes = await oldLogin
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: data.studentA.password });
    assert.equal(oldRes.status, 401);

    const newLogin = createAgent();
    const newRes = await newLogin
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: "NewSuperSecurePass123!" });
    assert.equal(newRes.status, 200);
  });

  it("requires authentication for profile endpoints", async () => {
    const agent = createAgent();
    const res = await agent.put("/api/v1/auth/me").set("x-tenant-subdomain", data.tenantA.subdomain).send({ firstName: "X" });
    assert.equal(res.status, 401);
  });
});

describe("Public course search & filters", () => {
  let data: Awaited<ReturnType<typeof seedTestData>>;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
    await prisma.course.createMany({
      data: [
        { title: "English Basics", description: "Learn English", price: 0, isPublished: true, tenantId: data.tenantA.id },
        { title: "Advanced Math", description: "Math for pros", price: 300, isPublished: true, tenantId: data.tenantA.id },
        { title: "Hidden Draft", description: "Not published", price: 500, isPublished: false, tenantId: data.tenantA.id },
      ],
    });
    await prisma.courseReview.createMany({
      data: [
        { rating: 5, comment: "Great", studentName: "S1", studentId: data.studentA.id, courseId: data.courseA.id, tenantId: data.tenantA.id },
        { rating: 3, comment: "Okay", studentName: "S2", studentId: data.studentB.id, courseId: data.courseA.id, tenantId: data.tenantA.id },
      ],
    });
    await refreshCourseRating(prisma, data.courseA.id, data.tenantA.id);
  });

  it("returns avgRating and ratingCount for courses", async () => {
    const res = await createAgent().get(`/api/v1/public/tenants/${data.tenantA.subdomain}`);
    assert.equal(res.status, 200);
    const courseA = res.body.tenant.courses.find((c: { id: string }) => c.id === data.courseA.id);
    assert.equal(courseA.avgRating, 4);
    assert.equal(courseA.ratingCount, 2);
    assert.equal(res.body.tenant.courses.length, 3);
  });

  it("filters by free=1", async () => {
    const res = await createAgent().get(`/api/v1/public/tenants/${data.tenantA.subdomain}?free=1`);
    assert.equal(res.status, 200);
    assert.ok(res.body.tenant.courses.every((c: { price: number }) => Number(c.price) === 0));
  });

  it("searches by q (case-insensitive)", async () => {
    const res = await createAgent().get(`/api/v1/public/tenants/${data.tenantA.subdomain}?q=english`);
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.courses.total, 1);
    assert.equal(res.body.tenant.courses[0].title, "English Basics");
  });

  it("sorts by price_asc and price_desc", async () => {
    const asc = await createAgent().get(`/api/v1/public/tenants/${data.tenantA.subdomain}?sort=price_asc`);
    const prices = asc.body.tenant.courses.map((c: { price: number }) => Number(c.price));
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));

    const desc = await createAgent().get(`/api/v1/public/tenants/${data.tenantA.subdomain}?sort=price_desc`);
    const descPrices = desc.body.tenant.courses.map((c: { price: number }) => Number(c.price));
    assert.deepEqual(descPrices, [...descPrices].sort((a, b) => b - a));
  });

  it("sorts by rating with unrated courses last", async () => {
    const res = await createAgent().get(`/api/v1/public/tenants/${data.tenantA.subdomain}?sort=rating`);
    assert.equal(res.status, 200);
    const [first, second] = res.body.tenant.courses;
    assert.equal(first.id, data.courseA.id);
    assert.equal(second.avgRating, null);
  });
});

describe("Public course reviews", () => {
  let data: Awaited<ReturnType<typeof seedTestData>>;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
    await prisma.courseReview.createMany({
      data: [
        { rating: 5, comment: "Excellent course", studentName: "Student One", studentId: data.studentA.id, courseId: data.courseA.id, tenantId: data.tenantA.id },
        { rating: 4, comment: "Good content", studentName: "Student Two", studentId: data.studentB.id, courseId: data.courseA.id, tenantId: data.tenantA.id },
      ],
    });
    await refreshCourseRating(prisma, data.courseA.id, data.tenantA.id);
  });

  it("returns reviews, avgRating and totalReviews publicly", async () => {
    const res = await createAgent().get(
      `/api/v1/public/tenants/${data.tenantA.subdomain}/courses/${data.courseA.id}/reviews`
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.totalReviews, 2);
    assert.equal(res.body.avgRating, 4.5);
    assert.equal(res.body.reviews.length, 2);
    const names = res.body.reviews.map((r: { studentName: string }) => r.studentName);
    assert.ok(names.includes("Student One"));
    assert.ok(names.includes("Student Two"));
  });

  it("returns 404 for reviews of a foreign tenant course", async () => {
    const res = await createAgent().get(
      `/api/v1/public/tenants/${data.tenantA.subdomain}/courses/${data.courseB.id}/reviews`
    );
    assert.equal(res.status, 404);
  });

  it("auth GET reviews includes myReview for the requesting student once submitted", async () => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    await prisma.enrollment.create({
      data: { status: "ACTIVE", studentId: data.studentA.id, courseId: data.courseA.id, tenantId: data.tenantA.id },
    });

    const before = await agent
      .get(`/api/v1/courses/${data.courseA.id}/reviews`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(before.status, 200);
    assert.equal(before.body.myReview.rating, 5);
    assert.equal(before.body.myReview.comment, "Excellent course");
    assert.equal(before.body.totalReviews, 2);

    const submitted = await agent
      .post(`/api/v1/courses/${data.courseA.id}/reviews`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ rating: 5, comment: "Amazing" });
    assert.equal(submitted.status, 200);

    const after = await agent
      .get(`/api/v1/courses/${data.courseA.id}/reviews`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(after.body.myReview.rating, 5);
    assert.equal(after.body.myReview.comment, "Amazing");
  });

  it("unenrolled student can review a free course (price = 0)", async () => {
    const freeCourse = await prisma.course.create({
      data: {
        title: "Free Review Course",
        description: "No charge",
        price: 0,
        isPublished: true,
        tenantId: data.tenantA.id,
      },
    });
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

    const submitted = await agent
      .post(`/api/v1/courses/${freeCourse.id}/reviews`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ rating: 4, comment: "Free and useful" });
    assert.equal(submitted.status, 200);
    assert.equal(submitted.body.review.rating, 4);

    const res = await agent
      .get(`/api/v1/courses/${freeCourse.id}/reviews`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.body.myReview.comment, "Free and useful");
  });

  it("unenrolled student is still blocked from reviewing a paid course", async () => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

    const res = await agent
      .post(`/api/v1/courses/${data.courseA.id}/reviews`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ rating: 3, comment: "Not allowed yet" });
    assert.equal(res.status, 403);
  });
});