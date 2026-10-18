import assert from 'node:assert/strict';
import test from 'node:test';
import { act } from 'react';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import CoursesListPage from '../app/[tenant]/dashboard/courses/page';
import api from '../lib/api';
import { withRenderedDom } from './test-utils/dom';
const router={bfcacheId:'test-router',back(){},forward(){},refresh(){},hmrRefresh(){},push(){},replace(){},async prefetch(){}};
const protectedCourse={id:'c1',title:'دورة مشتراة',isPublished:true,isArchived:false,hasProtectedAccess:true,modules:[]};
async function renderCourses(run: Parameters<typeof withRenderedDom>[1], post?: typeof api.post) {
  const original={get:api.get,post:api.post};
  api.get=(async(url:string)=>({data:url==='/tenant/stats'?{tenant:{plan:'FREE'},usage:{coursesLimit:1,coursesUsed:1}}:{courses:[protectedCourse],meta:{page:1,limit:50,total:1}}})) as typeof api.get;
  if(post)api.post=post;
  try {await withRenderedDom(()=> <AppRouterContext.Provider value={router}><CoursesListPage /></AppRouterContext.Provider>,run);}finally{Object.assign(api,original);}
}
test('sale quota permits draft creation and protected course offers archive with retained access',async()=>{
 await renderCourses(async window=>{
  assert.match(window.document.body.textContent!,/حقوق الطلاب/);
  const deleteButton=window.document.querySelector<HTMLButtonElement>('button[title="حذف الدورة نهائياً"]');
  assert.equal(deleteButton?.disabled,false);
  await act(async()=>deleteButton!.click());
  assert.match(window.document.body.textContent!,/لا يمكن حذف الدورة/);
  assert.ok(Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent==='أرشفة الدورة'));
  await act(async()=>Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent==='إلغاء')!.click());
  const create=Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent?.includes('إضافة محاضرة جديدة'))!;
  await act(async()=>create.click());
  assert.ok(window.document.querySelector('#new-course-title'));
 });
});
test('archive confirmation calls archive endpoint then shows archived status and restore action',async()=>{
 const requests:string[]=[];
 await renderCourses(async window=>{
  const button=Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent==='أرشفة الدورة');assert.ok(button);
  await act(async()=>button.click());
  assert.match(window.document.body.textContent!,/يحتفظ الطلاب/);
  const confirm=Array.from(window.document.querySelectorAll('button')).filter(b=>b.textContent==='أرشفة الدورة').at(-1)!;
  await act(async()=>confirm.click());
  assert.deepEqual(requests,['/courses/c1/archive']);
  assert.match(window.document.body.textContent!,/استعادة للبيع/);
 },(async(url:string)=>{requests.push(url);return {data:{course:{...protectedCourse,isArchived:true,isPublished:false}}};}) as typeof api.post);
});
test('archive API conflict is visible and leaves course unchanged',async()=>{
 await renderCourses(async window=>{
  const button=Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent==='أرشفة الدورة');assert.ok(button);
  await act(async()=>button.click());
  await act(async()=>Array.from(window.document.querySelectorAll('button')).filter(b=>b.textContent==='أرشفة الدورة').at(-1)!.click());
  assert.match(window.document.querySelector('[role="alert"]')?.textContent||'',/حقوق الطلاب/);
 },(async()=>{throw {response:{data:{code:'CONTENT_HAS_ACTIVE_RIGHTS',error:'حقوق الطلاب محفوظة'}}};}) as typeof api.post);
});
test('archived courses have a separate filter and restore respects the authoritative sale quota denial',async()=>{
 const original={get:api.get,post:api.post};
 api.get=(async(url:string)=>({data:url==='/tenant/stats'?{tenant:{plan:'FREE'},usage:{coursesLimit:1,coursesUsed:1}}:{courses:[{...protectedCourse,isPublished:false,isArchived:true}],meta:{page:1,limit:50,total:1}}}))as typeof api.get;
 api.post=(async()=>{throw{response:{data:{limitReached:true,error:'بلغت حد الدورات المتاحة للبيع'}}};})as typeof api.post;
 try{await withRenderedDom(()=> <AppRouterContext.Provider value={router}><CoursesListPage/></AppRouterContext.Provider>,async window=>{
  const buttons=()=>Array.from(window.document.querySelectorAll('button'));
  await act(async()=>buttons().find(b=>b.textContent?.startsWith('المسودات ('))!.click());
  assert.equal(buttons().find(b=>b.textContent==='استعادة للبيع'),undefined);
  await act(async()=>buttons().find(b=>b.textContent?.startsWith('الأرشيف ('))!.click());
  await act(async()=>buttons().find(b=>b.textContent==='استعادة للبيع')!.click());
  await act(async()=>buttons().filter(b=>b.textContent==='استعادة للبيع').at(-1)!.click());
  assert.match(window.document.querySelector('[role="alert"]')?.textContent||'',/بلغت حد/);
  assert.match(window.document.body.textContent!,/حقوق الطلاب محفوظة/);
 });}finally{Object.assign(api,original);}
});

test('published protected eye control archives while preserving purchased access',async()=>{
 const requests:string[]=[];
 await renderCourses(async window=>{
  const eye=window.document.querySelector<HTMLButtonElement>('button[aria-label="إيقاف البيع مع حفظ وصول الطلاب"]')!;
  assert.ok(eye);assert.equal(eye.disabled,false);
  await act(async()=>eye.click());
  assert.match(window.document.body.textContent!,/يحتفظ الطلاب/);
  await act(async()=>Array.from(window.document.querySelectorAll('button')).filter(b=>b.textContent==='أرشفة الدورة').at(-1)!.click());
  assert.deepEqual(requests,['/courses/c1/archive']);
 },(async(url:string)=>{requests.push(url);return{data:{course:{...protectedCourse,isArchived:true,isPublished:false}}};})as typeof api.post);
});

test('ordinary published course returns to draft and draft still publishes',async()=>{
 for(const published of [true,false]){
  const original={get:api.get,put:api.put};const requests:unknown[]=[];
  api.get=(async(url:string)=>({data:url==='/tenant/stats'?{usage:{}}:{courses:[{...protectedCourse,hasProtectedAccess:false,isPublished:published}]}}))as typeof api.get;
  api.put=(async(url:string,body:unknown)=>{requests.push({url,body});return{data:{}};})as typeof api.put;
  try{await withRenderedDom(()=> <AppRouterContext.Provider value={router}><CoursesListPage/></AppRouterContext.Provider>,async window=>{
   const button=window.document.querySelector<HTMLButtonElement>(`button[aria-label="${published?'إخفاء الدورة عن الطلاب':'نشر الدورة للطلاب'}"]`)!;
   assert.ok(button);await act(async()=>button.click());
   assert.deepEqual(requests,[{url:'/courses/c1',body:{isPublished:!published}}]);
  });}finally{Object.assign(api,original);}
 }
});
test('archive confirmation suppresses duplicate requests while pending',async()=>{
 let release!:()=>void;let requests=0;const pending=new Promise<void>(resolve=>{release=resolve;});
 await renderCourses(async window=>{
  await act(async()=>window.document.querySelector<HTMLButtonElement>('button[aria-label="إيقاف البيع مع حفظ وصول الطلاب"]')!.click());
  const confirm=Array.from(window.document.querySelectorAll('button')).filter(b=>b.textContent==='أرشفة الدورة').at(-1)!;
  await act(async()=>{confirm.click();confirm.click();});
  assert.equal(requests,1);assert.equal(confirm.disabled,true);
  await act(async()=>release());
 },(async()=>{requests++;await pending;return{data:{course:{...protectedCourse,isArchived:true,isPublished:false}}};})as typeof api.post);
});
