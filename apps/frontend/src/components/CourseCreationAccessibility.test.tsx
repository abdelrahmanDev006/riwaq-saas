import assert from 'node:assert/strict';
import test from 'node:test';
import { act } from 'react';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import CoursesListPage from '../app/[tenant]/dashboard/courses/page';
import api from '../lib/api';
import { withRenderedDom } from './test-utils/dom';

test('course creation fields expose their visible labels to assistive technology', async () => {
  const originalGet=api.get;
  api.get=(async (url: string)=>({data:url==='/tenant/stats'
    ? {tenant:{plan:'ULTRA'},usage:{coursesLimit:999}}
    : {courses:[],meta:{page:1,limit:50,total:0}}})) as typeof api.get;
  const router={bfcacheId:'test-router',back(){},forward(){},refresh(){},hmrRefresh(){},push(){},replace(){},async prefetch(){}};
  try {
    await withRenderedDom(()=> <AppRouterContext.Provider value={router}><CoursesListPage /></AppRouterContext.Provider>, async window=>{
      const button=Array.from(window.document.querySelectorAll('button')).find(b=>b.textContent?.includes('إضافة محاضرة جديدة'));
      assert.ok(button);await act(async()=>button.click());
      for(const text of ['عنوان المحاضرة أو الكورس *','وصف المحاضرة (اختياري)','سعر المحاضرة (بالجنيه المصري)']){
        const label=Array.from(window.document.querySelectorAll('label')).find(l=>l.textContent===text);
        assert.ok(label?.control,`visible label must identify its field: ${text}`);
        assert.ok(label.control instanceof window.HTMLInputElement || label.control instanceof window.HTMLTextAreaElement);
      }
    });
  } finally {api.get=originalGet;}
});
