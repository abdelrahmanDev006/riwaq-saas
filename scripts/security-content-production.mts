/** Reproduction against production middleware and synthetic storage credentials. */
import assert from 'node:assert/strict';
const db=new URL(process.env.TEST_DATABASE_URL||'');
assert.ok(db.hostname==='127.0.0.1'&&db.pathname==='/riwaq_attack','Dedicated local database required');
Object.assign(process.env,{DATABASE_URL:db.toString(),NODE_ENV:'production',JWT_SECRET:'isolated-assessment-secret-20261011-0123456789',COOKIE_SECURE:'true',CORS_ORIGIN:'https://assessment.example.test',ROOT_DOMAIN:'assessment.example.test',REDIS_URL:'redis://127.0.0.1:16379/4',RESEND_API_KEY:'',SMTP_HOST:'',SENTRY_DSN:'',AWS_ENDPOINT:'http://localhost:9000',AWS_ACCESS_KEY_ID:'isolated-assessment',AWS_SECRET_ACCESS_KEY:'isolated-assessment',AWS_REGION:'us-east-1',AWS_S3_BUCKET:'isolated-assessment',ALLOW_EXTERNAL_VIDEO_URLS:'false'});
const {app}=await import('../apps/backend/src/app');const {prisma}=await import('@riwaq/database');const {default:request}=await import('supertest');
try {
 const tenant=await prisma.tenant.findUniqueOrThrow({where:{subdomain:'tenant-a'}});
 const course=await prisma.course.findFirstOrThrow({where:{tenantId:tenant.id}});
 const lesson=await prisma.lesson.findFirstOrThrow({where:{tenantId:tenant.id}});
 await prisma.course.update({where:{id:course.id},data:{isPublished:false,price:100}});
 await prisma.lesson.update({where:{id:lesson.id},data:{isFreePreview:true}});
 const r=await request(app).get(`/api/v1/lessons/${lesson.id}/stream-url`).set('x-tenant-subdomain',tenant.subdomain);
 const u=r.body.streamUrl?new URL(r.body.streamUrl):null;
 console.log(JSON.stringify({case:'anonymous draft preview under production middleware',status:r.status,expected:404,signed:!!u?.searchParams.has('X-Amz-Signature'),expires:u?.searchParams.get('X-Amz-Expires'),mockStorage:false}));
 process.exitCode=r.status===404?0:2;
}finally{await prisma.$disconnect();const{getRedisClient}=await import('../apps/backend/src/config/redis');await getRedisClient()?.quit();}
process.exit(process.exitCode||0);
