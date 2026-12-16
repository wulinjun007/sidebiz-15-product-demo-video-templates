// t4：Remotion 4 用同一份分镜 JSON + 缩放关键帧渲染样片，对比 FFmpeg 路线
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition, ensureBrowser } from '@remotion/renderer';
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
const HERE = path.dirname(fileURLToPath(import.meta.url)); const R = path.join(HERE, 'remotion'); const ROOT = path.dirname(HERE);
const t3 = JSON.parse(fs.readFileSync(path.join(HERE, 't3_out.json')));
fs.mkdirSync(path.join(R, 'public'), { recursive: true });
fs.copyFileSync(path.join(HERE, 'rec/take-overlay.webm'), path.join(R, 'public/take.webm'));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(ROOT, 'media/sample-16x9.mp4'), '-vn', path.join(R, 'public/beat.wav')]);
fs.writeFileSync(path.join(R, 'props.json'), JSON.stringify({ sb: t3.storyboard, zoomKeys: t3.zoomKeys }));
const out = { remotion: JSON.parse(fs.readFileSync(path.join(HERE, 'node_modules/remotion/package.json'))).version, steps: [] };
const t0 = Date.now(); let serveUrl;
try { serveUrl = await bundle({ entryPoint: path.join(R, 'src/index.jsx'), publicDir: path.join(R, 'public') }); out.steps.push({ step: 'bundle', ok: true, sec: (Date.now() - t0) / 1000 }); }
catch (e) { out.steps.push({ step: 'bundle', ok: false, err: String(e).slice(0, 400) }); }
if (serveUrl) {
  const opts = { browserExecutable: process.env.REMOTION_BROWSER || null, chromiumOptions: { gl: 'swangle' } };
  try {
    const t1 = Date.now();
    const comp = await selectComposition({ serveUrl, id: 'Demo', inputProps: { sb: t3.storyboard, zoomKeys: t3.zoomKeys }, ...opts });
    out.steps.push({ step: 'selectComposition', ok: true, sec: (Date.now() - t1) / 1000, frames: comp.durationInFrames });
    const t2 = Date.now(); const file = path.join(ROOT, 'media/sample-remotion.mp4');
    await renderMedia({ composition: comp, serveUrl, codec: 'h264', crf: 30, outputLocation: file, inputProps: { sb: t3.storyboard, zoomKeys: t3.zoomKeys }, concurrency: 2, ...opts });
    out.steps.push({ step: 'renderMedia', ok: true, sec: (Date.now() - t2) / 1000 });
    const pr = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size', '-of', 'json', file]).toString());
    out.summary = { ok: true, durationSec: +(+pr.format.duration).toFixed(2), sizeKB: Math.round(pr.format.size / 1024), renderSec: (Date.now() - t2) / 1000, browser: opts.browserExecutable || 'Remotion 自带 chrome-headless-shell' };
  } catch (e) { out.steps.push({ step: 'render', ok: false, err: String(e).slice(0, 600) }); out.summary = { ok: false }; }
}
fs.writeFileSync(path.join(HERE, 't4_out.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 2500));
