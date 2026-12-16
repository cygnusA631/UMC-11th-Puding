import base64,datetime,json,os,subprocess,time
from aws_helpers import *
kind=__import__('sys').argv[1]
assert kind in ['cpu','memory']
state=json.loads((ROOT/'.state.json').read_text())
# Check authorization before injecting any stress. DryRunOperation means allowed.
try:
 aws('ec2','run-instances','--launch-template',f"LaunchTemplateName=umc-app-lt,Version={state['launchTemplateVersion']}",'--subnet-id','subnet-00160e371b1a1e19c','--dry-run')
except RuntimeError as error:
 if 'DryRunOperation' not in str(error):raise
if kind=='memory':
 raise SystemExit('Memory experiment needs a separately sized host and a measured baseline/target; current 1 GiB setup has insufficient safe headroom.')
initial=ids()
stress=base64.b64encode((ROOT/'ops/stress.py').read_bytes()).decode()
commands=[f"echo '{stress}' | base64 -d >/opt/resilience/stress.py",f"systemd-run --unit=resilience-stress-{kind} --property=RuntimeMaxSec=425 /usr/bin/python3 /opt/resilience/stress.py {kind} 420"]
ssm(initial,commands)
env={**os.environ,'TEST_BASE_URL':state['baseUrl'],'TEST_LABEL':'scale-'+kind,'TEST_RPS':'5','TEST_DURATION_SEC':'600'}
log=(ROOT/'results'/f'scale-{kind}.log').open('w')
probe=subprocess.Popen(['node','load-test.mjs'],cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT)
observations=[]
try:
 for i in range(24):
  group=j('autoscaling','describe-auto-scaling-groups','--auto-scaling-group-names','umc-asg')['AutoScalingGroups'][0]
  targets=j('elbv2','describe-target-health','--target-group-arn',state['targetGroup'])['TargetHealthDescriptions']
  row={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'desired':group['DesiredCapacity'],'instances':[{'id':x['InstanceId'],'state':x['LifecycleState']} for x in group['Instances']],'targets':[{'id':x['Target']['Id'],'state':x['TargetHealth']['State']} for x in targets]}
  observations.append(row);print(json.dumps(row),flush=True)
  (ROOT/'results'/f'scale-{kind}-events.json').write_text(json.dumps(observations,indent=2))
  if group['DesiredCapacity'] >= 3 and sum(t['TargetHealth']['State']=='healthy' for t in targets)>=3:
   print('SCALE_OUT_HEALTHY',flush=True)
   break
  time.sleep(25)
 if probe.poll() is None:
  try:probe.wait(timeout=90)
  except subprocess.TimeoutExpired:probe.send_signal(__import__('signal').SIGINT);probe.wait(timeout=15)
finally:
 for instance in initial:
  try:ssm([instance],[f'systemctl stop resilience-stress-{kind}.service || true'])
  except Exception:pass
 if probe.poll() is None:probe.terminate()
 log.close()
