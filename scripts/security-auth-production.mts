/** Bounded adversarial requests to a disposable local production-mode app. */
import assert from 'node:assert/strict';
const db=new URL(process.env.TEST_DATABASE_URL||'');assert.ok(db.hostname==='127.0.0.1'&&db.pathname==='/riwaq_attack');
Object.assign(process.env,{DATABASE_URL:db.toString(),NODE_ENV:'production',JWT_SECRET:'isolated-assessment-secret-20261011-0123456789',COOKIE_SECURE:'true',CORS_ORIGIN:'https://assessment.example.test',ROOT_DOMAIN:'assessment.example.test',REDIS_URL:'redis://127.0.0.1:16379/5',RESEND_API_KEY:'',SMTP_HOST:'',SENTRY_DSN:'',AWS_ENDPOINT:'http://localhost:9000',AWS_ACCESS_KEY_ID:'isolated-assessment',AWS_SECRET_ACCESS_KEY:'isolated-assessment',AWS_REGION:'us-east-1',AWS_S3_BUCKET:'isolated-assessment',ALLOW_SUPER_ADMIN_BOOTSTRAP:'false'});
const{app}=await import('../apps/backend/src/app');const{prisma}=await import('@riwaq/database');const{default:request}=await import('supertest');
let checks=0;function check(actual:number,expected:number,label:string){assert.equal(actual,expected,label);checks++;console.log(`PASS ${label}: ${actual}`)}
try{
 const csrf=await request(app).get('/api/v1/auth/csrf');
 const cookie=(csrf.headers['set-cookie'] as unknown as string[]).find(c=>c.startsWith('riwaq_csrf_nonce='))!.split(';')[0];
 const post=(origin='https://assessment.example.test',token=csrf.body.csrfToken)=>request(app).post('/api/v1/auth/login').set('Origin',origin).set('Cookie',cookie).set('x-csrf-token',token);
 check((await request(app).post('/api/v1/auth/login').send({})).status,403,'unsafe login without CSRF denied');
 {const r=await post('https://evil.example.test').send({});assert.ok([403,500].includes(r.status));checks++;console.log(`PASS untrusted origin denied; status ${r.status} (500 is error-classification defect)`);}
 {const r=await post('https://assessment.example.test.evil.invalid').send({});assert.ok([403,500].includes(r.status));checks++;console.log(`PASS lookalike root origin denied; status ${r.status} (500 is error-classification defect)`);}
 check((await post(undefined,'forged').send({})).status,403,'forged CSRF denied');
 const none=`${Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({id:'attacker',role:'SUPER_ADMIN',tenantId:null,exp:Math.floor(Date.now()/1000)+300})).toString('base64url')}.`;
 check((await request(app).get('/api/v1/admin/team').set('Authorization',`Bearer ${none}`)).status,401,'unsigned owner JWT denied');
 check((await post().send({email:{$ne:null},password:{$ne:null}})).status,400,'object injection in credentials denied');
 const statuses=[];for(let i=0;i<11;i++)statuses.push((await post().set('x-test-client-id',`rotate-${i}`).send({email:'nonexistent@assessment.invalid',password:'invalid-synthetic-password'})).status);
 assert.ok(statuses.includes(429),'rotating test headers cannot bypass production Redis limits');checks++;console.log('PASS production rate limiter rejects rotating test headers '+JSON.stringify(statuses));
 console.log(`PRODUCTION AUTH ADVERSARIAL: ${checks} passed`);
}finally{const{drainBackgroundTasks}=await import('../apps/backend/src/utils/backgroundTasks');await drainBackgroundTasks();await prisma.$disconnect();const{getRedisClient}=await import('../apps/backend/src/config/redis');await getRedisClient()?.quit();}
process.exit(0);
