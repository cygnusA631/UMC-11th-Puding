import json,sys,time,urllib.request
from aws_helpers import *
pool=int(sys.argv[1]); optimized=sys.argv[2]
assert pool in [10,20] and optimized in ['true','false']
state=json.loads((ROOT/'.state.json').read_text());tg=state['targetGroup']
aws('ssm','put-parameter','--name','/umc/app/resilience-pool-size','--type','String','--value',str(pool),'--overwrite')
aws('ssm','put-parameter','--name','/umc/app/resilience-optimized','--type','String','--value',optimized,'--overwrite')
for instance in ids():
 print('Switching',instance,flush=True)
 # Comparison variants are switched only between runs, with no test traffic active.
 ssm([instance],[f"sed -i 's/^DB_POOL_SIZE=.*/DB_POOL_SIZE={pool}/;s/^LAB_OPTIMIZED_WRITE=.*/LAB_OPTIMIZED_WRITE={optimized}/' /opt/resilience/app.env",'systemctl restart resilience',"for i in $(seq 1 60); do if curl -fsS http://127.0.0.1:3000/actuator/health/readiness >/dev/null; then exit 0; fi; sleep 2; done; exit 1"])
 aws('elbv2','register-targets','--target-group-arn',tg,'--targets',f'Id={instance}')
 aws('elbv2','wait','target-in-service','--target-group-arn',tg,'--targets',f'Id={instance}')
print('Variant ready',pool,optimized,flush=True)
