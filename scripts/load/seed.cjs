'use strict';
const fs = require('node:fs');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const req = createRequire('/app/package.json');
async function main() {
  const e = process.env;
  if (new URL(e.DATABASE_URL).pathname !== '/riwaq_load' || e.ROOT_DOMAIN !== 'riwaq-academy.org' || e.NODE_ENV !== 'production') throw Error('Isolation guard rejected environment');
  for (const key of ['SMTP_HOST','SMTP_USER','SMTP_PASSWORD','RESEND_API_KEY','SENTRY_DSN']) if(e[key]) throw Error('Outbound provider configured');
  if (new URL(e.AWS_ENDPOINT).hostname !== 'minio' || new URL(e.AWS_PUBLIC_ENDPOINT).host !== 'minio:9000') throw Error('Storage isolation guard rejected endpoint');
  const { PrismaClient } = req('@prisma/client');
  const db = new PrismaClient();
  try {
    if (await db.tenant.count()) throw Error('Seed requires empty disposable database');
    const password = crypto.randomBytes(24).toString('base64url');
    const passwordHash = await req('bcrypt').hash(password,12);
    const fixture = { version:1, authentication:'400 private JWT session fixtures; real password logins measured separately', password, tenants:[], students:[], objectBytes:2097152, objectDescription:'Synthetic bytes, not playable video' };
    for (let t=0;t<2;t++) {
      const subdomain = t ? 'load-two' : 'load-one';
      const tenant = await db.tenant.create({data:{name:subdomain,subdomain,subscription:{create:{status:t?'EXPIRED':'ACTIVE',currentPeriodEnd:new Date(Date.now()+(t?-30:30)*86400000)}}}});
      const teacher = await db.user.create({data:{tenantId:tenant.id,email:`teacher@${subdomain}.invalid`,firstName:'Synthetic',lastName:'Teacher',role:'TENANT_ADMIN',passwordHash,emailVerifiedAt:new Date()}});
      const course = await db.course.create({data:{tenantId:tenant.id,title:'Synthetic load course',price:100,isPublished:true}});
      const module = await db.module.create({data:{tenantId:tenant.id,courseId:course.id,title:'Load module'}});
      const key = `tenants/${tenant.id}/courses/${course.id}/synthetic.bin`;
      const lesson = await db.lesson.create({data:{tenantId:tenant.id,moduleId:module.id,title:'Synthetic lesson',videoUrl:key}});
      const quiz = await db.quiz.create({data:{tenantId:tenant.id,lessonId:lesson.id,title:'Synthetic quiz',questions:{create:{questionText:'Two plus two?',points:2,options:{create:[{optionText:'4',isCorrect:true},{optionText:'5'}]}}}},include:{questions:{include:{options:true}}}});
      const sign = u => req('jsonwebtoken').sign({id:u.id,role:u.role,tenantId:u.tenantId,sessionVersion:u.sessionVersion},e.JWT_SECRET,{algorithm:'HS256',expiresIn:'4h'});
      fixture.tenants.push({id:tenant.id,subdomain,courseId:course.id,lessonId:lesson.id,teacher:{id:teacher.id,email:teacher.email,token:sign(teacher)},answers:Object.fromEntries(quiz.questions.map(q=>[q.id,q.options.find(o=>o.isCorrect).id]))});
      for(let i=0;i<200;i++) {
        const u=await db.user.create({data:{tenantId:tenant.id,email:`student${i}@${subdomain}.invalid`,firstName:'Synthetic',lastName:`Student ${i}`,passwordHash,emailVerifiedAt:new Date()}});
        await db.enrollment.create({data:{tenantId:tenant.id,studentId:u.id,courseId:course.id}});
        fixture.students.push({id:u.id,email:u.email,tenant:t,token:sign(u)});
      }
      const {S3Client,CreateBucketCommand,PutObjectCommand}=req('@aws-sdk/client-s3');
      const s3=new S3Client({endpoint:e.AWS_ENDPOINT,region:e.AWS_REGION||'us-east-1',forcePathStyle:true,credentials:{accessKeyId:e.AWS_ACCESS_KEY_ID,secretAccessKey:e.AWS_SECRET_ACCESS_KEY}});
      try {await s3.send(new CreateBucketCommand({Bucket:e.AWS_S3_BUCKET}));} catch(err) {if(!['BucketAlreadyOwnedByYou','BucketAlreadyExists'].includes(err.name)) throw Error('Synthetic bucket creation failed');}
      await s3.send(new PutObjectCommand({Bucket:e.AWS_S3_BUCKET,Key:key,Body:Buffer.alloc(fixture.objectBytes,0x5a),ContentType:'application/octet-stream'}));
      s3.destroy();
    }
    fs.writeFileSync('/app/load-fixture.json',JSON.stringify(fixture),{mode:0o600,flag:'wx'});
    console.log('Seeded 2 tenants, 2 teachers, 400 students and synthetic 2 MiB objects; private fixture saved.');
  } finally {await db.$disconnect();}
}
main().catch(()=>{console.error('Seed failed; inspect isolated environment without printing credentials.');process.exitCode=1;});
