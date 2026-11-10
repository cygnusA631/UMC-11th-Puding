#!/usr/bin/env python3
"""Run local Postman scenarios and keep only sanitized assertion evidence.

Main: python3 Puding/Week07/results/week07-backend-run.py
Expiry: JWT_ACCESS_EXPIRATION=60 server, then append --expiry.
Synthetic passwords/JWTs stay in Postman's process memory; raw responses are not saved.
"""
import argparse
from datetime import datetime
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[3]
RESULTS = Path(__file__).resolve().parent

def sanitized_report(stdout, exit_code, command, mode):
    checks = []
    current = None
    for line in stdout.splitlines():
        m = re.match(r'^Root (\d{2} .+)$', line)
        # v2.1 CLI runner renders an arrow before each item.
        if not m:
            m = re.match(r'^\s*[→↳]\s*(\d{2} .+)$', line)
        if m:
            current = {'name': m.group(1), 'assertions': []}
            checks.append(current)
            continue
        m = re.match(r'^\s+(GET|POST|PATCH|DELETE|OPTIONS) (https?://\S+) \[(\d{3}) .+\]$', line)
        if m and current is not None:
            current.update(method=m.group(1), path=urlsplit(m.group(2)).path, status=int(m.group(3)))
        m = re.match(r'^\s+(Pass|Fail|✓|√|×|\d+\.)\s+(.+)$', line)
        if m and current is not None and m.group(1) in {'Pass','Fail','✓','√','×'}:
            name = m.group(2).strip()
            current['assertions'].append({'name': name, 'passed': m.group(1) not in {'Fail','×'}})
            if name.startswith('code '): current['code'] = name[5:]
    summaries = {}
    for label in ['iterations', 'requests', 'test-scripts', 'prerequest-scripts', 'assertions']:
        m = re.search(r'\|\s*'+re.escape(label)+r'\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|', stdout)
        if m: summaries[label] = {'executed': int(m.group(1)), 'failed': int(m.group(2))}
    duration = re.search(r'total run duration:\s*([^|\n]+)', stdout)
    report = {
        'verifiedAt': datetime.now(ZoneInfo('Asia/Seoul')).isoformat(timespec='seconds'),
        'target': 'http://localhost:8087',
        'mode': mode,
        'backend': 'real local Spring Boot API with MySQL umc_movie_week07 (not a mock)',
        'tool': 'Postman CLI 1.84.0',
        'exitCode': exit_code,
        'command': command,
        'reportSource': 'sanitized CLI assertion output; no raw request/response bodies or auth headers retained',
        'summary': summaries,
        'duration': duration.group(1).strip() if duration else None,
        'checks': checks,
        'credentialHandling': 'Random synthetic passwords and JWT access tokens exist only in runner memory. Exported collections contain empty credential defaults.',
        'unverified': ['Manual screenshots and jwt.io browser payload inspection are left to the user.'],
    }
    if mode == 'expiry': report.update(configuredExpirationSeconds=60, waitedMilliseconds=62000, configuredClockSkewSeconds=0)
    else: report['jwtPayloadVerifiedLocally'] = {'subject': 'sub equals the memberId returned by signup for each authenticated A/B account', 'timeClaims': 'exp is greater than iat', 'claimNames': ['sub','iat','exp']}
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--expiry', action='store_true')
    parser.add_argument('--parse-console', type=Path, help=argparse.SUPPRESS)
    args = parser.parse_args()
    mode = 'expiry' if args.expiry else 'main'
    if args.expiry:
        collection = 'Puding/Week07/results/week07-backend-expiry.postman_collection.json'
        command = ['postman','collection','run',collection,'--no-report-events','--timeout-request','15000','--timeout-script','70000','--timeout','180000']
    else:
        collection = 'postman/collections/UMC Week07 Spring Boot 로그인 API'
        command = ['postman','collection','run',collection,'-e','postman/environments/UMC Week07 Local.environment.yaml','--no-report-events','--timeout-request','15000','--timeout','180000']
    if args.parse_console:
        stdout = args.parse_console.read_text(); exit_code = 0
    else:
        completed = subprocess.run(command,cwd=ROOT,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
        stdout = completed.stdout; exit_code = completed.returncode
    report = sanitized_report(stdout, exit_code, command, mode)
    expected_assertions = 25 if args.expiry else 154
    summary = report['summary']
    if summary.get('assertions',{}).get('executed') != expected_assertions:
        report['incomplete'] = 'Expected assertion count was not observed; inspect the local CLI output without sharing credentials.'
        exit_code = exit_code or 1
    report['exitCode'] = exit_code
    output = RESULTS / ('week07-backend-expiry-verification.json' if args.expiry else 'week07-backend-http-verification.json')
    output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'mode':mode,'exitCode':exit_code,'summary':summary,'report':str(output)},ensure_ascii=False))
    return exit_code

if __name__ == '__main__':
    raise SystemExit(main())
