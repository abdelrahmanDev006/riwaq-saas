import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHmac } from 'node:crypto';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { JSDOM } from 'jsdom';

// Actual Next request context and React request cache, backed by a real HTTP API.
test('public SSR forwards signed real IP/cookies, deduplicates metadata/page, isolates requests and renders outages', {timeout:120000}, async () => {
  const secret='integration-test-dedicated-key-32-bytes';
  const calls: { url:string; headers:IncomingHttpHeaders }[]=[];
  let status=200;
  const api=createServer((req,res)=>{
    calls.push({url:req.url!,headers:req.headers}); res.statusCode=status;
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify({tenant:{name:'Test Academy',subdomain:'academy',teacher:null,courses:[]},course:{id:'course',title:'Test course',description:'Course',price:0,thumbnailUrl:null,modules:[]}}));
  });
  api.listen(0,'127.0.0.1'); await once(api,'listening');
  const addr=api.address(); assert.ok(addr&&typeof addr!=='string');
  const frontend=path.resolve('apps/frontend');
  let logs='';
  const child=spawn(process.execPath,[path.resolve('node_modules/next/dist/bin/next'),'dev','--port','3107','--hostname','127.0.0.1'],{cwd:frontend,env:{...process.env,NODE_ENV:'development',INTERNAL_API_URL:`http://127.0.0.1:${addr.port}/api/v1`,SSR_PROXY_SECRET:secret},stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',b=>{logs+=b}); child.stderr.on('data',b=>{logs+=b});
  const fetchPage=(url='/',ip='192.0.2.40',cookie='visitor=a')=>fetch(`http://academy.localhost:3107${url}`,{headers:{host:'academy.localhost:3107','x-forwarded-host':'academy.localhost:3107','x-real-ip':ip,cookie},signal:AbortSignal.timeout(60000)});
  try {
    for(let i=0;i<100;i++) {
      if(logs.includes('Ready in')) break;
      if(child.exitCode!==null) throw new Error(logs);
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    for (const url of ['/', '/courses/course']) {
      calls.length=0;
      const res=await fetchPage(url); const html=await res.text();
      assert.equal(res.status,200,logs); assert.ok(/Test (Academy|course)/.test(html), `Expected tenant render; calls=${JSON.stringify(calls)}; ${logs}`);
      assert.equal(calls.length,1,`metadata/page requests: ${JSON.stringify(calls)}`);
      const dom=new JSDOM(html);
      try {
        assert.equal(dom.window.document.querySelectorAll('link[rel="icon"]').length,2,'exactly one ICO/PNG family, with no manual or App Router duplicates');
        assert.equal(dom.window.document.title,url==='/'?'Test Academy':'Test course | Test Academy');
      } finally {dom.window.close();}

      const call=calls[0]; assert.equal(call.headers.cookie,'visitor=a',JSON.stringify({calls,redirected:res.redirected,url:res.url})+logs); assert.equal(call.headers['x-riwaq-ssr-ip'],'192.0.2.40');
      assert.equal(call.headers['x-riwaq-ssr-signature'],createHmac('sha256',secret).update(`GET\n${call.url}\n192.0.2.40\n${call.headers['x-riwaq-ssr-timestamp']}`).digest('hex'));
    }
    calls.length=0; await (await fetchPage('/','192.0.2.41','visitor=b')).text();
    assert.equal(calls.length,1); assert.equal(calls[0].headers.cookie,'visitor=b'); assert.equal(calls[0].headers['x-riwaq-ssr-ip'],'192.0.2.41');
    for(const code of [429,500]) {
      status=code;
      for(const url of ['/', '/courses/course']) {
        calls.length=0; const res=await fetchPage(url); const html=await res.text();
        assert.match(html,/الخدمة غير متاحة مؤقتاً/); assert.match(html,/إعادة المحاولة/); assert.doesNotMatch(html,/الأكاديمية غير موجودة|الدورة غير موجودة/); assert.equal(calls.length,1);
      }
      const sitemap=await fetchPage('/sitemap.xml'); assert.equal(sitemap.status,503); assert.equal(sitemap.headers.get('cache-control'),'no-store');
    }
    status=404; assert.equal((await fetchPage('/')).status,404);
  } finally {child.kill('SIGTERM'); api.close();}
});
