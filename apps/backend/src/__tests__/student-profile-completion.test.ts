import './env';
import {it} from 'node:test';
import assert from 'node:assert/strict';
import {prisma,seedTestData,createAgent,login} from './setup';

it('requires a phone on signup and protects learning until a Google/legacy student completes their profile',async()=>{
 const s=await seedTestData();const student=createAgent();
 const base={firstName:'طالب',lastName:'جديد',email:'complete@test.com',password:'SecurePassword123!'};
 for(const phone of [undefined,null,'','abc','00000000000']) {
  const r=await student.post('/api/v1/auth/register').set('x-tenant-subdomain',s.tenantA.subdomain).send({...base,phone});
  assert.equal(r.status,400,'signup must require a plausible phone');
 }
 await prisma.user.update({where:{id:s.studentA.id},data:{phone:null,googleId:'profile-google-test'}});
 await prisma.lesson.update({where:{id:s.lessonA.id},data:{videoUrl:'https://youtu.be/dQw4w9WgXcQ',isFreePreview:true}});
 await prisma.enrollment.create({data:{studentId:s.studentA.id,courseId:s.courseA.id,tenantId:s.tenantA.id}});
 await login(student,s.studentA.email,s.studentA.password,s.tenantA.subdomain);
 const me=await student.get('/api/v1/auth/me');assert.equal(me.status,200);assert.equal(me.body.user.requiresProfileCompletion,true);
 for(const path of [`/lessons/${s.lessonA.id}/stream-url`,`/courses/${s.courseA.id}`,`/lessons/${s.lessonA.id}/quiz`]){
  const r=await student.get('/api/v1'+path).set('x-tenant-subdomain',s.tenantA.subdomain);
  assert.equal(r.status,403);assert.equal(r.body.code,'PROFILE_COMPLETION_REQUIRED');
 }
 const saved=await student.put('/api/v1/auth/me').send({firstName:'طالب',lastName:'مكتمل',phone:'٠١٠ ١٢٣٤ ٥٦٧٨'});
 assert.equal(saved.status,200,JSON.stringify(saved.body));assert.equal(saved.body.user.phone,'01012345678');
 const ready=await student.get('/api/v1/auth/me');assert.equal(ready.body.user.requiresProfileCompletion,false);
 const stream=await student.get(`/api/v1/lessons/${s.lessonA.id}/stream-url`).set('x-tenant-subdomain',s.tenantA.subdomain);assert.equal(stream.status,200);
 const clear=await student.put('/api/v1/auth/me').send({phone:null});assert.equal(clear.status,400);
 const teacher=createAgent();await login(teacher,s.tenantAdminA.email,s.tenantAdminA.password,s.tenantA.subdomain);
 const teacherPreview=await teacher.get(`/api/v1/lessons/${s.lessonA.id}/stream-url`).set('x-tenant-subdomain',s.tenantA.subdomain);assert.equal(teacherPreview.status,200,'staff preview stays available');
 const guest=await createAgent().get(`/api/v1/lessons/${s.lessonA.id}/stream-url`).set('x-tenant-subdomain',s.tenantA.subdomain);assert.equal(guest.status,401);
});
