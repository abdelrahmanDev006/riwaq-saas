/** Authorized assessment: synthetic data, disposable loopback database only. */
import assert from 'node:assert/strict';
const db = new URL(process.env.TEST_DATABASE_URL || '');
assert.ok(['127.0.0.1','localhost'].includes(db.hostname) && db.pathname === '/riwaq_attack', 'Dedicated local riwaq_attack database required');
process.env.NODE_ENV='test';
Object.assign(process.env, {RESEND_API_KEY:'',SMTP_HOST:'',SMTP_USER:'',SMTP_PASS:'',PAYMOB_API_KEY:'',PAYMOB_HMAC_SECRET:'',GOOGLE_CLIENT_SECRET:'',SENTRY_DSN:'',REDIS_URL:'',AWS_ACCESS_KEY_ID:'minioadmin',AWS_ENDPOINT:'http://localhost:9000'});
const {prisma,seedTestData,createAgent,login}=await import('../apps/backend/src/__tests__/setup');
const results: Array<{case:string,status:number,expected:number,protected:boolean}> = [];
function record(label:string,status:number,expected:number){results.push({case:label,status,expected,protected:status===expected});console.log(`${status===expected?'PASS':'FINDING'} ${label}: ${status}, expected ${expected}`)}
try {
 const s=await seedTestData();
 const student=createAgent();await login(student,s.studentA.email,s.studentA.password,s.tenantA.subdomain);
 const other=createAgent();await login(other,s.studentB.email,s.studentB.password,s.tenantB.subdomain);
 const guest=createAgent();
 await prisma.lesson.update({where:{id:s.lessonA.id},data:{videoUrl:`tenants/${s.tenantA.id}/courses/${s.courseA.id}/lessons/assessment.mp4`}});
 const url=`/api/v1/lessons/${s.lessonA.id}/stream-url`;
 record('unpaid student denied paid video',(await student.get(url).set('x-tenant-subdomain',s.tenantA.subdomain)).status,403);
 record('foreign tenant student denied paid video',(await other.get(url).set('x-tenant-subdomain',s.tenantA.subdomain)).status,403);
 await prisma.enrollment.create({data:{studentId:s.studentA.id,tenantId:s.tenantA.id,courseId:s.courseA.id,status:'ACTIVE'}});
 record('eligible student gets video',(await student.get(url).set('x-tenant-subdomain',s.tenantA.subdomain)).status,200);
 await prisma.enrollment.updateMany({where:{studentId:s.studentA.id},data:{status:'CANCELLED'}});
 record('revoked enrollment denied despite stream URL cache',(await student.get(url).set('x-tenant-subdomain',s.tenantA.subdomain)).status,403);
 await prisma.course.update({where:{id:s.courseA.id},data:{isPublished:false}});
 await prisma.lesson.update({where:{id:s.lessonA.id},data:{isFreePreview:true}});
 record('draft course hidden from student detail',(await student.get(`/api/v1/courses/${s.courseA.id}`).set('x-tenant-subdomain',s.tenantA.subdomain)).status,404);
 record('anonymous preview of draft course denied',(await guest.get(url).set('x-tenant-subdomain',s.tenantA.subdomain)).status,404);
 await prisma.course.update({where:{id:s.courseA.id},data:{price:0}});
 await prisma.lesson.update({where:{id:s.lessonA.id},data:{isFreePreview:false}});
 record('anonymous full lesson of draft free course denied',(await guest.get(url).set('x-tenant-subdomain',s.tenantA.subdomain)).status,404);
 await prisma.attachment.create({data:{title:'Synthetic private draft notes',fileUrl:`tenants/${s.tenantA.id}/attachments/assessment.pdf`,lessonId:s.lessonA.id,tenantId:s.tenantA.id}});
 record('draft free-course attachments denied to non-enrolled student',(await student.get(`/api/v1/lessons/${s.lessonA.id}/interactions`).set('x-tenant-subdomain',s.tenantA.subdomain)).status,404);
 console.log('ASSESSMENT_JSON '+JSON.stringify(results));
} finally {await prisma.$disconnect();}
process.exit(results.some(r=>!r.protected)?2:0);
