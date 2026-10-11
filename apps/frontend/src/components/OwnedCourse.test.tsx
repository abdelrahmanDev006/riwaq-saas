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
