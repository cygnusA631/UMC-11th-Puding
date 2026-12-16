import json,sys,datetime
from aws_helpers import *
label=sys.argv[1]
records=ssm(ids(),["curl -fsS http://127.0.0.1:3000/actuator/prometheus | grep -E '^hikaricp_connections_(active|pending|max|timeout)|^process_cpu_usage|^http_server_requests_seconds_(count|sum).*uri=\"/movie-records\"'",'free -m','curl -fsS http://127.0.0.1:3000/actuator/health/readiness'])
out={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'records':records}
(ROOT/'results'/f'{label}-snapshot.json').write_text(json.dumps(out,indent=2))
print('Saved',label,len(records),'instances')
