from aws_helpers import *
aws('autoscaling','put-scaling-policy','--auto-scaling-group-name','umc-asg','--policy-name','umc-cpu-tracking','--policy-type','TargetTrackingScaling','--target-tracking-configuration',json.dumps({'PredefinedMetricSpecification':{'PredefinedMetricType':'ASGAverageCPUUtilization'},'TargetValue':60}))
aws('autoscaling','put-scaling-policy','--auto-scaling-group-name','umc-asg','--policy-name','umc-mem-tracking','--policy-type','TargetTrackingScaling','--target-tracking-configuration',json.dumps({'CustomizedMetricSpecification':{'Namespace':'CWAgent','MetricName':'mem_used_percent','Dimensions':[{'Name':'AutoScalingGroupName','Value':'umc-asg'}],'Statistic':'Average'},'TargetValue':85}))
print('CPU 60%, memory 85% (baseline already above 70%), ASG max 3')
