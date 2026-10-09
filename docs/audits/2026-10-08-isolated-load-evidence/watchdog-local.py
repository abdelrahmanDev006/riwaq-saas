import json,pathlib,subprocess
root=pathlib.Path(__file__).parent
with (root/'metrics.jsonl').open('w') as out:
 p=subprocess.Popen(['ssh','-o','BatchMode=yes','-o','ServerAliveInterval=10','root@167.86.121.94','python3 -u /opt/riwaq-load/20261008-b3b4a92/watchdog-server.py'],stdout=subprocess.PIPE,text=True)
 try:
  for line in p.stdout:
   out.write(line);out.flush()
   s=json.loads(line)
   if s.get('stop_reason'):(root/'watchdog-stop').write_text(s['stop_reason'])
 finally:
  if not (root/'watchdog-finished').exists():(root/'watchdog-stop').write_text('watchdog disconnected')
  p.terminate()
