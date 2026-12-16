"""Convert a private logical JSON export into a redacted, chunked Git backup.

The original export stays in backups/private (ignored by Git). Public member
credentials/contact fields and free text are intentionally not recoverable.
"""
import base64,gzip,hashlib,json,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
PRIVATE=ROOT/'backups/private'
PUBLIC=ROOT/'backups/2026-12-17'
PUBLIC.mkdir(parents=True,exist_ok=True)
with gzip.open(PRIVATE/'database.json.gz','rt') as source:db=json.load(source)
manifest={'formatVersion':1,'createdAt':db['createdAt'],'database':db['database'],'consistentSnapshot':db['consistentSnapshot'],'backupType':'redacted logical database export; not an exact credential backup','redactions':['member.email','member.nickname','member.password','rating.comment'],'tables':{},'excludedTables':{}}
allowed={
 'member':{'member_id','created_at','updated_at','email','nickname','password'},
 'rating':{'rating_id','member_id','movie_id','score','comment','created_at','updated_at'},
 'favorite':{'favorite_id','member_id','movie_id','created_at','updated_at'},
}
def write(name,value):
 path=PUBLIC/name
 path.write_text(json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n')
 return {'path':name,'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
for name,table in db['tables'].items():
 if name not in allowed:
  manifest['excludedTables'][name]={'rowCount':table['rowCount'],'reason':'not in reviewed public export allowlist'};continue
 safe=[]
 for row in table['rows']:
  unknown=set(row)-allowed[name]
  if unknown:raise ValueError(f'Review columns before publishing: {name}: {unknown}')
  r=dict(row)
  if name=='member':
   r['email']=f"member-{r['member_id']}@example.invalid";r['nickname']=f"member-{r['member_id']}";r['password']=None
  if name=='rating':r['comment']=None
  safe.append(r)
 chunks=[]
 for start in range(0,len(safe),10000):chunks.append(write(f'{name}-{start//10000+1:04}.json',{'table':name,'rows':safe[start:start+10000]}))
 manifest['tables'][name]={'rowCount':len(safe),'ddl':table['ddl'],'chunks':chunks,'restoreNote':'member.password must be replaced with a new hash before restoring to a NOT NULL column' if name=='member' else None}
with gzip.open(PRIVATE/'host.json.gz','rt') as source:host=json.load(source)
public_host={'formatVersion':1,'scope':host['scope'],'files':[]}
for item in host['files']:
 clean={k:v for k,v in item.items() if k not in ['contentBase64','sha256']}
 if item['path'].endswith('.env'):
  clean['contentOmitted']='Secrets and runtime values excluded; re-create from SSM.'
 elif 'contentBase64' in item:
  clean['content']=base64.b64decode(item['contentBase64']).decode()
 else:clean['sha256']=item['sha256']
 public_host['files'].append(clean)
manifest['host']=write('ec2-application.json',public_host)
write('manifest.json',manifest)
print(json.dumps({name:value['rowCount'] for name,value in manifest['tables'].items()}))
