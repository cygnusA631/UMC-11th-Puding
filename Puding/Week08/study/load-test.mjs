import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRun } from '../../infra/zero-downtime-lab/src/run/run.js';
import { createInternalProber } from '../../infra/zero-downtime-lab/src/prober/internal-prober.js';

const base = process.env.TEST_BASE_URL;
if (!base) throw new Error('TEST_BASE_URL required');
const rates = (process.env.TEST_RPS || '200,400,600,800').split(',').map(Number);
const durationSec = Number(process.env.TEST_DURATION_SEC || 40);
if (!rates.every(n => Number.isInteger(n) && n > 0 && n <= 800) || !Number.isInteger(durationSec) || durationSec < 1 || durationSec > 300) throw new Error('Use RPS 1–800 and duration 1–300 seconds');
const stamp = new Date().toISOString().replaceAll(':','-');
const directory = new URL(`./results/load-${stamp}/`, import.meta.url);
await mkdir(directory, {recursive:true});
async function post(path, body, expected, token) {
  const r = await fetch(base+path, {method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  if(r.status!==expected) throw new Error(`${path}: expected ${expected}, received ${r.status}`);
  return r.json();
}
for(const rps of rates) {
  const id=randomBytes(5).toString('hex');
  const credentials={email:`load-${id}@test.local`,password:`Aa1!${randomBytes(16).toString('hex')}`};
  await post('/members',{...credentials,nickname:`l${id}`},201);
  const token=(await post('/auth/login',credentials,200)).result.accessToken;
  await post('/movie-records',{movieId:1000000000,score:5,comment:'workbook-preflight',addToFavorites:true},201,token);
  const scenario={name:`Spring Boot ${rps} RPS`,target:{url:base+'/movie-records',method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:'{"movieId":{{counter}},"score":5,"comment":"workbook-load","addToFavorites":true}',timeoutMs:5000},success:{statusCodes:[201]},load:{rps,durationSec},analysis:{slowThresholdMs:1000,baselineSec:8,minConsecutiveFailures:3}};
  const run=createRun({scenario,prober:createInternalProber()});
  console.log(JSON.stringify({event:'start',rps,at:new Date().toISOString()}));
  await run.start();
  const summary=run.summary();
  const safeScenario=structuredClone(scenario);safeScenario.target.headers.Authorization='Bearer <REDACTED>';
  await writeFile(new URL(`${rps}.json`,directory),JSON.stringify({scenario:safeScenario,summary,buckets:run.buckets(),successRps:summary.totals.success/durationSec},null,2));
  console.log(JSON.stringify({event:'finished',rps,summary}));
  if(summary.status==='unreachable'||summary.totals.byType.client>summary.totals.sent*0.05) throw new Error('Stopped: connectivity or scenario failure');
  await new Promise(r=>setTimeout(r,20000));
}
console.log('Results: '+directory.pathname);
