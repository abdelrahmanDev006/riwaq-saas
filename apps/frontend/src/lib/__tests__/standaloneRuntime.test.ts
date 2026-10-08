import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const frontend=path.resolve('apps/frontend');
const docker=readFileSync(path.join(frontend,'Dockerfile'),'utf8');
const cmd=JSON.parse(docker.match(/^CMD (\[.*\])$/m)![1]) as string[];
const standalone=path.join(frontend,cmd[cmd.length-1]);
async function launch(target: string, secret: string | undefined, jwt?: string) {
  const env: NodeJS.ProcessEnv={...process.env,NODE_ENV:'production',HOSTNAME:'127.0.0.1',PORT:'3117',SSR_PROXY_SECRET:secret,JWT_SECRET:jwt};
  if(secret===undefined) delete env.SSR_PROXY_SECRET;
  if(jwt===undefined) delete env.JWT_SECRET;
  const child=spawn(process.execPath,[...cmd.slice(1,-1),target],{cwd:frontend,env,stdio:['ignore','pipe','pipe']});
  let output='';
  child.stdout.on('data',b=>{output+=b}); child.stderr.on('data',b=>{output+=b});
  let started=false;
  const closed=new Promise<number|null>(resolve=>child.once('close',resolve));
  try {
    for(let i=0;i<100;i++) {
      if(child.exitCode!==null) break;
      if(/Ready in|HARNESS_READY/.test(output)) {started=true;break;}
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    if(started) child.kill('SIGTERM');
    else if(child.exitCode===null) child.kill('SIGKILL');
    const code=await closed;
    return {started,code,output};
  } finally {if(child.exitCode===null) child.kill('SIGKILL');}
}
test('Docker standalone startup rejects weak runtime key before listening', {skip:!existsSync(standalone),timeout:15000}, async()=>{
  const result=await launch(standalone,'weak-SSR-runtime-key');
  assert.equal(result.started,false,result.output);
  assert.equal(result.code,1,result.output);
  assert.match(result.output,/SSR_PROXY_SECRET/);
  assert.doesNotMatch(result.output,/weak-SSR-runtime-key/);
  for (const secret of [undefined, 'dedicated-valid-runtime-secret-32-bytes']) {
    const accepted = await launch(standalone, secret);
    assert.equal(accepted.started, true, accepted.output);
    assert.doesNotMatch(accepted.output, /SSR_PROXY_SECRET must/);
  }
});
test('Docker startup process harness validates keys, preserves host/port and receives SIGTERM directly', {timeout:30000}, async()=>{
  const dir=mkdtempSync(path.join(os.tmpdir(),'riwaq-standalone-'));
  const fixture=path.join(dir,'server.cjs');
  writeFileSync(fixture,`const server=require('node:http').createServer((_req,res)=>res.end('ok'));
server.listen(process.env.PORT,process.env.HOSTNAME,()=>console.log('HARNESS_READY '+server.address().address+':'+server.address().port));
process.on('SIGTERM',()=>{console.log('HARNESS_SIGTERM');server.close(()=>process.exit(0))});`);
  try {
    for(const secret of ['weak-SSR-runtime-key','x'.repeat(32)]) {
      const result=await launch(fixture,secret,secret);
      assert.equal(result.started,false,result.output);
      assert.equal(result.code,1,result.output);
      assert.doesNotMatch(result.output,new RegExp(secret));
    }
    for(const secret of [undefined,'dedicated-valid-runtime-secret-32-bytes']) {
      const result=await launch(fixture,secret);
      assert.equal(result.started,true,result.output);
      assert.match(result.output,/HARNESS_READY 127\.0\.0\.1:3117/);
      assert.match(result.output,/HARNESS_SIGTERM/);
      assert.equal(result.code,0,result.output);
    }
  } finally {rmSync(dir,{recursive:true,force:true});}
});
