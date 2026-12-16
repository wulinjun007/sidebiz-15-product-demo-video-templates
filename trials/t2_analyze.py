# t2 分析：闪帧对齐、点击波纹出现时刻、原生光标是否进录像
import json, subprocess, numpy as np, sys, os
H = os.path.dirname(os.path.abspath(__file__))
W, Hh, FPS = 1280, 720, 25
def frames(path):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', path, '-vf', f'fps={FPS}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    n = 0
    while True:
        buf = p.stdout.read(W * Hh * 3)
        if len(buf) < W * Hh * 3: break
        yield n, np.frombuffer(buf, np.uint8).reshape(Hh, W, 3); n += 1
def analyze(tag):
    ev = json.load(open(f'{H}/rec/events{"" if tag=="overlay" else "-plain"}.json'))
    clicks = [e for e in ev['events'] if e['type'] == 'click']
    flash = None; ripple = {}; dark = {}; total = 0
    for n, f in frames(f'{H}/rec/take-{tag}.webm'):
        total = n + 1; t = n / FPS
        if flash is None:
            m = f[::8, ::8].reshape(-1, 3).mean(0)
            if m[0] > 200 and m[1] < 70 and m[2] > 200: flash = t
            continue
        for i, c in enumerate(clicks):
            vt = flash + c['t']; x, y = int(c['x']), int(c['y'])
            reg = f[max(0, y-40):y+40, max(0, x-40):x+40].astype(int)
            if i not in ripple and vt - 0.4 <= t <= vt + 0.8:
                mask = (reg[..., 0] > 190) & (reg[..., 0] - reg[..., 1] > 70) & (reg[..., 0] - reg[..., 2] > 70)
                if mask.sum() > 8: ripple[i] = t
            if abs(t - (vt - 0.12)) < 0.5 / FPS:
                core = reg[28:52, 28:52]
                dark[i] = int(((core < 70).all(-1)).sum())
    out = []
    for i, c in enumerate(clicks):
        vt = flash + c['t']
        out.append(dict(label=c['label'], logT=round(c['t'], 3), predictedVideoT=round(vt, 3), rippleSeenT=round(ripple[i], 3) if i in ripple else None,
                        errMs=round((ripple[i] - vt) * 1000) if i in ripple else None, darkPxNearCursor=dark.get(i)))
    return dict(take=tag, frames=total, flashAt=flash, clicks=out)
R = dict(overlay=analyze('overlay'), plain=analyze('plain'))
ov = R['overlay']['clicks']; pl = R['plain']['clicks']
R['summary'] = dict(
    fps=FPS, flashOffsetSec=R['overlay']['flashAt'],
    rippleDetected=f"{sum(1 for c in ov if c['rippleSeenT'] is not None)}/{len(ov)}",
    alignErrMs=[c['errMs'] for c in ov],
    maxAbsErrMs=max(abs(c['errMs']) for c in ov if c['errMs'] is not None),
    cursorPxOverlay=[c['darkPxNearCursor'] for c in ov], cursorPxPlain=[c['darkPxNearCursor'] for c in pl],
    plainRipple=f"{sum(1 for c in pl if c['rippleSeenT'] is not None)}/{len(pl)}")
json.dump(R, open(f'{H}/t2_out.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(R['summary'], ensure_ascii=False))
