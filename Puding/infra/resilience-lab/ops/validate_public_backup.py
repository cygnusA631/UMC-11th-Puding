import pathlib,json,hashlib,gzip,re
root=pathlib.Path(__file__).resolve().parents[1]/'backups'
pub=root/'2026-12-17';m=json.loads((pub/'manifest.json').read_text());allrows={}
for name,t in m['tables'].items():
 rows=[]
 for chunk in t['chunks']:
  p=pub/chunk['path'];assert hashlib.sha256(p.read_bytes()).hexdigest()==chunk['sha256'];rows+=json.loads(p.read_text())['rows']
 assert len(rows)==t['rowCount'];allrows[name]=rows
members={r['member_id'] for r in allrows['member']}
assert all(r['member_id'] in members for t in ['rating','favorite'] for r in allrows[t])
assert all(r['password'] is None and r['email'].endswith('@example.invalid') for r in allrows['member'])
assert all(r['comment'] is None for r in allrows['rating'])
for p in pub.glob('*.json'):
 text=p.read_text();assert not re.search(r'AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|glc_[A-Za-z0-9]{20,}|Bearer eyJ|X-Amz-Signature=|\$2[aby]\$\d\d\$',text),p.name
print('CHECKSUMS_COUNTS_RELATIONS_REDACTIONS_OK',json.dumps({k:len(v) for k,v in allrows.items()}))
