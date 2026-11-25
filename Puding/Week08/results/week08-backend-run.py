#!/usr/bin/env python3
"""Run the real Week08 API collection. Store only status and assertion evidence."""
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo
import json, re, subprocess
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
        'target': 'http://localhost:8088',
        'mode': mode,
        'backend': 'real local Spring Boot API with MySQL umc_movie_week08 (not a mock)',
        'tool': 'Postman CLI 1.84.0',
        'exitCode': exit_code,
        'command': command,
        'reportSource': 'sanitized CLI assertion output; no raw request/response bodies or auth headers retained',
        'summary': summaries,
        'duration': duration.group(1).strip() if duration else None,
        'checks': checks,
        'credentialHandling': 'Random synthetic passwords and JWT access tokens exist only in runner memory. Exported collections contain empty credential defaults.',
        'unverified': ['Manual screenshots and Swagger UI browser rendering', 'Real database rollback: run Week08DatabaseIntegrationTests separately'],
    }
    return report


def main():
    command = ['postman','collection','run','postman/collections/UMC Week08 Spring Boot 즐겨찾기 API',
               '--no-report-events','--timeout-request','15000','--timeout','180000']
    run = subprocess.run(command,cwd=ROOT,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    report = sanitized_report(run.stdout,run.returncode,command,'main')
    expected = json.loads((RESULTS/'week08-backend-http-expectations.json').read_text())
    for key in ['requests','assertions']:
        actual = report['summary'].get(key,{})
        if actual.get('executed') != expected[key] or actual.get('failed') != 0:
            report['exitCode'] = run.returncode or 1
            report['incomplete'] = 'Expected request/assertion totals with zero failures were not observed.'
    path = RESULTS/'week08-backend-http-verification.json'
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'exitCode':report['exitCode'],'summary':report['summary'],'report':str(path)},ensure_ascii=False))
    return report['exitCode']
if __name__=='__main__': raise SystemExit(main())
