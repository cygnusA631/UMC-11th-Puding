import json,subprocess,time,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
def aws(*args):
 p=subprocess.run(['aws','--profile','mdp','--region','ap-southeast-2',*args],capture_output=True,text=True)
 if p.returncode:raise RuntimeError(p.stderr)
 return p.stdout.strip()
def j(*args):return json.loads(aws(*args,'--output','json'))
def ids():return j('autoscaling','describe-auto-scaling-groups','--auto-scaling-group-names','umc-asg','--query','AutoScalingGroups[0].Instances[?LifecycleState==`InService`].InstanceId')
def ssm(instances,commands,timeout=600):
 cid=aws('ssm','send-command','--instance-ids',*instances,'--document-name','AWS-RunShellScript','--timeout-seconds',str(timeout),'--parameters',json.dumps({'commands':commands,'executionTimeout':[str(timeout)]}),'--query','Command.CommandId','--output','text')
 deadline=time.monotonic()+timeout+120
 while time.monotonic()<deadline:
  records=j('ssm','list-command-invocations','--command-id',cid,'--details')['CommandInvocations']
  if len(records)==len(instances) and all(x['Status'] in ['Success','Failed','Cancelled','TimedOut'] for x in records):
   if any(x['Status']!='Success' for x in records):raise RuntimeError(json.dumps(records))
   return records
  time.sleep(5)
 raise TimeoutError(cid)
