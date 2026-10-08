import json,pathlib,subprocess,time,urllib.request,os
root=pathlib.Path('/opt/riwaq-load/20261008-b3b4a92');(root/'watchdog.pid').write_text(str(os.getpid()))
group=subprocess.check_output(['systemctl','show','riwaq-load.slice','--property=ControlGroup','--value'],text=True).strip();cg=pathlib.Path('/sys/fs/cgroup'+group)
def stat():
 a=list(map(int,open('/proc/stat').readline().split()[1:9]));return sum(a),a[3]+a[4]
def kv(file):
 return {x.split()[0]:int(x.split()[1]) for x in (cg/file).read_text().splitlines()}
prev=stat();cpu_bad=0;health_bad=0;tprev=time.monotonic();cprev=kv('cpu.stat')['usage_usec']
for i in range(400):
 time.sleep(3);now=stat();d=now[0]-prev[0];cpu=100*(1-(now[1]-prev[1])/d);prev=now
 mem={x.split(':')[0]:int(x.split()[1]) for x in open('/proc/meminfo') if ':' in x};cur=kv('cpu.stat');elapsed=time.monotonic()-tprev;test_cpu=(cur['usage_usec']-cprev)/1e6/elapsed*100;cprev=cur['usage_usec'];tprev=time.monotonic()
 s={'utc_epoch':time.time(),'host_cpu_pct':round(cpu,2),'host_available_mib':round(mem['MemAvailable']/1024),'test_cpu_core_pct':round(test_cpu,2),'test_memory_mib':round(int((cg/'memory.current').read_text())/1048576),'test_throttle_count':cur.get('nr_throttled',0),'test_memory_events':kv('memory.events')}
 cpu_bad=cpu_bad+1 if cpu>85 else 0
 if i%5==0:
  start=time.monotonic()
  try:
   with urllib.request.urlopen(urllib.request.Request('https://api.riwaq-academy.org/health',headers={'User-Agent':'Riwaq-owner-bounded-load-check/1.0'}),timeout=2) as r:body=json.load(r);okay=r.status==200 and body.get('status')=='healthy'
  except Exception:okay=False
  latency=time.monotonic()-start;s.update(production_healthy=okay,production_health_ms=round(latency*1000));health_bad=health_bad+1 if not okay or latency>1.5 else 0
 reason='host_cpu_sustained' if cpu_bad>=3 else 'production_health' if health_bad>=2 else 'host_memory_low' if s['host_available_mib']<1024 else None
 if reason:
  s['stop_reason']=reason;(root/'watchdog-stop').write_text(reason);subprocess.run(['docker','compose','-p','riwaq-load-20261008','-f',str(root/'docker-compose.yml'),'stop'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 print(json.dumps(s),flush=True)
 if reason:break
