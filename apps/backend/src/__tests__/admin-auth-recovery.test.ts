import './env';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { app } from '../app';
import { prisma, resetDatabase, createSuperAdmin } from './setup';
import { createSession } from '../utils/authTokens';
import { beginRegistration, verifyRegistration, installRegistration, beginRecovery, beginAuthentication, completeAuthentication } from '../utils/adminPasskeys';
import { authenticator } from './webauthnAuthenticator';

process.env.ADMIN_WEBAUTHN_ORIGIN = 'https://admin.example.test';
process.env.ADMIN_WEBAUTHN_RP_ID = 'admin.example.test';
beforeEach(resetDatabase);

async function enrolledOwner() {
  const user = await createSuperAdmin('owner-recovery@test.com', 'StrongPassword123!');
  const key = authenticator();
  const options = await beginRegistration(user.id, 'initial');
  const verified = await verifyRegistration(options.challengeId, key.register(options.options.challenge), user.id);
  const codes = await prisma.$transaction(tx => installRegistration(tx, verified));
  const live = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  return { user: live, key, codes, session: await createSession(live, { adminFactorVerified: true }) };
}

test('enabled owner cannot change recovery password through legacy administrator password endpoint', async () => {
  const { user, session, key } = await enrolledOwner();
  const options = await beginAuthentication(user.id, 'step-up', { method: 'PUT', path: '/api/v1/admin/password' });
  const confirmation = await completeAuthentication(options.challengeId, key.authenticate(options.options.challenge), 'step-up', user.id);
  const response = await request(app).put('/api/v1/admin/password')
    .set('Authorization', `Bearer ${session.accessToken}`)
    .set('x-admin-approval', confirmation.approvalToken!)
    .send({ currentPassword: 'StrongPassword123!', newPassword: 'ChangedPassword456!' });
  assert.equal(response.status, 400, JSON.stringify(response.body));
  assert.equal(response.body.code, 'ADMIN_SECURE_PASSWORD_REQUIRED');
  const unchanged = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.equal(await bcrypt.compare('StrongPassword123!', unchanged.passwordHash!), true);
});

test('enabled owner cannot change recovery password through generic self-service password endpoint', async () => {
  const { user, session } = await enrolledOwner();
  const response = await request(app).post('/api/v1/auth/me/password')
    .set('Authorization', `Bearer ${session.accessToken}`)
    .send({ currentPassword: 'StrongPassword123!', newPassword: 'ChangedPassword456!' });
  assert.equal(response.status, 400, JSON.stringify(response.body));
  assert.equal(response.body.code, 'ADMIN_SECURE_PASSWORD_REQUIRED');
  assert.equal(await bcrypt.compare('StrongPassword123!', (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).passwordHash!), true);
});

test('email password reset invalidates enabled admin sessions and outstanding recovery capability without issuing a session', async () => {
  const { user, key, codes, session } = await enrolledOwner();
  const recovery = await beginRecovery(user.email, 'StrongPassword123!', codes[0]);
  const options = await beginAuthentication(user.id, 'step-up', { method: 'PUT', path: '/api/v1/admin/settings' });
  await completeAuthentication(options.challengeId, key.authenticate(options.options.challenge), 'step-up', user.id);
  await prisma.user.update({ where: { id: user.id }, data: { loginOtpCodeHash: 'old-otp', loginOtpExpiresAt: new Date(Date.now() + 600000), loginOtpBackupCodes: ['old-backup'] } });
  const jti = crypto.randomUUID();
  await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: crypto.createHash('sha256').update(`password-reset:${jti}`).digest('hex'), expiresAt: new Date(Date.now() + 600000) } });
  const token = jwt.sign({ userId: user.id, purpose: 'password-reset', jti }, process.env.JWT_SECRET!, { algorithm: 'HS256', expiresIn: '10m' });
  const reset = await request(app).post('/api/v1/auth/reset-password').send({ token, password: 'ChangedPassword456!' });
  assert.equal(reset.status, 200, JSON.stringify(reset.body));
  assert.equal(reset.body.token, undefined);
  assert.equal(reset.headers['set-cookie'], undefined);
  const live = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.equal(live.sessionVersion, user.sessionVersion + 1);
  assert.equal(live.adminPasskeysEnabled, true);
  assert.equal(live.loginOtpCodeHash, null);
  assert.equal(live.loginOtpExpiresAt, null);
  assert.deepEqual(live.loginOtpBackupCodes, []);
  assert.equal((await request(app).get('/api/v1/admin/security').set('Authorization', `Bearer ${session.accessToken}`)).status, 401);
  assert.equal(await prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } }), 0);
  assert.equal(await prisma.adminStepUpApproval.count({ where: { userId: user.id } }), 0);
  const replacement = authenticator();
  await assert.rejects(verifyRegistration(recovery.challengeId, replacement.register(recovery.options.challenge)));
  assert.equal((await request(app).post('/api/v1/auth/reset-password').send({ token, password: 'AnotherPassword789!' })).status, 400);
});

test('legacy owner password reset invalidates initial passkey enrollment and existing assured session', async () => {
  const user = await createSuperAdmin('legacy-recovery@test.com', 'StrongPassword123!');
  const session = await createSession(user, { adminFactorVerified: true });
  const enrollment = await beginRegistration(user.id, 'initial');
  const jti = crypto.randomUUID();
  await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: crypto.createHash('sha256').update(`password-reset:${jti}`).digest('hex'), expiresAt: new Date(Date.now() + 600000) } });
  const token = jwt.sign({ userId: user.id, purpose: 'password-reset', jti }, process.env.JWT_SECRET!, { algorithm: 'HS256', expiresIn: '10m' });
  const reset = await request(app).post('/api/v1/auth/reset-password').send({ token, password: 'ChangedPassword456!' });
  assert.equal(reset.status, 200, JSON.stringify(reset.body));
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).sessionVersion, user.sessionVersion + 1);
  assert.equal((await request(app).get('/api/v1/admin/security').set('Authorization', `Bearer ${session.accessToken}`)).status, 401);
  const key = authenticator();
  await assert.rejects(verifyRegistration(enrollment.challengeId, key.register(enrollment.options.challenge), user.id));
});

test('legacy owner password changes invalidate initial enrollment through both account endpoints', async () => {
  for (const path of ['/api/v1/admin/password', '/api/v1/auth/me/password']) {
    const user = await createSuperAdmin(`${path.includes('/admin/') ? 'admin' : 'generic'}-legacy@test.com`, 'StrongPassword123!');
    const session = await createSession(user, { adminFactorVerified: true });
    const enrollment = await beginRegistration(user.id, 'initial');
    const call = path.includes('/admin/') ? request(app).put(path) : request(app).post(path);
    const changed = await call.set('Authorization', `Bearer ${session.accessToken}`).send({ currentPassword: 'StrongPassword123!', newPassword: 'ChangedPassword456!' });
    assert.equal(changed.status, 200, JSON.stringify(changed.body));
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).sessionVersion, user.sessionVersion + 1);
    const key = authenticator();
    await assert.rejects(verifyRegistration(enrollment.challengeId, key.register(enrollment.options.challenge), user.id));
  }
});
