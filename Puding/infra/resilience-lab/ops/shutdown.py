from aws_helpers import *
state=json.loads((ROOT/'.state.json').read_text())
for policy in ['umc-cpu-tracking','umc-mem-tracking']:
 try:aws('autoscaling','delete-policy','--auto-scaling-group-name','umc-asg','--policy-name',policy)
 except RuntimeError:pass
aws('autoscaling','update-auto-scaling-group','--auto-scaling-group-name','umc-asg','--min-size','0','--desired-capacity','0')
aws('elbv2','delete-load-balancer','--load-balancer-arn',state['albArn'])
db=j('rds','describe-db-instances','--db-instance-identifier','umc-mysql')['DBInstances'][0]
if db['DBInstanceStatus']=='available':aws('rds','stop-db-instance','--db-instance-identifier','umc-mysql')
aws('s3','rm','s3://'+state['bucket']+'/app.jar')
print('ASG desired0, ALB deleted, RDS stop requested, temporary JAR deleted. Storage remains; RDS auto-restarts after seven days.')
