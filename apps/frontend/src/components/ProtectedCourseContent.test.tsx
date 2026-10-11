import test from 'node:test';import assert from 'node:assert/strict';import {act} from 'react';
import LessonAttachments from '../app/[tenant]/dashboard/courses/[courseId]/LessonAttachments';
import QuizBuilderModal from '../app/[tenant]/dashboard/courses/[courseId]/QuizBuilderModal';
import api from '../lib/api';import{withRenderedDom}from './test-utils/dom';
test('protected attachments disable removal and explain student rights while allowing additive upload',async()=>{
 const original=api.get;api.get=(async()=>({data:{attachments:[{id:'a',title:'ملخص',fileUrl:'/a'}]}}))as typeof api.get;
 try{await withRenderedDom(()=> <LessonAttachments lessonId="l" hasProtectedAccess />,async window=>{
 assert.equal(window.document.querySelector<HTMLButtonElement>('button[title="حذف المرفق"]')?.disabled,true);
 assert.match(window.document.body.textContent!,/حقوق الطلاب/);
 assert.equal(window.document.querySelector<HTMLInputElement>('input[type="file"]')?.disabled,false);
 });}finally{api.get=original;}
});
test('attachment API rejection stays visible and preserves the attachment',async()=>{
 const original={get:api.get,delete:api.delete};api.get=(async()=>({data:{attachments:[{id:'a',title:'ملخص',fileUrl:'/a'}]}}))as typeof api.get;
 api.delete=(async()=>{throw{response:{data:{error:'حقوق الطلاب تمنع حذف المرفق'}}};})as typeof api.delete;
 try{await withRenderedDom(()=> <LessonAttachments lessonId="l" />,async window=>{
 await act(async()=>window.document.querySelector<HTMLButtonElement>('button[title="حذف المرفق"]')!.click());
 const confirm=Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent?.includes('نعم'))!;
 assert.ok(confirm);await act(async()=>confirm.click());
 assert.match(window.document.querySelector('[role="alert"]')?.textContent||'',/حقوق الطلاب/);
 assert.ok(window.document.querySelector('a[href="/a"]'));
 });}finally{Object.assign(api,original);}
});
test('existing protected quizzes cannot be structurally saved or deleted',async()=>{
 const original=api.get;api.get=(async()=>({data:{quiz:{id:'q',title:'اختبار',questions:[]}}}))as typeof api.get;
 try{await withRenderedDom(()=> <QuizBuilderModal lessonId="l" lessonTitle="درس" isOpen onClose={()=>{}} hasProtectedAccess />,async window=>{
 const buttons=Array.from(window.document.querySelectorAll('button'));
 assert.equal(buttons.find(b=>b.textContent?.includes('حفظ الاختبار ونشره'))?.disabled,true);
 assert.equal(buttons.find(b=>b.textContent?.includes('حذف الاختبار'))?.disabled,true);
 assert.match(window.document.body.textContent!,/حقوق الطلاب/);
 });}finally{api.get=original;}
});
import {PathParamsContext} from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import CourseBuilder from '../app/[tenant]/dashboard/courses/[courseId]/page';
test('builder protects purchased modules, lessons, video removal and replacement controls',async()=>{
 const original=api.get;api.get=(async(url:string)=>({data:url==='/courses/c1'?{course:{id:'c1',title:'دورة',hasProtectedAccess:true,modules:[{id:'m',title:'وحدة',lessons:[{id:'l',title:'درس',videoUrl:'videos/a.mp4'}]}]}}:{planLimits:{},attachments:[]}}))as typeof api.get;
 try{await withRenderedDom(()=> <PathParamsContext.Provider value={{tenant:'academy',courseId:'c1'}}><CourseBuilder/></PathParamsContext.Provider>,async window=>{
 for(const title of ['حذف الوحدة بالكامل','حذف الدرس'])assert.equal(window.document.querySelector<HTMLButtonElement>(`button[title="${title}"]`)?.disabled,true);
 const replacement=Array.from(window.document.querySelectorAll('label')).find(l=>l.textContent?.includes('تغيير الفيديو'));
 assert.ok(replacement);assert.equal(replacement.querySelector<HTMLInputElement>('input[type="file"]')?.disabled,true);
 });}finally{api.get=original;}
});
test('builder deletion failure retains module and surfaces server reason',async()=>{
 const original={get:api.get,delete:api.delete};api.get=(async(url:string)=>({data:url==='/courses/c1'?{course:{id:'c1',title:'دورة',modules:[{id:'m',title:'وحدة',lessons:[]}]}}:{planLimits:{},attachments:[]}}))as typeof api.get;
 api.delete=(async()=>{throw{response:{data:{error:'حقوق الطلاب تمنع حذف الوحدة'}}};})as typeof api.delete;
 try{await withRenderedDom(()=> <PathParamsContext.Provider value={{tenant:'academy',courseId:'c1'}}><CourseBuilder/></PathParamsContext.Provider>,async window=>{
 await act(async()=>window.document.querySelector<HTMLButtonElement>('button[title="حذف الوحدة بالكامل"]')!.click());
 const button=Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent==='حذف الوحدة')!;assert.ok(button);await act(async()=>button.click());
 assert.match(window.document.body.textContent!,/حقوق الطلاب تمنع حذف الوحدة/);
 assert.ok(window.document.querySelector('button[title="حذف الوحدة بالكامل"]'));
 });}finally{Object.assign(api,original);}
});
test('an originally enabled protected quiz requirement can undo an unsaved toggle',async()=>{
 const original=api.get;api.get=(async(url:string)=>({data:url==='/courses/c1'?{course:{id:'c1',title:'دورة',hasProtectedAccess:true,requireQuizToUnlockNextLesson:true,modules:[]}}:{planLimits:{},attachments:[]}}))as typeof api.get;
 try{await withRenderedDom(()=> <PathParamsContext.Provider value={{tenant:'academy',courseId:'c1'}}><CourseBuilder/></PathParamsContext.Provider>,async window=>{
 const toggle=window.document.querySelector<HTMLButtonElement>('button[role="switch"]')!;
 assert.equal(toggle.getAttribute('aria-checked'),'true');
 await act(async()=>toggle.click());assert.equal(toggle.getAttribute('aria-checked'),'false');
 assert.equal(toggle.disabled,false);
 await act(async()=>toggle.click());assert.equal(toggle.getAttribute('aria-checked'),'true');
 });}finally{api.get=original;}
});
