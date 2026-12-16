"""Bounded host load; automatic expiry and memory reserve limit its blast radius."""
import multiprocessing,os,pathlib,signal,sys,time
kind=sys.argv[1];duration=int(sys.argv[2])
assert kind in ['cpu','memory'] and 1<=duration<=420
def cpu():
 end=time.monotonic()+duration
 while time.monotonic()<end:sum(i*i for i in range(50000))
if kind=='cpu':
 workers=[multiprocessing.Process(target=cpu) for _ in range(min(os.cpu_count() or 1,2))]
 for p in workers:p.start()
 for p in workers:p.join(duration+5)
 for p in workers:
  if p.is_alive():p.terminate()
else:
 def mem():return {line.split(':')[0]:int(line.split()[1])*1024 for line in pathlib.Path('/proc/meminfo').read_text().splitlines() if line.split(':')[0] in ['MemTotal','MemAvailable']}
 stats=mem();used=stats['MemTotal']-stats['MemAvailable']
 amount=max(0,min(int(stats['MemTotal']*.80-used),stats['MemAvailable']-220*1024**2,400*1024**2))
 print('allocating bytes',amount,flush=True)
 block=bytearray(amount)
 for i in range(0,amount,4096):block[i]=1
 end=time.monotonic()+duration
 while time.monotonic()<end:
  if mem()['MemAvailable']<160*1024**2:break
  time.sleep(1)
print('stress finished',kind,flush=True)
