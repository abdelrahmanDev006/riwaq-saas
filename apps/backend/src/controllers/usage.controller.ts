import type { Request, Response, NextFunction } from 'express';
import { prisma } from '@riwaq/database';

export async function getUsage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const month = req.query.month ?? new Date().toISOString().slice(0,7);
    const cursor = req.query.cursor;
    if (typeof month !== 'string' || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || (cursor !== undefined && (typeof cursor !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(cursor)))) {
      res.status(400).json({error:'Invalid month or cursor'}); return;
    }
    const tenants = await prisma.tenant.findMany({ take: 51, orderBy: { id: 'asc' }, ...(cursor ? { where: { id: { gt: cursor } } } : {}), select: { id:true, name:true, subdomain:true, plan:true, status:true, storageUsage:true, monthlyDownloadUsage: { where:{month} } } });
    const health=await prisma.minioAuditHealth.findUnique({where:{id:'minio'}});
    const enabled = Boolean(process.env.MINIO_AUDIT_TOKEN && process.env.MINIO_AUDIT_TOKEN.length >=32 && process.env.MINIO_AUDIT_DEPLOYMENT_ID);
    res.setHeader('Cache-Control','no-store');
    res.json({ ingestionHealth:{ rejectedDeliveries:health?.rejectedDeliveries.toString()??'0',lastRejectedAt:health?.lastRejectedAt??null,lastRejectionReason:health?.lastRejectionReason??null,counterScope:'GLOBAL_REJECTED_DELIVERY_ATTEMPTS_NOT_UNIQUE_EVENTS_OR_BYTES'}, month, nextCursor:tenants.length>50?tenants[49].id:null, downloadSource:'MinIO RELEASE.2025-09-07T16-13-09Z api.tx, successful GetObject response body bytes', downloadConfigured: enabled, completeness:'OBSERVED_ONLY: excludes CDN cache hits, headers, non-GetObject traffic and missing history; provider queues can lose events', storageSource:'S3 ListObjectsV2 current tenant-prefix object payloads, including archived/orphan uploads; excludes non-current versions and incomplete multipart uploads; scan is not an atomic snapshot', tenants: tenants.slice(0,50).map(tenant => {
      const download = tenant.monthlyDownloadUsage[0];
      return { id:tenant.id,name:tenant.name,subdomain:tenant.subdomain,plan:tenant.plan,status:tenant.status,
        storage: tenant.storageUsage ? {...tenant.storageUsage,bytes:tenant.storageUsage.bytes?.toString()??null} : { bytes:null,objectCount:null,measuredAt:null,attemptedAt:null,complete:false,error:'NOT_SCANNED' },
        downloads:{ bytes:download && download.requests > download.unknownByteRequests ? download.outputBytes.toString() : null, requests:download?.requests??null,unknownByteRequests:download?.unknownByteRequests??null,firstReceivedAt:download?.firstReceivedAt??null,lastReceivedAt:download?.lastReceivedAt??null,complete:false }
      };
    }) });
  } catch(error) { next(error); }
}
