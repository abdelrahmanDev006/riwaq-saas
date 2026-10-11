import express, { Router, type Request, type Response, type NextFunction } from 'express';
import { createHash, timingSafeEqual } from 'crypto';
import { authenticateJWT } from '../middlewares/auth.middleware';
import { enforceSuperAdmin } from '../controllers/admin.controller';
import { enforceAdminOperation } from '../utils/adminPolicy';
import { getUsage } from '../controllers/usage.controller';
import { parseDownloadAudit, ingestDownloadAudit } from '../services/usage.service';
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
  } catch {res.status(400).json({error:'Invalid provider event'});return;}
  try {
    if (event) await ingestDownloadAudit(event);
    res.status(204).end();
  } catch {
    // Generic failure enables provider retry without sending sensitive raw audit data to logger/Sentry.
    res.status(503).json({error:'Usage ingestion unavailable'});
  }
});
usageWebhookRoutes.use((error:{status?:number},_req:Request,res:Response,_next:NextFunction) => {res.status(error.status===413?413:400).json({error:'Invalid or oversized provider event'});});
