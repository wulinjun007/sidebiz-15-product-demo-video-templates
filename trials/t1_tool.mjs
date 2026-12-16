// t1：分镜生成器（45 种组合）/ 画布预览 / WebM 导出 / 下载 / 样片 / axe（含反向对照）
import { chromium } from 'playwright-core';
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const URL0 = process.env.URLX || 'http://127.0.0.1:8915/index.html';
const TMP = path.resolve(HERE, '../screenshots/t1'); fs.mkdirSync(TMP, { recursive: true });
const out = { url: URL0, axe_version: require('axe-core/package.json').version, checks: [], axe: {} };
const ok = (name, pass, detail) => { out.checks.push({ name, pass: !!pass, detail }); if (!pass) console.log('FAIL', name, JSON.stringify(detail).slice(0, 600)); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const t0 = Date.now();
await p.goto(URL0, { waitUntil: 'networkidle' });
async function axe(label) { await p.addScriptTag({ content: axeSrc }); const r = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, target: v.nodes.slice(0, 3).map(n => n.target.join(' ')) }))); out.axe[label] = r; return r; }
const st0 = await p.evaluate(() => ({ y: scrollY, s: SB15.state(), sum: document.getElementById('genSum').textContent, rows: document.querySelectorAll('#o-sb tbody tr').length, cw: document.getElementById('pv').width, ch: document.getElementById('pv').height }));
ok('打开页面不自动播放、不跳走', !st0.s.playing && st0.y === 0, st0);
ok('默认 AI 工具 · 30 秒 · 16:9：6 个镜头，画布 960×540', st0.rows === 6 && st0.cw === 960 && st0.ch === 540 && st0.sum.includes('30 秒'), st0);
await axe('index-initial');
// 45 种组合
const combos = await p.evaluate(async () => { const f = document.getElementById('genForm'); const res = [];
  for (const t of [...f.querySelectorAll('input[name=ptype]')]) for (const d of [...f.querySelectorAll('input[name=dur]')]) for (const r of [...f.querySelectorAll('input[name=ratio]')]) {
    t.checked = d.checked = r.checked = true; f.dispatchEvent(new Event('change', { bubbles: true })); const sb = SB15.sb();
    const bt = 60 / sb.bpm; const onBeat = sb.shots.every(s => Math.abs(s.start - Math.round(s.start / bt) * bt) < 1 / 60) && sb.shots.every(s => Math.abs(s.start - s.startBeat * bt) < 1 / 60);
    const warn = SB15.checks(sb).filter(c => c.lv === 'warn').map(c => c.t);
    res.push({ k: t.value + '/' + d.value + '/' + r.value, total: sb.total, dur: sb.duration, onBeat, shots: sb.shots.length, rows: document.querySelectorAll('#o-sb tbody tr').length, cw: document.getElementById('pv').width, ch: document.getElementById('pv').height, warn, hasResult: sb.shots.some(s => s.seg === '结果'), resultDur: Math.min(...sb.shots.filter(s => s.seg === '结果').map(s => s.dur)) }); }
  return res; });
out.combos = combos;
ok('45 种组合全部生成，总时长 = 目标时长', combos.length === 45 && combos.every(c => Math.abs(c.total - c.dur) < 0.01), combos.filter(c => Math.abs(c.total - c.dur) >= 0.01).map(c => c.k));
ok('45 种组合的剪切点全部落在拍上', combos.every(c => c.onBeat), combos.filter(c => !c.onBeat).map(c => c.k));
ok('分镜表行数 = 镜头数', combos.every(c => c.rows === c.shots), {});
ok('画布尺寸随比例变化（16:9 960×540 / 9:16 540×960 / 1:1 720×720）', combos.every(c => (c.k.endsWith('16:9') ? c.cw === 960 && c.ch === 540 : c.k.endsWith('9:16') ? c.cw === 540 && c.ch === 960 : c.cw === 720 && c.ch === 720)), {});
ok('每种组合都有结果镜头且停留 ≥ 1.5 秒', combos.every(c => c.hasResult && c.resultDur >= 1.5), combos.filter(c => c.resultDur < 1.5).map(c => c.k));
const warnCombos = combos.filter(c => c.warn.length);
out.warnSummary = warnCombos.map(c => c.k + '：' + c.warn.join('；'));
ok('字幕超速只出现在 15 秒版的钩子（2 秒）', warnCombos.every(c => c.k.includes('/15/') && c.warn.every(w => w.startsWith('S1'))), out.warnSummary);
// 回到默认，切 9:16 测 axe
await p.check('input[name=ptype][value=ai]'); await p.check('input[name=dur][value="30"]'); await p.check('input[name=ratio][value="9:16"]');
await axe('ratio-9x16');
// 播放
await p.check('input[name=ratio][value="16:9"]');
const px = () => p.evaluate(() => { const c = document.getElementById('pv'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4000) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) % 1000003; return h; });
await p.click('#pBtn'); await p.waitForTimeout(400); const h1 = await px(); const s1 = await p.evaluate(() => SB15.state()); await p.waitForTimeout(2600); const h2 = await px(); const s2 = await p.evaluate(() => SB15.state());
ok('播放后时间前进、画面在变', s1.playing && s2.t > s1.t + 2 && h1 !== h2, { s1, s2, h1, h2 });
await p.click('#pBtn'); const s3 = await p.evaluate(() => SB15.state()); ok('再按一次暂停', !s3.playing, s3);
await p.locator('.preview').screenshot({ path: TMP + '/preview-16x9.png' });
// 标签方向键
await p.focus('#tab-sb'); await p.keyboard.press('ArrowRight');
ok('结果标签可用方向键切换', await p.evaluate(() => document.activeElement.id === 'tab-chk' && !document.getElementById('o-chk').hidden), {});
await axe('tab-checks');
// 下载
const [d1] = await Promise.all([p.waitForEvent('download'), p.click('#dlJson')]); const jp = TMP + '/sb.json'; await d1.saveAs(jp); let J = null; try { J = JSON.parse(fs.readFileSync(jp, 'utf8')); } catch (e) { }
ok('下载 JSON：6 个镜头，字段含 kind / beats / caps（与 t3 渲染脚本同名）', J && J.shots.length === 6 && J.shots.every(s => s.kind && s.beats && s.caps), { name: d1.suggestedFilename(), keys: J && Object.keys(J.shots[0]) });
const [d2] = await Promise.all([p.waitForEvent('download'), p.click('#dlMd')]); const mp = TMP + '/sb.md'; await d2.saveAs(mp); const md = fs.readFileSync(mp, 'utf8');
ok('下载 Markdown：分镜表 + 自动检查 + 人工检查 + 导出参数', md.startsWith('# 分镜') && md.includes('| 镜头 | 段落 |') && md.includes('## 自动检查') && (md.match(/- \[ \]/g) || []).length === 6 && md.includes('## 导出参数'), { bytes: md.length });
// 导出 WebM（15 秒、16:9）
await p.check('input[name=dur][value="15"]');
const tx = Date.now();
const [d3] = await Promise.all([p.waitForEvent('download', { timeout: 40000 }), p.click('#xBtn')]); const wp = TMP + '/preview.webm'; await d3.saveAs(wp);
const exportSec = (Date.now() - tx) / 1000;
let meta = 'N/A', decoded = null, frames = null;
try { meta = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wp]).toString().trim(); } catch (e) { }
try { const o = execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,width,height', '-of', 'json', wp]).toString(); const s = JSON.parse(o).streams[0]; frames = +s.nb_read_frames; out.webmSize = [s.width, s.height]; } catch (e) { }
try { const e = execFileSync('ffmpeg', ['-v', 'info', '-i', wp, '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { }
try { const r = execFileSync('ffmpeg', ['-i', wp, '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { }
const st = execFileSync('bash', ['-c', 'ffmpeg -i "' + wp + '" -f null - 2>&1 | grep -o "time=[0-9:.]*" | tail -1']).toString().trim();
out.webm = { exportSec, bytes: fs.statSync(wp).size, containerDuration: meta, decodedTime: st, frames };
const dec = st.replace('time=', '').split(':').reduce((a, x) => a * 60 + +x, 0);
ok('WebM 导出：解码时长 ≈ 15 秒（±0.5）', Math.abs(dec - 15) <= 0.5, out.webm);
ok('WebM 帧数 ≥ 300（≥ 20 fps）', frames >= 300, out.webm);
// 样片
const vids = await p.evaluate(async () => { const vs = [...document.querySelectorAll('video[data-vid]')]; await Promise.all(vs.map(v => v.readyState >= 1 ? 0 : new Promise(r => { v.onloadedmetadata = r; setTimeout(r, 4000); })));
  return vs.map(v => ({ k: v.dataset.vid, dur: v.duration, w: v.videoWidth, h: v.videoHeight, track: v.textTracks.length, cues: v.textTracks[0] && v.textTracks[0].cues ? v.textTracks[0].cues.length : null })); });
ok('两支样片可加载：12.6 秒，1280×720 与 720×1280，带字幕轨', vids.length === 2 && vids.every(v => Math.abs(v.dur - 12.6) < 0.1) && vids[0].w === 1280 && vids[1].h === 1280 && vids.every(v => v.track === 1), vids);
// 反向对照
await p.evaluate(() => { const x = document.createElement('button'); x.id = 'neg'; document.querySelector('main').appendChild(x); });
const neg = await axe('negative-control'); ok('反向对照：无名称按钮被 axe 检出', neg.some(v => v.id === 'button-name'), { ids: neg.map(v => v.id) });
ok('无页面错误', errs.length === 0, errs);
out.pageErrors = errs; out.totalSec = (Date.now() - t0) / 1000;
out.summary = { checks: out.checks.length, passed: out.checks.filter(c => c.pass).length, axe_violations: Object.fromEntries(Object.entries(out.axe).map(([k, v]) => [k, v.length])), webm: out.webm };
fs.writeFileSync(path.join(HERE, 't1_out.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.summary)); console.log(out.warnSummary.join('\n'));
for (const [k, v] of Object.entries(out.axe)) for (const x of v) console.log('AXE', k, x.id, x.impact, x.nodes, x.target.join(' | '));
await b.close();
