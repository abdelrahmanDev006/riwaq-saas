import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, resetDatabase, seedTestData, login, SeedResult, TestAgent } from "./setup";

describe("Lesson interactions on free courses", () => {
  let data: SeedResult;
  let freeLessonId: string;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();

    const { prisma } = await import("./setup");
    const freeCourse = await prisma.course.create({
      data: {
        title: "Free Course",
        description: "No charge",
        price: 0,
        isPublished: true,
        tenantId: data.tenantA.id,
      },
    });
    const freeModule = await prisma.module.create({
      data: { title: "Free Module", order: 0, courseId: freeCourse.id, tenantId: data.tenantA.id },
    });
    const freeLesson = await prisma.lesson.create({
      data: {
        title: "Free Lesson",
        description: "Free lesson description",
        videoUrl: null,
        isFreePreview: false,
        order: 0,
        moduleId: freeModule.id,
        tenantId: data.tenantA.id,
      },
    });
    freeLessonId = freeLesson.id;
  });

  const asStudent = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    return agent;
  };

  it("unenrolled student can like a lesson on a free course (price = 0)", async () => {
    const agent = await asStudent();

    const like = await agent
      .post(`/api/v1/lessons/${freeLessonId}/like`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(like.status, 200);
    assert.equal(like.body.message, "Like added");
    assert.equal(like.body.hasLiked, true);

    const interactions = await agent
      .get(`/api/v1/lessons/${freeLessonId}/interactions`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(interactions.status, 200);
    assert.equal(interactions.body.likesCount, 1);
    assert.equal(interactions.body.userLiked, true);

    const unlike = await agent
      .post(`/api/v1/lessons/${freeLessonId}/like`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(unlike.status, 200);
    assert.equal(unlike.body.message, "Like removed");
  });

  it("unenrolled student can comment on a free course lesson", async () => {
    const agent = await asStudent();

    const comment = await agent
      .post(`/api/v1/lessons/${freeLessonId}/comments`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ content: "Great free lesson!" });
    assert.equal(comment.status, 201);
    assert.equal(comment.body.comment.content, "Great free lesson!");
  });

  it("unenrolled student is still blocked from liking a paid-course lesson", async () => {
    const agent = await asStudent();

    const like = await agent
      .post(`/api/v1/lessons/${data.lessonA.id}/like`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(like.status, 403);
  });
});
