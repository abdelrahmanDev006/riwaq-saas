'use strict';
// Separate probe: deliberately does not import or change the main workload runner.
const fs=require('node:fs'),https=require('node:https'),{performance}=require('node:perf_hooks');
const e=process.env;
if(Number(e.LOAD_PORT||17443)!==17443||!e.LOAD_CA||!e.LOAD_OUTPUT||!e.LOAD_STOP_FILE)throw Error('Missing isolated public probe configuration');
fs.mkdirSync(e.LOAD_OUTPUT,{recursive:true,mode:0o700});
const agent=new https.Agent({keepAlive:true,maxSockets:10,ca:fs.readFileSync(e.LOAD_CA)});
let signaled=false;const rows=[];
process.on('SIGINT',()=>{signaled=true;});process.on('SIGTERM',()=>{signaled=true;});
const stopped=()=>signaled||fs.existsSync(e.LOAD_STOP_FILE);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function request(route,path,host){
  if(stopped())return;
  const start=performance.now();
  await new Promise(resolve=>{
    let done=false;let deadline;
    const finish=(status,bytes,error)=>{if(done)return;done=true;clearTimeout(deadline);rows.push({route,status,bytes,error:error||null,ms:performance.now()-start});resolve();};
    const req=https.request({hostname:'127.0.0.1',port:17443,servername:'riwaq-academy.org',agent,path,method:'GET',headers:{host,'accept-encoding':'identity'}},res=>{
      let bytes=0;
      res.on('data',chunk=>{bytes+=chunk.length;if(bytes>4194304){finish(res.statusCode,bytes,'payload_limit');req.destroy();}});
      res.on('end',()=>finish(res.statusCode,bytes));
      res.on('error',()=>finish(res.statusCode,bytes,'response_error'));
    });
    deadline=setTimeout(()=>{finish(0,0,'timeout_5s');req.destroy();},5000);
    req.on('error',()=>finish(0,0,'transport_error'));
    req.end();
  });
  if(!stopped())await sleep(1000);
}
function stats(values){const a=values.slice().sort((x,y)=>x-y);const p=q=>a.length?a[Math.max(0,Math.ceil(a.length*q)-1)]:null;return{count:a.length,p50:p(.5),p95:p(.95),p99:p(.99),max:a.length?a.at(-1):null};}
const start=performance.now();
(async()=>{
  let harnessError=false;
  try{
    await Promise.all(Array.from({length:10},async()=>{while(!stopped()&&performance.now()-start<30000)await request('tenant_ssr','/','load-one.riwaq-academy.org');}));
    if(!stopped())await request('public_api_after_ssr','/api/v1/public/tenants/load-one','api.riwaq-academy.org');
  }catch{harnessError=true;}
  finally{
    agent.destroy();
    const elapsedSeconds=(performance.now()-start)/1000;
    const complete=!stopped()&&!harnessError&&elapsedSeconds>=30&&rows.some(r=>r.route==='public_api_after_ssr');
    const failed=r=>r.status<200||r.status>=300||Boolean(r.error);
    const summary={createdAt:new Date().toISOString(),profile:'isolated_public_ssr',virtualUsers:10,plannedSeconds:30,elapsedSeconds,completed:complete,stopped:stopped(),outcome:!complete?'incomplete':rows.some(failed)?'failed':'passed',rateLimitReset:false,authentication:'anonymous; no login or fixture sessions',routes:{},requests:rows};
    for(const route of ['tenant_ssr','public_api_after_ssr']){const subset=rows.filter(r=>r.route===route);summary.routes[route]={...stats(subset.map(r=>r.ms)),statuses:subset.reduce((counts,r)=>(counts[r.status]=(counts[r.status]||0)+1,counts),{}),offeredRequestRps:subset.length/elapsedSeconds,achievedResponseRps:subset.filter(r=>r.status&&!r.error).length/elapsedSeconds,failedRequests:subset.filter(failed).length,errorRate:subset.length?subset.filter(failed).length/subset.length:null};}
    fs.writeFileSync(`${e.LOAD_OUTPUT}/public-results-${Date.now()}.json`,JSON.stringify(summary,null,2),{mode:0o600});
    console.log(JSON.stringify({stage:summary.profile,completed:complete,outcome:summary.outcome,requests:rows.length,elapsedSeconds}));
    if(summary.outcome!=='passed')process.exitCode=1;
  }
})();
