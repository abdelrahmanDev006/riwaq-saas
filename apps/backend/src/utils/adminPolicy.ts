import type { Request, Response, NextFunction } from 'express';
export const PLATFORM_ADMIN_ROLES = ['OWNER', 'ACADEMY', 'FINANCE', 'SUPPORT'] as const;
export type PlatformAdminRole = typeof PLATFORM_ADMIN_ROLES[number];
export const effectiveAdminRole = (user: {
    role: string;
    platformAdminRole?: string | null;
}): PlatformAdminRole | null => user.role === 'SUPER_ADMIN' ? user.platformAdminRole == null ? 'OWNER' : PLATFORM_ADMIN_ROLES.includes(user.platformAdminRole as PlatformAdminRole) ? user.platformAdminRole as PlatformAdminRole : null : null;
export function restrictedAdminRouteAllowed(user: {role:string; platformAdminRole?:string|null; adminPasskeysEnabled?:boolean}, method:string, originalUrl:string, body?: {lessonId?:unknown}): boolean {
    if (user.role !== 'SUPER_ADMIN') return true;
    const role=effectiveAdminRole(user);
    if (role === 'OWNER' && !user.adminPasskeysEnabled && user.platformAdminRole == null) return true;
    if (!role) return false;
    const path=originalUrl.split('?')[0];
    if (path.startsWith('/api/v1/admin/')) return true;
    if (/^\/api\/v1\/notifications(?:\/|$)/.test(path)) return true;
    if ((path === '/api/v1/auth/me' && (method === 'GET' || (role === 'OWNER' && method === 'PUT'))) || (path === '/api/v1/auth/logout' && method === 'POST')) return true;
    if (role === 'OWNER' && path === '/api/v1/auth/me/password' && method === 'POST') return true;
    if (method === 'POST' && ['/api/v1/uploads/avatar','/api/v1/uploads/presigned-avatar-url'].includes(path)) return true;
    if ((role === 'OWNER' || role === 'SUPPORT') && method === 'POST' && path === '/api/v1/uploads/presigned-attachment-url' && (body?.lessonId === undefined || body.lessonId === '')) return true;
    return (role === 'SUPPORT' || role === 'OWNER') && /^\/api\/v1\/support\/tickets(?:\/|$)/.test(path);
}
export const enforceAdminOperation = (req: Request, res: Response, next: NextFunction): void => {
    const role = effectiveAdminRole(req.user!);
    const path = req.path;
    const method = req.method;
    if (role === 'OWNER')
        return next();
    const shared = (method === 'POST' && path === '/logout') || /^\/security(?:\/|$)/.test(path) || (method === 'GET' && path === '/profile');
    const academy = role === 'ACADEMY' && ((method === 'GET' && path === '/tenants') || (method === 'POST' && (path === '/tenants' || /^\/tenants\/[^/]+\/(toggle-status|plan)$/.test(path))));
    const finance = role === 'FINANCE' && ((method === 'GET' && ['/payments', '/subscriptions', '/finance/summary', '/reports', '/usage'].includes(path)) || (method === 'POST' && /^\/(payments\/[^/]+\/status|subscriptions\/[^/]+\/(approve|reject))$/.test(path)));
    if (role && (shared || academy || finance))
        return next();
    res.status(403).json({ error: 'Platform administrator permission required' });
};
