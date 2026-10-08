'use strict';
const fs=require('node:fs'), https=require('node:https'), {performance}=require('node:perf_hooks');
const e=process.env;
const fixture=JSON.parse(fs.readFileSync(e.LOAD_FIXTURE,'utf8'));
if(fixture.version!==1||fixture.students.length!==400||fixture.tenants.length!==2) throw Error('Invalid synthetic fixture');
const port=Number(e.LOAD_PORT||17443); if(port!==17443) throw Error('Only isolated tunnel port 17443 allowed');
if(!e.LOAD_CA||!e.LOAD_OUTPUT||!e.LOAD_STOP_FILE) throw Error('Missing load configuration');
fs.mkdirSync(e.LOAD_OUTPUT,{recursive:true,mode:0o700});
const agent=new https.Agent({keepAlive:true,maxSockets:450,ca:fs.readFileSync(e.LOAD_CA)});
const rows=[], assertions=[], stages=[], submitted=new Set(); let stopped=false, lag=[];
const stopping=()=>stopped||fs.existsSync(e.LOAD_STOP_FILE);
process.on('SIGINT',()=>{stopped=true;}); process.on('SIGTERM',()=>{stopped=true;});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let tick=performance.now(); const timer=setInterval(()=>{const now=performance.now();lag.push(Math.max(0,now-tick-100));tick=now;},100);
function rawRequest(stage,label,path,user,opts={}) {
  if(stopping()) return Promise.resolve({status:0,json:{},headers:{},bytes:0});
  if(!path.startsWith('/')||path.startsWith('//')) throw Error('Only origin-relative request paths allowed');
  const tenant=user?fixture.tenants[user.tenant??0]:fixture.tenants[0];
  const body=opts.body===undefined?undefined:JSON.stringify(opts.body);
  const headers={host:opts.host||'api.riwaq-academy.org','accept-encoding':'identity',...(user?{'x-tenant-subdomain':tenant.subdomain,authorization:`Bearer ${user.token}`}:{}) ,...opts.headers};
  if(body){headers['content-type']='application/json';headers['content-length']=Buffer.byteLength(body);}
  const start=performance.now();
  return new Promise(resolve=>{
    let done=false; const finish=(result,error)=>{if(done)return;done=true;clearTimeout(deadline);rows.push({stage,route:label,ms:performance.now()-start,status:result.status||0,bytes:result.bytes||0,error:error||null});resolve(result);};
    const r=https.request({hostname:'127.0.0.1',port,servername:'riwaq-academy.org',agent,path,method:opts.method||'GET',headers},res=>{
      let bytes=0;const chunks=[];
      res.on('data',chunk=>{bytes+=chunk.length;if(bytes>4194304){r.destroy();finish({status:res.statusCode,bytes,json:{},headers:res.headers},'payload_limit');}else chunks.push(chunk);});
      res.on('end',()=>{let json={};try{json=JSON.parse(Buffer.concat(chunks).toString());}catch{}finish({status:res.statusCode,bytes,json,headers:res.headers});});
      res.on('error',()=>finish({status:res.statusCode,bytes,json:{},headers:res.headers},'response_error'));
    });
    const deadline=setTimeout(()=>{r.destroy();finish({status:0,json:{},headers:{},bytes:0},'timeout_5s');},5000);
    r.on('error',()=>finish({status:0,json:{},headers:{},bytes:0},'transport_error'));
    if(body)r.write(body);r.end();
  });
}
async function request(...args){if(stopping())return {status:0,json:{},headers:{},bytes:0};const result=await rawRequest(...args);if(!stopping())await sleep(1000);return result;}
function check(name,ok){assertions.push({name,passed:Boolean(ok)});return Boolean(ok);}
function sessionCookies(response,old=''){const jar=new Map(old.split('; ').filter(Boolean).map(v=>{const i=v.indexOf('=');return[v.slice(0,i),v.slice(i+1)];}));for(const line of response.headers['set-cookie']||[]){const pair=line.split(';')[0],i=pair.indexOf('=');jar.set(pair.slice(0,i),pair.slice(i+1));}return [...jar].map(([k,v])=>`${k}=${v}`).join('; ');}
const api='/api/v1';
async function csrf(user,stage){const r=await request(stage,'csrf',api+'/auth/csrf',user);const token=r.headers['x-csrf-token'];check(`${stage} CSRF status and token`,r.status===200&&typeof token==='string'&&token.length>0);return{cookie:sessionCookies(r),...(typeof token==='string'&&token.length>0?{'x-csrf-token':token}:{})};}
async function smoke(){
  for(let i=0;i<10&&!stopping();i++){
    const u=i<2?{...fixture.tenants[i].teacher,tenant:i}:fixture.students[i-2];
    const r=await request('smoke','password_login',api+'/auth/login',u,{method:'POST',headers:await csrf(u,'smoke'),body:{email:u.email,password:fixture.password}});
    check(`real password login ${i+1}`,r.status===200);
    if(i===0){const cookies=sessionCookies(r);const me=await request('smoke','cookie_me',api+'/auth/me',null,{headers:{cookie:cookies}});check('secure HttpOnly auth cookie and cookie session',r.headers['set-cookie']?.some(c=>c.includes('Secure')&&c.includes('HttpOnly')&&c.includes('riwaq_token='))&&me.status===200);}
  }
  for(const t of fixture.tenants){if(stopping())return;const u=fixture.students.find(s=>fixture.tenants[s.tenant].id===t.id);const headers=await csrf(u,'smoke');
    for(const [label,path] of [['courses',`${api}/courses`],['course',`${api}/courses/${t.courseId}`],['quiz',`${api}/lessons/${t.lessonId}/quiz`],['stream',`${api}/lessons/${t.lessonId}/stream-url`],['dashboard',`${api}/progress/dashboard`]]){const r=await request('smoke',label,path,u);check(`${t.subdomain} enrolled ${label}`,r.status===200);}
    const deny=await request('smoke','cross_tenant',api+'/courses',u,{headers:{'x-tenant-subdomain':fixture.tenants[1-u.tenant].subdomain}});check('cross tenant denied',deny.status===403);
    const noCsrf=await request('smoke','csrf_denial',`${api}/progress/lessons/${t.lessonId}/watch`,u,{method:'POST',body:{watchedSeconds:1}});check('missing CSRF denied',noCsrf.status===403);
    const write=await request('smoke','progress_write',`${api}/progress/lessons/${t.lessonId}/watch`,u,{method:'POST',headers,body:{watchedSeconds:30,duration:120}});check('CSRF progress accepted',write.status===200);
    const persisted=await request('smoke','progress_verify',`${api}/progress/courses/${t.courseId}`,u);check('progress persisted',persisted.json.progress?.some(p=>p.lessonId===t.lessonId&&p.watchedSeconds>=30));
    if(u.tenant===1){const teacher={...t.teacher,tenant:1};const frozen=await request('smoke','frozen_teacher',api+'/courses',teacher,{method:'POST',headers:await csrf(teacher,'smoke'),body:{title:'Blocked',price:1}});check('expired teacher mutations denied',frozen.status===403&&frozen.json.code==='ACADEMY_SUBSCRIPTION_EXPIRED');}
  }
  if(stopping())return;const landing=await request('smoke','tenant_ssr','/',null,{host:'load-one.riwaq-academy.org'});check('tenant SSR returns 200',landing.status===200);
}
async function profile(name,vu,seconds,storage=false){
  const start=performance.now(),lagStart=lag.length,rowStart=rows.length,assertionStart=assertions.length; let offered=0;
  await Promise.all(Array.from({length:vu},async(_,i)=>{const u=fixture.students[i],t=fixture.tenants[u.tenant];let n=0;const headers=storage?null:await csrf(u,name);let signed;
    while(!stopping()&&performance.now()-start<seconds*1000){offered++;let r;
      if(storage){if(!signed){r=await request(name,'stream_url',`${api}/lessons/${t.lessonId}/stream-url`,u);try{const url=new URL(r.json.streamUrl);if(url.host!=='minio:9000')throw Error();signed=url.pathname+url.search;}catch{check('isolated media URL',false);break;}}r=await request(name,n%2?'media_full':'media_range',signed,null,{host:'minio:9000',headers:n%2?{}:{range:'bytes=0-262143'}});check('synthetic media size and range',n%2?r.status===200&&r.bytes===2097152:r.status===206&&r.bytes===262144);}
      else if(n===0){r=await request(name,'progress_write',`${api}/progress/lessons/${t.lessonId}/watch`,u,{method:'POST',headers,body:{watchedSeconds:60,duration:120}});check('load progress write accepted',r.status===200);if(r.status===200){const verify=await request(name,'progress_verify',`${api}/progress/courses/${t.courseId}`,u);check('load progress persisted',verify.json.progress?.some(p=>p.lessonId===t.lessonId&&p.watchedSeconds>=60));}}
      else if(n===1&&e.LOAD_MODE!=='tail'&&!submitted.has(u.id)){submitted.add(u.id);r=await request(name,'quiz_submit',`${api}/lessons/${t.lessonId}/quiz/submit`,u,{method:'POST',headers,body:{answers:t.answers}});check('correct quiz score 100 and passed',r.status===200&&r.json.result?.score===100&&r.json.result?.passed===true);}
      else {const routes=[['courses',api+'/courses'],['course',`${api}/courses/${t.courseId}`],['dashboard',api+'/progress/dashboard'],['quiz',`${api}/lessons/${t.lessonId}/quiz`],['stream_url',`${api}/lessons/${t.lessonId}/stream-url`],['tenant_public',`${api}/public/tenants/${t.subdomain}`]];const [label,path]=routes[n%routes.length];r=await request(name,label,path,u);}
      n++;
    }
  }));
  const elapsed=(performance.now()-start)/1000;stages.push({name,vu,plannedSeconds:seconds,elapsedSeconds:elapsed,offeredIterations:offered,offeredIterationsPerSecond:offered/elapsed,achievedRequestRps:rows.filter(r=>r.stage===name).length/elapsed,generatorLagMs:stats(lag.slice(lagStart)),stopped:stopping(),completed:!stopping()&&elapsed>=seconds,outcome:stopping()?'incomplete':rows.slice(rowStart).some(failedRequest)||assertions.slice(assertionStart).some(a=>!a.passed)?'failed':'passed'});console.log(JSON.stringify({stage:name,completed:stages.at(-1).completed,outcome:stages.at(-1).outcome,requests:rows.length-rowStart}));
}
function failedRequest(r){if(['cross_tenant','csrf_denial','frozen_teacher'].includes(r.route))return r.status!==403||Boolean(r.error);if(r.route==='login_burst')return ![401,429].includes(r.status)||Boolean(r.error);return r.status<200||r.status>=300||Boolean(r.error);}
function stats(values){const a=[...values].sort((x,y)=>x-y);const p=q=>a.length?a[Math.max(0,Math.ceil(a.length*q)-1)]:null;return{count:a.length,p50:p(.5),p95:p(.95),p99:p(.99),max:a.length?a[a.length-1]:null};}
function report(){const required=(e.LOAD_MODE==='tail'?['tail_baseline','soak_50','spike_400','recovery_25','storage_50','login_security']:e.LOAD_MODE==='smoke'?['smoke']:['smoke','step_25','step_50','step_100','step_200','step_400','soak_50','spike_400','recovery_25','storage_50','login_security']);const missing=required.filter(name=>!stages.some(s=>s.name===name&&s.completed));const outcome=stopping()||missing.length?'incomplete':rows.some(failedRequest)||assertions.some(a=>!a.passed)?'failed':'passed';const groups={};for(const r of rows){const key=`${r.stage}:${r.route}`;(groups[key]??=[]).push(r);}return{outcome,requiredPhases:required,incompletePhases:missing,createdAt:new Date().toISOString(),mode:e.LOAD_MODE||'all',authentication:fixture.authentication,quizWriteSkippedInResume:e.LOAD_MODE==='tail',realPasswordLoginAttempts:rows.filter(r=>r.route==='password_login').length,limitations:['2 MiB synthetic bytes are not playable video','VU is not concurrent students watching video','Resource limited isolated clone; no production capacity promise','One-second think time after every request, including CSRF setup and persistence verification'],stopped:stopping(),stages,assertions,assertionFailures:assertions.filter(a=>!a.passed),routes:Object.fromEntries(Object.entries(groups).map(([k,rs])=>[k,{...stats(rs.map(r=>r.ms)),offeredRequestRps:rs.length/(stages.find(s=>s.name===rs[0].stage)?.elapsedSeconds||1),achievedRequestRps:rs.filter(r=>!r.error&&r.status).length/(stages.find(s=>s.name===rs[0].stage)?.elapsedSeconds||1),failedRequests:rs.filter(failedRequest).length,errorRate:rs.filter(failedRequest).length/rs.length,statuses:rs.reduce((a,r)=>(a[r.status]=(a[r.status]||0)+1,a),{}),transportErrors:rs.filter(r=>r.error).length,successes:rs.filter(r=>r.status>=200&&r.status<300&&!r.error).length}])),requests:rows};}
(async()=>{try{const smokeStart=performance.now();if(e.LOAD_MODE==='tail'){const u=fixture.students[0];const health=await request('tail_baseline','health','/health',null);check('tail baseline health',health.status===200);const me=await request('tail_baseline','existing_session',api+'/auth/me',u);check('tail existing student session',me.status===200);await csrf(u,'tail_baseline');}else await smoke();stages.push({name:e.LOAD_MODE==='tail'?'tail_baseline':'smoke',elapsedSeconds:(performance.now()-smokeStart)/1000,completed:!stopping(),outcome:stopping()?'incomplete':rows.some(failedRequest)||assertions.some(a=>!a.passed)?'failed':'passed'});console.log(JSON.stringify({stage:stages.at(-1).name,completed:stages.at(-1).completed,outcome:stages.at(-1).outcome}));if(!stopping()&&e.LOAD_MODE!=='smoke'&&assertions.filter(a=>a.name!=='tenant SSR returns 200').every(a=>a.passed)){for(const v of(e.LOAD_MODE==='tail'?[]:[25,50,100,200,400])){await profile(`step_${v}`,v,30);if(stopping())break;}if(!stopping())await profile('soak_50',50,120);if(!stopping())await profile('spike_400',400,10);if(!stopping())await profile('recovery_25',25,30);if(!stopping())await profile('storage_50',50,10,true);if(!stopping()){const burstStart=performance.now();let blocked=0;for(let i=0;i<20&&!stopping();i++){const r=await request('login_security','login_burst',api+'/auth/login',fixture.students[i],{method:'POST',headers:await csrf(fixture.students[i],'login_security'),body:{email:fixture.students[i].email,password:'synthetic-incorrect-password'}});if(r.status===429)blocked++;}check('preserved login limiter blocks burst',blocked>0);stages.push({name:'login_security',elapsedSeconds:(performance.now()-burstStart)/1000,completed:!stopping(),outcome:stopping()?'incomplete':blocked>0?'passed':'failed'});console.log(JSON.stringify({stage:'login_security',completed:stages.at(-1).completed,outcome:stages.at(-1).outcome}));}}}catch{check('harness execution completed',false);process.exitCode=1;}finally{clearInterval(timer);agent.destroy();const output=report();fs.writeFileSync(`${e.LOAD_OUTPUT}/results-${Date.now()}.json`,JSON.stringify(output,null,2),{mode:0o600});console.log(JSON.stringify({requests:rows.length,assertionFailures:output.assertionFailures.length,stopped:output.stopped}));if(output.outcome!=='passed')process.exitCode=1;}})();
