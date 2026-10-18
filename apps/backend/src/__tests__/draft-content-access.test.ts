import './env';
import assert from 'node:assert/strict';
import {it} from 'node:test';
import {prisma,seedTestData,createAgent,login} from './setup';

it('draft visibility is enforced across direct learning endpoints while staff retain preview',async()=>{
 const s=await seedTestData();
 await prisma.lesson.update({where:{id:s.lessonA.id},data:{videoUrl:`tenants/${s.tenantA.id}/courses/${s.courseA.id}/lessons/visibility.mp4`,isFreePreview:true}});
 await prisma.attachment.create({data:{title:'Private draft',fileUrl:`tenants/${s.tenantA.id}/attachments/draft.pdf`,tenantId:s.tenantA.id,lessonId:s.lessonA.id}});
 const quiz=await prisma.quiz.create({data:{tenantId:s.tenantA.id,lessonId:s.lessonA.id,title:'Draft quiz',questions:{create:[{questionText:'Private question',type:'MCQ',points:1,options:{create:[{optionText:'Yes',isCorrect:true},{optionText:'No',isCorrect:false}]}}]}}});
 const student=createAgent(),staff=createAgent(),foreign=createAgent(),guest=createAgent(),instructor=createAgent();
 await login(student,s.studentA.email,s.studentA.password,s.tenantA.subdomain);
 await login(staff,s.tenantAdminA.email,s.tenantAdminA.password,s.tenantA.subdomain);
 await login(foreign,s.tenantAdminB.email,s.tenantAdminB.password,s.tenantB.subdomain);
 await login(instructor,s.instructorA.email,s.instructorA.password,s.tenantA.subdomain);
 const stream=`/api/v1/lessons/${s.lessonA.id}/stream-url`;
 assert.equal((await guest.get(stream).set('x-tenant-subdomain',s.tenantA.subdomain)).status,200,'published preview is available before withdrawal');
 await prisma.course.update({where:{id:s.courseA.id},data:{isPublished:false}});
 for(const actor of [guest,student,foreign])assert.equal((await actor.get(stream).set('x-tenant-subdomain',s.tenantA.subdomain)).status,404,'draft preview cannot be fetched through a known lesson ID or old cache');
 await prisma.enrollment.create({data:{tenantId:s.tenantA.id,studentId:s.studentA.id,courseId:s.courseA.id,status:'ACTIVE'}});
 assert.equal((await student.get(stream).set('x-tenant-subdomain',s.tenantA.subdomain)).status,404,'enrollment does not publish a draft');
 await prisma.enrollment.updateMany({where:{studentId:s.studentA.id},data:{status:'CANCELLED'}});
 assert.equal((await staff.get(stream).set('x-tenant-subdomain',s.tenantA.subdomain)).status,200,'owner can preview their draft');
 assert.equal((await instructor.get(stream).set('x-tenant-subdomain',s.tenantA.subdomain)).status,200,'same-tenant instructor retains draft preview');
 await prisma.course.update({where:{id:s.courseA.id},data:{price:0}});
 await prisma.lesson.update({where:{id:s.lessonA.id},data:{isFreePreview:false}});
 assert.equal((await guest.get(stream).set('x-tenant-subdomain',s.tenantA.subdomain)).status,404,'free price cannot reveal draft video');
 for(const suffix of ['interactions','quiz'])assert.equal((await student.get(`/api/v1/lessons/${s.lessonA.id}/${suffix}`).set('x-tenant-subdomain',s.tenantA.subdomain)).status,404,suffix+' must respect visibility');
 for(const [path,body] of [
  [`/api/v1/lessons/${s.lessonA.id}/comments`,{content:'Unauthorized draft comment'}],
  [`/api/v1/lessons/${s.lessonA.id}/like`,{}],
  [`/api/v1/lessons/${s.lessonA.id}/quiz/submit`,{answers:[]}],
  [`/api/v1/progress/lessons/${s.lessonA.id}/complete`,{}],
  [`/api/v1/progress/lessons/${s.lessonA.id}/watch`,{watchedSeconds:50,completed:true}],
 ] as const)assert.equal((await student.post(path).set('x-tenant-subdomain',s.tenantA.subdomain).send(body)).status,404,path+' must deny draft writes');
 assert.equal(await prisma.lessonProgress.count({where:{lessonId:s.lessonA.id}}),0);
 assert.equal(await prisma.lessonComment.count({where:{lessonId:s.lessonA.id}}),0);
 assert.equal(await prisma.lessonLike.count({where:{lessonId:s.lessonA.id}}),0);
 assert.equal(await prisma.quizResult.count({where:{quizId:quiz.id}}),0);
 assert.equal((await staff.get(`/api/v1/lessons/${s.lessonA.id}/interactions`).set('x-tenant-subdomain',s.tenantA.subdomain)).status,200);
 await prisma.course.update({where:{id:s.courseA.id},data:{isPublished:true}});
 assert.equal((await student.get(stream).set('x-tenant-subdomain',s.tenantA.subdomain)).status,200,'republishing restores eligible access');
 await prisma.module.update({where:{id:s.moduleA.id},data:{deletedAt:new Date()}});
 for(const actor of [student,staff])assert.equal((await actor.get(stream).set('x-tenant-subdomain',s.tenantA.subdomain)).status,404,'deleted parent module cannot issue video links');
});

it('CORS rejects untrusted origins with 403 rather than a server failure',async()=>{
 const agent=createAgent();
 const {env}=await import('../config/env');const previous=env.CORS_ORIGIN;
 try{env.CORS_ORIGIN=['https://trusted.invalid'];
  for(const origin of ['https://attacker.invalid','https://riwaq-academy.org.attacker.invalid']){
   const r=await agent.get('/health').set('Origin',origin);assert.equal(r.status,403);assert.equal(r.body.error,'Origin not allowed by CORS');
  }
 }finally{env.CORS_ORIGIN=previous;}
});
