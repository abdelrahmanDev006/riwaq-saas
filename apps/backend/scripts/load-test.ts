import "../src/__tests__/env";
import { performance } from "perf_hooks";
import request from "supertest";
import { app } from "../src/app";
import { prisma } from "@riwaq/database";
import {
  createAgent,
  createSuperAdmin,
  login,
  loginSuperAdmin,
  resetDatabase,
  seedTestData,
} from "../src/__tests__/setup";
import type { SeedResult } from "../src/__tests__/setup";

const ADMIN_PASSWORD = "SuperAdminPassword123!";
const ADMIN_EMAIL = "superadmin@loadtest.local";

interface LoadTestResult {
  endpoint: string;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  minMs: number;
  maxMs: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  rps: number;
}

const runConcurrent = async (
  endpointLabel: string,
  fn: () => Promise<request.Response>,
  concurrency: number,
  iterations: number
): Promise<LoadTestResult> => {
  const durations: number[] = [];
  let success = 0;
  let failed = 0;

  const start = performance.now();

  const workers = Array.from({ length: concurrency }).map(async () => {
    for (let i = 0; i < iterations; i++) {
      const reqStart = performance.now();
      try {
        const res = await fn();
        const duration = performance.now() - reqStart;
        durations.push(duration);
        if (res.status >= 200 && res.status < 300) {
          success++;
        } else {
          failed++;
        }
      } catch (error) {
        failed++;
      }
    }
  });

  await Promise.all(workers);
  const totalDuration = (performance.now() - start) / 1000;

  durations.sort((a, b) => a - b);
  const p50 = durations[Math.floor(durations.length * 0.5)] || 0;
  const p95 = durations[Math.floor(durations.length * 0.95)] || 0;
  const p99 = durations[Math.floor(durations.length * 0.99)] || 0;
  const avg = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;

  return {
    endpoint: endpointLabel,
    totalRequests: durations.length,
    successfulRequests: success,
    failedRequests: failed,
    minMs: Number(Math.min(...durations, 0).toFixed(2)),
    maxMs: Number(Math.max(...durations, 0).toFixed(2)),
    avgMs: Number(avg.toFixed(2)),
    p50Ms: Number(p50.toFixed(2)),
    p95Ms: Number(p95.toFixed(2)),
    p99Ms: Number(p99.toFixed(2)),
    rps: Number((success / totalDuration).toFixed(2)),
  };
};

const main = async () => {
  await resetDatabase();
  const data = await seedTestData();
  await createSuperAdmin(ADMIN_EMAIL, ADMIN_PASSWORD);

  const adminAgent = createAgent();
  await loginSuperAdmin(adminAgent, ADMIN_EMAIL, ADMIN_PASSWORD);

  const tenantAgent = createAgent();
  await login(tenantAgent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);

  const studentAgent = createAgent();
  await login(studentAgent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

  // Seed additional receipts for a realistic pending-payments workload.
  const receiptData = Array.from({ length: 20 }).map((_, i) => ({
    studentId: data.studentA.id,
    courseId: data.courseA.id,
    amount: 100,
    receiptImageUrl: `tenants/${data.tenantA.id}/receipts/load-${i}.pdf`,
    tenantId: data.tenantA.id,
    status: "PENDING" as const,
  }));
  await prisma.paymentReceipt.createMany({ data: receiptData });

  const results: LoadTestResult[] = [];

  // Each public request uses a unique test client ID so that rate limits do not
  // distort the performance measurement. Production would use a public CDN/caching layer.
  results.push(
    await runConcurrent(
      "GET /public/tenants/:subdomain",
      () =>
        request(app)
          .get(`/api/public/tenants/${data.tenantA.subdomain}`)
          .set("x-test-client-id", `public-${Math.random()}`)
          .expect(200),
      10,
      20
    )
  );

  results.push(
    await runConcurrent(
      "GET /public/tenants/:subdomain/courses/:courseId",
      () =>
        request(app)
          .get(`/api/public/tenants/${data.tenantA.subdomain}/courses/${data.courseA.id}`)
          .set("x-test-client-id", `public-${Math.random()}`)
          .expect(200),
      10,
      20
    )
  );

  results.push(
    await runConcurrent(
      "GET /api/courses (tenant listing)",
      () =>
        tenantAgent
          .get("/api/courses")
          .set("x-tenant-subdomain", data.tenantA.subdomain)
          .expect(200),
      10,
      20
    )
  );

  results.push(
    await runConcurrent(
      "GET /api/tenant/stats",
      () =>
        tenantAgent
          .get("/api/tenant/stats")
          .set("x-tenant-subdomain", data.tenantA.subdomain)
          .expect(200),
      10,
      20
    )
  );

  results.push(
    await runConcurrent(
      "GET /api/admin/metrics",
      () => adminAgent.get("/api/admin/metrics").expect(200),
      5,
      10
    )
  );

  results.push(
    await runConcurrent(
      "GET /api/admin/payments",
      () => adminAgent.get("/api/admin/payments").expect(200),
      5,
      10
    )
  );

  results.push(
    await runConcurrent(
      "GET /api/payments/pending",
      () =>
        tenantAgent
          .get("/api/payments/pending")
          .set("x-tenant-subdomain", data.tenantA.subdomain)
          .expect(200),
      5,
      10
    )
  );

  // Login is intentionally stricter (10 attempts per 15 minutes). Test a small batch.
  results.push(
    await runConcurrent(
      "POST /api/auth/login",
      () =>
        request(app)
          .post("/api/auth/login")
          .set("x-tenant-subdomain", data.tenantA.subdomain)
          .set("x-test-client-id", `login-${Math.random()}`)
          .send({ email: data.studentA.email, password: data.studentA.password })
          .expect(200),
      2,
      5
    )
  );

  // Receipt submission is limited to 10 per 15 minutes.
  results.push(
    await runConcurrent(
      "POST /api/payments/receipts (student submits receipt)",
      () =>
        studentAgent
          .post("/api/payments/receipts")
          .set("x-tenant-subdomain", data.tenantA.subdomain)
          .send({
            courseId: data.courseA.id,
            amount: 100,
            receiptImageUrl: `tenants/${data.tenantA.id}/receipts/submission-${Math.random()}.pdf`,
            senderPhone: "01012345678",
            paymentMethod: "VODAFONE_CASH",
          })
          .expect(201),
      2,
      5
    )
  );

  console.log("\n=== Load Test Results ===\n");
  console.table(results);

  await resetDatabase();
  await prisma.$disconnect();
  process.exit(0);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
