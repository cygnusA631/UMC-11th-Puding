import glob,json,os,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
rows=[]
for label in ['baseline','pool20','optimized']:
 for rps in [200,400,600,800]:
  paths=glob.glob(str(root/'results'/f'{label}-fresh-*'/f'{rps}.json'))
  if not paths:continue
  paths=[p for p in paths if '2026-12-16T10-42' in p or '2026-12-16T10-43' in p or '2026-12-16T10-44' in p or '2026-12-16T10-46' in p or '2026-12-16T14-0' in p]
  if not paths:continue
  path=max(paths,key=os.path.getmtime);x=json.load(open(path));s=x['summary'];t=s['totals']
  rows.append({'variant':label,'targetRps':rps,'sent':t['sent'],'success':t['success'],'failures':t['failure'],'errorPercent':round(100*t['failure']/max(1,t['sent']),3),'dropped':t['dropped'],'p95':s['percentiles']['p95'],'p99':s['percentiles']['p99'],'source':str(pathlib.Path(path).relative_to(root))})
(root/'results'/'comparison.json').write_text(json.dumps(rows,indent=2))
for row in rows:print(json.dumps(row))
