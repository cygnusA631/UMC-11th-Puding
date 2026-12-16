import json,os,subprocess
from aws_helpers import *
state=json.loads((ROOT/'.state.json').read_text())
for label,pool,optimized in [('baseline',10,'false'),('pool20',20,'false'),('optimized',20,'true')]:
 subprocess.run(['python3','ops/switch_variant.py',str(pool),optimized],cwd=ROOT,check=True)
 print('MEASURING',label,flush=True)
 subprocess.run(['python3','ops/snapshot.py',label+'-before'],cwd=ROOT,check=True)
 for rps in [200,400,600,800]:
  env={**os.environ,'TEST_BASE_URL':state['baseUrl'],'TEST_LABEL':label+'-fresh','TEST_RPS':str(rps),'TEST_DURATION_SEC':'20'}
  with (ROOT/'results'/f'{label}-{rps}-fresh.log').open('w') as log:
   subprocess.run(['node','load-test.mjs'],cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT,check=True)
 subprocess.run(['python3','ops/snapshot.py',label+'-after'],cwd=ROOT,check=True)
 print('COMPLETED',label,flush=True)
