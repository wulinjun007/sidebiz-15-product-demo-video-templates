// t2：Playwright 录制自制虚构产品「小记」，注入光标与点击波纹，记录事件时间并用闪帧对齐
import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'rec'); fs.mkdirSync(OUT, { recursive: true });
const APP = 'file://' + path.join(HERE, 'demo-app/index.html');
const OVERLAY = process.env.NO_OVERLAY ? false : true;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: OUT, size: { width: 1280, height: 720 } } });
await ctx.addInitScript((overlay) => {
  window.__ev = []; window.__t0 = null;
  const now = () => window.__t0 === null ? -1 : (performance.now() - window.__t0) / 1000;
  addEventListener('DOMContentLoaded', () => {
    if (overlay) {
      const c = document.createElement('div'); c.id = '__cur';
      c.style.cssText = 'position:fixed;left:-50px;top:-50px;width:22px;height:22px;border-radius:50%;background:rgba(20,20,20,.85);border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);pointer-events:none;z-index:99999;transform:translate(-50%,-50%);transition:transform .08s';
      document.body.appendChild(c);
      addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
      addEventListener('mousedown', e => { c.style.transform = 'translate(-50%,-50%) scale(.8)'; const r = document.createElement('div');
        r.style.cssText = 'position:fixed;left:' + e.clientX + 'px;top:' + e.clientY + 'px;width:16px;height:16px;border:4px solid #ff3d1f;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;z-index:99998;transition:all .45s ease-out;opacity:1';
        document.body.appendChild(r); requestAnimationFrame(() => { r.style.width = r.style.height = '64px'; r.style.opacity = '0'; }); setTimeout(() => r.remove(), 600); }, true);
      addEventListener('mouseup', () => { c.style.transform = 'translate(-50%,-50%)'; }, true);
    }
    addEventListener('click', e => { const t = e.target.closest('button,.note'); const bb = t && t.querySelector('b'); window.__ev.push({ t: now(), type: 'click', x: e.clientX, y: e.clientY, label: t ? (bb ? bb.textContent : t.textContent).trim().slice(0, 12) : '' }); }, true);
  });
  window.__flash = () => new Promise(res => { const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;background:#ff00ff;z-index:100000';
    document.body.appendChild(f); requestAnimationFrame(() => { window.__t0 = performance.now(); setTimeout(() => { f.remove(); res(); }, 300); }); });
  window.__mark = (label) => window.__ev.push({ t: now(), type: 'mark', label });
}, OVERLAY);
const p = await ctx.newPage();
const wall0 = Date.now();
await p.goto(APP); await p.waitForTimeout(800);
await p.mouse.move(640, 360);
await p.evaluate(() => window.__flash());
const box = async (sel) => { const b = await p.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const glide = async (sel, steps = 24) => { const [x, y] = await box(sel); await p.mouse.move(x, y, { steps }); return [x, y]; };
await p.waitForTimeout(600);
await glide('#n2'); await p.waitForTimeout(250); await p.mouse.down(); await p.mouse.up();
await p.waitForTimeout(900);
await glide('#go', 30); await p.waitForTimeout(300); await p.mouse.down(); await p.mouse.up();
await p.evaluate(() => window.__mark('等待开始'));
await p.waitForSelector('#exp', { state: 'visible' });
await p.evaluate(() => window.__mark('结果出现'));
await p.waitForTimeout(900);
await glide('#exp', 26); await p.waitForTimeout(300); await p.mouse.down(); await p.mouse.up();
await p.waitForTimeout(1800);
const ev = await p.evaluate(() => window.__ev);
const video = p.video(); await ctx.close(); const vpath = await video.path(); await b.close();
const name = OVERLAY ? 'take-overlay.webm' : 'take-plain.webm';
fs.renameSync(vpath, path.join(OUT, name));
fs.writeFileSync(path.join(OUT, OVERLAY ? 'events.json' : 'events-plain.json'), JSON.stringify({ playwright: JSON.parse(fs.readFileSync(path.join(HERE, 'node_modules/playwright-core/package.json'))).version, overlay: OVERLAY, wallSec: (Date.now() - wall0) / 1000, events: ev }, null, 1));
console.log(name, ev.length, 'events', ev.map(e => e.type + ':' + e.label + '@' + e.t.toFixed(2)).join(' | '));
