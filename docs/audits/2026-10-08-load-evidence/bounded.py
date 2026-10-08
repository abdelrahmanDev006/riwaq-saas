import concurrent.futures as cf
import json, math, pathlib, shlex, subprocess, threading, time, urllib.request, urllib.error

out = pathlib.Path(__file__).parent
stop = threading.Event()
samples = []
remote = '''import json,time
def cpu():
 a=list(map(int,open('/proc/stat').readline().split()[1:9]));return sum(a),a[3]+a[4],a[7]
p=cpu()
for i in range(30):
 time.sleep(2);q=cpu();d=q[0]-p[0]
 m={x.split(':')[0]:int(x.split()[1]) for x in open('/proc/meminfo') if ':' in x}
 print(json.dumps({'time':time.time(),'cpu_pct':round(100*(1-(q[1]-p[1])/d),2),'steal_pct':round(100*(q[2]-p[2])/d,2),'available_mib':round(m['MemAvailable']/1024)}),flush=True);p=q
'''
proc = subprocess.Popen(['ssh','-o','BatchMode=yes','-o','ConnectTimeout=10','root@167.86.121.94','python3 -u -c '+shlex.quote(remote)],stdout=subprocess.PIPE,text=True)
def monitor():
 for line in proc.stdout:
  try:
   s=json.loads(line);samples.append(s)
   if s['cpu_pct']>85 or s['available_mib']<1024:stop.set()
  except ValueError:stop.set()
thread=threading.Thread(target=monitor,daemon=True);thread.start()
urls=['https://riwaq-academy.org/','https://the-eagle.riwaq-academy.org/','https://riwaq-academy.org/pricing','https://api.riwaq-academy.org/health']
def req(i):
 u=urls[i%len(urls)];t=time.monotonic()
 try:
  with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Riwaq-owner-bounded-load-check/1.0'}),timeout=3) as r:
   status=r.status;size=len(r.read(1024*1024))
 except urllib.error.HTTPError as e:status=e.code;size=0
 except Exception:status=0;size=0
 elapsed=time.monotonic()-t
 if status>=500 or status==0 or elapsed>2:stop.set()
 return {'route':u,'status':status,'ms':round(elapsed*1000,2),'bytes':size}
stages=[]
try:
 with cf.ThreadPoolExecutor(max_workers=10) as pool:
  for rate in [5,15,30]:
   if stop.is_set():break
   futures=[];start=time.monotonic();skipped=0
   for i in range(rate*10):
    if stop.is_set():break
    time.sleep(max(0,start+i/rate-time.monotonic()))
    if sum(not f.done() for f in futures)>=10:skipped+=1;continue
    futures.append(pool.submit(req,i))
   rows=[f.result() for f in futures];vals=sorted(r['ms'] for r in rows)
   statuses={str(code):sum(r['status']==code for r in rows) for code in sorted({r['status'] for r in rows})}
   s={'target_rps':rate,'duration_s':round(time.monotonic()-start,2),'requests':len(rows),'skipped_concurrency_cap':skipped,'statuses':statuses,'p50_ms':vals[math.ceil(len(vals)*.5)-1] if vals else None,'p95_ms':vals[math.ceil(len(vals)*.95)-1] if vals else None,'max_ms':max(vals) if vals else None,'rows':rows}
   stages.append(s);print(json.dumps({k:v for k,v in s.items() if k!='rows'}),flush=True)
   if any(r['status']!=200 for r in rows):stop.set()
   if not samples:stop.set()
finally:
 proc.terminate();proc.wait(timeout=10);thread.join(timeout=5)
report={'utc_date':'2026-10-08','scope':'Unauthenticated public GET only; no assets, video, login, quiz or writes','duration_per_stage_s':10,'stop_triggered':stop.is_set(),'stages':stages,'server_samples':samples,'limits':{'max_concurrency':10,'cpu_stop_pct':85,'available_memory_stop_mib':1024,'request_latency_stop_ms':2000,'request_timeout_s':3}}
(out/'results.json').write_text(json.dumps(report,indent=2))
print(json.dumps({'stop_triggered':stop.is_set(),'resource_samples':len(samples),'peak_cpu_pct':max((s['cpu_pct'] for s in samples),default=None),'min_available_mib':min((s['available_mib'] for s in samples),default=None),'max_steal_pct':max((s['steal_pct'] for s in samples),default=None)}),flush=True)
