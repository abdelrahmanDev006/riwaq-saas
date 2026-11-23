import './env';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { prisma, resetDatabase, createSuperAdmin } from './setup';
process.env.ADMIN_WEBAUTHN_ORIGIN = 'https://admin.example.test';
process.env.ADMIN_WEBAUTHN_RP_ID = 'admin.example.test';
const load = () => import('../utils/adminPasskeys');
import { authenticator } from './webauthnAuthenticator';
beforeEach(resetDatabase);
test('provides passkey subsystem',async()=>{ const m=await load().catch(()=>null);assert.ok(m?.beginRegistration,'registration subsystem missing'); });
test('real registration enforces origin, UV and one-use challenge and enables factor',async()=>{
 const m=await load();const user=await createSuperAdmin('keys@test.com','StrongPassword123!');const key=authenticator();
 let challenge=await m.beginRegistration(user.id,'initial');
 await assert.rejects(m.verifyRegistration(challenge.challengeId,key.register(challenge.options.challenge,'https://evil.test'),user.id));
 challenge=await m.beginRegistration(user.id,'initial');await assert.rejects(m.verifyRegistration(challenge.challengeId,key.register(challenge.options.challenge,undefined,false),user.id));
 challenge=await m.beginRegistration(user.id,'initial');const verified=await m.verifyRegistration(challenge.challengeId,key.register(challenge.options.challenge),user.id);
 const codes=await prisma.$transaction(tx=>m.installRegistration(tx,verified));assert.equal(codes.length,10);assert.equal((await prisma.user.findUniqueOrThrow({where:{id:user.id}})).adminPasskeysEnabled,true);
 await assert.rejects(m.verifyRegistration(challenge.challengeId,key.register(challenge.options.challenge),user.id));
});
test('real signed assertion rejects forged signatures origin replay account and stale version',async()=>{
 const m=await load();const user=await createSuperAdmin('keys@test.com','StrongPassword123!');const other=await createSuperAdmin('other@test.com','StrongPassword123!');const key=authenticator();
 const reg=await m.beginRegistration(user.id,'initial');const v=await m.verifyRegistration(reg.challengeId,key.register(reg.options.challenge),user.id);await prisma.$transaction(tx=>m.installRegistration(tx,v));
 let c=await m.beginAuthentication(user.id,'login');await assert.rejects(m.completeAuthentication(c.challengeId,key.authenticate(c.options.challenge,1,undefined,false),'login'));
 c=await m.beginAuthentication(user.id,'login');await assert.rejects(m.completeAuthentication(c.challengeId,key.authenticate(c.options.challenge,1,'https://evil.test'),'login'));
 c=await m.beginAuthentication(user.id,'step-up',{method:'DELETE',path:'/api/v1/admin/team/123'});await assert.rejects(m.completeAuthentication(c.challengeId,key.authenticate(c.options.challenge),'step-up',other.id));
 c=await m.beginAuthentication(user.id,'login');await m.completeAuthentication(c.challengeId,key.authenticate(c.options.challenge),'login');await assert.rejects(m.completeAuthentication(c.challengeId,key.authenticate(c.options.challenge),'login'));
 c=await m.beginAuthentication(user.id,'login');await prisma.user.update({where:{id:user.id},data:{sessionVersion:{increment:1}}});await assert.rejects(m.completeAuthentication(c.challengeId,key.authenticate(c.options.challenge,2),'login'));
});
test('recovery code single-use grants only registration and replacement revokes sessions and keys',async()=>{
 const m=await load();const user=await createSuperAdmin('recover@test.com','StrongPassword123!');const key=authenticator();const reg=await m.beginRegistration(user.id,'initial');const v=await m.verifyRegistration(reg.challengeId,key.register(reg.options.challenge),user.id);const codes=await prisma.$transaction(tx=>m.installRegistration(tx,v));
 await assert.rejects(m.beginRecovery(user.email,'wrong',codes[0]));const c=await m.beginRecovery(user.email,'StrongPassword123!',codes[0]);await assert.rejects(m.beginRecovery(user.email,'StrongPassword123!',codes[0]));
 const replacement=authenticator();const verified=await m.verifyRegistration(c.challengeId,replacement.register(c.options.challenge));await prisma.$transaction(tx=>m.installRegistration(tx,verified));assert.equal(await prisma.adminPasskey.count({where:{userId:user.id}}),1);assert.equal(await prisma.adminPasskey.count({where:{id:key.id}}),0);
});

import request from 'supertest';
import { app } from '../app';
import { createSession } from '../utils/authTokens';
test('HTTP enrollment login step-up binding and final-key guard protect administrator',async()=>{
 const user=await createSuperAdmin('http@test.com','StrongPassword123!');const session=await createSession(user,{adminFactorVerified:true});
 const bearer=(r:request.Test)=>r.set('Authorization',`Bearer ${session.accessToken}`);
 const opts=await bearer(request(app).post('/api/v1/admin/security/registration/options')).send({password:'StrongPassword123!'});assert.equal(opts.status,200,JSON.stringify(opts.body));
 const key=authenticator();const enrolled=await bearer(request(app).post('/api/v1/admin/security/registration/verify')).send({challengeId:opts.body.challengeId,response:key.register(opts.body.options.challenge)});assert.equal(enrolled.status,200,JSON.stringify(enrolled.body));assert.equal(enrolled.body.requiresLogin,true);
 const legacy=await request(app).post('/api/v1/admin/login').send({email:user.email,password:'StrongPassword123!',pin:'123456'});assert.equal(legacy.status,403);
 const loginOpts=await request(app).post('/api/v1/admin/passkeys/login/options').send({email:user.email});assert.equal(loginOpts.status,200,JSON.stringify(loginOpts.body));
 const login=await request(app).post('/api/v1/admin/passkeys/login/verify').send({challengeId:loginOpts.body.challengeId,response:key.authenticate(loginOpts.body.options.challenge)});assert.equal(login.status,200,JSON.stringify(login.body));assert.ok(login.headers['set-cookie']);
 const access=(login.headers['set-cookie'] as unknown as string[]).find(cookie=>cookie.startsWith('riwaq_admin_token='))!.split(';')[0];
 assert.equal(login.body.token,undefined);
 const authenticated=(r:request.Test)=>r.set('Cookie',access);
 const denied=await authenticated(request(app).delete(`/api/v1/admin/security/passkeys/${key.id}`));assert.equal(denied.status,428);
 const c=await authenticated(request(app).post('/api/v1/admin/security/step-up/options')).send({method:'DELETE',path:`/api/v1/admin/security/passkeys/${key.id}`});assert.equal(c.status,200);
 const approval=await authenticated(request(app).post('/api/v1/admin/security/step-up/verify')).send({challengeId:c.body.challengeId,response:key.authenticate(c.body.options.challenge,2)});assert.equal(approval.status,200,JSON.stringify(approval.body));
 const wrongPath=await authenticated(request(app).post('/api/v1/admin/security/recovery-codes')).set('x-admin-approval',approval.body.approvalToken).send();assert.equal(wrongPath.status,428);
 const last=await authenticated(request(app).delete(`/api/v1/admin/security/passkeys/${key.id}`)).set('x-admin-approval',approval.body.approvalToken);assert.equal(last.status,409);
 const reused=await authenticated(request(app).delete(`/api/v1/admin/security/passkeys/${key.id}`)).set('x-admin-approval',approval.body.approvalToken);assert.equal(reused.status,428);
});
test('expired challenges and replayed counter fail; approvals expire and are single use',async()=>{
 const m=await load();const user=await createSuperAdmin('expires@test.com','StrongPassword123!');const key=authenticator();const reg=await m.beginRegistration(user.id,'initial');const v=await m.verifyRegistration(reg.challengeId,key.register(reg.options.challenge),user.id);await prisma.$transaction(tx=>m.installRegistration(tx,v));
 let c=await m.beginAuthentication(user.id,'login');await prisma.adminWebAuthnChallenge.update({where:{id:c.challengeId},data:{expiresAt:new Date(0)}});await assert.rejects(m.completeAuthentication(c.challengeId,key.authenticate(c.options.challenge),'login'));
 c=await m.beginAuthentication(user.id,'login');await m.completeAuthentication(c.challengeId,key.authenticate(c.options.challenge,2),'login');c=await m.beginAuthentication(user.id,'login');await assert.rejects(m.completeAuthentication(c.challengeId,key.authenticate(c.options.challenge,2),'login'));
 c=await m.beginAuthentication(user.id,'step-up',{method:'PATCH',path:'/api/v1/admin/team/test'});const result=await m.completeAuthentication(c.challengeId,key.authenticate(c.options.challenge,3),'step-up',user.id);
 await assert.rejects(m.consumeApproval(user.id,result.approvalToken,'DELETE','/api/v1/admin/team/test'));await m.consumeApproval(user.id,result.approvalToken,'PATCH','/api/v1/admin/team/test');await assert.rejects(m.consumeApproval(user.id,result.approvalToken,'PATCH','/api/v1/admin/team/test'));
});
test('public verification rejects malformed and foreign registration capabilities with 400 or 401',async()=>{
 const malformed=await request(app).post('/api/v1/admin/passkeys/login/verify').send({});assert.equal(malformed.status,400);
 const user=await createSuperAdmin('badcap@test.com','StrongPassword123!');const m=await load();const initial=await m.beginRegistration(user.id,'initial');const key=authenticator();const foreign=await request(app).post('/api/v1/admin/passkeys/recovery/verify').send({challengeId:initial.challengeId,response:key.register(initial.options.challenge)});assert.equal(foreign.status,401);
});
test('removing one of two keys immediately invalidates existing sessions',async()=>{
 const m=await load();const user=await createSuperAdmin('remove@test.com','StrongPassword123!');const key=authenticator();let c=await m.beginRegistration(user.id,'initial');let v=await m.verifyRegistration(c.challengeId,key.register(c.options.challenge),user.id);await prisma.$transaction(tx=>m.installRegistration(tx,v));
 const key2=authenticator();c=await m.beginRegistration(user.id,'add');v=await m.verifyRegistration(c.challengeId,key2.register(c.options.challenge),user.id);await prisma.$transaction(tx=>m.installRegistration(tx,v));
 const live=await prisma.user.findUniqueOrThrow({where:{id:user.id}});const session=await createSession(live,{adminFactorVerified:true});
 const path=`/api/v1/admin/security/passkeys/${key2.id}`;const auth=await m.beginAuthentication(user.id,'step-up',{method:'DELETE',path});const confirmation=await m.completeAuthentication(auth.challengeId,key.authenticate(auth.options.challenge),'step-up',user.id);
 const removed=await request(app).delete(path).set('Authorization',`Bearer ${session.accessToken}`).set('x-admin-approval',confirmation.approvalToken!);assert.equal(removed.status,200);assert.equal(removed.body.requiresLogin,true);
 const rejected=await request(app).get('/api/v1/admin/security').set('Authorization',`Bearer ${session.accessToken}`);assert.equal(rejected.status,401);
 assert.equal(await prisma.refreshToken.count({where:{userId:user.id,revokedAt:null}}),0);
});
test('personal password rotation requires current password plus confirmation and revokes sessions',async()=>{
 const m=await load();const user=await createSuperAdmin('password@test.com','StrongPassword123!');const key=authenticator();const reg=await m.beginRegistration(user.id,'initial');const v=await m.verifyRegistration(reg.challengeId,key.register(reg.options.challenge),user.id);await prisma.$transaction(tx=>m.installRegistration(tx,v));
 const live=await prisma.user.findUniqueOrThrow({where:{id:user.id}});const session=await createSession(live,{adminFactorVerified:true});const path='/api/v1/admin/security/password';
 const bearer=(r:request.Test)=>r.set('Authorization',`Bearer ${session.accessToken}`);
 const denied=await bearer(request(app).post(path)).send({currentPassword:'StrongPassword123!',newPassword:'ChangedPassword456!'});assert.equal(denied.status,428);
 const opts=await m.beginAuthentication(user.id,'step-up',{method:'POST',path});const result=await m.completeAuthentication(opts.challengeId,key.authenticate(opts.options.challenge),'step-up',user.id);
 const changed=await bearer(request(app).post(path)).set('x-admin-approval',result.approvalToken!).send({currentPassword:'StrongPassword123!',newPassword:'ChangedPassword456!'});assert.equal(changed.status,200,JSON.stringify(changed.body));assert.equal(changed.body.requiresLogin,true);
 assert.equal((await bearer(request(app).get('/api/v1/admin/security'))).status,401);assert.equal(await prisma.refreshToken.count({where:{userId:user.id,revokedAt:null}}),0);
 const bcrypt=await import('bcrypt');assert.equal(await bcrypt.compare('ChangedPassword456!',(await prisma.user.findUniqueOrThrow({where:{id:user.id}})).passwordHash!),true);
});
test('rotating recovery codes cancels already exchanged recovery capabilities and sessions',async()=>{
 const m=await load();const user=await createSuperAdmin('rotate@test.com','StrongPassword123!');const key=authenticator();const reg=await m.beginRegistration(user.id,'initial');const v=await m.verifyRegistration(reg.challengeId,key.register(reg.options.challenge),user.id);
 const codes=await prisma.$transaction(tx=>m.installRegistration(tx,v));const live=await prisma.user.findUniqueOrThrow({where:{id:user.id}});const session=await createSession(live,{adminFactorVerified:true});
 const held=await m.beginRecovery(user.email,'StrongPassword123!',codes[0]);const path='/api/v1/admin/security/recovery-codes';
 const opts=await m.beginAuthentication(user.id,'step-up',{method:'POST',path});const verified=await m.completeAuthentication(opts.challengeId,key.authenticate(opts.options.challenge),'step-up',user.id);
 const rotated=await request(app).post(path).set('Authorization',`Bearer ${session.accessToken}`).set('x-admin-approval',verified.approvalToken!);assert.equal(rotated.status,200);assert.equal(rotated.body.recoveryCodes.length,10);
 const replacement=authenticator();await assert.rejects(m.verifyRegistration(held.challengeId,replacement.register(held.options.challenge)));
 assert.equal(rotated.body.requiresLogin,true);assert.equal((await request(app).get('/api/v1/admin/security').set('Authorization',`Bearer ${session.accessToken}`)).status,401);
});
