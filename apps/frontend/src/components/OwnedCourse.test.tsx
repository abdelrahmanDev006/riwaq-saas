import test from 'node:test';
import assert from 'node:assert/strict';
import OwnedCourse from './OwnedCourse';
import api from '../lib/api';
import {withRenderedDom} from './test-utils/dom';
test('owned archive uses authenticated course detail and links to lessons without offering checkout',async()=>{
 const original=api.get;const requests:string[]=[];
 api.get=(async(url:string)=>{requests.push(url);return{data:{course:{id:'c',title:'أرشيف مشترى',isArchived:true,modules:[{id:'m',title:'وحدة',lessons:[{id:'l',title:'درس مستحق'}]}]}}};}) as typeof api.get;
 try{await withRenderedDom(()=> <OwnedCourse courseId="c" />,async window=>{
  assert.deepEqual(requests,['/courses/c']);
  assert.match(window.document.body.textContent!,/حقوقك/);
  assert.ok(window.document.querySelector('a[href="/courses/c/lessons/l"]'));
  assert.doesNotMatch(window.document.body.textContent!,/اشتر|شراء|سجل الآن/);
 });}finally{api.get=original;}
});
test('denied owned access renders an error without revealing course or links',async()=>{
 const original=api.get;api.get=(async()=>{throw{response:{data:{error:'ليس لديك وصول'}}};}) as typeof api.get;
 try{await withRenderedDom(()=> <OwnedCourse courseId="c" />,async window=>{assert.match(window.document.querySelector('[role="alert"]')?.textContent||'',/ليس لديك وصول/);assert.equal(window.document.querySelector('a[href*="/lessons/"]'),null);});}finally{api.get=original;}
});
test('selling course opened through private archive route links to its public experience without bare lesson links',async()=>{
 const original=api.get;api.get=(async()=>({data:{course:{id:'c',title:'دورة للبيع',isArchived:false,modules:[{id:'m',title:'وحدة',lessons:[{id:'unowned',title:'درس مدفوع غير مشترى'}]}]}}}))as typeof api.get;
 try{await withRenderedDom(()=> <OwnedCourse courseId="c" />,async window=>{
 assert.ok(window.document.querySelector('a[href="/courses/c"]'));
 assert.equal(window.document.querySelector('a[href*="/lessons/"]'),null);
 });}finally{api.get=original;}
});
import MyCourses from '../app/[tenant]/my-courses/page';
test('My Courses routes selling partial buyers to public course and archive buyers to private archive',async()=>{
 const original=api.get;api.get=(async(url:string)=>({data:url==='/progress/dashboard'?{courses:[{id:'selling',title:'دورة للبيع',isArchived:false,enrolledLessonIds:['one'],totalLessons:1,completedLessons:0,progressPercent:0},{id:'archive',title:'دورة مؤرشفة',isArchived:true,totalLessons:1,completedLessons:0,progressPercent:0}]}:{}}))as typeof api.get;
 try{await withRenderedDom(()=> <MyCourses/>,async window=>{
 assert.ok(window.document.querySelector('a[href="/courses/selling"]'));
 assert.ok(window.document.querySelector('a[href="/my-courses/archive"]'));
 });}finally{api.get=original;}
});
