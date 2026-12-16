# t4 补充：用与 t3 相同的方法检查 Remotion 成片的聚焦位置与剪切点
import json, subprocess, re, numpy as np, os
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(H)
t3 = json.load(open(f'{H}/t3_out.json')); t4 = json.load(open(f'{H}/t4_out.json'))
W, Hh = 1280, 720; F = f'{ROOT}/media/sample-remotion.mp4'
res = []
for h in t3['focusHits']:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f"{h['t']}", '-i', F, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    f = np.frombuffer(raw, np.uint8).reshape(Hh, W, 3).astype(int)
    m = (f[..., 0] > 190) & (f[..., 0] - f[..., 1] > 70) & (f[..., 0] - f[..., 2] > 70)
    ys, xs = np.nonzero(m)
    xy = [round(float(np.median(xs))), round(float(np.median(ys)))] if len(xs) > 8 else None
    res.append(dict(label=h['label'], t=h['t'], remotionXY=xy, ffmpegXY=h['rippleXY'], diffPx=round(float(np.hypot(xy[0] - h['rippleXY'][0], xy[1] - h['rippleXY'][1]))) if xy and h['rippleXY'] else None))
sc = subprocess.run(['ffmpeg', '-i', F, '-vf', "select='gt(scene,0.25)',showinfo", '-an', '-f', 'null', '-'], capture_output=True, text=True).stderr
cuts = [round(float(m), 3) for m in re.findall(r'pts_time:([0-9.]+)', sc)]
t4['focus'] = res; t4['cuts'] = cuts
t4['summary'].update(focusFound=f"{sum(1 for r in res if r['remotionXY'])}/{len(res)}", maxDiffVsFfmpegPx=max([r['diffPx'] or 0 for r in res]), ffmpegRenderSec=t3['summary']['renderSec'], ffmpegSizeKB=t3['summary']['sizeKB'])
json.dump(t4, open(f'{H}/t4_out.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(t4['summary'], ensure_ascii=False)); print(res, cuts)
