import base64,json,pathlib,subprocess
root=pathlib.Path(__file__).resolve().parents[1]
def aws(*args):
 p=subprocess.run(['aws','--profile','mdp','--region','ap-southeast-2',*args],capture_output=True,text=True)
 if p.returncode: raise RuntimeError(p.stderr)
 return p.stdout.strip()
def j(*args):return json.loads(aws(*args,'--output','json'))
statefile=root/'.state.json'
if statefile.exists():raise SystemExit('State already exists; inspect resources before repeating provisioning.')
bucket='umc-resilience-685459860278'
try:aws('s3api','head-bucket','--bucket',bucket)
except RuntimeError:aws('s3api','create-bucket','--bucket',bucket,'--create-bucket-configuration','LocationConstraint=ap-southeast-2')
aws('s3api','put-public-access-block','--bucket',bucket,'--public-access-block-configuration','BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true')
jar=next(p for p in (root/'build/libs').glob('*.jar') if not p.name.endswith('-plain.jar'))
aws('s3','cp',str(jar),f's3://{bucket}/app.jar','--only-show-errors')
url=aws('s3','presign',f's3://{bucket}/app.jar','--expires-in','14400')
script=(root/'ops/bootstrap.sh').read_text().replace('__JAR_URL__',url)
aws('ssm','put-parameter','--name','/umc/app/resilience-pool-size','--type','String','--value','10','--overwrite')
aws('ssm','put-parameter','--name','/umc/app/resilience-optimized','--type','String','--value','false','--overwrite')
aws('iam','attach-role-policy','--role-name','umc-app-instance','--policy-arn','arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy')
version=j('ec2','create-launch-template-version','--launch-template-name','umc-app-lt','--source-version','$Default','--version-description','resilience-lab-java21-cwagent','--launch-template-data',json.dumps({'UserData':base64.b64encode(script.encode()).decode(),'Monitoring':{'Enabled':True},'MetadataOptions':{'HttpTokens':'required','HttpPutResponseHopLimit':2}}))['LaunchTemplateVersion']['VersionNumber']
tg=aws('elbv2','describe-target-groups','--names','umc-app-tg','--query','TargetGroups[0].TargetGroupArn','--output','text')
aws('elbv2','modify-target-group','--target-group-arn',tg,'--health-check-path','/actuator/health/liveness','--health-check-interval-seconds','10','--healthy-threshold-count','2','--unhealthy-threshold-count','3')
aws('elbv2','modify-target-group-attributes','--target-group-arn',tg,'--attributes','Key=deregistration_delay.timeout_seconds,Value=30')
alb=j('elbv2','create-load-balancer','--name','umc-alb','--type','application','--scheme','internet-facing','--subnets','subnet-00160e371b1a1e19c','subnet-00beb95042419412e','subnet-088cc8ee29ee3d10f','--security-groups','sg-0ebe48db958dcab9b')['LoadBalancers'][0]
aws('elbv2','create-listener','--load-balancer-arn',alb['LoadBalancerArn'],'--protocol','HTTP','--port','80','--default-actions',f'Type=forward,TargetGroupArn={tg}')
state={'bucket':bucket,'launchTemplateVersion':version,'targetGroup':tg,'albArn':alb['LoadBalancerArn'],'baseUrl':'http://'+alb['DNSName']}
statefile.write_text(json.dumps(state,indent=2))
aws('autoscaling','update-auto-scaling-group','--auto-scaling-group-name','umc-asg','--launch-template',f'LaunchTemplateName=umc-app-lt,Version={version}','--min-size','2','--max-size','3','--desired-capacity','2','--default-instance-warmup','120','--health-check-type','ELB','--health-check-grace-period','240')
print(json.dumps(state),flush=True)
