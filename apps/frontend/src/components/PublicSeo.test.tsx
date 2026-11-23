import assert from 'node:assert/strict';
import test from 'node:test';
import {NextRequest} from 'next/server';
import middleware from '../middleware';
import {generateMetadata as academyMetadata} from '../app/[tenant]/page';
import {generateMetadata as courseMetadata} from '../app/[tenant]/courses/[courseId]/page';
import {GET as sitemap} from '../app/sitemap.xml/route';
import {getPlatformJsonLd} from '../lib/platformJsonLd';

for(const host of ['riwaq-academy.org','academy.riwaq-academy.org']) {
 for(const path of ['/login','/register','/forgot-password','/reset-password','/payment-result']) test(`${host}${path} is excluded from search but remains accessible`,()=>{
  const result=middleware(new NextRequest(`https://${host}${path}`,{headers:{host}}));
  assert.equal(result.status,200);assert.match(result.headers.get('x-robots-tag')||'',/noindex/);
 });
 test(`${host} public pages remain indexable`,()=>{
  for(const path of ['/','/terms','/privacy','/payment-policy']) {
   const result=middleware(new NextRequest(`https://${host}${path}`,{headers:{host}}));
   assert.doesNotMatch(result.headers.get('x-robots-tag')||'',/noindex/);
  }
 });
}
const teacher={firstName:'أحمد',lastName:'Ali',avatarUrl:'https://example.org/teacher.png'};
const fixture={tenant:{name:'أكاديمية أحمد',subdomain:'academy',teacher,courses:[]},course:{id:'course',title:'رياضيات',description:'<p>شرح الرياضيات</p>\n واختبارات تفاعلية',thumbnailUrl:'https://example.org/course.jpg',price:100,isPublished:true,modules:[]}};
async function withApi<T>(data:unknown,fn:()=>Promise<T>):Promise<T>{const original=globalThis.fetch;globalThis.fetch=(async()=>new Response(JSON.stringify(data),{status:200})) as typeof fetch;try{return await fn();}finally{globalThis.fetch=original;}}
test('academy has an absolute concise identity rather than inheriting the platform title template',async()=>withApi(fixture,async()=>{
 const m=await academyMetadata({params:Promise.resolve({tenant:'academy'})});
 assert.deepEqual(m.title,{absolute:'أكاديمية أحمد | أحمد Ali'});
 assert.equal(m.alternates?.canonical,'https://academy.riwaq-academy.org');
}));
test('course icon identifies its academy, not its course thumbnail',async()=>withApi(fixture,async()=>{
 const m=await courseMetadata({params:Promise.resolve({tenant:'academy',courseId:'course'})});
 assert.deepEqual(m.title,{absolute:'رياضيات | أكاديمية أحمد'});
 assert.equal(m.icons && typeof m.icons==='object' && 'icon' in m.icons ? m.icons.icon:null,teacher.avatarUrl);
 assert.equal(m.description,'شرح الرياضيات واختبارات تفاعلية');
 assert.match(JSON.stringify(m.openGraph),/course\.jpg/);
}));
test('custom academy and course titles are honored without extra platform branding',async()=>withApi({...fixture,tenant:{...fixture.tenant,metaTitle:'مدرس الرياضيات',metaDescription:'وصف أكاديمية خاص'},course:{...fixture.course,metaTitle:'كورس خاص',metaDescription:'وصف كورس خاص',isPublished:false}},async()=>{
 const a=await academyMetadata({params:Promise.resolve({tenant:'academy'})});const c=await courseMetadata({params:Promise.resolve({tenant:'academy',courseId:'course'})});
 assert.deepEqual(a.title,{absolute:'مدرس الرياضيات'});assert.equal(a.description,'وصف أكاديمية خاص');
 assert.deepEqual(c.title,{absolute:'كورس خاص'});assert.equal(c.description,'وصف كورس خاص');
 assert.equal(c.robots && typeof c.robots==='object'?c.robots.index:true,false);
}));
test('platform structured identity is concise and includes real Arabic and English brand names',()=>{
 const data=getPlatformJsonLd('https://riwaq-academy.org');
 for(const type of ['WebSite','EducationalOrganization']) {
  const item=data['@graph'].find(x=>x['@type']===type)!;
  assert.equal(item.name,'رواق');assert.match(JSON.stringify(item.alternateName),/Riwaq Academy/);assert.match(JSON.stringify(item.alternateName),/رِواق/);
 }
});
test('root sitemap lists public policy pages and keeps real modification dates stable',async()=>{
 const req=new NextRequest('https://riwaq-academy.org/sitemap.xml',{headers:{host:'riwaq-academy.org'}});
 const a=await (await sitemap(req)).text();await new Promise(r=>setTimeout(r,20));const b=await (await sitemap(req)).text();
 assert.equal(a,b,'unchanged pages cannot claim a fresh lastmod on every request');
 for(const path of ['/terms','/privacy','/payment-policy'])assert.ok(a.includes(`https://riwaq-academy.org${path}</loc>`));
 assert.doesNotMatch(a,/\/login|\/register|\/admin/);
});

test('each public policy page canonically identifies its own root or academy URL',async()=>{
 for(const path of ['terms','privacy','payment-policy']) {
  const root=await import(`../app/${path}/page`);
  assert.equal(root.metadata.alternates?.canonical,`https://riwaq-academy.org/${path}`);
  const academy=await import(`../app/[tenant]/${path}/page`);
  const metadata=await academy.generateMetadata({params:Promise.resolve({tenant:'academy'})});
  assert.equal(metadata.alternates?.canonical,`https://academy.riwaq-academy.org/${path}`);
 }
});
test('platform metadata uses a factual bilingual identity and one explicit icon family',async()=>{
 const {getPlatformMetadata}=await import('../lib/platformMetadata');const m=getPlatformMetadata('https://riwaq-academy.org');
 assert.match(JSON.stringify(m.title),/رواق/);assert.match(JSON.stringify(m.title),/Riwaq Academy/);
 assert.doesNotMatch(m.description||'',/حماية كاملة|الرائدة/);
 assert.equal(m.openGraph && typeof m.openGraph==='object' && 'siteName' in m.openGraph ? m.openGraph.siteName: null,'رواق');
 assert.equal(m.keywords,undefined);
});

test('course structured data names the actual teacher and does not fabricate lesson duration',async()=>withApi(fixture,async()=>{
 const {default:CoursePage}=await import('../app/[tenant]/courses/[courseId]/page');
 const {renderToStaticMarkup}=await import('react-dom/server');const {JSDOM}=await import('jsdom');
 const dom=new JSDOM(renderToStaticMarkup(await CoursePage({params:Promise.resolve({tenant:'academy',courseId:'course'})})));
 try {
  const data=JSON.parse(dom.window.document.querySelector('script[type="application/ld+json"]')!.textContent!);
  const course=data.find((item:{'@type':string})=>item['@type']==='Course');
  assert.equal(course.hasCourseInstance.instructor?.name,'أحمد Ali');
  assert.equal(course.hasCourseInstance.courseWorkload,undefined);
 } finally {dom.window.close();}
}));

test('temporary API outages do not advertise placeholder pages as indexable',async()=>{
 const original=globalThis.fetch;globalThis.fetch=(async()=>new Response('Unavailable',{status:503})) as typeof fetch;
 try {
  const academy=await academyMetadata({params:Promise.resolve({tenant:'academy'})});
  const course=await courseMetadata({params:Promise.resolve({tenant:'academy',courseId:'course'})});
  for(const m of [academy,course])assert.equal(m.robots && typeof m.robots==='object' ? m.robots.index:true,false);
 } finally {globalThis.fetch=original;}
});
test('teacher settings preview agrees with the default public academy title',async()=>{
 const {default:SettingsPage}=await import('../app/[tenant]/dashboard/settings/page');
 const {default:api}=await import('../lib/api');const {withRenderedDom}=await import('./test-utils/dom');
 const original=api.get;api.get=(async(url:string)=>({data:url==='/auth/me'?{user:{role:'TENANT_ADMIN'}}:{tenant:fixture.tenant,user:teacher}})) as typeof api.get;
 try {await withRenderedDom(()=> <SettingsPage/>,async window=>{
  assert.ok(window.document.body.textContent!.includes('أكاديمية أحمد | أحمد Ali'));
 });}finally{api.get=original;}
});

test('an academy without eligible staff does not invent a teacher in metadata or structured identity',async()=>withApi({...fixture,tenant:{...fixture.tenant,teacher:null}},async()=>{
 const m=await academyMetadata({params:Promise.resolve({tenant:'academy'})});
 assert.deepEqual(m.title,{absolute:'أكاديمية أحمد'});assert.doesNotMatch(m.description||'',/للمعلّم/);
 const {default:AcademyPage}=await import('../app/[tenant]/page');const {renderToStaticMarkup}=await import('react-dom/server');const {JSDOM}=await import('jsdom');
 const dom=new JSDOM(renderToStaticMarkup(await AcademyPage({params:Promise.resolve({tenant:'academy'})})));
 try {
  const json=dom.window.document.querySelector('script[type="application/ld+json"]')!.textContent!;
  assert.doesNotMatch(json,/للمعلّم/);assert.doesNotMatch(dom.window.document.body.textContent||'',/الأستاذ أكاديمية/);
  assert.doesNotMatch(dom.window.document.body.innerHTML,/معلم معتمد وموثق/);
 }finally{dom.window.close();}
}));
