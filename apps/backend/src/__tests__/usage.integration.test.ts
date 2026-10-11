import './usageTestEnv';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../app';
import { prisma, resetDatabase, createSuperAdmin, createAgent, loginSuperAdmin } from './setup';
import { scanTenantStorage, ingestDownloadAudit, parseDownloadAudit, scanStorageUsageBatch } from '../services/usage.service';
import { signAccessToken } from '../utils/authTokens';

beforeEach(async () => { await resetDatabase(); await prisma.minioAuditHealth.deleteMany(); process.env.MINIO_AUDIT_TOKEN = 'a'.repeat(48); process.env.MINIO_AUDIT_DEPLOYMENT_ID = 'deployment'; });
const audit = (tenantId: string, requestID = 'request', tx: number | undefined = 31) => ({ deploymentid: 'deployment', requestID, time: '2026-10-11T00:00:00Z', api: { name: 'GetObject', bucket: 'riwaq-storage-bucket', object: `tenants/${tenantId}/courses/orphan`, statusCode: 206, tx: tx as number | undefined }, requestQuery: { signature: 'PRIVATE-SIGNATURE' }, remotehost: 'PRIVATE-STUDENT', accessKey: 'PRIVATE-KEY' });
const post = (body: object, token = 'a'.repeat(48)) => request(app).post('/api/v1/usage/minio-audit').set('Authorization', `Bearer ${token}`).send(body);

test('webhook auth fails closed, bounded body, no secret disclosure', async () => {
  assert.equal((await post(audit('fake'), 'bad')).status, 403);
  delete process.env.MINIO_AUDIT_TOKEN; assert.equal((await post(audit('fake'))).status, 503);
  process.env.MINIO_AUDIT_TOKEN = 'a'.repeat(48);
  const oversized = await post({ payload: 'PRIVATE-KEY'.repeat(9000) }); assert.equal(oversized.status, 204); assert.ok(!JSON.stringify(oversized.body).includes('PRIVATE-KEY'));
  const invalid = await request(app).post('/api/v1/usage/minio-audit').set('Authorization', `Bearer ${'a'.repeat(48)}`).set('Content-Type','application/json').send('{PRIVATE-KEY');
  assert.equal(invalid.status, 204); assert.ok(!JSON.stringify(invalid.body).includes('PRIVATE-KEY'));
  const health=await prisma.minioAuditHealth.findUniqueOrThrow({where:{id:'minio'}});assert.equal(health.rejectedDeliveries,2n);assert.equal(health.lastRejectionReason,'INVALID_EVENT');
  const tenant=await prisma.tenant.create({data:{name:'After oversized',subdomain:'after-oversized'}});assert.equal((await post(audit(tenant.id,'after-oversized'))).status,204);
  assert.equal((await prisma.tenantMonthlyDownloadUsage.findUniqueOrThrow({where:{tenantId_month:{tenantId:tenant.id,month:'2026-10'}}})).outputBytes,31n);
});

test('provider events deduplicate concurrently, isolate academies, count unknown bytes and discard PII', async () => {
  const tenant = await prisma.tenant.create({ data: { name: 'Usage', subdomain: 'usage' } });
  const results = await Promise.all([post(audit(tenant.id)), post(audit(tenant.id))]); assert.ok(results.every(r => r.status === 204));
  assert.equal((await post(audit(tenant.id, 'unknown', -1))).status, 204);
  const missing = audit(tenant.id, 'missing'); delete missing.api.tx; assert.equal((await post(missing)).status,204);
  assert.equal((await post(audit('foreign'))).status,204);
  assert.equal((await post({ ...audit(tenant.id), deploymentid: 'spoofed' })).status,204);
  const row = await prisma.tenantMonthlyDownloadUsage.findUniqueOrThrow({ where:{ tenantId_month:{tenantId:tenant.id,month:'2026-10'} } });
  assert.equal(row.outputBytes,31n); assert.equal(row.requests,3); assert.equal(row.unknownByteRequests,2);
  const events = await prisma.tenantDownloadUsageEvent.findMany(); assert.equal(events.length,3); assert.ok(!JSON.stringify(events,(_key,v)=>typeof v==='bigint'?v.toString():v).includes('PRIVATE'));
});

test('storage scan failure retains previous snapshot, marks latest attempt incomplete and redacts provider errors', async () => {
  const tenant = await prisma.tenant.create({ data:{name:'Scan',subdomain:'scan'} });
  await scanTenantStorage(tenant.id,async()=>({IsTruncated:false,Contents:[{Key:`tenants/${tenant.id}/archived/orphan`,Size:58}]}));
  const good = await prisma.tenantStorageUsage.findUniqueOrThrow({where:{tenantId:tenant.id}}); assert.equal(good.bytes,58n); assert.equal(good.complete,true);
  await scanTenantStorage(tenant.id,async()=>{throw Error('PRIVATE-SIGNATURE')});
  const failed = await prisma.tenantStorageUsage.findUniqueOrThrow({where:{tenantId:tenant.id}}); assert.equal(failed.bytes,58n); assert.equal(failed.complete,false); assert.deepEqual(failed.measuredAt,good.measuredAt); assert.ok(!failed.error?.includes('PRIVATE'));
});

test('usage reads OWNER/FINANCE only and preserves live role/session assurance', async () => {
  const owner = await createSuperAdmin('owner@usage.test','SecurePassword123!'); const agent = createAgent(); await loginSuperAdmin(agent,owner.email,'SecurePassword123!');
  assert.equal((await agent.get('/api/v1/admin/usage')).status,200);
  await prisma.user.update({where:{id:owner.id},data:{platformAdminRole:'SUPPORT'}}); assert.equal((await agent.get('/api/v1/admin/usage')).status,403);
  await prisma.user.update({where:{id:owner.id},data:{platformAdminRole:'FINANCE'}}); assert.equal((await agent.get('/api/v1/admin/usage')).status,200);
  await prisma.user.update({where:{id:owner.id},data:{adminPasskeysEnabled:true,sessionVersion:{increment:1}}}); assert.equal((await agent.get('/api/v1/admin/usage')).status,401);
  const tenant = await prisma.tenant.create({data:{name:'Foreign',subdomain:'foreign'}});
  const user = await prisma.user.create({data:{email:'teacher@usage.test',passwordHash:'unused',firstName:'Teacher',lastName:'Usage',role:'TENANT_ADMIN',tenantId:tenant.id}});
  const token = signAccessToken(user); assert.equal((await request(app).get('/api/v1/admin/usage').set('Authorization',`Bearer ${token}`)).status,403);
  assert.equal((await request(app).get('/api/v1/admin/usage')).status,401);
});

test('all-unknown download observations are unavailable, never fabricated zero; read projection has timestamps', async () => {
 const tenant = await prisma.tenant.create({data:{name:'Unknown',subdomain:'unknown'}});
 await post(audit(tenant.id,'unknown',-1));
 const owner = await createSuperAdmin('reader@usage.test','SecurePassword123!'); const agent=createAgent(); await loginSuperAdmin(agent,owner.email,'SecurePassword123!');
 const response=await agent.get('/api/v1/admin/usage?month=2026-10');assert.equal(response.status,200);
 const usage=response.body.tenants.find((row:{id:string})=>row.id===tenant.id);
 assert.equal(usage.downloads.bytes,null);assert.equal(usage.downloads.unknownByteRequests,1);assert.ok(usage.downloads.firstReceivedAt);assert.equal(usage.storage.bytes,null);assert.equal(usage.storage.error,'NOT_SCANNED');
 assert.equal((await agent.get('/api/v1/admin/usage?month=2026-99')).status,400);
});

test('simultaneous inventory workers acquire one tenant lock and do not scan twice', async () => {
 const tenant=await prisma.tenant.create({data:{name:'Locked',subdomain:'locked'}});
 let calls=0; let start:()=>void=()=>{};let finish:()=>void=()=>{};
 const started=new Promise<void>(resolve=>{start=resolve}); const released=new Promise<void>(resolve=>{finish=resolve});
 const first=scanTenantStorage(tenant.id,async()=>{calls++;start();await released;return{IsTruncated:false,Contents:[]}});
 await started;
 try {await scanTenantStorage(tenant.id,async()=>{calls++;return{IsTruncated:false,Contents:[]}});assert.equal(calls,1);} finally {finish();await first;}
});

test('authenticated terminal rejections persist safe coverage gaps and allow following valid downloads', async () => {
 const tenant=await prisma.tenant.create({data:{name:'Queue',subdomain:'queue'}});
 const rejected=await post({deploymentid:'deployment',api:{name:'GetObject',bucket:'riwaq-storage-bucket',object:`tenants/${tenant.id}/file`,statusCode:200,tx:'PRIVATE-invalid'}});
 assert.equal(rejected.status,204);
 assert.equal((await post(audit(tenant.id,'after-invalid'))).status,204);
 const owner=await createSuperAdmin('health@usage.test','SecurePassword123!');const agent=createAgent();await loginSuperAdmin(agent,owner.email,'SecurePassword123!');
 const response=await agent.get('/api/v1/admin/usage');assert.equal(response.status,200);
 assert.equal(response.body.ingestionHealth.rejectedDeliveries,'1');assert.equal(response.body.ingestionHealth.lastRejectionReason,'INVALID_EVENT');assert.ok(response.body.ingestionHealth.lastRejectedAt);
 assert.ok(!JSON.stringify(response.body).includes('PRIVATE'));
 assert.equal(response.body.tenants[0].downloads.bytes,'31');
 await prisma.user.update({where:{id:owner.id},data:{platformAdminRole:'FINANCE'}});assert.equal((await agent.get('/api/v1/admin/usage')).body.ingestionHealth.rejectedDeliveries,'1');
 await prisma.user.update({where:{id:owner.id},data:{platformAdminRole:'SUPPORT'}});assert.equal((await agent.get('/api/v1/admin/usage')).status,403);
});

test('rejection-record database failure returns503 for retry and never silently acknowledges', async () => {
 await prisma.$executeRawUnsafe('ALTER TABLE "MinioAuditHealth" RENAME TO "MinioAuditHealthUnavailable"');
 try {
  assert.equal((await post({invalid:'PRIVATE-BODY'})).status,503);
  assert.equal((await post({payload:'PRIVATE-BODY'.repeat(9000)})).status,503);
 } finally {await prisma.$executeRawUnsafe('ALTER TABLE "MinioAuditHealthUnavailable" RENAME TO "MinioAuditHealth"');}
 assert.equal(await prisma.minioAuditHealth.count(),0);
 assert.equal((await post({invalid:'PRIVATE-BODY'})).status,204);
 const health=await prisma.minioAuditHealth.findUniqueOrThrow({where:{id:'minio'}});assert.equal(health.rejectedDeliveries,1n);
});

test('distinct concurrent deliveries maintain minimum/maximum receipt timestamps across commit order',async()=>{
 const tenant=await prisma.tenant.create({data:{name:'Time',subdomain:'time'}});
 const event=(id:string)=>parseDownloadAudit(audit(tenant.id,id),'riwaq-storage-bucket','deployment')!;
 const early=new Date('2026-10-11T01:00:00Z');const middle=new Date('2026-10-11T02:00:00Z');const late=new Date('2026-10-11T03:00:00Z');
 await ingestDownloadAudit(event('middle'),middle);
 await Promise.all([ingestDownloadAudit(event('later'),late),ingestDownloadAudit(event('earlier'),early)]);
 const row=await prisma.tenantMonthlyDownloadUsage.findUniqueOrThrow({where:{tenantId_month:{tenantId:tenant.id,month:'2026-10'}}});
 assert.deepEqual(row.firstReceivedAt,early);assert.deepEqual(row.lastReceivedAt,late);assert.equal(row.requests,3);assert.equal(row.outputBytes,93n);
});

test('batch continues other academies after one inventory transaction fails',async()=>{
 await prisma.tenant.createMany({data:[{id:'a',name:'Fail',subdomain:'fail'},{id:'b',name:'Continue',subdomain:'continue'}]});
 const calls:string[]=[];
 // A failing injected scanner must be isolated per tenant. No provider calls are needed.
 await scanStorageUsageBatch(async id=>{calls.push(id);if(id==='a')throw Error('PRIVATE-PROVIDER-FAILURE');});
 assert.deepEqual(calls,['a','b']);
});
