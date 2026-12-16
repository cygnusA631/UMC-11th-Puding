import subprocess,os,json
from aws_helpers import *
s=json.loads((ROOT/'.state.json').read_text())
for rps in [200,400,600,800]:
 env={**os.environ,'TEST_BASE_URL':s['baseUrl'],'TEST_LABEL':'optimized-fresh','TEST_RPS':str(rps),'TEST_DURATION_SEC':'20'}
 subprocess.run(['node','load-test.mjs'],cwd=ROOT,env=env,check=True)
subprocess.run(['python3','ops/policies.py'],cwd=ROOT,check=True)
subprocess.run(['python3','ops/autoscale_experiment.py','cpu'],cwd=ROOT,check=True)
