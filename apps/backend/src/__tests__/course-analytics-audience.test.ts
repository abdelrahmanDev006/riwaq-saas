import './env';
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { prisma, seedTestData, createAgent, login, activateTenantPlan } from './setup';

it('analytics includes legacy buyers, module buyers and preview viewers once, within their academy', async () => {
  const s=await seedTestData();
  await prisma.tenant.update({where:{id:s.tenantA.id},data:{plan:'ULTRA'}});
  await activateTenantPlan(s.tenantA.id);
  await prisma.lessonEnrollment.create({data:{studentId:s.studentA.id,lessonId:s.lessonA.id,tenantId:s.tenantA.id}});
  await prisma.lessonProgress.create({data:{studentId:s.studentA.id,lessonId:s.lessonA.id,tenantId:s.tenantA.id,watchedSeconds:45}});
  const teacher=createAgent();await login(teacher,s.tenantAdminA.email,s.tenantAdminA.password,s.tenantA.subdomain);
  const read=()=>teacher.get(`/api/v1/tenant/courses/${s.courseA.id}/analytics`).set('x-tenant-subdomain',s.tenantA.subdomain);
  let result=await read();assert.equal(result.status,200);
  assert.equal(result.body.students.length,1,'legacy lesson buyer must appear');
  assert.equal(result.body.students[0].totalWatchedSeconds,45);
  await prisma.moduleEnrollment.create({data:{studentId:s.studentA.id,moduleId:s.moduleA.id,tenantId:s.tenantA.id}});
  result=await read();assert.equal(result.body.students.length,1,'overlapping entitlements must not duplicate students');
  await prisma.lessonEnrollment.deleteMany({where:{studentId:s.studentA.id}});
  result=await read();assert.equal(result.body.students.length,1,'module buyer must appear');
  await prisma.moduleEnrollment.deleteMany({where:{studentId:s.studentA.id}});
  result=await read();assert.equal(result.body.students.length,1,'preview viewer must appear without full-course enrollment');
  assert.equal(result.body.students[0].isEnrolled,false);
  assert.equal(result.body.pagination.total,1);
  assert.ok(result.body.students.every((u:{id:string})=>u.id!==s.studentB.id));
});
