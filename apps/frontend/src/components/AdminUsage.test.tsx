import test from 'node:test';
import assert from 'node:assert/strict';
import { act } from 'react';
import AdminUsagePage from '../app/admin/usage/page';
import { AdminRoleContext } from '../lib/adminIdentity';
import api from '../lib/api';
import { withRenderedDom } from './test-utils/dom';

test('finance usage shows honest unavailable/incomplete readings and origin-only limitations', async () => {
 const original=api.get; const requests:string[]=[];
 api.get=(async(url:string)=>{requests.push(url);return {data:{downloadConfigured:true,ingestionHealth:{rejectedDeliveries:'3',lastRejectedAt:'2026-10-11T00:00:00Z',lastRejectionReason:'PAYLOAD_TOO_LARGE'},nextCursor:null,tenants:[{id:'t',name:'أكاديمية',subdomain:'academy',plan:'PRO',status:'ACTIVE',storage:{bytes:null,objectCount:null,measuredAt:null,attemptedAt:null,complete:false,error:'NOT_SCANNED'},downloads:{bytes:null,requests:1,unknownByteRequests:1,firstReceivedAt:'2026-10-11T00:00:00Z',lastReceivedAt:'2026-10-11T00:00:00Z',complete:false}}]}};}) as typeof api.get;
 try {await withRenderedDom(()=> <AdminRoleContext.Provider value="FINANCE"><AdminUsagePage /></AdminRoleContext.Provider>,async window=>{
  assert.deepEqual(requests,['/admin/usage']);const text=window.document.body.textContent!;
  assert.match(text,/غير متاح/);assert.match(text,/CDN/);assert.match(text,/غير مكتملة/);assert.match(text,/الأحداث المفقودة/);assert.match(text,/محاولات التسليم المرفوضة/);assert.match(text,/حجم الحدث/);assert.equal(window.document.querySelector('input[type="month"]')?.id,'usage-month');
 });}finally{api.get=original;}
});

test('support cannot request usage and provider read failure has an accessible retry state', async () => {
 const original=api.get;let calls=0;api.get=(async()=>{calls++;throw Error('private provider error');}) as typeof api.get;
 try {
  await withRenderedDom(()=> <AdminRoleContext.Provider value="SUPPORT"><AdminUsagePage /></AdminRoleContext.Provider>,async window=>{assert.equal(calls,0);assert.ok(window.document.querySelector('[role="alert"]'));});
  await withRenderedDom(()=> <AdminRoleContext.Provider value="OWNER"><AdminUsagePage /></AdminRoleContext.Provider>,async window=>{assert.equal(calls,1);assert.match(window.document.querySelector('[role="alert"]')?.textContent??'',/أعد المحاولة/);assert.ok(!window.document.body.textContent!.includes('private'));const button=Array.from(window.document.querySelectorAll('button')).find(button=>button.textContent==='تحديث القراءات');assert.ok(button);await act(async()=>button.click());assert.equal(calls,2);});
 }finally{api.get=original;}
});
