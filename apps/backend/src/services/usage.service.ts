import { createHash } from 'crypto';
import { ListObjectsV2Command, type ListObjectsV2CommandOutput } from '@aws-sdk/client-s3';
import { prisma } from '@riwaq/database';
import { s3Client, S3_BUCKET } from '../config/s3';

export type InventoryInput = { Prefix: string; MaxKeys: number; ContinuationToken?: string };
export type InventoryResult = { bytes: bigint | null; objectCount: number | null; complete: boolean; error: string | null };
// Enumerate object keys, not course DB references: archives and orphan uploads remain visible.
// This is current object payload storage, excluding non-current versions and incomplete multipart parts.
export async function inventoryTenant(tenantId: string, list: (input: InventoryInput) => Promise<Pick<ListObjectsV2CommandOutput, 'Contents' | 'IsTruncated' | 'NextContinuationToken'>>, options: { maxPages?: number; timeoutMs?: number } = {}): Promise<InventoryResult> {
  const prefix = `tenants/${tenantId}/`;
  const deadline = Date.now() + (options.timeoutMs ?? 30000);
  const seen = new Set<string>();
  let token: string | undefined; let bytes = 0n; let count = 0;
  try {
    for (let page = 0; page < (options.maxPages ?? 100); page++) {
      if (Date.now() >= deadline) throw Error('bounded');
      const response = await list({ Prefix: prefix, MaxKeys: 1000, ...(token ? { ContinuationToken: token } : {}) });
      if (typeof response.IsTruncated !== 'boolean' || Date.now() >= deadline || (response.Contents?.length ?? 0) > 1000) throw Error('bounded');
      for (const object of response.Contents ?? []) {
        if (!object.Key?.startsWith(prefix) || !Number.isSafeInteger(object.Size) || object.Size! < 0) throw Error('invalid');
        bytes += BigInt(object.Size!); count++;
      }
      if (!response.IsTruncated) return { bytes, objectCount: count, complete: true, error: null };
      token = response.NextContinuationToken;
      if (!token || seen.has(token)) throw Error('cursor');
      seen.add(token);
    }
    return { bytes: null, objectCount: null, complete: false, error: 'INVENTORY_PAGE_LIMIT' };
  } catch {
    // Provider errors may contain signed URLs/credentials: persist only a stable safe code.
    return { bytes: null, objectCount: null, complete: false, error: 'INVENTORY_UNAVAILABLE_OR_INCOMPLETE' };
  }
}

export type DownloadAudit = { id: string; tenantId: string; month: string; outputBytes: bigint | null; occurredAt: Date };
function record(value: unknown): Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}; }
export function parseDownloadAudit(value: unknown, bucket: string, deployment: string): DownloadAudit | null {
  const entry = record(value); const api = record(entry.api);
  if (entry.deploymentid !== deployment) throw Error('INVALID_AUDIT');
  if (api.name !== 'GetObject' || api.bucket !== bucket || ![200, 206].includes(api.statusCode as number)) return null;
  if (typeof api.object !== 'string' || api.object.includes('\\') || api.object.split('/').some(part => part === '.' || part === '..')) return null;
  const match = /^tenants\/([A-Za-z0-9_-]{1,128})\/.+/.exec(api.object);
  if (!match) return null;
  if (typeof entry.requestID !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(entry.requestID) || typeof entry.time !== 'string') throw Error('INVALID_AUDIT');
  const occurredAt = new Date(entry.time);
  if (!Number.isFinite(occurredAt.getTime()) || occurredAt.getTime() > Date.now() + 300000) throw Error('INVALID_AUDIT');
  // In madmin-go/v3.0.109 OutputBytes is serialized as tx; missing/-1 is unknown.
  if (api.tx !== undefined && (typeof api.tx !== 'number' || !Number.isSafeInteger(api.tx) || api.tx < -1)) throw Error('INVALID_AUDIT');
  return { id: createHash('sha256').update(`${deployment}\0${entry.requestID}`).digest('hex'), tenantId: match[1], month: occurredAt.toISOString().slice(0, 7), outputBytes: api.tx === undefined || api.tx === -1 ? null : BigInt(api.tx as number), occurredAt };
}

export async function ingestDownloadAudit(event: DownloadAudit): Promise<'recorded' | 'duplicate' | 'ignored'> {
  return prisma.$transaction(async tx => {
    // Tenant lookup is mandatory: provider must never create a fabricated academy.
    if (!await tx.tenant.findUnique({ where: { id: event.tenantId }, select: { id: true } })) return 'ignored';
    const inserted = await tx.tenantDownloadUsageEvent.createMany({ data: [event], skipDuplicates: true });
    if (!inserted.count) return 'duplicate';
    const receivedAt = new Date();
    await tx.tenantMonthlyDownloadUsage.upsert({
      where: { tenantId_month: { tenantId: event.tenantId, month: event.month } },
      create: { tenantId: event.tenantId, month: event.month, outputBytes: event.outputBytes ?? 0n, requests: 1, unknownByteRequests: event.outputBytes === null ? 1 : 0, firstReceivedAt: receivedAt, lastReceivedAt: receivedAt },
      update: { outputBytes: { increment: event.outputBytes ?? 0n }, requests: { increment: 1 }, unknownByteRequests: { increment: event.outputBytes === null ? 1 : 0 }, lastReceivedAt: receivedAt },
    });
    return 'recorded';
  });
}

export async function scanTenantStorage(tenantId: string, list?: Parameters<typeof inventoryTenant>[1]): Promise<void> {
  await prisma.$transaction(async tx => {
    const [lock] = await tx.$queryRaw<{ acquired: boolean }[]>`SELECT pg_try_advisory_xact_lock(hashtextextended(${`usage-inventory:${tenantId}`}, 0)) AS acquired`;
    if (!lock.acquired) return;
    const result = await inventoryTenant(tenantId, list ?? (input => s3Client.send(new ListObjectsV2Command({ Bucket: S3_BUCKET, ...input }), { abortSignal: AbortSignal.timeout(5000) })));
    const attemptedAt = new Date();
    const success = result.complete ? { bytes: result.bytes, objectCount: result.objectCount, measuredAt: attemptedAt } : {};
    await tx.tenantStorageUsage.upsert({ where: { tenantId }, create: { tenantId, attemptedAt, complete: result.complete, error: result.error, ...success }, update: { attemptedAt, complete: result.complete, error: result.error, ...success } });
  }, { timeout: 35000 });
}

export async function scanStorageUsageBatch(): Promise<void> {
  // Oldest/unscanned first; at most 25 academies per job, no user-triggered inventory endpoint.
  const tenants = await prisma.$queryRaw<{ id: string }[]>`SELECT t.id FROM "Tenant" t LEFT JOIN "TenantStorageUsage" s ON s."tenantId"=t.id ORDER BY s."attemptedAt" ASC NULLS FIRST, t.id LIMIT 25`;
  for (const tenant of tenants) await scanTenantStorage(tenant.id);
}
