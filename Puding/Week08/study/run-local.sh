#!/usr/bin/env bash
# 사용자 터미널용. 기존 주차 DB를 초기화하지 않는다.
set -euo pipefail
cd "$(dirname "$0")"
mode="${1:-serve}"
case "$mode" in serve|test) ;; *) echo 'Usage: ./run-local.sh [serve|test]' >&2; exit 2;; esac

if ! docker info >/dev/null 2>&1; then
  colima start
  export DOCKER_HOST="unix://$HOME/.colima/default/docker.sock"
fi
docker start umc-week02-mysql >/dev/null
if [[ ! -f .env ]]; then
  python3 - <<'PY'
from pathlib import Path
import secrets, shlex
old=Path('../../Week07/study/.env')
if not old.exists():
    raise SystemExit('.env.example을 .env로 복사하고 로컬 MySQL 정보와 JWT_SECRET을 입력해주세요.')
changes={'DB_NAME':'umc_movie_week08','SERVER_PORT':'8088','JWT_SECRET':secrets.token_urlsafe(48),
         'JWT_ACCESS_EXPIRATION':'3600','JWT_CLOCK_SKEW_SECONDS':'0'}
lines=[]
for line in old.read_text().splitlines():
    key=line.split('=',1)[0].strip()
    if key in changes: continue
    lines.append(line)
lines += [key+'='+shlex.quote(value) for key,value in changes.items()]
Path('.env').write_text('\n'.join(lines)+'\n'); Path('.env').chmod(0o600)
print('Created Week08 local configuration; credentials are not printed.')
PY
fi
set -a
source .env
set +a
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home}"
for attempt in {1..30}; do
  if ../../Week02/mysql.sh -N -e 'SELECT 1' >/dev/null 2>&1; then break; fi
  if [[ "$attempt" == 30 ]]; then echo 'MySQL readiness check failed' >&2; exit 1; fi
  sleep 1
done
python3 setup_db.py
if [[ "$mode" == test ]]; then
  ./gradlew test --no-daemon
else
  ./gradlew bootRun --no-daemon
fi
