/** Isolated real HTTPS/CSRF journey, with synthetic ES256 authenticators (not a physical device). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import https from 'node:https';
import { execFileSync } from 'node:child_process';
process.env.NODE_ENV='production';
process.env.DATABASE_URL=process.env.ADMIN_E2E_DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/riwaq_admin_https?schema=public';
if(new URL(process.env.DATABASE_URL).pathname!=='/riwaq_admin_https')throw new Error('Dedicated riwaq_admin_https database required');
Object.assign(process.env,{JWT_SECRET:'isolated-https-admin-test-secret-0123456789abcdef',COOKIE_SECURE:'true',COOKIE_SAME_SITE:'lax',CORS_ORIGIN:'https://admin.example.test',ROOT_DOMAIN:'admin.example.test',ADMIN_WEBAUTHN_ORIGIN:'https://admin.example.test',ADMIN_WEBAUTHN_RP_ID:'admin.example.test',ADMIN_SECURITY_PIN:'Isolated-PIN-123',REQUIRE_2FA_FOR_SUPER_ADMIN:'false',ALLOW_SUPER_ADMIN_BOOTSTRAP:'false',RESEND_API_KEY:'',SMTP_HOST:'',SMTP_USER:'',SMTP_PASS:'',GOOGLE_CLIENT_SECRET:'',AWS_ENDPOINT:'http://localhost:9000',AWS_ACCESS_KEY_ID:'minioadmin',AWS_SECRET_ACCESS_KEY:'minioadmin',AWS_REGION:'us-east-1',AWS_S3_BUCKET:'isolated-admin-test',ALLOW_EXTERNAL_VIDEO_URLS:'false'});
process.env.REDIS_URL=process.env.ADMIN_E2E_REDIS_URL || 'redis://127.0.0.1:16379/3';
const {app}=await import('../apps/backend/src/app');
const {prisma}=await import('@riwaq/database');
const {authenticator}=await import('../apps/backend/src/__tests__/webauthnAuthenticator');
const {default:request}=await import('supertest');
const {default:bcrypt}=await import('bcrypt');
const dir='/tmp/riwaq-admin-https';fs.mkdirSync(dir,{recursive:true,mode:0o700});
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',`${dir}/key.pem`,'-out',`${dir}/cert.pem`,'-days','2','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1,DNS:localhost'],{stdio:'ignore'});
const cert=fs.readFileSync(`${dir}/cert.pem`);
const server=https.createServer({cert,key:fs.readFileSync(`${dir}/key.pem`)},app);
await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
const address=server.address();assert.ok(address&&typeof address!=='string');
const base=`https://127.0.0.1:${address.port}`;
const makeAgent=()=>request.agent(base).ca(cert);
type Agent=ReturnType<typeof makeAgent>;
async function post(agent:Agent,path:string,body:Record<string,unknown>={},headers:Record<string,string>={}) {
 const csrf=await agent.get('/api/v1/auth/csrf');assert.equal(csrf.status,200);
 return agent.post(path).set('Origin','https://admin.example.test').set('x-csrf-token',csrf.body.csrfToken).set(headers).send(body);
}
let checks=0;
function check(want:boolean,label:string){assert.ok(want,label);checks++;console.log(`PASS ${label}`);}
try {
 await prisma.$executeRawUnsafe('TRUNCATE TABLE "User", "Tenant", "AuditLog", "EmailJob" CASCADE');
 const password='Isolated-Password-123!';const email='owner@admin-https.test';
 await prisma.user.create({data:{email,firstName:'Owner',lastName:'Test',role:'SUPER_ADMIN',passwordHash:await bcrypt.hash(password,4),adminSecurityPinHash:await bcrypt.hash('Isolated-PIN-123',4)}});
 const owner=makeAgent();
 const denied=await owner.post('/api/v1/admin/login').set('Origin','https://admin.example.test').send({email,password});check(denied.status===403,'login requires CSRF over HTTPS');
 let response=await post(owner,'/api/v1/admin/login',{email,password,pin:'Isolated-PIN-123'});check(response.status===200,'existing owner can begin safe migration');
 const key=authenticator();
 const enrollment=await post(owner,'/api/v1/admin/security/registration/options',{password,name:'Test device'});check(enrollment.status===200,'assured owner enrollment options');
 const enabled=await post(owner,'/api/v1/admin/security/registration/verify',{challengeId:enrollment.body.challengeId,response:key.register(enrollment.body.options.challenge)});check(enabled.status===200&&enabled.body.recoveryCodes.length===10,'verified key issues recovery codes');
 check((await owner.get('/api/v1/admin/security')).status===401,'enrollment invalidates prior cookie session');
 const fresh=makeAgent();const opts=await post(fresh,'/api/v1/admin/passkeys/login/options',{email});check(opts.status===200,'public passkey challenge');
 const login=await post(fresh,'/api/v1/admin/passkeys/login/verify',{challengeId:opts.body.challengeId,response:key.authenticate(opts.body.options.challenge)});check(login.status===200,'verified assertion establishes cookie session');
 const cookies=(login.headers['set-cookie']||[]) as string[];
 check(cookies.filter(c=>c.startsWith('riwaq_admin_')&&!/^[^=]+=;/.test(c)).every(c=>/HttpOnly/i.test(c)&&/Secure/i.test(c)&&!/Domain=/i.test(c))&&cookies.some(c=>c.startsWith('riwaq_admin_token=')),'admin cookies Secure HttpOnly host-only');
 check((await fresh.get('/api/v1/admin/team')).status===200,'owner authority is read via real cookie');
 const body={email:'support@admin-https.test',firstName:'Support',lastName:'Member',platformAdminRole:'SUPPORT'};
 response=await post(fresh,'/api/v1/admin/team/invitations',body);check(response.status===428,'team creation requires fresh user verification');
 const step=await post(fresh,'/api/v1/admin/security/step-up/options',{method:'POST',path:'/api/v1/admin/team/invitations'});
 const approval=await post(fresh,'/api/v1/admin/security/step-up/verify',{challengeId:step.body.challengeId,response:key.authenticate(step.body.options.challenge,2)});check(approval.status===200,'step-up verifies signature and purpose');
 const invited=await post(fresh,'/api/v1/admin/team/invitations',body,{'x-admin-approval':approval.body.approvalToken});check(invited.status===201,'approved invitation creates separate account');
 response=await post(fresh,'/api/v1/admin/team/invitations',{...body,email:'replay@admin-https.test'},{'x-admin-approval':approval.body.approvalToken});check(response.status===428,'approval cannot be reused');
 const token=invited.body.invitationUrl.split('#token=')[1];const member=makeAgent();const memberKey=authenticator();
 const memberOpts=await post(member,'/api/v1/admin/invitations/options',{token});check(memberOpts.status===200,'invitation registration options use CSRF');
 const accepted=await post(member,'/api/v1/admin/invitations/accept',{token,challengeId:memberOpts.body.challengeId,password,response:memberKey.register(memberOpts.body.options.challenge)});check(accepted.status===200&&!accepted.body.token,'acceptance activates account without issuing a session');
 const memberLoginOpts=await post(member,'/api/v1/admin/passkeys/login/options',{email:body.email});
 const memberLogin=await post(member,'/api/v1/admin/passkeys/login/verify',{challengeId:memberLoginOpts.body.challengeId,response:memberKey.authenticate(memberLoginOpts.body.options.challenge)});check(memberLogin.status===200,'member can login with personal key');
 check((await member.get('/api/v1/support/tickets')).status===200,'support reads tickets');
 check((await member.get('/api/v1/admin/team')).status===403,'support cannot manage team');
 check((await member.get('/api/v1/admin/finance/summary')).status===403,'support cannot read finance');
 check((await post(fresh,'/api/v1/admin/invitations/preview',{token})).status===404,'invitation is single-use');
 console.log(`ADMIN HTTPS JOURNEY: ${checks} passed`);
} finally {server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));await prisma.$disconnect();const {getRedisClient}=await import('../apps/backend/src/config/redis');await getRedisClient()?.quit();}

// Redis rate-limit stores can retain their own timers; failures above still exit nonzero.
process.exit(0);
