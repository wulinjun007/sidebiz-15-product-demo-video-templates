# t3：FFmpeg 7 按分镜 JSON 渲染样片：片头 / 自动缩放聚焦（跟点击）/ 字幕 / 跳剪 / 片尾 / 自合成节拍音轨
import json, subprocess, time, os, re, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(H)
REC = f'{H}/rec/take-overlay.webm'
EV = json.load(open(f'{H}/rec/events.json')); T2 = json.load(open(f'{H}/t2_out.json'))
FLASH = T2['summary']['flashOffsetSec']
LEAD = float(os.environ.get('LEAD', '0.1'))   # t2 测得波纹比日志晚 67–88 ms，缩放提前量
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
UP = 2; VZ = float(os.environ.get('VZ', '2.2')); VBASE = float(os.environ.get('VBASE', '1.35')); BPM = 100; BEAT = 60 / BPM; FPS = 25; W, Hh = 1280, 720
clicks = [dict(t=FLASH + e['t'], x=e['x'], y=e['y'], label=e['label']) for e in EV['events'] if e['type'] == 'click']
SB = dict(product='小记（虚构的会议纪要工具）', ratio='16:9', bpm=BPM, shots=[
  dict(id='S1', kind='title', beats=4, text='42 分钟会议，整理成 3 条待办', sub='小记 · 示例样片', trans='硬切（落在第 4 拍）'),
  dict(id='S2', kind='screen', beats=6, src=[1.4, 1.4 + 6 * BEAT], caps=[[0.2, 1.9, '选一场会议'], [1.9, 3.5, '点「一键整理」']], trans='跳剪：去掉 2.6 秒等待'),
  dict(id='S3', kind='screen', beats=7, src=[6.6, 6.6 + 7 * BEAT], caps=[[0.6, 2.2, '决定、待办、负责人自动分好'], [2.2, 4.1, '一键导出到待办']], note=[0, 1.8, '已剪掉 2.6 秒等待'], trans='硬切'),
  dict(id='S4', kind='end', beats=4, text='小记', sub='虚构产品 · 仅作模板示例', trans='淡出')])
def smooth(a, b, var):  # 0→1 平滑过渡表达式
    return f"(if(lt({var},{a}),0,if(gt({var},{b}),1,(({var}-{a})/({b}-{a}))*(({var}-{a})/({b}-{a}))*(3-2*(({var}-{a})/({b}-{a}))))))"
def zoom_expr(s0, s1, Z=1.7, ease=0.35, hold=0.9, base=1.0):
    cs = [c for c in clicks if s0 <= c['t'] - LEAD <= s1]
    if not cs: return f'{base}', 'iw/2-(iw/zoom/2)', 'ih/2-(ih/zoom/2)', []
    zs, xs, ys = [], [], []; keys = []
    for c in cs:
        t = c['t'] - LEAD - s0; a, b = max(0, t - ease), t; e1, e2 = t + hold, t + hold + ease
        keys.append(dict(label=c['label'], inT=round(a, 2), focusT=round(t, 2), outT=round(e2, 2), x=c['x'], y=c['y']))
        zs.append(f"({smooth(a, b, 'it')}-{smooth(e1, e2, 'it')})")
        xs.append((a, e2, c['x'] * UP)); ys.append((a, e2, c['y'] * UP))  # zoompan 在放大 UP 倍后的坐标系里
    z = f"{base}+{Z-base}*(" + "+".join(zs) + ")"
    def ctr(lst, full):
        e = f"{full*UP/2}"
        for a, e2, v in reversed(lst): e = f"if(between(it,{a},{e2}),{v},{e})"
        return e
    x = f"max(0,min(iw-iw/zoom,({ctr(xs, W)})-iw/zoom/2))"; y = f"max(0,min(ih-ih/zoom,({ctr(ys, Hh)})-ih/zoom/2))"
    return z, x, y, keys
def esc(t): return t.replace(':', r'\:').replace("'", r"\'")
def title_card(sh, dur, out):
    vf = (f"drawbox=x=80:y=0:w=6:h=ih:color=0xc9c2b8@0.5:t=fill,"
          f"drawtext=fontfile={FONT}:text='{esc(sh['text'])}':fontsize=58:fontcolor=0xf4efe6:x=(w-text_w)/2:y=h/2-60,"
          f"drawtext=fontfile={FONT}:text='{esc(sh['sub'])}':fontsize=26:fontcolor=0xc9c2b8:x=(w-text_w)/2:y=h/2+30,"
          f"fade=in:st=0:d=0.3,fade=out:st={dur-0.25}:d=0.25")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f'color=c=0x2b0d10:s={W}x{Hh}:r={FPS}:d={dur}', '-vf', vf, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', out], check=True)
    lines = sh['text'].split('，') if '，' in sh['text'] else [sh['text']]
    vf2 = f"drawbox=x=60:y=0:w=6:h=ih:color=0xc9c2b8@0.5:t=fill," + ",".join(f"drawtext=fontfile={FONT}:text='{esc(l)}':fontsize=54:fontcolor=0xf4efe6:x=(w-text_w)/2:y=h/2-{110 - i*76}" for i, l in enumerate(lines)) + f",drawtext=fontfile={FONT}:text='{esc(sh['sub'])}':fontsize=30:fontcolor=0xc9c2b8:x=(w-text_w)/2:y=h/2+{len(lines)*76 - 40},fade=in:st=0:d=0.3,fade=out:st={dur-0.25}:d=0.25"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f'color=c=0x2b0d10:s=720x1280:r={FPS}:d={dur}', '-vf', vf2, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', out.replace('.mp4', '-v.mp4')], check=True)
def screen_seg(sh, out):
    s0, s1 = sh['src']; dur = s1 - s0
    z, x, y, keys = zoom_expr(s0, s1)
    caps = ",".join(f"drawtext=fontfile={FONT}:text='{esc(c)}':fontsize=34:fontcolor=0xf4efe6:box=1:boxcolor=0x2b0d10@0.82:boxborderw=14:x=(w-text_w)/2:y=h-110:enable='between(t,{a},{b})'" for a, b, c in sh['caps'])
    if sh.get('note'):
        a, b, c = sh['note']; caps += f",drawtext=fontfile={FONT}:text='{esc(c)}':fontsize=22:fontcolor=0x2b0d10:box=1:boxcolor=0xf4efe6@0.9:boxborderw=8:x=w-text_w-36:y=32:enable='between(t,{a},{b})'"
    vf = f"trim={s0}:{s1},setpts=PTS-STARTPTS,fps={FPS},scale={W*UP}:{Hh*UP}:flags=lanczos,zoompan=z='{z}':x='{x}':y='{y}':d=1:s={W}x{Hh}:fps={FPS},{caps}"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', REC, '-vf', vf, '-t', f'{dur}', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', out], check=True)
    # 9:16 版：同一组缩放关键帧，画面缩到 720 宽放在中部，字幕放大放在下方安全区内
    vcaps = ",".join(f"drawtext=fontfile={FONT}:text='{esc(c)}':fontsize=46:fontcolor=0xf4efe6:box=1:boxcolor=0x2b0d10@0.9:boxborderw=16:x=(w-text_w)/2:y=880:enable='between(t,{a},{b})'" for a, b, c in sh['caps'])
    if sh.get('note'):
        a, b, c = sh['note']; vcaps += f",drawtext=fontfile={FONT}:text='{esc(c)}':fontsize=30:fontcolor=0x2b0d10:box=1:boxcolor=0xf4efe6@0.9:boxborderw=10:x=(w-text_w)/2:y=330:enable='between(t,{a},{b})'"
    zv, xv, yv, _ = zoom_expr(s0, s1, Z=VZ, base=VBASE)
    vv = f"trim={s0}:{s1},setpts=PTS-STARTPTS,fps={FPS},scale={W*UP}:{Hh*UP}:flags=lanczos,zoompan=z='{zv}':x='{xv}':y='{yv}':d=1:s={W}x{Hh}:fps={FPS},scale=720:405,pad=720:1280:0:420:color=0x2b0d10,{vcaps}"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', REC, '-vf', vv, '-t', f'{dur}', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', out.replace('.mp4', '-v.mp4')], check=True)
    return keys
t0 = time.time(); parts = []; keys = {}; tl = 0.0; timeline = []
for sh in SB['shots']:
    dur = sh['beats'] * BEAT; out = f'{H}/rec/part-{sh["id"]}.mp4'
    if sh['kind'] in ('title', 'end'): title_card(sh, dur, out)
    else: keys[sh['id']] = screen_seg(sh, out)
    timeline.append(dict(id=sh['id'], start=round(tl, 3), end=round(tl + dur, 3))); tl += dur; parts.append(out)
TOTAL = tl
open(f'{H}/rec/list.txt', 'w').write("".join(f"file '{p}'\n" for p in parts))
kick = f"0.7*sin(2*PI*55*t)*exp(-28*mod(t,{BEAT}))+0.12*sin(2*PI*880*t)*exp(-60*mod(t+{BEAT/2},{BEAT}))"
os.makedirs(f'{ROOT}/media', exist_ok=True)
FINAL = f'{ROOT}/media/sample-16x9.mp4'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{H}/rec/list.txt', '-f', 'lavfi', '-i', f"aevalsrc='{kick}':s=44100:d={TOTAL}",
                '-filter_complex', f"[1:a]afade=t=out:st={TOTAL-1}:d=1,volume=0.6[a]", '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '30', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '64k', '-shortest', FINAL], check=True)
open(f'{H}/rec/list-v.txt', 'w').write("".join(f"file '{p.replace('.mp4', '-v.mp4')}'\n" for p in parts))
FINALV = f'{ROOT}/media/sample-9x16.mp4'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{H}/rec/list-v.txt', '-i', FINAL, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '31', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'copy', '-shortest', FINALV], check=True)
renderSec = time.time() - t0
probe = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,avg_frame_rate', '-of', 'json', FINAL], capture_output=True, text=True).stdout)
# 1) 剪切点是否落在节拍上：用场景检测
sc = subprocess.run(['ffmpeg', '-i', FINAL, '-vf', "select='gt(scene,0.25)',showinfo", '-an', '-f', 'null', '-'], capture_output=True, text=True).stderr
cuts = [float(m) for m in re.findall(r'pts_time:([0-9.]+)', sc)]
beats_cut = [x['start'] for x in timeline[1:]]
cutErr = [round(min(abs(c - b) for c in cuts) * 1000) if cuts else None for b in beats_cut]
def ideal(k, Z=1.7):
    vw, vh = W / Z, Hh / Z
    x0 = min(max(k['x'] - vw / 2, 0), W - vw); y0 = min(max(k['y'] - vh / 2, 0), Hh - vh)
    return ((k['x'] - x0) * Z, (k['y'] - y0) * Z)
# 2) 聚焦命中：在每次点击时刻抽一帧，找波纹，看是否落在画面中心 60% 区域
hits = []
for sid, ks in keys.items():
    st = next(x['start'] for x in timeline if x['id'] == sid)
    for k in ks:
        tt = st + k['focusT'] + LEAD + 0.12
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{tt}', '-i', FINAL, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
        f = np.frombuffer(raw, np.uint8).reshape(Hh, W, 3).astype(int)
        m = (f[..., 0] > 190) & (f[..., 0] - f[..., 1] > 70) & (f[..., 0] - f[..., 2] > 70)
        ys, xs = np.nonzero(m)
        if len(xs) > 8:
            cx, cy = float(np.median(xs)), float(np.median(ys))
            hits.append(dict(shot=sid, label=k['label'], t=round(tt, 2), rippleXY=[round(cx), round(cy)], inCenter=bool(W*0.2 < cx < W*0.8 and Hh*0.2 < cy < Hh*0.8), errPx=round(float(np.hypot(cx - ideal(k)[0], cy - ideal(k)[1])))))
        else: hits.append(dict(shot=sid, label=k['label'], t=round(tt, 2), rippleXY=None, inCenter=False))
R = dict(ffmpeg=subprocess.run(['ffmpeg', '-version'], capture_output=True, text=True).stdout.split('\n')[0][:40], lead=LEAD, storyboard=SB, timeline=timeline, zoomKeys=keys,
         renderSec=round(renderSec, 1), probe=probe, cuts=[round(c, 3) for c in cuts], beatCuts=beats_cut, cutErrMs=cutErr, focusHits=hits,
         summary=dict(durationSec=round(float(probe['format']['duration']), 2), plannedSec=round(TOTAL, 2), sizeKB=round(int(probe['format']['size']) / 1024), renderSec=round(renderSec, 1),
                      cutsOnBeat=f"{sum(1 for e in cutErr if e is not None and e <= 40)}/{len(cutErr)}", focusInCenter=f"{sum(1 for h in hits if h['inCenter'])}/{len(hits)}", focusFound=f"{sum(1 for h in hits if h['rippleXY'])}/{len(hits)}", focusMaxErrPx=max([h.get('errPx', 999) for h in hits]), verticalMinTextPx=dict(base=round(15 * 720 / W * VBASE, 1), focus=round(15 * 720 / W * VZ, 1), landscapeBase=15, landscapeFocus=round(15 * 1.7, 1)), vertical=json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration,size:stream=width,height', '-of', 'json', FINALV], capture_output=True, text=True).stdout)))
json.dump(R, open(f'{H}/t3_out.json' if LEAD == 0.1 else f'{H}/t3_out_lead{LEAD}.json', 'w'), ensure_ascii=False, indent=1)
json.dump(SB, open(f'{ROOT}/samples/storyboard-sample.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(R['summary'], ensure_ascii=False)); print('cuts', R['cuts'], 'beats', beats_cut, 'err', cutErr); print(hits)
