"""Exercise the deployed API with isolated test identities; redact credentials."""
import json, os, pathlib, secrets, urllib.request, urllib.error, datetime

base = os.environ['API_BASE_URL'].rstrip('/')
checks = []
token = None
def request(method, path, expected, body=None, auth=True, extra=None):
    headers = {'Content-Type':'application/json', **(extra or {})}
    if auth and token: headers['Authorization'] = 'Bearer '+token
    req = urllib.request.Request(base+path, data=json.dumps(body).encode() if body is not None else None, method=method, headers=headers)
    try: resp = urllib.request.urlopen(req, timeout=30)
    except urllib.error.HTTPError as e: resp=e
    raw=resp.read().decode()
    try: result=json.loads(raw)
    except ValueError: result=raw[:100]
    safe=json.loads(json.dumps(result).replace(token,'<REDACTED>')) if token else json.loads(json.dumps(result))
    if isinstance(safe,dict) and isinstance(safe.get('result'),dict):
        safe['result']={k:('<REDACTED>' if k=='accessToken' else v) for k,v in safe['result'].items()}
    checks.append({'method':method,'path':path,'expected':expected,'status':resp.status,'passed':resp.status==expected,'response':safe,'cors':resp.headers.get('Access-Control-Allow-Origin')})
    assert resp.status==expected, (path, resp.status, safe)
    return result

stamp=secrets.token_hex(4)
credentials={'email':f'w10-{stamp}@test.local','password':'Aa1!'+secrets.token_hex(16)}
member=request('POST','/members',201,{**credentials,'nickname':'w'+stamp})['result']['memberId']
token=request('POST','/auth/login',200,credentials)['result']['accessToken']
request('GET','/members/me',401,auth=False)
request('GET','/members/me',200,extra={'Origin':'http://localhost:5173'})
assert checks[-1]['cors']=='http://localhost:5173'
empty=request('GET','/favorites',200)
assert empty['result']==[]
request('POST','/ratings',201,{'movieId':20100001,'score':5,'comment':'week10-smoke'})
ratings=request('GET',f'/members/{member}/ratings',200)
assert any(x['movieId']==20100001 for x in ratings)
request('POST','/favorites',201,{'movieId':20100002})
assert request('GET','/favorites/20100002',200)['result']['isFavorite']
request('GET','/favorites',200)
request('POST','/favorites',409,{'movieId':20100002})
request('POST','/movie-records',201,{'movieId':20100003,'score':4,'comment':'challenge-success','addToFavorites':True})
request('POST','/favorites',201,{'movieId':20100004})
request('POST','/movie-records',409,{'movieId':20100004,'score':4,'comment':'challenge-fail','addToFavorites':True})
ratings=request('GET',f'/members/{member}/ratings',200)
assert not any(x['movieId']==20100004 for x in ratings)
assert request('GET','/favorites/20100004',200)['result']['isFavorite']
request('OPTIONS','/favorites',200,auth=False,extra={'Origin':'http://localhost:5173','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'})
assert checks[-1]['cors']=='http://localhost:5173'
path=pathlib.Path(__file__).resolve().parent/'results'
path.mkdir(exist_ok=True)
(path/'deployed-api.json').write_text(json.dumps({'baseUrl':base,'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'checks':checks,'assertions':'status + empty list + persisted rating + favorite status + CORS + failed record absent','limitation':'409 uses pre-insert duplicate check; this alone does not prove rollback after a later SQL failure.'},ensure_ascii=False,indent=2))
print(json.dumps({'requests':len(checks),'passed':sum(x['passed'] for x in checks),'baseUrl':base}))
