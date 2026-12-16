# t5：auto-editor 按画面运动量剪掉录屏里的静止段（等待、停顿），和 t3 的人工跳剪对比
import json, subprocess, os, time, glob
H = os.path.dirname(os.path.abspath(__file__))
SRC = f'{H}/rec/take-overlay.webm'; EV = json.load(open(f'{H}/rec/events.json')); T2 = json.load(open(f'{H}/t2_out.json'))
FL = T2['summary']['flashOffsetSec']
marks = {e['label']: FL + e['t'] for e in EV['events'] if e['type'] == 'mark'}
def dur(p): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout)
ver = subprocess.run(['auto-editor', '--version'], capture_output=True, text=True).stdout.strip()
runs = []
for th in ['0.02', '0.005']:
    out = f'{H}/rec/ae-{th}.mp4'; t0 = time.time()
    p = subprocess.run(['auto-editor', SRC, '--edit', f'motion:threshold={th}', '--margin', '0.3s', '--no-open', '-o', out], capture_output=True, text=True)
    sec = time.time() - t0
    tj = f'{H}/rec/ae-{th}.v3'  # auto-editor 31 把 --export v3 的输出改成 .v3 后缀
    q = subprocess.run(['auto-editor', SRC, '--edit', f'motion:threshold={th}', '--margin', '0.3s', '--export', 'v3', '--no-open', '-o', tj], capture_output=True, text=True)
    segs = []
    try:
        J = json.load(open(tj)); a, b = str(J.get('timebase', '25/1')).split('/'); tb = int(a) / int(b)
        for c in J['v'][0]: segs.append([round(c['offset'] / tb, 2), round((c['offset'] + c['dur'] * c.get('speed', 1)) / tb, 2)])
    except Exception as e: segs = [str(e)[:120]]
    ok = os.path.exists(out)
    kept = dur(out) if ok else None
    # 等待段（点「一键整理」→ 结果出现）被保留了多少
    w0, w1 = marks['等待开始'], marks['结果出现']
    waitKept = round(sum(max(0, min(b, w1) - max(a, w0)) for a, b in segs if isinstance(a, float)), 2) if segs and not isinstance(segs[0], str) else None
    runs.append(dict(threshold=th, ok=ok and p.returncode == 0, sec=round(sec, 1), srcSec=round(dur(SRC), 2), keptSec=round(kept, 2) if kept else None, segments=segs, waitSec=round(w1 - w0, 2), waitKeptSec=waitKept, err=(p.stderr or '')[-300:] if p.returncode else ''))
R = dict(autoEditor=ver, runs=runs, summary={r['threshold']: f"{r['srcSec']}s → {r['keptSec']}s，等待 {r['waitSec']}s 保留 {r['waitKeptSec']}s，{len(r['segments'])} 段" for r in runs})
json.dump(R, open(f'{H}/t5_out.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(R['summary'], ensure_ascii=False)); [print(r['threshold'], r['segments'], r['err']) for r in runs]
