import test from 'node:test';import assert from 'node:assert/strict';import {act} from 'react';
import LessonAttachments from '../app/[tenant]/dashboard/courses/[courseId]/LessonAttachments';
import QuizBuilderModal from '../app/[tenant]/dashboard/courses/[courseId]/QuizBuilderModal';
import api from '../lib/api';import{withRenderedDom}from './test-utils/dom';
test('protected attachments explain blocked removal and explain student rights while allowing additive upload',async()=>{
 const original=api.get;api.get=(async()=>({data:{attachments:[{id:'a',title:'ملخص',fileUrl:'/a'}]}}))as typeof api.get;
 try{await withRenderedDom(()=> <LessonAttachments lessonId="l" hasProtectedAccess />,async window=>{
 assert.equal(window.document.querySelector<HTMLButtonElement>('button[title="حذف المرفق"]')?.disabled,false);
 await act(async()=>window.document.querySelector<HTMLButtonElement>('button[title="حذف المرفق"]')!.click());
 assert.match(window.document.querySelector('[role="alert"]')?.textContent||'',/حقوق الطلاب/);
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
 const original={get:api.get,post:api.post};api.get=(async()=>({data:{quiz:{id:'q',title:'اختبار',questions:[{id:'q1',questionText:'السؤال',type:'MCQ',points:1,options:[{optionText:'نعم',isCorrect:true},{optionText:'لا',isCorrect:false}]}]}}}))as typeof api.get;
 api.post=(async()=>{throw new Error('Structural quiz save must not be called');})as typeof api.post;
 try{await withRenderedDom(()=> <QuizBuilderModal lessonId="l" lessonTitle="درس" isOpen onClose={()=>{}} hasProtectedAccess />,async window=>{
 const buttons=Array.from(window.document.querySelectorAll('button'));
 const input=window.document.querySelector('textarea[placeholder="اكتب نص السؤال هنا..."]') as HTMLTextAreaElement;
 await act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value')!.set!.call(input,'سؤال معدل');input.dispatchEvent(new window.Event('input',{bubbles:true}));});
 await act(async()=>buttons.find(b=>b.textContent?.includes('حفظ مدة الاختبار'))!.click());
 assert.match(window.document.querySelector('[role="alert"]')?.textContent||'',/حقوق الطلاب/);
 assert.equal(buttons.find(b=>b.textContent?.includes('حذف الاختبار'))?.disabled,false);
 await act(async()=>buttons.find(b=>b.textContent?.includes('حذف الاختبار'))!.click());
 assert.match(window.document.querySelector('[role="alert"]')?.textContent||'',/حقوق الطلاب/);
 assert.match(window.document.body.textContent!,/حقوق الطلاب/);
 });}finally{Object.assign(api,original);}
});
const protectedQuiz={quiz:{id:'quiz-paid',title:'اختبار محفوظ',passingScore:70,timeLimitMinutes:15,questions:[{id:'question-1',questionText:'السؤال الأصلي',type:'MCQ',points:2,options:[{id:'option-1',optionText:'إجابة صحيحة',isCorrect:true},{id:'option-2',optionText:'إجابة أخرى',isCorrect:false}]}]}};
test('a protected quiz allows saving only a changed time limit',async()=>{
 const original={get:api.get,patch:api.patch,post:api.post};const patches:any[]=[];const posts:any[]=[];
 api.get=(async()=>({data:protectedQuiz}))as typeof api.get;
 api.patch=(async(url:string,body:any)=>{patches.push({url,body});return{data:{quiz:{...protectedQuiz.quiz,timeLimitMinutes:30}}};})as typeof api.patch;
 api.post=(async(...args:any[])=>{posts.push(args);throw new Error('Structural quiz save must not be called');})as typeof api.post;
 try{await withRenderedDom(()=> <QuizBuilderModal lessonId="l" lessonTitle="درس" isOpen onClose={()=>{}} hasProtectedAccess />,async window=>{
  const preset=Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent==='30 دقيقة');assert.ok(preset);
  await act(async()=>preset!.click());
  await act(async()=>Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent?.includes('حفظ مدة الاختبار'))!.click());
  assert.deepEqual(patches,[{url:'/lessons/l/quiz/time-limit',body:{timeLimitMinutes:30}}]);
  assert.equal(posts.length,0);
  assert.match(window.document.body.textContent||'',/تم حفظ مدة الاختبار/);
 });}finally{Object.assign(api,original);}
});
test('a protected quiz rejects a time save when exam content also changed',async()=>{
 const original={get:api.get,patch:api.patch,post:api.post};let patches=0;let posts=0;
 api.get=(async()=>({data:protectedQuiz}))as typeof api.get;
 api.patch=(async()=>{patches++;return{data:{}};})as typeof api.patch;
 api.post=(async()=>{posts++;return{data:{}};})as typeof api.post;
 try{await withRenderedDom(()=> <QuizBuilderModal lessonId="l" lessonTitle="درس" isOpen onClose={()=>{}} hasProtectedAccess />,async window=>{
  const input=window.document.querySelector('textarea[placeholder="اكتب نص السؤال هنا..."]') as HTMLTextAreaElement;assert.ok(input);
  await act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value')!.set!.call(input,'سؤال مختلف');input.dispatchEvent(new window.Event('input',{bubbles:true}));});
  await act(async()=>Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent==='30 دقيقة')!.click());
  await act(async()=>Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent?.includes('حفظ مدة الاختبار'))!.click());
  assert.equal(patches,0);assert.equal(posts,0);
  assert.match(window.document.querySelector('[role="alert"]')?.textContent||'',/حقوق الطلاب تمنع تغيير بنية/);
 });}finally{Object.assign(api,original);}
});
import {PathParamsContext} from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import CourseBuilder from '../app/[tenant]/dashboard/courses/[courseId]/page';
test('builder protects purchased modules, lessons, video removal and replacement controls',async()=>{
 const original=api.get;api.get=(async(url:string)=>({data:url==='/courses/c1'?{course:{id:'c1',title:'دورة',hasProtectedAccess:true,modules:[{id:'m',title:'وحدة',lessons:[{id:'l',title:'درس',videoUrl:'videos/a.mp4'}]}]}}:{planLimits:{},attachments:[]}}))as typeof api.get;
 try{await withRenderedDom(()=> <PathParamsContext.Provider value={{tenant:'academy',courseId:'c1'}}><CourseBuilder/></PathParamsContext.Provider>,async window=>{
 for(const title of ['حذف الوحدة بالكامل','حذف الدرس']){
 const button=window.document.querySelector<HTMLButtonElement>(`button[title="${title}"]`)!;assert.equal(button.disabled,false);
 await act(async()=>button.click());assert.match(window.document.body.textContent!,/حقوق الطلاب تمنع حذف/);
 }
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

test('lesson-only rights protect owned content and allow unowned lesson and module deletion',async()=>{
 const original={get:api.get,delete:api.delete};const requests:string[]=[];
 api.get=(async(url:string)=>({data:url==='/courses/c1'?{course:{id:'c1',title:'دورة',hasProtectedAccess:true,modules:[
 {id:'owned',title:'وحدة مشتراة',hasProtectedAccess:true,lessons:[{id:'paid',title:'درس مشترى',hasProtectedAccess:true,videoUrl:'videos/paid.mp4'},{id:'free',title:'درس غير مشترى',hasProtectedAccess:false,videoUrl:'videos/free.mp4'}]},
 {id:'empty',title:'وحدة فارغة',hasProtectedAccess:false,lessons:[]}
 ]}}:{planLimits:{},attachments:[]}}))as typeof api.get;
 api.delete=(async(url:string)=>{requests.push(url);return{data:{}};})as typeof api.delete;
 try{await withRenderedDom(()=> <PathParamsContext.Provider value={{tenant:'academy',courseId:'c1'}}><CourseBuilder/></PathParamsContext.Provider>,async window=>{
  const lessonButtons=()=>Array.from(window.document.querySelectorAll<HTMLButtonElement>('button[title="حذف الدرس"]'));
  await act(async()=>lessonButtons()[0].click());assert.match(window.document.body.textContent!,/حقوق الطلاب تمنع حذف الدرس/);assert.deepEqual(requests,[]);
  const replacementInputs=Array.from(window.document.querySelectorAll('label')).filter(l=>l.textContent?.includes('تغيير الفيديو')).map(l=>l.querySelector<HTMLInputElement>('input[type="file"]'));
  assert.equal(replacementInputs[0]?.disabled,true);assert.equal(replacementInputs[1]?.disabled,false);
  await act(async()=>lessonButtons()[1].click());
  await act(async()=>Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent==='حذف الدرس')!.click());
  assert.deepEqual(requests,['/courses/modules/lessons/free']);assert.equal(lessonButtons().length,1);
  const moduleButtons=Array.from(window.document.querySelectorAll<HTMLButtonElement>('button[title="حذف الوحدة بالكامل"]'));
  await act(async()=>moduleButtons[0].click());assert.match(window.document.body.textContent!,/حقوق الطلاب تمنع حذف الوحدة/);
  await act(async()=>moduleButtons[1].click());
  await act(async()=>Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent==='حذف الوحدة')!.click());
  assert.deepEqual(requests,['/courses/modules/lessons/free','/courses/modules/empty']);
 });}finally{Object.assign(api,original);}
});
test('stale unprotected lesson projection surfaces server 409 and keeps content',async()=>{
 const original={get:api.get,delete:api.delete};
 api.get=(async(url:string)=>({data:url==='/courses/c1'?{course:{id:'c1',title:'دورة',hasProtectedAccess:true,modules:[{id:'m',title:'وحدة',hasProtectedAccess:false,lessons:[{id:'l',title:'درس',hasProtectedAccess:false}]}]}}:{planLimits:{},attachments:[]}}))as typeof api.get;
 api.delete=(async()=>{throw{response:{status:409,data:{error:'حقوق الطلاب تمنع حذف الدرس المشترى'}}};})as typeof api.delete;
 try{await withRenderedDom(()=> <PathParamsContext.Provider value={{tenant:'academy',courseId:'c1'}}><CourseBuilder/></PathParamsContext.Provider>,async window=>{
  await act(async()=>window.document.querySelector<HTMLButtonElement>('button[title="حذف الدرس"]')!.click());
  await act(async()=>Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent==='حذف الدرس')!.click());
  assert.match(window.document.body.textContent!,/حقوق الطلاب تمنع حذف الدرس المشترى/);
  assert.ok(window.document.querySelector('button[title="حذف الدرس"]'));
 });}finally{Object.assign(api,original);}
});

test('protected lesson without video keeps first upload available',async()=>{
 const original=api.get;api.get=(async(url:string)=>({data:url==='/courses/c1'?{course:{id:'c1',title:'دورة',hasProtectedAccess:true,modules:[{id:'m',title:'وحدة',hasProtectedAccess:true,lessons:[{id:'l',title:'درس',hasProtectedAccess:true}]}]}}:{planLimits:{},attachments:[]}}))as typeof api.get;
 try{await withRenderedDom(()=> <PathParamsContext.Provider value={{tenant:'academy',courseId:'c1'}}><CourseBuilder/></PathParamsContext.Provider>,async window=>{
  const input=window.document.querySelector<HTMLInputElement>('input[accept="video/mp4,video/webm"]');assert.ok(input);assert.equal(input.disabled,false);
 });}finally{api.get=original;}
});

test('attachments and quiz protection follow the selected lesson in a partially purchased course',async()=>{
 const original=api.get;
 api.get=(async(url:string)=>({data:url==='/courses/c1'?{course:{id:'c1',title:'دورة',hasProtectedAccess:true,modules:[{id:'m',title:'وحدة',hasProtectedAccess:true,lessons:[{id:'paid',title:'درس مشترى',hasProtectedAccess:true},{id:'free',title:'درس غير مشترى',hasProtectedAccess:false}]}]}}:url.includes('/quiz')?{quiz:{id:'q',title:'اختبار',questions:[]}}:{planLimits:{},attachments:[{id:'a',title:'ملخص',fileUrl:'/a'}]}}))as typeof api.get;
 try{await withRenderedDom(()=> <PathParamsContext.Provider value={{tenant:'academy',courseId:'c1'}}><CourseBuilder/></PathParamsContext.Provider>,async window=>{
  const buttons=()=>Array.from(window.document.querySelectorAll('button'));
  const attachments=Array.from(window.document.querySelectorAll<HTMLButtonElement>('button[title="حذف المرفق"]'));
  await act(async()=>attachments[0].click());assert.match(window.document.querySelector('[role="alert"]')?.textContent||'',/حقوق الطلاب/);
  await act(async()=>attachments[1].click());assert.ok(buttons().find(b=>b.textContent?.includes('نعم')));
  await act(async()=>buttons().find(b=>b.textContent==='تراجع')!.click());
  const quizzes=Array.from(window.document.querySelectorAll<HTMLButtonElement>('button[title="بناء كويز / اختبار MCQ"]'));
  await act(async()=>quizzes[0].click());
  await act(async()=>buttons().find(b=>b.textContent==='حذف الاختبار')!.click());
  assert.match(window.document.body.textContent!,/حقوق الطلاب تمنع حذف الاختبار/);
  await act(async()=>buttons().find(b=>b.textContent==='إلغاء')!.click());
  await act(async()=>quizzes[1].click());
  await act(async()=>buttons().find(b=>b.textContent==='حذف الاختبار')!.click());
  assert.ok(buttons().find(b=>b.textContent==='نعم، احذف الاختبار'));
 });}finally{api.get=original;}
});

for (const kind of ['lesson', 'module'] as const) {
 for (const protectedChild of [false, true]) {
  test(`new ${kind} uses authoritative creation protection ${protectedChild} without reloading`, async () => {
   const original = { get: api.get, post: api.post, delete: api.delete };
   const deletions: string[] = [];
   let courseReads = 0;
   api.get = (async (url: string) => {
    if (url === '/courses/c1') {
     courseReads++;
     return { data: { course: {
      id: 'c1', title: 'دورة', hasProtectedAccess: true,
      modules: [{ id: 'owned', title: 'وحدة مشتراة', hasProtectedAccess: true, lessons: [
       { id: 'paid', title: 'درس مشترى', hasProtectedAccess: true },
      ] }],
     } } };
    }
    return { data: { planLimits: {}, attachments: [] } };
   }) as typeof api.get;
   api.post = (async (url: string) => {
    assert.equal(url, kind === 'lesson' ? '/courses/modules/owned/lessons' : '/courses/c1/modules');
    const child = { id: 'new', title: kind === 'lesson' ? 'درس جديد' : 'وحدة جديدة', hasProtectedAccess: protectedChild };
    return { data: kind === 'lesson' ? { lesson: child } : { module: child } };
   }) as typeof api.post;
   api.delete = (async (url: string) => { deletions.push(url); return { data: {} }; }) as typeof api.delete;
   try {
    await withRenderedDom(() => <PathParamsContext.Provider value={{ tenant: 'academy', courseId: 'c1' }}><CourseBuilder /></PathParamsContext.Provider>, async window => {
     const buttons = () => Array.from(window.document.querySelectorAll('button'));
     const deleteTitle = kind === 'lesson' ? 'حذف الدرس' : 'حذف الوحدة بالكامل';
     const confirmText = kind === 'lesson' ? 'حذف الدرس' : 'حذف الوحدة';
     const childDeletes = () => Array.from(window.document.querySelectorAll<HTMLButtonElement>(`button[title="${deleteTitle}"]`));
     await act(async () => buttons().find(b => b.textContent === (kind === 'lesson' ? 'إضافة درس' : 'إضافة وحدة تعليمية جديدة للمنهج'))!.click());
     assert.equal(childDeletes().length, 2);
     await act(async () => childDeletes()[1].click());
     if (protectedChild) {
      assert.match(window.document.querySelector('[role="alert"]')?.textContent || '', kind === 'lesson' ? /حقوق الطلاب تمنع حذف الدرس/ : /حقوق الطلاب تمنع حذف الوحدة/);
      assert.equal(buttons().find(b => b.textContent === confirmText), undefined);
      assert.deepEqual(deletions, []);
      assert.equal(childDeletes().length, 2);
     } else {
      const confirm = buttons().find(b => b.textContent === confirmText);
      assert.ok(confirm);
      await act(async () => confirm.click());
      assert.deepEqual(deletions, [kind === 'lesson' ? '/courses/modules/lessons/new' : '/courses/modules/new']);
      assert.equal(childDeletes().length, 1);
     }
     assert.equal(courseReads, 1);
    });
   } finally { Object.assign(api, original); }
  });
 }
}
