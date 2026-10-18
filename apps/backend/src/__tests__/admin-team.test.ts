import './env';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../app';
import { prisma, resetDatabase } from './setup';
import { signAccessToken } from '../utils/authTokens';
beforeEach(async () => { await resetDatabase(); await prisma.tenant.create({ data: { name: 'Boundary tenant', subdomain: 'admin-boundary' } }); });
async function admin(role: string | null = null) {
    const user = await prisma.user.create({ data: { email: `${role ?? 'legacy'}@example.test`, firstName: 'Admin', lastName: 'Test', role: 'SUPER_ADMIN', platformAdminRole: role } as any });
    const token = signAccessToken({ id: user.id, role: user.role, tenantId: null, sessionVersion: user.sessionVersion, adminFactorVersion: 1 });
    return { user, token };
}
const call = (token: string, method: string, path: string, body = {}) => (request(app) as any)[method](`/api/v1${path}`).set('x-tenant-subdomain', 'admin-boundary').set('Authorization', `Bearer ${token}`).set('x-test-client-id', Math.random().toString()).send(body);
test('academy administrator reads academies but cannot read finance or generic tenant endpoints', async () => {
    const { token } = await admin('ACADEMY');
    assert.equal((await call(token, 'get', '/admin/tenants')).status, 200);
    assert.equal((await call(token, 'get', '/admin/payments')).status, 403);
    assert.equal((await call(token, 'get', '/courses')).status, 403);
    assert.equal((await call(token, 'get', '/support/tickets')).status, 403);
});
test('finance administrator cannot alter academies or team', async () => {
    const { token } = await admin('FINANCE');
    assert.equal((await call(token, 'get', '/admin/payments')).status, 200);
    assert.equal((await call(token, 'get', '/admin/tenants')).status, 403);
    assert.equal((await call(token, 'get', '/admin/team')).status, 403);
});
test('support administrator sees tickets only and can read authoritative identity', async () => {
    const { token } = await admin('SUPPORT');
    assert.equal((await call(token, 'get', '/support/tickets')).status, 200);
    assert.equal((await call(token, 'get', '/admin/metrics')).status, 403);
    const me = await call(token, 'get', '/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.user.platformAdminRole, 'SUPPORT');
});
test('invitation creates suspended independent account, hashes token and rejects duplicate emails', async () => {
    const { token } = await admin();
    const body = { email: 'member@example.test', firstName: 'Member', lastName: 'One', platformAdminRole: 'SUPPORT' };
    const invite = await call(token, 'post', '/admin/team/invitations', body);
    assert.equal(invite.status, 201);
    const row = await prisma.user.findFirstOrThrow({ where: { email: body.email } });
    assert.equal(row.isSuspended, true);
    assert.equal(row.tenantId, null);
    assert.equal((await call(token, 'post', '/admin/team/invitations', body)).status, 409);
    assert.equal((await call(token, 'post', '/admin/invitations/preview', {token:'invalid'})).status, 404);
});
test('last owner cannot be suspended demoted or removed', async () => {
    const { user, token } = await admin();
    for (const body of [{ isSuspended: true }, { platformAdminRole: 'SUPPORT' }])
        assert.equal((await call(token, 'patch', `/admin/team/${user.id}`, body)).status, 409);
    assert.equal((await call(token, 'delete', `/admin/team/${user.id}`)).status, 409);
});
test('membership mutation immediately invalidates old token', async () => {
    const owner = await admin();
    const member = await admin('ACADEMY');
    const result = await call(owner.token, 'patch', `/admin/team/${member.user.id}`, { platformAdminRole: 'FINANCE' });
    assert.equal(result.status, 200);
    assert.equal((await call(member.token, 'get', '/admin/tenants')).status, 401);
});
test('academy mutation allowlist rejects deletion impersonation settings and alternate finance routes', async () => {
    const { token } = await admin('ACADEMY');
    for (const [method, path] of [['delete', '/admin/tenants/missing'], ['post', '/admin/tenants/missing/impersonate'], ['put', '/admin/settings'], ['get', '/payments'], ['get', '/students']])
        assert.equal((await call(token, method, path)).status, 403, path);
});
test('platform role is read live and unknown platform roles fail closed', async () => {
    const { user, token } = await admin('ACADEMY');
    await prisma.user.update({ where: { id: user.id }, data: { platformAdminRole: 'SUPPORT' } });
    assert.equal((await call(token, 'get', '/admin/tenants')).status, 403);
    await prisma.user.update({ where: { id: user.id }, data: { platformAdminRole: 'UNKNOWN' } });
    assert.equal((await call(token, 'get', '/admin/profile')).status, 403);
});
test('concurrent duplicate invitations produce one identity and only a hashed token is stored', async () => {
    const { token } = await admin();
    const body = { email: 'Unique@EXAMPLE.test', firstName: 'Member', lastName: 'One', platformAdminRole: 'FINANCE' };
    const responses = await Promise.all([call(token, 'post', '/admin/team/invitations', body), call(token, 'post', '/admin/team/invitations', body)]);
    assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
    const created = responses.find(r => r.status === 201)!;
    const secret = created.body.invitationUrl.split('#token=').pop();
    const rows = await prisma.adminInvitation.findMany();
    assert.equal(rows.length, 1);
    assert.notEqual(rows[0].tokenHash, secret);
    assert.equal(rows[0].tokenHash.length, 64);
    const preview = await call(token, 'post', '/admin/invitations/preview', {token:secret});
    assert.equal(preview.status, 200);
    assert.equal(preview.body.email, 'unique@example.test');
});
test('expired or consumed invitations cannot be used and a pending member cannot be manually activated', async () => {
    const { token } = await admin();
    const created = await call(token, 'post', '/admin/team/invitations', { email: 'pending@example.test', firstName: 'Member', lastName: 'One', platformAdminRole: 'SUPPORT' });
    const secret = created.body.invitationUrl.split('#token=').pop();
    const row = await prisma.adminInvitation.findFirstOrThrow();
    assert.equal((await call(token, 'patch', `/admin/team/${row.userId}`, { isSuspended: false })).status, 409);
    await prisma.adminInvitation.update({ where: { id: row.id }, data: { expiresAt: new Date(Date.now() - 1) } });
    assert.equal((await call(token, 'post', '/admin/invitations/preview', {token:secret})).status, 404);
    assert.equal((await call(token, 'post', '/admin/invitations/options', {token:secret})).status, 404);
    await prisma.adminInvitation.update({ where: { id: row.id }, data: { expiresAt: new Date(Date.now() + 60000), consumedAt: new Date() } });
    assert.equal((await call(token, 'post', '/admin/invitations/preview', {token:secret})).status, 404);
});
test('tenant email cannot be repurposed as platform member', async () => {
    const { token } = await admin();
    const tenant = await prisma.tenant.create({ data: { name: 'Tenant', subdomain: 'reuse' } });
    const user = await prisma.user.create({ data: { email: 'tenant@example.test', firstName: 'Tenant', lastName: 'Admin', role: 'TENANT_ADMIN', tenantId: tenant.id } });
    assert.equal((await call(token, 'post', '/admin/team/invitations', { email: user.email, firstName: 'Platform', lastName: 'Admin', platformAdminRole: 'OWNER' })).status, 409);
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).role, 'TENANT_ADMIN');
});
test('concurrent owner demotions retain at least one active owner', async () => {
    const owner = await admin();
    const second = await admin('OWNER');
    const responses = await Promise.all([call(owner.token, 'patch', `/admin/team/${second.user.id}`, { platformAdminRole: 'SUPPORT' }), call(owner.token, 'patch', `/admin/team/${owner.user.id}`, { platformAdminRole: 'FINANCE' })]);
    assert.equal(responses.filter(r => r.status === 200).length, 1);
    assert.equal(await prisma.user.count({ where: { role: 'SUPER_ADMIN', isSuspended: false, deletedAt: null, OR: [{ platformAdminRole: null }, { platformAdminRole: 'OWNER' }] } }), 1);
});
import { authenticator } from './webauthnAuthenticator';
process.env.ADMIN_WEBAUTHN_ORIGIN = 'https://admin.example.test';
process.env.ADMIN_WEBAUTHN_RP_ID = 'admin.example.test';
test('invitation acceptance verifies a passkey atomically activates only its bound member and rejects replay', async () => {
    const owner = await admin();
    const invited = await call(owner.token, 'post', '/admin/team/invitations', { email: 'verified@example.test', firstName: 'Verified', lastName: 'Member', platformAdminRole: 'SUPPORT' });
    const secret = invited.body.invitationUrl.split('#token=')[1];
    const opts = await call(owner.token, 'post', '/admin/invitations/options', {token:secret});
    assert.equal(opts.status, 200, JSON.stringify(opts.body));
    const key = authenticator();
    const payload = { password: 'PersonalPassword123!', challengeId: opts.body.challengeId, response: key.register(opts.body.options.challenge) };
    const result = await call(owner.token, 'post', '/admin/invitations/accept', {...payload,token:secret});
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.equal(result.body.recoveryCodes.length, 10);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: invited.body.member.id } });
    assert.equal(user.isSuspended, false);
    assert.equal(user.adminPasskeysEnabled, true);
    assert.equal(user.platformAdminRole, 'SUPPORT');
    assert.ok(user.passwordHash);
    assert.equal(user.sessionVersion, 1);
    assert.equal((await call(owner.token, 'post', '/admin/invitations/accept', {...payload,token:secret})).status, 404);
    assert.equal(result.body.token, undefined);
    assert.equal(result.headers['set-cookie']?.some((c: string) => c.includes('adminAccessToken=')) ?? false, false);
});
test('wrong origin and cross-member registration cannot activate an invited member', async () => {
    const owner = await admin();
    const create = async (email: string) => (await call(owner.token, 'post', '/admin/team/invitations', { email, firstName: 'Member', lastName: 'Test', platformAdminRole: 'ACADEMY' })).body;
    const first = await create('first@example.test');
    const second = await create('second@example.test');
    const firstSecret = first.invitationUrl.split('#token=')[1];
    const secondSecret = second.invitationUrl.split('#token=')[1];
    const opts = await call(owner.token, 'post', '/admin/invitations/options', {token:firstSecret});
    const key = authenticator();
    const cross = await call(owner.token, 'post', '/admin/invitations/accept', { token:secondSecret, password: 'PersonalPassword123!', challengeId: opts.body.challengeId, response: key.register(opts.body.options.challenge) });
    assert.equal(cross.status, 401);
    const forged = await call(owner.token, 'post', '/admin/invitations/accept', { token:firstSecret, password: 'PersonalPassword123!', challengeId: opts.body.challengeId, response: key.register(opts.body.options.challenge, 'https://evil.test') });
    assert.equal(forged.status, 401);
    for (const id of [first.member.id, second.member.id]) {
        const user = await prisma.user.findUniqueOrThrow({ where: { id } });
        assert.equal(user.isSuspended, true);
        assert.equal(user.adminPasskeysEnabled, false);
    }
    assert.equal(await prisma.adminPasskey.count(), 0);
});
test('optional authentication cannot expose unpublished course or private streaming data to restricted admins', async () => {
    const { token } = await admin('SUPPORT');
    assert.equal((await call(token, 'get', '/public/tenants/admin-boundary/courses/missing')).status, 403);
    assert.equal((await call(token, 'get', '/lessons/missing/stream-url')).status, 403);
});
test('enrolled owner needs a fresh exact operation approval and cannot reuse it for a second invitation', async () => {
    const owner = await admin();
    const key = authenticator();
    const m = await import('../utils/adminPasskeys');
    const options = await m.beginRegistration(owner.user.id, 'initial');
    const verified = await m.verifyRegistration(options.challengeId, key.register(options.options.challenge), owner.user.id);
    await prisma.$transaction(tx => m.installRegistration(tx, verified));
    const user = await prisma.user.findUniqueOrThrow({ where: { id: owner.user.id } });
    const token = signAccessToken({ id: user.id, role: user.role, tenantId: null, sessionVersion: user.sessionVersion, adminFactorVersion: 1 });
    for (const [method,path] of [['put','/admin/profile'],['put','/admin/password'],['put','/admin/pin'],['post','/admin/tenants']]) assert.equal((await call(token,method,path)).status,428,path);
    const body = { email: 'approved@example.test', firstName: 'Approved', lastName: 'Member', platformAdminRole: 'SUPPORT' };
    assert.equal((await call(token, 'post', '/admin/team/invitations', body)).status, 428);
    const c = await call(token, 'post', '/admin/security/step-up/options', { method: 'POST', path: '/api/v1/admin/team/invitations' });
    assert.equal(c.status, 200, JSON.stringify(c.body));
    const approval = await call(token, 'post', '/admin/security/step-up/verify', { challengeId: c.body.challengeId, response: key.authenticate(c.body.options.challenge) });
    assert.equal(approval.status, 200, JSON.stringify(approval.body));
    const approved = await call(token, 'post', '/admin/team/invitations', body).set('x-admin-approval', approval.body.approvalToken);
    assert.equal(approved.status, 201, JSON.stringify(approved.body));
    const replay = await call(token, 'post', '/admin/team/invitations', { ...body, email: 'replay@example.test' }).set('x-admin-approval', approval.body.approvalToken);
    assert.equal(replay.status, 428);
    assert.equal(await prisma.user.count({ where: { email: 'replay@example.test' } }), 0);
});

test('mixed-case and trailing-slash admin mutations cannot bypass passkey confirmation', async () => {
 const owner=await admin(); const key=authenticator(); const m=await import('../utils/adminPasskeys');
 const options=await m.beginRegistration(owner.user.id,'initial'); const verified=await m.verifyRegistration(options.challengeId,key.register(options.options.challenge),owner.user.id);
 await prisma.$transaction(tx=>m.installRegistration(tx,verified));const user=await prisma.user.findUniqueOrThrow({where:{id:owner.user.id}});
 const token=signAccessToken({id:user.id,role:user.role,tenantId:null,sessionVersion:user.sessionVersion,adminFactorVersion:1});
 for (const [method,path] of [['put','/admin/SETTINGS'],['put','/admin/settings/'],['patch',`/admin/TEAM/${user.id}`],['post','/admin/tenants/missing/plan/']]) assert.equal((await call(token,method,path,{platformAdminRole:'SUPPORT'})).status,428,path);
});

test('enrolled owner cannot bypass platform confirmation via generic tenant payment or course routes', async () => {
 const { user }=await admin();await prisma.user.update({where:{id:user.id},data:{adminPasskeysEnabled:true}});
 const token=signAccessToken({id:user.id,role:user.role,tenantId:null,sessionVersion:0,adminFactorVersion:1});
 for(const [method,path] of [['post','/payments/missing/approve'],['post','/payments/refunds/missing/approve'],['put','/payments/settings'],['post','/courses'],['put','/tenant/settings']]) assert.equal((await call(token,method,path)).status,403,path);
});
test('support can attach ticket files but cannot request lesson attachments or video uploads',async()=>{
 const {token}=await admin('SUPPORT');
 const attachment=await call(token,'post','/uploads/presigned-attachment-url',{fileName:'ticket.pdf',fileType:'application/pdf',fileSize:32});
 assert.equal(attachment.status,200,JSON.stringify(attachment.body));assert.match(attachment.body.key,/support\//);
 const lesson=await call(token,'post','/uploads/presigned-attachment-url',{fileName:'lesson.pdf',fileType:'application/pdf',fileSize:32,lessonId:'private'});assert.equal(lesson.status,403);
 assert.equal((await call(token,'post','/uploads/presigned-video-url',{})).status,403);
});

test('legacy owner cannot lose initial enrollment by assigning explicit OWNER before enrolling',async()=>{
 const owner=await admin();const bcrypt=await import('bcrypt');await prisma.user.update({where:{id:owner.user.id},data:{passwordHash:await bcrypt.hash('OwnerPassword123!',4)}});
 const result=await call(owner.token,'patch',`/admin/team/${owner.user.id}`,{platformAdminRole:'OWNER'});assert.equal(result.status,409);
 const live=await prisma.user.findUniqueOrThrow({where:{id:owner.user.id}});assert.equal(live.platformAdminRole,null);assert.equal(live.sessionVersion,owner.user.sessionVersion);
 assert.equal((await call(owner.token,'post','/admin/security/registration/options',{password:'OwnerPassword123!'})).status,200);
});
test('another legacy owner must enroll before being assigned a restricted platform role',async()=>{
 const owner=await admin();const target=await prisma.user.create({data:{email:'other-legacy@example.test',firstName:'Other',lastName:'Owner',role:'SUPER_ADMIN'}});
 assert.equal((await call(owner.token,'patch',`/admin/team/${target.id}`,{platformAdminRole:'SUPPORT'})).status,409);
 assert.equal((await prisma.user.findUniqueOrThrow({where:{id:target.id}})).platformAdminRole,null);
});
