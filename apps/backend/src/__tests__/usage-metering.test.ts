import './usageTestEnv';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inventoryTenant, parseDownloadAudit } from '../services/usage.service';

test('inventory paginates entire tenant prefix, including archived and orphan objects', async () => {
  const calls: unknown[] = [];
  const result = await inventoryTenant('tenant-a', async input => {
    calls.push(input);
    return input.ContinuationToken ? { Contents: [{ Key: 'tenants/tenant-a/orphan', Size: 7 }], IsTruncated: false } : { Contents: [{ Key: 'tenants/tenant-a/courses/archived', Size: 11 }], IsTruncated: true, NextContinuationToken: 'next' };
  });
  assert.equal(result.bytes, 18n); assert.equal(result.complete, true); assert.equal(result.objectCount, 2);
  assert.deepEqual(calls, [{ Prefix: 'tenants/tenant-a/', MaxKeys: 1000 }, { Prefix: 'tenants/tenant-a/', MaxKeys: 1000, ContinuationToken: 'next' }]);
});

test('provider failure, malformed sizes, repeated cursors and page bound never report zero', async () => {
  for (const list of [async () => { throw Error('secret signed URL'); }, async () => ({ Contents: [{ Key: 'tenants/t/a' }] }), async () => ({ IsTruncated: true, NextContinuationToken: 'same', Contents: [] })]) {
    const result = await inventoryTenant('t', list, { maxPages: 2 });
    assert.equal(result.bytes, null); assert.equal(result.complete, false); assert.ok(result.error); assert.ok(!result.error.includes('secret'));
  }
});

test('inventory rejects foreign tenant keys rather than misattributing bytes', async () => {
  const result = await inventoryTenant('t', async () => ({ Contents: [{ Key: 'tenants/t-other/a', Size: 200 }] }));
  assert.equal(result.bytes, null); assert.equal(result.complete, false);
});

const audit = (tx: unknown = 37) => ({ deploymentid: 'deployment', requestID: 'request', time: '2026-10-11T00:00:00Z', api: { name: 'GetObject', bucket: 'bucket', object: 'tenants/tenant-a/courses/file', statusCode: 206, tx }, requestQuery: { 'X-Amz-Signature': 'SECRET' }, remotehost: 'STUDENT-IP', accessKey: 'SECRET' });
test('exact pinned MinIO tx field, UTC month, minimum projection and unknown bytes', () => {
  const event = parseDownloadAudit(audit(), 'bucket', 'deployment'); assert.ok(event);
  assert.equal(event.outputBytes, 37n); assert.equal(event.month, '2026-10'); assert.equal(event.tenantId, 'tenant-a');
  assert.deepEqual(Object.keys(event).sort(), ['id', 'month', 'occurredAt', 'outputBytes', 'tenantId']);
  assert.equal(parseDownloadAudit(audit(-1), 'bucket', 'deployment')?.outputBytes, null);
  const missing = audit(); const { tx: _tx, ...api } = missing.api;
  assert.equal(parseDownloadAudit({ ...missing, api }, 'bucket', 'deployment')?.outputBytes, null);
  assert.throws(() => parseDownloadAudit(audit(1.5), 'bucket', 'deployment'));
  assert.throws(() => parseDownloadAudit(audit(), 'bucket', 'foreign'));
  assert.equal(parseDownloadAudit({ ...audit(), api: { ...audit().api, bucket: 'other' } }, 'bucket', 'deployment'), null);
  assert.equal(parseDownloadAudit({ ...audit(), api: { ...audit().api, name: 'HeadObject' } }, 'bucket', 'deployment'), null);
  assert.equal(parseDownloadAudit({ ...audit(), api: { ...audit().api, object: 'tenants/tenant-a/../tenant-b/f' } }, 'bucket', 'deployment'), null);
});

test('empty or incomplete provider response must not be asserted as complete zero storage', async () => {
  const result = await inventoryTenant('t', async () => ({}));
  assert.equal(result.bytes, null); assert.equal(result.complete,false);
});

test('inventory overall deadline actively aborts an unresolved page at its remaining deadline', async t => {
 t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.now() });
 let aborted=false;
 const pending=inventoryTenant('t',async (_input,signal)=>{
   signal?.addEventListener('abort',()=>{aborted=true;});
   return new Promise<never>(()=>{});
 },{timeoutMs:20});
 t.mock.timers.tick(19);
 assert.equal(aborted,false);
 t.mock.timers.tick(1);
 const result=await pending;
 assert.equal(result.complete,false);assert.equal(aborted,true);
});
