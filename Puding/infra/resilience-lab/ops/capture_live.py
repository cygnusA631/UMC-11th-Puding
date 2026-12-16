from aws_helpers import *
import sys
label=sys.argv[1]
command="""python3 - <<'REMOTE'
import urllib.request,time,json
peak={}
for i in range(100):
 try:
  text=urllib.request.urlopen('http://127.0.0.1:3000/actuator/prometheus',timeout=2).read().decode()
  for line in text.splitlines():
   if line.startswith(('hikaricp_connections_active{','hikaricp_connections_pending{','hikaricp_connections_timeout_total{','process_cpu_usage{')):
    key=line.split('{')[0];value=float(line.rsplit(' ',1)[1]);peak[key]=max(peak.get(key,0),value)
 except Exception:pass
 time.sleep(1)
print(json.dumps(peak))
REMOTE"""
r=ssm(ids(),[command],timeout=150)
(ROOT/'results'/f'{label}-live-peaks.json').write_text(json.dumps(r,indent=2))
print('Live peaks saved',label)
