# -*- coding: utf-8 -*-
import json, html, base64, sys, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from _content import R as RAW_REPOS, EXCLUDED
from _sections import S, RISKS, MODELS, EXTRA
import _shots as SH
E = html.escape
C = dict(paper="#f4efe6", paper2="#e8e0d2", ink="#211514", red="#d8402e", red2="#9e2a20", muted="#5a4a47", rule="#cfc4b4", ok="#22643a", room="#2b0d10", silver="#8f8780")
MONO = "IBM Plex Mono,DejaVu Sans Mono,Courier New,ui-monospace,monospace"
RAWI = {x["name"]: x for x in json.loads((ROOT/"samples"/"raw-info.json").read_text(encoding="utf-8"))["candidates"]}
repos = []
for r in RAW_REPOS:
    name, fit, collab, track, maint, status, mech, borrow, where, ev, cmd, ctrl, lic_note = r
    ri = RAWI[name]
    repos.append(dict(name=name, sha=ri["sha"][:7], full_sha=ri["sha"], date=ri["commit_date"][:10], stars=ri["stars"], lic=ri["license"] or "见仓库说明", lic_note=lic_note,
                      fit=fit, collab=collab, track=track, maint=maint, score=fit+collab+track+maint, status=status, mech=mech, borrow=borrow, where=where, ev=ev, cmd=cmd, ctrl=ctrl, archived=bool(ri.get("archived"))))
repos.sort(key=lambda x: (-x["score"], -x["stars"]))
for i, r in enumerate(repos, 1): r["rank"] = i
(ROOT/"samples"/"ranked-repos.json").write_text(json.dumps(repos, ensure_ascii=False, indent=1), encoding="utf-8")

def wrap(t, n):
    toks = re.findall(r'[A-Za-z0-9_.\-/+:()=×]+ ?|.', t)
    out, cur, w = [], "", 0.0
    for tk in toks:
        tw = sum(0.56 if ord(c) < 128 else 1 for c in tk)
        if w + tw > n and cur: out.append(cur.rstrip()); cur, w = "", 0.0
        cur += tk; w += tw
    if cur: out.append(cur.rstrip())
    return out

def repo_svg(r):
    lanes = [x.split("：", 1)[-1] for x in r["where"].split(" / ")]
    heads = ["录制", "剪辑", "渲染", "交付"]
    st_col = C["ok"] if r["status"] == "实测通过" else (C["red2"] if r["status"] == "实测受限" else C["muted"])
    g = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 300" role="img" aria-label="{E(r["name"])} 结构图" font-family="PingFang SC,Noto Sans SC,Noto Sans CJK SC,Microsoft YaHei,sans-serif">',
         f'<rect width="720" height="300" fill="{C["paper"]}"/>', f'<rect x="0" y="0" width="720" height="44" fill="{C["room"]}"/>']
    for k in range(24): g.append(f'<rect x="{8+k*30}" y="4" width="12" height="7" rx="1.5" fill="#5a2a2c"/><rect x="{8+k*30}" y="33" width="12" height="7" rx="1.5" fill="#5a2a2c"/>')
    g += [f'<text x="18" y="27" fill="{C["paper"]}" font-size="14" font-weight="600" font-family="{MONO}">#{r["rank"]:02d}  {E(r["name"])}</text>',
          f'<text x="702" y="27" fill="#c9c2b8" font-size="12" text-anchor="end" font-family="{MONO}">{r["sha"]} · {r["date"]}</text>']
    for k in range(4):
        x = 18 + k * 176
        g.append(f'<rect x="{x}" y="62" width="156" height="104" fill="#fffdf8" stroke="{C["rule"]}"/>')
        g.append(f'<circle cx="{x+14}" cy="62" r="9" fill="{C["red"]}"/><text x="{x+14}" y="66" fill="#fff" font-size="10" text-anchor="middle" font-weight="700">{k+1}</text>')
        g.append(f'<text x="{x+30}" y="66" fill="{C["ink"]}" font-size="11" font-weight="700">{heads[k]}</text>')
        for j, ln in enumerate(wrap(lanes[k] if k < len(lanes) else "—", 11)[:4]):
            g.append(f'<text x="{x+10}" y="{92+j*17}" fill="{C["ink"]}" font-size="12">{E(ln)}</text>')
        if k < 3: g.append(f'<path d="M{x+158} 114 l14 0 m-5 -5 l5 5 l-5 5" stroke="{C["ink"]}" fill="none" stroke-width="1.4"/>')
    cx = 18
    for c in r["ctrl"]:
        w = 14 + sum(7.4 if ord(ch) < 128 else 12 for ch in c)
        g.append(f'<rect x="{cx}" y="182" width="{w:.0f}" height="22" fill="none" stroke="{C["red2"]}" rx="2"/>')
        g.append(f'<text x="{cx+7}" y="197" fill="{C["red2"]}" font-size="12" font-family="{MONO}">{E(c)}</text>')
        cx += w + 8
    bx = 18
    for lab, v, mx in [("适配", r["fit"], 40), ("协同", r["collab"], 30), ("追踪", r["track"], 20), ("维护", r["maint"], 10)]:
        g.append(f'<text x="{bx}" y="232" fill="{C["muted"]}" font-size="11">{lab} {v}/{mx}</text>')
        g.append(f'<rect x="{bx}" y="240" width="120" height="8" fill="{C["paper2"]}"/><rect x="{bx}" y="240" width="{120*v/mx:.0f}" height="8" fill="{C["red2"]}"/>')
        bx += 140
    g.append(f'<text x="590" y="250" fill="{C["ink"]}" font-size="26" font-weight="700" font-family="{MONO}">{r["score"]}</text>')
    g.append(f'<rect x="560" y="262" width="142" height="26" fill="none" stroke="{st_col}" stroke-width="2" transform="rotate(-3 631 275)"/>')
    g.append(f'<text x="631" y="280" fill="{st_col}" font-size="13" font-weight="700" text-anchor="middle" transform="rotate(-3 631 275)">{E(r["status"])}</text>')
    g.append(f'<text x="18" y="282" fill="{C["muted"]}" font-size="11">★{r["stars"]:,} · {E(r["lic"])}</text>')
    g.append('</svg>')
    return "\n".join(g)
for r in repos: (ROOT/"diagrams"/f"repo-{r['rank']:02d}.svg").write_text(repo_svg(r), encoding="utf-8")

NODES = {"in":(20,150,"类型 · 时长|比例 → 结构"),"gen":(170,150,"remote LLM|写字幕初稿"),"human":(320,150,"人定钩子|跑录屏脚本"),
         "chk":(500,150,"自动检查|落拍·聚焦·字数"),"gate":(660,150,"interrupt|手机上审片"),"out":(820,150,"渲染导出|16:9 + 9:16"),
         "local":(170,40,"fallback|本地字幕模板"),"regen":(500,270,"只重做|被退回的镜头")}
EDGES = [("in","gen","n r"),("gen","human","n r"),("human","chk","n t r"),("chk","gate","n t r"),("gate","out","n t r"),
         ("in","local","t"),("local","human","t"),("gate","regen","r"),("regen","chk","r")]
def branch_svg():
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 340" role="img" aria-label="正常执行 / 模型超时 / 人工退回 三分支总图" class="branch-svg" font-family="PingFang SC,Noto Sans SC,Noto Sans CJK SC,sans-serif">',
         f'<rect width="960" height="340" fill="{C["paper"]}"/>']
    for a, b, cls in EDGES:
        x1, y1, _ = NODES[a]; x2, y2, _ = NODES[b]
        if y1 == y2: X1, Y1, X2, Y2 = x1+120, y1+20, x2, y2+20
        elif y2 < y1: X1, Y1, X2, Y2 = x1+60, y1, x2+60 if x2 == x1 else x2, y2+40 if x2 == x1 else y2+20
        else:
            if x2 >= x1: X1, Y1, X2, Y2 = x1+60, y1+40, x2+60, y2
            else: X1, Y1, X2, Y2 = x1, y1+20, x2+120, y2+20
        if a == "local": X1, Y1, X2, Y2 = x1+120, y1+20, x2+60, y2
        if a == "regen": X1, Y1, X2, Y2 = x1+60, y1, x2+60, y2+40
        if a == "gate" and b == "regen": X1, Y1, X2, Y2 = x1+60, y1+40, x2+120, y2+20
        o.append(f'<line class="e {cls}" data-a="{a}" data-b="{b}" x1="{X1}" y1="{Y1}" x2="{X2}" y2="{Y2}" stroke="{C["rule"]}" stroke-width="2"/>')
    for k, (x, y, t) in NODES.items():
        o.append(f'<g class="nd" data-n="{k}"><rect x="{x}" y="{y}" width="120" height="40" fill="#fffdf8" stroke="{C["rule"]}" stroke-width="1.6" rx="3"/>')
        for j, ln in enumerate(t.split("|")[:2]):
            o.append(f'<text x="{x+60}" y="{y+17+j*15}" text-anchor="middle" font-size="12" fill="{C["ink"]}">{E(ln)}</text>')
        o.append('</g>')
    o.append(f'<text x="20" y="325" font-size="12" fill="{C["muted"]}">黑＝正常 · 红＝模型超时 · 虚线＝人工退回 ｜ 自动检查为本机实测（t2–t5）；模型只写字幕初稿，镜头顺序由人定</text></svg>')
    return "\n".join(o)
(ROOT/"diagrams"/"branch-flows.svg").write_text(branch_svg(), encoding="utf-8")

def score_chart():
    h = 26 * len(repos) + 30
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 {h}" role="img" aria-label="20 个项目加权得分" font-family="PingFang SC,Noto Sans SC,Noto Sans CJK SC,sans-serif">']
    cols = [C["ink"], C["red2"], C["silver"], "#e2b8ae"]
    for i, r in enumerate(repos):
        y = 10 + i * 26
        o.append(f'<text x="250" y="{y+14}" text-anchor="end" font-size="12" fill="{C["ink"]}" font-family="{MONO}">{r["rank"]:02d} {E(r["name"])}</text>')
        x = 260
        for v, col in zip([r["fit"], r["collab"], r["track"], r["maint"]], cols):
            w = v * 5.6; o.append(f'<rect x="{x:.1f}" y="{y+2}" width="{w:.1f}" height="16" fill="{col}"/>'); x += w
        o.append(f'<text x="{x+8:.1f}" y="{y+15}" font-size="12" fill="{C["ink"]}" font-weight="700">{r["score"]}</text>')
        sc = C["red2"] if r["status"]=="实测受限" else (C["ok"] if r["status"]=="实测通过" else C["muted"])
        o.append(f'<text x="890" y="{y+15}" text-anchor="end" font-size="11" fill="{sc}">{E(r["status"])}</text>')
    y = 10 + len(repos) * 26
    for j, (lab, col) in enumerate(zip(["业务适配", "本地远程协同", "运行追踪恢复", "维护许可"], cols)):
        o.append(f'<rect x="{260+j*120}" y="{y+4}" width="10" height="10" fill="{col}"/><text x="{274+j*120}" y="{y+13}" font-size="11" fill="{C["muted"]}">{lab}</text>')
    o.append('</svg>'); return "\n".join(o)

def render_blocks(blocks, md=False):
    out = []
    for b in blocks:
        t = b[0]
        if t == "h3": out.append(f"### {b[1]}" if md else f"<h3>{E(b[1])}</h3>")
        elif t == "p": out.append(b[1] if md else f"<p>{E(b[1])}</p>")
        elif t == "note": out.append(f"> {b[1]}" if md else f'<p class="note">{E(b[1])}</p>')
        elif t in ("ul", "ol"):
            if md: out.append("\n".join((f"{i+1}. " if t == "ol" else "- ") + x for i, x in enumerate(b[1])))
            else: out.append(f"<{t}>" + "".join(f"<li>{E(x)}</li>" for x in b[1]) + f"</{t}>")
        elif t == "table":
            hd, rows = b[1], b[2]
            if md: out.append("| " + " | ".join(hd) + " |\n|" + "---|" * len(hd) + "\n" + "\n".join("| " + " | ".join(str(c).replace("|", "/") for c in r) + " |" for r in rows))
            else: out.append('<div class="tw"><table class="ledger"><thead><tr><th class="n">#</th>' + "".join(f"<th>{E(h)}</th>" for h in hd) + "</tr></thead><tbody>" +
                           "".join(f'<tr><td class="n">{i+1:02d}</td>' + "".join(f"<td>{E(str(c))}</td>" for c in r) + "</tr>" for i, r in enumerate(rows)) + "</tbody></table></div>")
        md and out.append("")
    return "\n".join(out)

for key, fn in [("hero", "darkroom-hero-sm.jpg"), ("desk", "storyboard-desk-sm.jpg"), ("hmi", "cockpit-demo-sm.jpg")]:
    b = base64.b64encode((ROOT/"assets"/fn).read_bytes()).decode()
    (ROOT/f"assets-data-{key}.js").write_text("window.IMG=window.IMG||{};window.IMG['" + key + "']='data:image/jpeg;base64," + b + "';", encoding="utf-8")
import subprocess
for key, fn in [("v16", "sample-16x9.mp4"), ("v9", "sample-9x16.mp4")]:
    b = base64.b64encode((ROOT/"media"/fn).read_bytes()).decode()
    pj = ROOT/"media"/fn.replace("sample-", "poster-").replace(".mp4", ".jpg")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "1.4", "-i", str(ROOT/"media"/fn), "-frames:v", "1", "-q:v", "5", str(pj)], check=True)
    pb = base64.b64encode(pj.read_bytes()).decode()
    (ROOT/f"assets-data-{key}.js").write_text("window.VID=window.VID||{};window.VID['" + key + "']='data:video/mp4;base64," + b + "';window.VID['" + key + "p']='data:image/jpeg;base64," + pb + "';", encoding="utf-8")

TR = {k: json.loads((ROOT/"trials"/f"{k}_out.json").read_text(encoding="utf-8")) for k in ["t1","t2","t3","t4","t5"]}
T1, T2, T3, T4, T5 = (TR[k] for k in ["t1","t2","t3","t4","t5"])
T1S, T2S, T3S, T4S = T1["summary"], T2["summary"], T3["summary"], T4["summary"]
EV = json.loads((ROOT/"trials"/"rec"/"events.json").read_text(encoding="utf-8"))
# 字幕 VTT（按 t3 时间线）
def ts(x): return f"00:{int(x//60):02d}:{x%60:06.3f}"
vtt = ["WEBVTT", ""]
for sh, tl in zip(T3["storyboard"]["shots"], T3["timeline"]):
    if sh["kind"] in ("title", "end"): vtt += [f"{ts(tl['start']+0.2)} --> {ts(tl['end']-0.2)}", sh["text"] + "｜" + sh["sub"], ""]
    for a, b, c in sh.get("caps", []): vtt += [f"{ts(tl['start']+a)} --> {ts(tl['start']+b)}", c, ""]
    if sh.get("note"): a, b, c = sh["note"]; vtt += [f"{ts(tl['start']+a)} --> {ts(tl['start']+b)}", "（" + c + "）", ""]
(ROOT/"media"/"sample.vtt").write_text("\n".join(vtt), encoding="utf-8")
DATA = dict(types=SH.TYPES, dur=SH.DUR, ratios=SH.RATIOS, camera=SH.CAMERA, trans=SH.TRANS, export=SH.EXPORT, checks=SH.CHECKS)
(ROOT/"shots-data.js").write_text("window.SB=" + json.dumps(DATA, ensure_ascii=False, separators=(",", ":")) + ";", encoding="utf-8")
(ROOT/"samples"/"storyboard-rules.json").write_text(json.dumps(DATA, ensure_ascii=False, indent=1), encoding="utf-8")
T5r = {r["threshold"]: r for r in T5["runs"]}; A2 = T5r["0.02"]; A5 = T5r["0.005"]
toast_kept = round(max(0, min(b, 10.84) - 9.0) for a, b in [A2["segments"][-1]]) if False else round(max(0, A2["segments"][-1][1] - 9.0), 2)
NT = len(T3["timeline"])

UNIFIED = dict(
  task="输入：自制的虚构产品「小记」（会议纪要工具）的三步操作：选会议 → 一键整理（要等约 3.3 秒）→ 导出到待办。要做一支 12.6 秒、100 BPM 的 16:9 发布片，再出一版 9:16。处理：分镜 JSON → 脚本录屏 → 注入光标与点击波纹 → 闪帧对齐，事件转成缩放关键帧 → 按拍剪切，跳过等待并加角标 → 字幕 → 合成节拍音轨 → 双比例导出 → 自动检查剪切点、聚焦和字幕速度。20 个项目各自能接手其中一段，看它们能借给这条流程什么。",
  deliver=["分镜生成器（5 类产品 × 3 种时长 × 3 种比例，JSON / Markdown / WebM 预览）", "录屏脚本（光标、波纹、闪帧对齐）", "FFmpeg 渲染脚本（16:9 + 9:16）与 Remotion 工程", "12.6 秒样片两版 + 字幕 VTT"],
  passc=[f"剪切点落拍（场景检测找到的 {len([e for e in T3['cutErrMs'] if e is not None and e <= 40])} 个误差 0 ms；同界面跳剪靠角标说明）", f"3 次点击都在缩放画面里（{T3S['focusFound']}，偏差 ≤ {T3S['focusMaxErrPx']} px）", f"9:16 聚焦时正文 {T3S['verticalMinTextPx']['focus']} px ≥ 16 px（建议值）", "音乐自制、字体 OFL、录屏只有自制产品"])
rounds_path = ROOT/"iterations"/"rounds.json"
ROUNDS = json.loads(rounds_path.read_text(encoding="utf-8")) if rounds_path.exists() else []

VERIFY = [
 ("h3","这个网站的价值"),
 ("ul",["把方向 15 从「卖动效模板」改写成「换录屏就能出片的叙事模板」：分镜结构、可重录的录屏脚本、自动聚焦、按拍剪切、一次出两种比例。",
        "提供一个可用的分镜生成器：选产品类型、时长和比例，生成镜头、时长、字幕、转场和节拍点，浏览器里实时预览，可导出 WebM 预览和 JSON / Markdown。",
        "放了两支本机渲染的样片（16:9、9:16），录的是自制的虚构产品，音轨是合成节拍。",
        "说明和 08（组件动效）、12（动效素材）的分工：本方向管一支片子的叙事和剪辑。"]),
 ("h3","有效性怎么验证"),
 ("table",["要验证什么","指标","数据从哪里来","当前状态"],[
  ["录屏能对齐", f"点击波纹 {T2S['rippleDetected']} 检测到，比日志晚 {min(T2S['alignErrMs'])}–{max(T2S['alignErrMs'])} ms", "trials/t2_out.json", "已实测"],
  ["聚焦跟得上点击", f"{T3S['focusFound']} 在缩放画面内，偏差 ≤ {T3S['focusMaxErrPx']} px；Remotion 版相差 ≤ {T4S['maxDiffVsFfmpegPx']} px", "t3 / t4", "已实测"],
  ["剪切点落拍", f"场景检测 {T3S['cutsOnBeat']}（同界面跳剪不可检测）", "t3", "已实测"],
  ["竖版可读", f"9:16 正文 {T3S['verticalMinTextPx']['base']} px（常态）/ {T3S['verticalMinTextPx']['focus']} px（聚焦）", "t3", "已实测"],
  ["网页工具可用", f"{T1S['passed']}/{T1S['checks']} 项检查，axe 违规 {sum(v for k, v in T1S['axe_violations'].items() if k != 'negative-control')}", "t1", "已实测"],
  ["真实买家能跑通", "买家用自己的产品按 README 跑一遍并计时", "待测", "未开始"],
  ["有人愿意付费", "7 天咨询 / 购买意向", "平台后台（本人查看）", "未上架"]]),
 ("h3","必要性怎么判断"),
 ("ul",["已知证据（需求原文，邻近直接证据）：媒体报道陈永仁做 AI 视频定制，累计 3000 余条订单（媒体 + 平台口径）；小红书「王旋的成长日记」信息流剪辑 1 对 1 + 作品集 399 元，累计 696（第三方榜单「累计已售」口径）。",
        "未知：「产品演示 / 发布动效」细分没有单独成交样本；模板和轻定制哪个更受欢迎。成功线与止损线见 01 ④，都是建议值。"]),
 ("h3","数据、版权与隐私"),
 ("ul",["样片录的是自制的虚构产品「小记」（trials/demo-app），界面、文案、人名都是编的；没有使用任何真实产品的录屏。",
        "音轨是 FFmpeg aevalsrc 合成的节拍；字幕字体是 Noto Sans CJK（SIL OFL 1.1）。",
        "3 张示意图为 AI 生成，已标注。",
        "生成器和预览都在浏览器本地运行，不上传任何内容。",
        "Remotion 许可：个人和 ≤3 名员工的营利组织免费；本页的 Remotion 试跑属于个人使用。"]),
 ("h3","证据口径"),
 ("ul",["GitHub 数据取自 2026-12-17 06:54–06:55（上海时间）的查询，Stars 会变化。",
        "渲染耗时为本机单次运行（无 GPU），不同机器会有差异；Playwright 录像为 25 fps。",
        "定价、时长、倍率、阈值都是建议值或推断，已在原处标注。"])
]

def H(s): return f'<header class="sh"><span class="no">{s["no"]}</span><div><h2>{E(s["title"])}</h2><p class="lead">{E(s["lead"])}</p></div></header>'
def stcls(s): return {"实测通过": "ok", "实测受限": "lim"}.get(s, "doc")
def pg(inner, n): return f'<div class="pg"><span class="frame-no" aria-hidden="true">FRAME {n}</span>{inner}</div>'
Q = chr(34)
def page():
    sec = {s["id"]: s for s in S}
    gh = sec["github"]
    rows = "".join(f'<tr class="{"hot" if r["rank"]<=3 else ""}"><td class="n">{r["rank"]:02d}</td><td><a href="#r{r["rank"]:02d}">{E(r["name"])}</a><br><span class="small">★{r["stars"]:,} · {E(r["lic"])}</span></td><td class="mono">{r["sha"]}<br><span class="small">{r["date"]}</span></td><td class="mono"><b>{r["score"]}</b></td><td><span class="st st-{stcls(r["status"])}">{E(r["status"])}</span></td><td>{E(r["mech"])}</td></tr>' for r in repos)
    cards = "".join(f'<article class="card" id="r{r["rank"]:02d}"><object data="diagrams/repo-{r["rank"]:02d}.svg" type="image/svg+xml" aria-label="{E(r["name"])} 结构图"></object><dl><dt>仓库</dt><dd><a href="https://github.com/{r["name"]}">github.com/{E(r["name"])}</a> · <a href="https://github.com/{r["name"]}/commit/{r["full_sha"]}">commit {r["sha"]}</a></dd><dt>核心机制</dt><dd>{E(r["mech"])}</dd><dt>能借给本模板什么</dt><dd>{E(r["borrow"])}</dd><dt>证据</dt><dd>{E(r["ev"])}</dd>' + (f'<dt>许可</dt><dd>{E(r["lic_note"])}</dd>' if r["lic_note"] else '') + f'<dt>试跑指令</dt><dd><code>{E(r["cmd"])}</code></dd></dl></article>' for r in repos)
    gh_html = H(gh) + f'''
<div class="unified"><h3>统一样题</h3><p>{E(UNIFIED["task"])}</p>
<div class="two"><div><h4>交付物</h4><ul>{"".join(f"<li>{E(x)}</li>" for x in UNIFIED["deliver"])}</ul></div>
<div><h4>通过标准</h4><ol>{"".join(f"<li>{E(x)}</li>" for x in UNIFIED["passc"])}</ol></div></div>
<ul class="small"><li>查询方式：按代码驱动视频（Remotion / Motion Canvas / HyperFrames）、录屏（Playwright / OBS / Cap / Screenity / vhs）、剪辑与转码（FFmpeg / auto-editor / LosslessCut / editly / 浏览器端编码）、字幕（whisper.cpp / SubtitleEdit）、非线编（Shotcut / Kdenlive）、网页动画（GSAP / Theatre.js）六类列候选，用 repo: 精确核验 Stars、许可证和归档状态，再用 listCommits 取最新 commit。</li><li>候选 30 个，实纳 20 个。排除 10 个：<ul>{"".join(f"<li>{E(k)}：{E(v)}</li>" for k, v in EXCLUDED.items())}</ul></li><li>评分：业务适配 40 + 本地远程协同 30 + 运行追踪恢复 20 + 维护许可 10；Stars 只在同分时排序。「协同」在本方向指：分镜参数能不能直接驱动这个工具；「追踪恢复」指：能不能确定性地重跑、局部重做；许可证限制（Remotion 公司规模条款、AGPL / GPL）扣在「维护许可」。</li></ul></div>
<h3>加权得分</h3><div class="chart">{score_chart()}</div>
<h3>排名总表</h3>
<div class="tw"><table class="ledger dense"><thead><tr><th class="n">#</th><th>项目</th><th>commit</th><th>得分</th><th>状态</th><th>核心机制</th></tr></thead><tbody>{rows}</tbody></table></div>
<h3>三分支总图：做一支演示片</h3>
<div class="branch" id="branch"><div class="tabs" role="tablist" aria-label="分支">
<button class="on" data-b="n" role="tab" aria-selected="true">正常执行</button><button data-b="t" role="tab" aria-selected="false">模型超时</button><button data-b="r" role="tab" aria-selected="false">人工退回</button></div>
<div class="tabs"><button class="step" id="stepBtn" type="button">逐步播放 ▸</button></div>
<div class="svgwrap">{branch_svg()}</div>
<p id="branchNote" class="note" aria-live="polite"></p></div>
<h3>Top 3 试跑结果（另补测 1 个 + 网页工具）</h3>
<div class="tw"><table class="ledger"><thead><tr><th class="n">#</th><th>项目</th><th>做了什么</th><th>结果</th></tr></thead><tbody>
<tr><td class="n">01</td><td>remotion-dev/remotion {E(T4["remotion"])}</td><td>React 组件 + 同一份分镜 JSON 和 t3 算出的缩放关键帧，OffthreadVideo 引用录屏，renderMedia 出 H.264</td><td><span class="st st-ok">实测通过</span> 12.6 秒成片渲染 {T4S["renderSec"]:.1f} 秒（打包 {T4["steps"][0]["sec"]:.1f} 秒）、{T4S["sizeKB"]} KB；3 个点击处的波纹位置和 FFmpeg 版相差 ≤ {T4S["maxDiffVsFfmpegPx"]} px。第一次运行自动下载 102.5 MB 的 chrome-headless-shell；第一次打包时 public 目录没指定，音频 404，改为显式传 publicDir 后通过。许可：个人和 ≤3 人公司免费。</td></tr>
<tr><td class="n">02</td><td>microsoft/playwright {E(EV["playwright"])}</td><td>脚本驱动自制的虚构产品「小记」，1280×720 recordVideo；注入光标和点击波纹；用品红闪帧标记零点，分析每一帧</td><td><span class="st st-ok">实测通过</span> 录像 {T2S["fps"]} fps；不注入光标时按钮上方暗像素 {"/".join(str(x) for x in T2S["cursorPxPlain"][1:])}（录像里没有光标），注入后 {"/".join(str(x) for x in T2S["cursorPxOverlay"][1:])}。闪帧在第 {T2S["flashOffsetSec"]} 秒；3 次点击的波纹 {T2S["rippleDetected"]} 检测到，比日志晚 {"、".join(str(x) for x in T2S["alignErrMs"])} ms，所以缩放关键帧提前 0.1 秒。</td></tr>
<tr><td class="n">03</td><td>FFmpeg/FFmpeg（{E(T3["ffmpeg"].replace("ffmpeg version ", ""))}）</td><td>Python 读分镜 JSON 生成滤镜：trim 按拍切、zoompan 跟随点击、drawtext 字幕与角标、aevalsrc 合成节拍，concat 出 16:9 和 9:16</td><td><span class="st st-ok">实测通过</span> 两版共 {T3S["renderSec"]} 秒渲染，16:9 {T3S["sizeKB"]} KB；剪切点 {T3S["cutsOnBeat"]} 被场景检测找到，误差 0 ms（第 3 个是同一界面的跳剪，检测不到，加了「已剪掉 2.6 秒等待」角标）；聚焦 {T3S["focusFound"]}，偏差 ≤ {T3S["focusMaxErrPx"]} px。第一版把点击坐标用在了放大 2 倍前的坐标系里，第 2、3 次缩放对错了位置。</td></tr>
<tr><td class="n">+</td><td>WyattBlue/auto-editor {E(T5["autoEditor"])}</td><td>按画面运动量自动剪掉静止段，阈值 0.02 和 0.005 各跑一次，和人工剪辑对比</td><td><span class="st st-ok">实测通过</span> 0.02：{A2["srcSec"]} → {A2["keptSec"]} 秒，3.31 秒等待留 {A2["waitKeptSec"]} 秒；0.005：→ {A5["keptSec"]} 秒。两次都把「已导出 3 条待办」的提示剪到只剩 {toast_kept} 秒，同步闪帧也留着。适合粗剪，结果画面要人工补回。</td></tr>
<tr><td class="n">+</td><td>本页分镜生成器 + axe-core {E(T1.get("axe_version", "-"))}</td><td>5 类产品 × 3 种时长 × 3 种比例全部生成并检查总时长、落拍、字幕速度；画布预览播放；MediaRecorder 导出 WebM 并用 ffprobe 检查；下载 JSON / Markdown</td><td><span class="st st-ok">实测通过</span> {T1S["passed"]}/{T1S["checks"]}；axe 违规：{"、".join(f"{k} {v}" for k, v in T1S["axe_violations"].items())}（反向对照的那条说明检测有效）。</td></tr>
</tbody></table></div>
<p class="note">最值得移植的一项机制：<b>分镜即数据，渲染逐帧确定</b>。镜头顺序、拍数、字幕、缩放关键帧都存在一份 JSON 里；Remotion 用 useCurrentFrame 按帧号算画面，FFmpeg 用 zoompan 按时间算画面，两条路线拿同一份数据渲染，聚焦位置只差 {T4S["maxDiffVsFfmpegPx"]} px。这样改文案、换比例、换产品都只是改数据再跑一次，不用重剪；座舱 HMI 的动效规格、演示视频同样可以这样存。</p>
<h3>逐项图解与试跑指令</h3><div class="cards">{cards}</div>
'''
    risks_html = H(dict(no="07", title="20 项风险：方向 15 × HMI 主线", lead="每一项给出在本方向上的具体做法和可检测信号。")) + '<div class="tw"><table class="ledger dense"><thead><tr><th class="n">#</th><th>风险</th><th>本方向做法</th><th>检测信号</th></tr></thead><tbody>' + "".join(f'<tr><td class="n">{i+1:02d}</td><td><b>{E(a)}</b></td><td>{E(b)}</td><td>{E(c)}</td></tr>' for i, (a, b, c) in enumerate(RISKS)) + '</tbody></table></div>'
    models_html = H(dict(no="08", title="20 个思维模型核对", lead="逐项对照网站内容；原清单缺少节奏和剪辑方面的模型，补充 6 个。")) + '<div class="tw"><table class="ledger dense"><thead><tr><th class="n">#</th><th>模型</th><th>在方向 15 的落点</th><th>在哪里看</th></tr></thead><tbody>' + "".join(f'<tr><td class="n">{i+1:02d}</td><td><b>{E(a)}</b></td><td>{E(b)}</td><td>{E(c)}</td></tr>' for i, (a, b, c) in enumerate(MODELS)) + '</tbody></table></div><h3>补充模型</h3><ul>' + "".join(f"<li><b>{E(a)}</b>：{E(b)}</li>" for a, b in EXTRA) + '</ul>'
    rounds_html = H(dict(no="09", title="去 AI 味：5 轮迭代记录", lead="每轮写发现、改动和检查结果。检查由脚本或截图完成，原始记录见 iterations/ROUND_LOG.md。")) + '<ol class="rounds">' + "".join(f'<li><b>R{x["r"]} · {E(x["title"])}</b><p>发现：{E(x["found"])}</p><p>改动：{E(x["change"])}</p><p class="mono small">检查：{E(x["check"])} → {E(x["result"])}</p></li>' for x in ROUNDS) + '</ol>'
    ptypes = "".join(f'<label class="opt"><input type="radio" name="ptype" value="{t["id"]}"{" checked" if i == 0 else ""}> {E(t["name"])}</label>' for i, t in enumerate(SH.TYPES))
    durs = "".join(f'<label class="opt"><input type="radio" name="dur" value="{d}"{" checked" if d == "30" else ""}> {d} 秒 <span class="small">（{v["bpm"]} BPM，{sum(x[1] for x in v["segs"])} 拍）</span></label>' for d, v in SH.DUR.items())
    ratios = "".join(f'<label class="opt"><input type="radio" name="ratio" value="{k}"{" checked" if k == "16:9" else ""}> {k} <span class="small">（{E(v["note"])}）</span></label>' for k, v in SH.RATIOS.items())
    tool_html = f'''<header class="sh"><span class="no">05</span><div><h2>分镜与模板生成器</h2><p class="lead">选产品类型、时长和比例，生成分镜表（镜头、时长、字幕、转场、节拍点），右侧画布实时预览模板动画，可导出 WebM 预览，也可下载分镜 JSON / Markdown。全部在浏览器本地运行；预览里的界面是抽象色块，不是任何真实产品。</p></div></header>
<div class="gen">
<form id="genForm" onsubmit="return false">
<fieldset><legend>① 产品类型</legend>{ptypes}</fieldset>
<fieldset><legend>② 时长</legend>{durs}</fieldset>
<fieldset><legend>③ 比例</legend>{ratios}</fieldset>
<p class="small">剪切点都落在节拍上：一拍 = 60 ÷ BPM 秒。时长、缩放倍率、阈值均为建议值。</p>
</form>
<div>
<p class="mono small" id="genSum" aria-live="polite"></p>
<div class="preview"><canvas id="pv" width="960" height="540" role="img" aria-label="分镜预览"></canvas></div>
<div class="beats" id="beats" aria-hidden="true"></div>
<div class="ctl"><button type="button" class="btn" id="pBtn" aria-pressed="false">▶ 播放</button><button type="button" class="btn ghost" id="rBtn">↺ 从头</button><button type="button" class="btn red" id="xBtn">导出 WebM 预览</button><span class="mono small" id="tc" aria-live="off"></span></div>
<p class="small" id="xMsg" aria-live="polite"></p>
<div class="out-tabs" role="tablist" aria-label="生成结果">
<button role="tab" id="tab-sb" aria-controls="o-sb" aria-selected="true">分镜表</button><button role="tab" id="tab-chk" aria-controls="o-chk" aria-selected="false" tabindex="-1">检查</button><button role="tab" id="tab-exp" aria-controls="o-exp" aria-selected="false" tabindex="-1">导出参数</button></div>
<div class="panel" id="o-sb" role="tabpanel" aria-labelledby="tab-sb"></div>
<div class="panel" id="o-chk" role="tabpanel" aria-labelledby="tab-chk" hidden></div>
<div class="panel" id="o-exp" role="tabpanel" aria-labelledby="tab-exp" hidden></div>
<div class="dlbar"><button type="button" class="btn" id="dlMd">下载 Markdown</button><button type="button" class="btn ghost" id="dlJson">下载 JSON</button></div>
</div></div>
<h3 id="reels">本机渲染的样片（示例）</h3>
<p class="small">录的是自制的虚构产品「小记」，音轨是 FFmpeg 合成的节拍，字体 Noto Sans CJK（OFL）。两版来自同一份分镜 JSON 和同一组缩放关键帧（trials/t3_ffmpeg.py）。</p>
<div class="reels">
<figure class="reel"><video data-vid="v16" controls playsinline preload="metadata" width="1280" height="720" aria-label="16:9 样片，12.6 秒"><track kind="captions" srclang="zh" label="中文字幕" src="media/sample.vtt" default></video><figcaption><p>16:9 · 1280×720 · {T3S["durationSec"]} 秒 · {T3S["sizeKB"]} KB · 4 个镜头 · 100 BPM</p></figcaption></figure>
<figure class="reel"><video data-vid="v9" controls playsinline preload="metadata" width="720" height="1280" aria-label="9:16 样片，12.6 秒"><track kind="captions" srclang="zh" label="中文字幕" src="media/sample.vtt" default></video><figcaption><p>9:16 · 720×1280 · 基础缩放 1.35× · 聚焦 2.2×</p></figcaption></figure>
</div>'''
    toc = "".join(f'<a href="#{a}">{b}</a>' for a, b in [("tool","05 生成器"),("reels","样片"),("brief","01 需求"),("salary","02 年薪"),("github","03 GitHub"),("principles","04 七问"),("scale","06 百倍"),("risks","07 风险"),("models","08 模型"),("rounds","09 迭代"),("verify","10 验证")])
    body = [f'''<section id="top" class="hero"><div class="hero-txt"><p class="kicker"><span>SIDEBIZ · 15</span>DARKROOM CUT</p>
<h1>第 3 秒，<br><span class="nw">先让人看到<span class="dev">结果</span></span></h1>
<p>一支产品演示片，观众先要看到「它能做成什么」，再看怎么做。这一页把演示片拆成可以复用的几样东西：分镜结构、可重录的录屏脚本、跟随点击的缩放、落在节拍上的剪切点、一次出横竖两版；用 4 个开源工具实测，再回答：<b>换录屏就能出片的演示视频模板</b>能不能卖，并用 7 天验证有没有人愿意付钱。</p>
<ul class="facts"><li><b>{T3S["renderSec"]} s</b><span>渲染 12.6 秒样片<br>16:9 + 9:16（t3）</span></li><li><b>{min(T2S["alignErrMs"])}–{max(T2S["alignErrMs"])} ms</b><span>点击波纹晚于日志<br>缩放提前 0.1 秒（t2）</span></li><li><b>20</b><span>个 GitHub 项目<br>{sum(1 for r in repos if r["status"] == "实测通过")} 个本机实测</span></li></ul>
<nav class="toc" aria-label="目录">{toc}</nav></div>
<figure class="hero-img"><img data-img="hero" alt="暗房红色安全灯下，三张相纸夹在绳上晾干，每张印着一个简单的界面线框和光标；下方显影盘里还有一张，旁边卷着带齿孔的胶片" width="1280" height="720"><figcaption>示意图（AI 生成）</figcaption></figure></section>''']
    body.append(f'<section id="tool">{pg(tool_html, "05")}</section>')
    def fig(key, alt, cap): return f'<figure class={Q}inline-img{Q}><img data-img={Q}{key}{Q} alt={Q}{alt}{Q} width={Q}720{Q} height={Q}540{Q}><figcaption>{cap}</figcaption></figure>'
    body.append(f'<section id="brief">{pg(H(sec["brief"]) + render_blocks(sec["brief"]["blocks"]) + fig("desk", "桌面俯视：一张排满小格线框的印样，放大镜压在其中一格上，边上用笔标了拍号 1 到 4，旁边有秒表和胶片", "分镜像印样一样排在一张纸上（示意图，AI 生成）"), "01")}</section>')
    body.append(f'<section id="salary">{pg(H(sec["salary"]) + render_blocks(sec["salary"]["blocks"]), "02")}</section>')
    body.append(f'<section id="github">{pg(gh_html, "03")}</section>')
    body.append(f'<section id="principles">{pg(H(sec["principles"]) + render_blocks(sec["principles"]["blocks"]), "04")}</section>')
    body.append(f'<section id="scale">{pg(H(sec["scale"]) + render_blocks(sec["scale"]["blocks"]) + fig("hmi", "夜间的通用中控台：旋钮和中控屏，屏上是灰色方块界面和一个带波纹的点击位置；前景的小监视器里是同一画面的放大", "同样的聚焦与节奏，用在座舱 HMI 演示上（示意图，AI 生成）"), "06")}</section>')
    body.append(f'<section id="risks">{pg(risks_html, "07")}</section>')
    body.append(f'<section id="models">{pg(models_html, "08")}</section>')
    body.append(f'<section id="rounds">{pg(rounds_html, "09")}</section>')
    links = " · ".join(f'<a href={Q}{u}{Q}>{t}</a>' for t, u in [("report.md","report.md"),("storyboard-rules.json","samples/storyboard-rules.json"),("storyboard-sample.json","samples/storyboard-sample.json"),("t1","trials/t1_out.json"),("t2","trials/t2_out.json"),("t3","trials/t3_out.json"),("t4","trials/t4_out.json"),("t5","trials/t5_out.json"),("verified-repos.json","samples/verified-repos.json")])
    body.append(f'<section id="verify" class="verify">{pg(H(dict(no="10", title="价值、有效性与数据验证", lead="本页是全站唯一的验证说明页。")) + render_blocks(VERIFY) + f"<p class={Q}small{Q}>文件：{links}</p>", "10")}</section>')
    return f'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>15 · 产品演示录屏 / 发布短片模板</title>
<meta name="description" content="产品演示视频的叙事与录屏剪辑模板：15 / 30 / 60 秒分镜结构、可重录录屏脚本、跟随点击缩放、按拍剪切、16:9 与 9:16；分镜生成器与浏览器预览；20 个 GitHub 项目核验。">
<link rel="icon" href="data:,"><link rel="stylesheet" href="styles.css"></head><body>
<main>
{"".join(body)}
</main>
<footer><span>方向 15 · 2026-12-17 · 证据口径见 #verify</span><a href="#top">回到顶部 ↑</a></footer>
<script src="shots-data.js"></script><script src="assets-data-hero.js"></script><script src="assets-data-desk.js"></script><script src="assets-data-hmi.js"></script><script src="assets-data-v16.js"></script><script src="assets-data-v9.js"></script><script src="app.js"></script></body></html>'''
(ROOT/"index.html").write_text(page(), encoding="utf-8")

md = ["# 方向 15｜产品演示录屏 / 发布动效短片模板 — 完整报告", "", "在线：https://wulinjun007.github.io/sidebiz-15-product-demo-video-templates/", ""]
for s in S:
    md.append(f"## {s['no']} {s['title']}"); md.append(s["lead"]); md.append("")
    if s["id"] == "github":
        md.append("### 统一样题"); md.append(UNIFIED["task"]); md.append(""); md.append("**交付物**"); md += [f"- {x}" for x in UNIFIED["deliver"]]
        md.append(""); md.append("**通过标准**"); md += [f"{i+1}. {x}" for i, x in enumerate(UNIFIED["passc"])]
        md.append("\n候选 30 个，排除：" + "；".join(f"{k}（{v}）" for k, v in EXCLUDED.items()) + "。实纳 20 个。\n")
        md.append("| # | 项目 | commit | 日期 | ★ | 许可 | 适配/协同/追踪/维护 | 总分 | 状态 |\n|---|---|---|---|---|---|---|---|---|")
        md += [f"| {r['rank']} | {r['name']} | {r['sha']} | {r['date']} | {r['stars']} | {r['lic']} | {r['fit']}/{r['collab']}/{r['track']}/{r['maint']} | {r['score']} | {r['status']} |" for r in repos]
        md.append(f"\n### Top 3 试跑（另补测 1 个 + 网页工具）\n- Remotion {T4['remotion']}：渲染 {T4S['renderSec']:.1f} 秒、{T4S['sizeKB']} KB，与 FFmpeg 版聚焦相差 ≤ {T4S['maxDiffVsFfmpegPx']} px\n- Playwright {EV['playwright']}：无光标（暗像素 {T2S['cursorPxPlain']}），注入后 {T2S['cursorPxOverlay']}；波纹 {T2S['rippleDetected']}，晚 {T2S['alignErrMs']} ms\n- FFmpeg：两版 {T3S['renderSec']} 秒，剪切点 {T3S['cutsOnBeat']}，聚焦 {T3S['focusFound']}（≤ {T3S['focusMaxErrPx']} px），竖版正文 {T3S['verticalMinTextPx']}\n- auto-editor {T5['autoEditor']}：{T5['summary']}\n- 网页工具：{T1S['passed']}/{T1S['checks']}，axe {T1S['axe_violations']}")
        md.append("\n最值得移植的机制：分镜即数据，渲染逐帧确定。同一份 JSON 两种引擎渲染，聚焦相差 ≤ %s px。\n" % T4S['maxDiffVsFfmpegPx'])
        for r in repos:
            md += ["", f"#### #{r['rank']:02d} {r['name']}", f"- 核心机制：{r['mech']}", f"- 可借用：{r['borrow']}", f"- 位置：{r['where']}", f"- 证据：{r['ev']}", f"- 试跑：{r['cmd']}"] + ([f"- 许可：{r['lic_note']}"] if r['lic_note'] else [])
        md.append("")
    else:
        md.append(render_blocks(s["blocks"], md=True)); md.append("")
    if s["id"] == "principles":
        md.append("## 05 网站、生成器与样片"); md.append(f"分镜生成器：{len(SH.TYPES)} 类产品 × {len(SH.DUR)} 种时长 × {len(SH.RATIOS)} 种比例；输出分镜表、检查、导出参数，下载 JSON / Markdown，画布预览可导出 WebM。样片两版：media/sample-16x9.mp4、media/sample-9x16.mp4（{T3S['durationSec']} 秒）。\n")
        for d, v in SH.DUR.items(): md.append(f"- {d} 秒 · {v['bpm']} BPM：" + " → ".join(f"{a}（{b} 拍）" for a, b in v["segs"]))
        md.append("")
        for k, v in SH.RATIOS.items(): md.append(f"- {k}（{v['w']}×{v['h']}）：缩放 {v['base']}× / {v['zoom']}×；{v['cap']}")
        md.append("")
md.append("## 07 20 项风险\n\n| # | 风险 | 做法 | 检测信号 |\n|---|---|---|---|"); md += [f"| {i+1} | {a} | {b} | {c} |" for i, (a, b, c) in enumerate(RISKS)]
md.append("\n## 08 思维模型\n\n| # | 模型 | 落点 | 在哪里看 |\n|---|---|---|---|"); md += [f"| {i+1} | {a} | {b} | {c} |" for i, (a, b, c) in enumerate(MODELS)]
md.append("\n补充："); md += [f"- {a}：{b}" for a, b in EXTRA]
md.append("\n## 09 五轮迭代"); md += [f"- R{x['r']} {x['title']}：{x['change']}（检查：{x['check']} → {x['result']}）" for x in ROUNDS]
md.append("\n## 10 价值、有效性与数据验证\n"); md.append(render_blocks(VERIFY, md=True))
(ROOT/"report.md").write_text("\n".join(md), encoding="utf-8")
print("built", len(repos), len(SH.TYPES), (ROOT/"index.html").stat().st_size, (ROOT/"report.md").stat().st_size, "toast", toast_kept)
