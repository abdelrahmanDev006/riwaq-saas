import express, { Router, type Request, type Response, type NextFunction } from 'express';
import { createHash, timingSafeEqual } from 'crypto';
import { authenticateJWT } from '../middlewares/auth.middleware';
import { enforceSuperAdmin } from '../controllers/admin.controller';
import { enforceAdminOperation } from '../utils/adminPolicy';
import { getUsage } from '../controllers/usage.controller';
import { parseDownloadAudit, ingestDownloadAudit, recordAuditRejection } from '../services/usage.service';
import { S3_BUCKET } from '../config/s3';

export const adminUsageRoutes = Router();
adminUsageRoutes.get('/usage',authenticateJWT,enforceSuperAdmin,enforceAdminOperation,getUsage);

export const usageWebhookRoutes = Router();
usageWebhookRoutes.post('/minio-audit', (req:Request,res:Response,next:NextFunction) => {
  const token = process.env.MINIO_AUDIT_TOKEN;
  if (!token || token.length<32 || !process.env.MINIO_AUDIT_DEPLOYMENT_ID) {res.status(503).json({error:'Usage provider unavailable'});return;}
  const actual = createHash('sha256').update(req.get('Authorization')??'').digest();
  const expected = createHash('sha256').update(`Bearer ${token}`).digest();
  if (!timingSafeEqual(actual,expected)) {res.status(403).json({error:'Provider authentication required'});return;}
  next();
}, express.text({type:'application/json',limit:'64kb',inflate:false}), async (req:Request,res:Response) => {
  let event;
  try {
    if (typeof req.body!=='string') throw Error('INVALID_AUDIT');
    // MinIO batch_size=1 encodes one JSON object followed by a newline.
    event = parseDownloadAudit(JSON.parse(req.body),S3_BUCKET,process.env.MINIO_AUDIT_DEPLOYMENT_ID!);
  } catch {await acknowledgeRejectedDelivery(res, 'INVALID_EVENT');return;}
  try {
    if (event) await ingestDownloadAudit(event);
    res.status(204).end();
  } catch {
    // Generic failure enables provider retry without sending sensitive raw audit data to logger/Sentry.
    res.status(503).json({error:'Usage ingestion unavailable'});
  }
});
// MinIO's persistent queue retries one key before moving to the next. Terminal
// failures must be acknowledged only after recording a safe coverage gap.
async function acknowledgeRejectedDelivery(res:Response, reason:'INVALID_EVENT'|'PAYLOAD_TOO_LARGE'|'UNSUPPORTED_ENCODING'): Promise<void> {
  try {
    await recordAuditRejection(reason);
    res.status(204).end();
  } catch { res.status(503).json({error:'Usage ingestion unavailable'}); }
}
usageWebhookRoutes.use(async (error:{status?:number;type?:string},_req:Request,res:Response,_next:NextFunction) => {
  await acknowledgeRejectedDelivery(res,error.status===413?'PAYLOAD_TOO_LARGE':error.type==='encoding.unsupported'?'UNSUPPORTED_ENCODING':'INVALID_EVENT');
});
