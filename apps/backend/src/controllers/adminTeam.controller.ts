import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { prisma, Prisma } from '@riwaq/database';
import { PLATFORM_ADMIN_ROLES, effectiveAdminRole } from '../utils/adminPolicy';
import { beginRegistration, verifyRegistration, installRegistration } from '../utils/adminPasskeys';
import { BCRYPT_ROUNDS, verifyRequestAccessToken } from '../utils/authTokens';
const fail = (statusCode: number, message: string): never => { throw Object.assign(new Error(message), { statusCode }); };
const hash = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
const memberSelect = { id: true, email: true, firstName: true, lastName: true, platformAdminRole: true, isSuspended: true, adminPasskeysEnabled: true, createdAt: true, deletedAt: true } as const;
const handler = (fn: (req: Request, res: Response) => Promise<void>) => (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
async function teamLock(tx: Prisma.TransactionClient, req: Request) {
    await tx.$executeRaw `SELECT pg_advisory_xact_lock(72941851)`;
    await tx.$queryRaw `SELECT id FROM "User" WHERE id = ${req.user!.id} FOR UPDATE`;
    const actor = await tx.user.findUnique({ where: { id: req.user!.id } });
    if (!actor || actor.isSuspended || actor.deletedAt || effectiveAdminRole(actor) !== 'OWNER' || actor.sessionVersion !== verifyRequestAccessToken(req)?.sessionVersion)
        fail(403, 'Owner permission required');
}
async function record(tx: Prisma.TransactionClient, req: Request, action: string, entityId: string, metadata?: Prisma.InputJsonValue) {
    await tx.auditLog.create({ data: { action, actorId: req.user!.id, actorRole: 'SUPER_ADMIN', entityId, metadata, ip: req.ip, userAgent: req.headers['user-agent'] } });
}
async function invalidate(tx: Prisma.TransactionClient, userId: string) {
    await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.adminInvitation.updateMany({ where: { userId, consumedAt: null }, data: { consumedAt: new Date() } });
}
export const listAdminTeam = handler(async (_req, res) => { res.json({ members: await prisma.user.findMany({ where: { role: 'SUPER_ADMIN', tenantId: null, deletedAt: null }, select: memberSelect, orderBy: { createdAt: 'asc' } }) }); });
export const inviteAdminMember = handler(async (req, res) => {
    const { email, firstName, lastName, platformAdminRole } = req.body;
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || typeof firstName !== 'string' || !firstName.trim() || typeof lastName !== 'string' || !lastName.trim() || !PLATFORM_ADMIN_ROLES.includes(platformAdminRole))
        fail(400, 'Valid email, name and platform role required');
    if (email.length > 254 || firstName.length > 100 || lastName.length > 100)
        fail(400, 'Invitation fields too long');
    const normalized = email.trim().toLowerCase();
    const token = crypto.randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 24 * 3600000);
    const member = await prisma.$transaction(async (tx) => {
        await teamLock(tx, req);
        // Reject tenant identity reuse as well as duplicate platform identities.
        if (await tx.user.findFirst({ where: { email: { equals: normalized, mode: 'insensitive' } } }))
            fail(409, 'Email already belongs to an account');
        const user = await tx.user.create({ data: { email: normalized, firstName: firstName.trim(), lastName: lastName.trim(), role: 'SUPER_ADMIN', platformAdminRole, isSuspended: true, tenantId: null }, select: memberSelect });
        await tx.adminInvitation.create({ data: { userId: user.id, tokenHash: hash(token), role: platformAdminRole, sessionVersion: 0, expiresAt, createdById: req.user!.id } });
        await record(tx, req, 'ADMIN_TEAM_INVITE', user.id, { platformAdminRole });
        return user;
    });
    const origin = new URL(process.env.ADMIN_WEBAUTHN_ORIGIN || process.env.FRONTEND_URL || 'http://localhost:3000').origin;
    res.status(201).json({ member, invitationUrl: `${origin}/admin-invite#token=${token}`, expiresAt });
});
const mutateMember = (remove = false, revokeOnly = false) => handler(async (req, res) => {
    const targetId = String(req.params.id);
    const { platformAdminRole, isSuspended } = req.body;
    if (!remove && !revokeOnly && ((platformAdminRole === undefined && isSuspended === undefined) || (platformAdminRole !== undefined && !PLATFORM_ADMIN_ROLES.includes(platformAdminRole)) || (isSuspended !== undefined && typeof isSuspended !== 'boolean')))
        fail(400, 'Valid membership change required');
    const member = await prisma.$transaction(async (tx) => {
        await teamLock(tx, req);
        await tx.$queryRaw `SELECT id FROM "User" WHERE id = ${targetId} FOR UPDATE`;
        const user = await tx.user.findUnique({ where: { id: targetId } });
        if (!user || user.role !== 'SUPER_ADMIN' || user.tenantId !== null || user.deletedAt)
            fail(404, 'Platform member not found');
        if (!remove && !revokeOnly && platformAdminRole !== undefined && user!.platformAdminRole === null && !user!.adminPasskeysEnabled)
        fail(409, 'Enroll a passkey before changing a legacy owner role');
    if (!revokeOnly && !user!.isSuspended && effectiveAdminRole(user!) === 'OWNER' && (remove || isSuspended === true || (platformAdminRole !== undefined && platformAdminRole !== 'OWNER'))) {
            const owners = await tx.user.count({ where: { role: 'SUPER_ADMIN', tenantId: null, isSuspended: false, deletedAt: null, OR: [{ platformAdminRole: null }, { platformAdminRole: 'OWNER' }] } });
            if (owners <= 1)
                fail(409, 'Cannot remove the last active owner');
        }
        if (isSuspended === false && !user!.adminPasskeysEnabled && user!.platformAdminRole !== null)
            fail(409, 'Member must accept a passkey invitation before activation');
        const updated = await tx.user.update({ where: { id: targetId }, data: { ...(!remove && !revokeOnly && platformAdminRole !== undefined ? { platformAdminRole } : {}), ...(!remove && !revokeOnly && isSuspended !== undefined ? { isSuspended } : {}), ...(remove ? { deletedAt: new Date(), isSuspended: true } : {}), sessionVersion: { increment: 1 } }, select: memberSelect });
        await invalidate(tx, targetId);
        await record(tx, req, revokeOnly ? 'ADMIN_TEAM_REVOKE_SESSIONS' : remove ? 'ADMIN_TEAM_REMOVE' : 'ADMIN_TEAM_UPDATE', targetId, { platformAdminRole: updated.platformAdminRole, isSuspended: updated.isSuspended });
        return updated;
    });
    res.json({ member });
});
export const updateAdminMember = mutateMember();
export const removeAdminMember = mutateMember(true);
export const revokeAdminMemberSessions = mutateMember(false, true);
export const listAdminAudit = handler(async (req, res) => {
    const take = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    res.json({ entries: await prisma.auditLog.findMany({ where: { tenantId: null }, orderBy: { createdAt: 'desc' }, take, select: { id: true, action: true, actorId: true, entityId: true, metadata: true, createdAt: true } }) });
});
async function invitation(token: string, tx: Prisma.TransactionClient = prisma) {
    const invite = await tx.adminInvitation.findUnique({ where: { tokenHash: hash(token) }, include: { user: true } });
    if (!invite || invite.consumedAt || invite.expiresAt.getTime() <= Date.now() || invite.user.deletedAt || invite.user.role !== 'SUPER_ADMIN' || invite.user.tenantId !== null || invite.user.platformAdminRole !== invite.role || invite.user.sessionVersion !== invite.sessionVersion || !invite.user.isSuspended || invite.user.adminPasskeysEnabled)
        fail(404, 'Invitation is invalid or expired');
    return invite!;
}
export const previewAdminInvitation = handler(async (req, res) => {
    const invite = await invitation(String(req.body?.token));
    res.json({ email: invite.user.email, firstName: invite.user.firstName, lastName: invite.user.lastName, platformAdminRole: invite.role, expiresAt: invite.expiresAt });
});
export const adminInvitationOptions = handler(async (req, res) => {
    const invite = await invitation(String(req.body?.token));
    res.json(await beginRegistration(invite.userId, 'invite'));
});
export const acceptAdminInvitation = handler(async (req, res) => {
    const { password, challengeId, response } = req.body;
    if (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72 || typeof challengeId !== 'string' || !response)
        fail(400, 'A password of 12–72 bytes and passkey registration are required');
    const invite = await invitation(String(req.body?.token));
    const verified = await verifyRegistration(challengeId, response, invite.userId);
    if (verified.purpose !== 'invite')
        fail(400, 'Invitation registration required');
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const recoveryCodes = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw `SELECT id FROM "User" WHERE id = ${invite.userId} FOR UPDATE`;
        const live = await invitation(String(req.body?.token), tx);
        if (live.sessionVersion !== verified.sessionVersion)
            fail(409, 'Invitation changed');
        const claimed = await tx.adminInvitation.updateMany({ where: { id: live.id, consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
        if (claimed.count !== 1)
            fail(409, 'Invitation already accepted');
        const codes = await installRegistration(tx, verified);
        await tx.user.update({ where: { id: live.userId }, data: { passwordHash, isSuspended: false, emailVerifiedAt: new Date() } });
        await tx.auditLog.create({ data: { action: 'ADMIN_TEAM_INVITATION_ACCEPT', actorId: live.userId, actorRole: 'SUPER_ADMIN', entityId: live.userId } });
        return codes;
    });
    res.json({ message: 'Account activated. Sign in with your passkey.', recoveryCodes });
});
