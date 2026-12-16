import base64
from aws_helpers import *
state=json.loads((ROOT/'.state.json').read_text())
url=aws('s3','presign','s3://'+state['bucket']+'/app.jar','--expires-in','14400')
script=(ROOT/'ops/bootstrap.sh').read_text().replace('__JAR_URL__',url)
version=j('ec2','create-launch-template-version','--launch-template-name','umc-app-lt','--source-version','5','--launch-template-data',json.dumps({'UserData':base64.b64encode(script.encode()).decode()}))['LaunchTemplateVersion']['VersionNumber']
aws('autoscaling','update-auto-scaling-group','--auto-scaling-group-name','umc-asg','--launch-template',json.dumps({'LaunchTemplateName':'umc-app-lt','Version':str(version)}))
state['launchTemplateVersion']=version
(ROOT/'.state.json').write_text(json.dumps(state,indent=2))
print('Bootstrap refreshed, version',version)
