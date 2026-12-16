/* 方向 15 · 分镜与模板生成器 + 浏览器预览 + 样片（无依赖） */
(function(){
'use strict';
var $=function(id){return document.getElementById(id);};
document.querySelectorAll('img[data-img]').forEach(function(im){var k=im.getAttribute('data-img');if(window.IMG&&IMG[k])im.src=IMG[k];});
function b64blob(d){var p=d.split(','),mime=p[0].split(':')[1].split(';')[0],bin=atob(p[1]),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return URL.createObjectURL(new Blob([a],{type:mime}));}
document.querySelectorAll('video[data-vid]').forEach(function(v){var k=v.getAttribute('data-vid');if(window.VID&&VID[k]){if(VID[k+'p'])v.poster=VID[k+'p'];v.src=b64blob(VID[k]);}});
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
// ---------- 三分支总图 ----------
var PATHS={n:['in','gen','human','chk','gate','out'],t:['in','gen','local','human','chk','gate','out'],r:['in','gen','human','chk','gate','regen','chk','gate','out']};
var NOTE={n:'正常：选产品类型、时长、比例 → 远程模型按结构写字幕初稿 → 人定钩子和结果镜头、跑录屏脚本 → 自动检查（剪切点是否落拍、点击是否在缩放画面里、字幕每秒字数）→ 手机上人工审片 → 渲染 16:9 + 9:16。',
 t:'模型超时：写字幕这一步超过 20 秒（建议值）没有返回，就用生成器里按产品类型预置的本地字幕模板，人改两三处即可，流程不中断。',
 r:'人工退回：审片时发现某个镜头看不清、等待没标注或结果停留太短，只重做被退回的镜头（改分镜或重跑这一段录屏），再跑一次自动检查。'};
var bsvg=document.querySelector('.branch-svg'),bcur='n',btimer=null;
function lit(b,upto){if(!bsvg)return;var p=PATHS[b],n=upto==null?p.length:upto;
 bsvg.querySelectorAll('.e').forEach(function(e){e.classList.remove('lit-n','lit-t','lit-r');});
 bsvg.querySelectorAll('.nd').forEach(function(g){g.classList.remove('lit','warn','cur');});
 for(var i=0;i<n;i++){var g=bsvg.querySelector('.nd[data-n="'+p[i]+'"]');if(g){g.classList.add('lit');if(i===n-1)g.classList.add('cur');if((b==='t'&&p[i]==='gen')||(b==='r'&&p[i]==='regen'))g.classList.add('warn');}
  if(i>0){var e=bsvg.querySelector('.e[data-a="'+p[i-1]+'"][data-b="'+p[i]+'"]');if(e)e.classList.add('lit-'+b);}}
 var nt=$('branchNote');if(nt)nt.textContent=NOTE[b];}
document.querySelectorAll('#branch [data-b]').forEach(function(bt){bt.onclick=function(){bcur=bt.getAttribute('data-b');clearInterval(btimer);
 document.querySelectorAll('#branch [data-b]').forEach(function(x){x.classList.toggle('on',x===bt);x.setAttribute('aria-selected',String(x===bt));});lit(bcur);};});
var sbt=$('stepBtn');if(sbt)sbt.onclick=function(){clearInterval(btimer);var i=1,n=PATHS[bcur].length;if(RM){lit(bcur);return;}lit(bcur,1);btimer=setInterval(function(){i++;lit(bcur,i);if(i>=n)clearInterval(btimer);},650);};
lit('n');
// ---------- 分镜生成器 ----------
var S=window.SB;if(!S||!$('genForm'))return;
function cnt(s){return String(s).replace(/[\s，。、：；！？「」（）·→\-—,.:;!?()]/g,'').length;}
function form(){var f=$('genForm');return {type:f.querySelector('input[name=ptype]:checked').value,dur:f.querySelector('input[name=dur]:checked').value,ratio:f.querySelector('input[name=ratio]:checked').value};}
function kindOf(seg){return seg==='问题'?'title':seg==='收尾'?'end':'screen';}
function build(){var st=form(),T=S.types.filter(function(t){return t.id===st.type;})[0],DU=S.dur[st.dur],RA=S.ratios[st.ratio];
 var beat=60/DU.bpm,at=0,fi=0,shots=[];
 DU.segs.forEach(function(sg,i){var seg=sg[0],b=sg[1],dur=b*beat,cap,vis;
  if(seg==='钩子'){cap=T.caps.hook;vis='先放结果画面：'+T.hook.replace(/^先给结果：/,'');}
  else if(seg==='问题'){cap=T.caps.problem;vis='文字卡：'+T.problem;}
  else if(seg==='演示'){cap=T.caps.feats[fi%T.caps.feats.length];vis='录屏：'+T.feats[fi%T.feats.length];fi++;}
  else if(seg==='结果'){cap=T.caps.proof;vis=T.proof;}
  else if(seg==='对比'){cap=T.caps.compare;vis='前后对比：左边旧流程，右边新流程';}
  else{cap=T.caps.cta;vis='片尾：'+T.cta;}
  var cam=S.camera[seg].replace('1.7×',RA.zoom+'×');if(seg==='演示')cam='光标滑到目标 → 提前 0.1 秒开始缩放到 '+RA.zoom+'× → 点击波纹 → 停 0.9 秒 → 拉回到 '+RA.base+'×';
  var cps=cnt(cap)/Math.max(0.1,dur-0.4);
  var sh={id:'S'+(i+1),seg:seg,kind:kindOf(seg),beats:b,start:+at.toFixed(3),startBeat:Math.round(at/beat),dur:+dur.toFixed(2),visual:vis,camera:cam,caption:cap,cps:+cps.toFixed(1),trans:S.trans[seg],
   hits:seg==='演示'?[Math.round(b*0.45)]:[0],caps:[[0.2,+(dur-0.2).toFixed(2),cap]]};
  if(sh.kind!=='screen'){sh.text=seg==='问题'?T.problem:T.product.replace('（示例）','');sh.sub=seg==='问题'?'':T.cta;}
  if(seg==='演示'&&fi===2&&T.wait)sh.note=T.wait;
  shots.push(sh);at+=dur;});
 return {product:T.product,type:T.name,duration:+st.dur,ratio:st.ratio,size:[RA.w,RA.h],bpm:DU.bpm,beatSec:+beat.toFixed(4),total:+at.toFixed(2),zoom:RA.zoom,baseZoom:RA.base,captionRule:RA.cap,shots:shots};}
function checks(sb){var out=[];sb.shots.forEach(function(s){if(s.cps>5)out.push({lv:'warn',t:s.id+' 字幕每秒 '+s.cps+' 字，超过 5 字（建议值）：缩短字幕或加长镜头'});});
 var res=sb.shots.filter(function(s){return s.seg==='结果';});res.forEach(function(s){out.push({lv:s.dur>=1.5?'ok':'warn',t:s.id+' 结果停留 '+s.dur+' 秒'+(s.dur>=1.5?'，满足 ≥ 1.5 秒':'，不足 1.5 秒')});});
 var bt=60/sb.bpm,off=sb.shots.filter(function(s){return Math.abs(s.start-Math.round(s.start/bt)*bt)>1/60;});var fpb=bt*30;out.push({lv:Math.abs(fpb-Math.round(fpb))<1e-6?'ok':'warn',t:'每拍 '+bt.toFixed(3)+' 秒 = '+(+fpb.toFixed(2))+' 帧（30 fps）'+(Math.abs(fpb-Math.round(fpb))<1e-6?'，剪切点能落在整帧上':'，不是整帧，剪切点会有 1 帧误差')});out.push({lv:off.length?'warn':'ok',t:'剪切点 '+(sb.shots.length-1)+' 个，'+(off.length?off.length+' 个不在拍上':'全部落在 '+sb.bpm+' BPM 的拍上（误差 < 半帧）')});
 out.push({lv:Math.abs(sb.total-sb.duration)<0.01?'ok':'warn',t:'总时长 '+sb.total+' 秒 / 目标 '+sb.duration+' 秒'});
 if(sb.ratio==='9:16')out.push({lv:'ok',t:'9:16：基础缩放 '+sb.baseZoom+'×、聚焦 '+sb.zoom+'×；按 t3，1280 宽录屏里的 15 px 正文在 720 宽竖版里约为 '+(15*720/1280*sb.baseZoom).toFixed(1)+' / '+(15*720/1280*sb.zoom).toFixed(1)+' px'});
 return out;}
var SBN=null;
function render(){SBN=build();var sb=SBN;
 $('genSum').textContent=sb.type+' · '+sb.duration+' 秒 · '+sb.ratio+' · '+sb.bpm+' BPM（每拍 '+sb.beatSec.toFixed(2)+' 秒）· '+sb.shots.length+' 个镜头';
 $('o-sb').innerHTML='<div class="tw"><table class="ledger dense"><thead><tr><th class="n">#</th><th>段落</th><th>时长</th><th>画面</th><th>镜头动作</th><th>字幕</th><th>转场</th><th>节拍点</th></tr></thead><tbody>'+sb.shots.map(function(s){return '<tr><td class="n">'+s.id+'</td><td><b>'+esc(s.seg)+'</b></td><td class="mono">'+s.start.toFixed(1)+'–'+(s.start+s.dur).toFixed(1)+' 秒<br>'+s.beats+' 拍</td><td>'+esc(s.visual)+(s.note?'<br><span class="small">'+esc(s.note)+'</span>':'')+'</td><td>'+esc(s.camera)+'</td><td>'+esc(s.caption)+'<br><span class="small'+(s.cps>5?' warn':'')+'">'+s.cps+' 字/秒</span></td><td>'+esc(s.trans)+'</td><td class="mono">'+s.hits.map(function(h){return '第 '+(h+1)+' 拍';}).join('、')+'</td></tr>';}).join('')+'</tbody></table></div><p class="small">字幕位置：'+esc(sb.captionRule)+'</p>';
 $('o-chk').innerHTML='<ul class="chk">'+checks(sb).map(function(c){return '<li><span class="'+(c.lv==='warn'?'warn':'')+'">'+(c.lv==='warn'?'⚠ ':'✓ ')+esc(c.t)+'</span></li>';}).join('')+'</ul><h4>交付前人工检查</h4><ul class="chk">'+S.checks.map(function(c,i){return '<li><label><input type="checkbox" id="ck'+i+'">'+esc(c)+'</label></li>';}).join('')+'</ul>';
 $('o-exp').innerHTML='<div class="tw"><table class="ledger dense"><thead><tr><th class="n">#</th><th>项</th><th>建议值</th></tr></thead><tbody><tr><td class="n">01</td><td>尺寸</td><td>'+sb.size[0]+'×'+sb.size[1]+'（'+sb.ratio+'）</td></tr>'+S.export.map(function(e,i){return '<tr><td class="n">'+String(i+2).padStart(2,'0')+'</td><td>'+esc(e[0])+'</td><td>'+esc(e[1])+'</td></tr>';}).join('')+'</tbody></table></div>';
 beatsBar(sb);resizeCanvas(sb);T0=performance.now();PT=0;if(!playing)drawAt(RM?sb.shots[1].start+sb.shots[1].dur*0.5:0.6);return sb;}
function md(){var sb=SBN,L=['# 分镜 · '+sb.product,'','类型：'+sb.type+' · 时长：'+sb.duration+' 秒 · 比例：'+sb.ratio+'（'+sb.size.join('×')+'）· 节拍：'+sb.bpm+' BPM','','> 由方向 15 分镜生成器生成（https://wulinjun007.github.io/sidebiz-15-product-demo-video-templates/）。时长、倍率、阈值均为建议值。','','| 镜头 | 段落 | 时间 | 拍数 | 画面 | 镜头动作 | 字幕 | 字/秒 | 转场 |','|---|---|---|---|---|---|---|---|---|'];
 sb.shots.forEach(function(s){L.push('| '+[s.id,s.seg,s.start.toFixed(1)+'–'+(s.start+s.dur).toFixed(1)+'s',s.beats,s.visual+(s.note?'（'+s.note+'）':''),s.camera,s.caption,s.cps,s.trans].join(' | ').replace(/\n/g,' ')+' |');});
 L.push('','## 自动检查','');checks(sb).forEach(function(c){L.push('- '+(c.lv==='warn'?'⚠ ':'✓ ')+c.t);});
 L.push('','## 交付前人工检查','');S.checks.forEach(function(c){L.push('- [ ] '+c);});
 L.push('','## 导出参数','','- 尺寸：'+sb.size.join('×'));S.export.forEach(function(e){L.push('- '+e[0]+'：'+e[1]);});
 L.push('','字幕位置：'+sb.captionRule,'');return L.join('\n');}
function today(){var d=new Date();return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');}
function dl(name,text,type){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);}
function fname(ext){var sb=SBN;return 'storyboard-'+form().type+'-'+sb.duration+'s-'+sb.ratio.replace(':','x')+'-'+today()+'.'+ext;}
$('dlMd').onclick=function(){dl(fname('md'),md(),'text/markdown;charset=utf-8');};
$('dlJson').onclick=function(){dl(fname('json'),JSON.stringify(SBN,null,1),'application/json');};
$('genForm').addEventListener('change',function(){render();});
var tabs=[].slice.call(document.querySelectorAll('.out-tabs [role=tab]'));
function selTab(t){tabs.forEach(function(x){var on=x===t;x.setAttribute('aria-selected',String(on));x.tabIndex=on?0:-1;$(x.getAttribute('aria-controls')).hidden=!on;});}
tabs.forEach(function(t,i){t.onclick=function(){selTab(t);};t.onkeydown=function(e){var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;e.preventDefault();var n=tabs[(i+d+tabs.length)%tabs.length];selTab(n);n.focus();};});
// ---------- 时间轴 ----------
function beatsBar(sb){var h='';sb.shots.forEach(function(s){h+='<div class="seg" style="left:'+(s.start/sb.total*100)+'%;width:'+(s.dur/sb.total*100)+'%">'+s.id+' '+esc(s.seg)+'</div>';});
 for(var b=0;b*sb.beatSec<sb.total-1e-6;b++)h+='<div class="tick" style="left:'+(b*sb.beatSec/sb.total*100)+'%"></div>';h+='<div class="ph" id="ph"></div>';$('beats').innerHTML=h;}
// ---------- 画布预览 ----------
var cv=$('pv'),cx=cv.getContext('2d'),playing=false,T0=0,PT=0,raf=0,rec=null;
function resizeCanvas(sb){var r=S.ratios[sb.ratio];cv.width=r.prev[0];cv.height=r.prev[1];cv.setAttribute('aria-label','分镜预览：'+sb.ratio+' · '+sb.duration+' 秒');}
function sm(t,a,b){if(t<=a)return 0;if(t>=b)return 1;var u=(t-a)/(b-a);return u*u*(3-2*u);}
var UI={w:1280,h:720};
function drawUI(state,k){var c=cx;c.fillStyle='#eef1f4';c.fillRect(0,0,1280,720);c.fillStyle='#fff';c.fillRect(0,0,240,720);c.fillStyle='#d9dee5';c.fillRect(240,0,2,720);
 for(var i=0;i<4;i++){c.fillStyle=i===1&&state>0?'#e3f1ed':'#fff';c.fillRect(14,70+i*62,212,52);c.fillStyle='#39424d';c.fillRect(26,82+i*62,110,12);c.fillStyle='#b6bdc6';c.fillRect(26,102+i*62,80,8);}
 c.fillStyle='#1d232b';c.fillRect(270,30,240,20);c.fillStyle='#fff';c.fillRect(270,80,560,420);c.strokeStyle='#d9dee5';c.strokeRect(270,80,560,420);
 for(var j=0;j<7;j++){c.fillStyle='#c4cad2';c.fillRect(290,104+j*40,(j*97%260)+200,10);}
 c.fillStyle='#2f7d6d';c.fillRect(270,530,130,44);c.fillStyle='#fff';c.fillRect(296,548,78,8);c.fillStyle='#dfe5eb';c.fillRect(412,530,120,44);
 c.fillStyle='#fff';c.fillRect(860,0,420,720);c.fillStyle='#d9dee5';c.fillRect(860,0,2,720);c.fillStyle='#1d232b';c.fillRect(884,30,110,16);
 var n=state>=2?3:0;for(var q=0;q<3;q++){var a=state>=2?Math.min(1,Math.max(0,k*3-q*0.6)):0;c.globalAlpha=a;c.fillStyle='#fff';c.strokeStyle='#d9dee5';c.fillRect(884,70+q*96+(1-a)*10,372,80);c.strokeRect(884,70+q*96+(1-a)*10,372,80);c.fillStyle='#2f7d6d';c.fillRect(900,86+q*96,60,12);c.fillStyle='#39424d';c.fillRect(900,110+q*96,260-q*30,12);c.globalAlpha=1;}
 if(state===0){c.strokeStyle='#c9d0d8';c.setLineDash([6,5]);c.strokeRect(884,70,372,120);c.setLineDash([]);}
 if(state>=2){c.fillStyle='#2f7d6d';c.fillRect(884,380,372,44);}}
var TG=[[120,152],[335,552],[1070,402]];
function frame(t){var sb=SBN,W=cv.width,H=cv.height,c=cx,R=S.ratios[sb.ratio];var sh=sb.shots[sb.shots.length-1];for(var i=0;i<sb.shots.length;i++){if(t<sb.shots[i].start+sb.shots[i].dur){sh=sb.shots[i];break;}}
 var lt=t-sh.start,u=lt/sh.dur;c.setTransform(1,0,0,1,0,0);c.fillStyle='#2b0d10';c.fillRect(0,0,W,H);
 var fs=Math.round(Math.min(W,H)*0.075);
 if(sh.kind!=='screen'){var a=Math.min(1,lt/0.3)*(sh.seg==='收尾'?Math.min(1,(sh.dur-lt)/0.25):1);c.globalAlpha=Math.max(0,a);c.fillStyle='rgba(201,194,184,.5)';c.fillRect(W*0.06,0,4,H);
  c.fillStyle='#f4efe6';c.font='700 '+fs+'px "Noto Sans CJK SC","PingFang SC",sans-serif';c.textAlign='center';c.textBaseline='middle';wrapText(sh.text,W/2,H/2-fs*0.4,W*0.82,fs*1.25);
  if(sh.sub){c.fillStyle='#c9c2b8';c.font=Math.round(fs*0.45)+'px "Noto Sans CJK SC",sans-serif';c.fillText(sh.sub,W/2,H/2+fs*1.3);}c.globalAlpha=1;}
 else{var fit=Math.min(W/1280,H/720),bw=1280*fit,bh=720*fit,ox=(W-bw)/2,oy=sb.ratio==='9:16'?H*0.3:(H-bh)/2;
  var z=R.base,fx=640,fy=360,state=1,k=0,cur=null,clickT=-1,ti=0;
  if(sh.seg==='钩子'){state=2;k=1;z=R.base+0.15*sm(u,0,1);fx=1070;fy=260;}
  else if(sh.seg==='结果'){state=2;k=Math.min(1,u*1.5);}
  else if(sh.seg==='对比'){state=3;}
  else{ti=(sh.id.charCodeAt(1)+sb.duration)%3;var tg=TG[ti];state=ti===2?2:(ti===1&&u>0.55?2:1);k=state===2?Math.min(1,(u-0.5)*3):0;
   var ct=sh.dur*0.45;var p0=[640,420];var mv=sm(lt,0.2,ct-0.1);cur=[p0[0]+(tg[0]-p0[0])*mv,p0[1]+(tg[1]-p0[1])*mv];clickT=lt-ct;
   var zin=sm(lt,ct-0.1-0.35,ct-0.1),zout=sm(lt,ct+0.9,ct+1.25);z=R.base+(R.zoom-R.base)*(zin-zout);fx=tg[0];fy=tg[1];}
  c.save();c.beginPath();c.rect(ox,oy,bw,bh);c.clip();var vw=1280/z,vh=720/z,x0=Math.min(Math.max(fx-vw/2,0),1280-vw),y0=Math.min(Math.max(fy-vh/2,0),720-vh);
  c.setTransform(fit*z,0,0,fit*z,ox-x0*fit*z,oy-y0*fit*z);
  if(state===3){drawUI(1,0);c.fillStyle='rgba(43,13,16,.55)';c.fillRect(0,0,640,720);c.fillStyle='#f4efe6';c.font='700 40px sans-serif';c.textAlign='center';c.fillText('之前',320,360);c.fillStyle='#2b0d10';c.fillText('之后',960,640);}
  else drawUI(state,k);
  if(cur){if(clickT>=0&&clickT<0.5){var rr=8+clickT*90;c.strokeStyle='rgba(216,64,46,'+(1-clickT*2)+')';c.lineWidth=4;c.beginPath();c.arc(cur[0],cur[1],rr,0,Math.PI*2);c.stroke();}
   c.fillStyle='rgba(20,20,20,.85)';c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.arc(cur[0],cur[1],clickT>=0&&clickT<0.12?9:11,0,Math.PI*2);c.fill();c.stroke();}
  c.restore();c.setTransform(1,0,0,1,0,0);
  if(sh.note&&lt<1.8){c.font='700 '+Math.round(fs*0.32)+'px "Noto Sans CJK SC",sans-serif';c.textAlign='right';c.textBaseline='top';var nt=sh.note.split('：')[0];var nw=c.measureText(nt).width;c.fillStyle='rgba(244,239,230,.92)';c.fillRect(W-nw-W*0.05-8,H*0.05-4,nw+16,fs*0.32+10);c.fillStyle='#2b0d10';c.fillText(nt,W-W*0.05,H*0.05);}}
 // 字幕
 var cp=sh.caps[0];if(sh.kind==='screen'&&lt>=cp[0]&&lt<=cp[1]){var cf=Math.round(fs*(sb.ratio==='9:16'?0.62:0.5));c.font='700 '+cf+'px "Noto Sans CJK SC",sans-serif';c.textAlign='center';c.textBaseline='middle';
  var y=sb.ratio==='9:16'?H*0.68:sb.ratio==='1:1'?H*0.82:H*0.86;var tw=Math.min(c.measureText(cp[2]).width,W*0.9);c.fillStyle='rgba(43,13,16,.85)';c.fillRect(W/2-tw/2-12,y-cf*0.75,tw+24,cf*1.5);c.fillStyle='#f4efe6';c.fillText(cp[2],W/2,y,W*0.9);}
 // 节拍点
 var bi=Math.floor(t/sb.beatSec+1e-6),bp=t-bi*sb.beatSec;c.fillStyle='rgba(216,64,46,'+Math.max(0.25,1-bp/0.18)+')';c.beginPath();c.arc(16,16,6,0,Math.PI*2);c.fill();
 c.fillStyle='rgba(244,239,230,.75)';c.font='11px "DejaVu Sans Mono",monospace';c.textAlign='left';c.textBaseline='middle';c.fillText(sh.id+' '+t.toFixed(1)+'s',28,16);
 var ph=$('ph');if(ph)ph.style.left=(t/sb.total*100)+'%';$('tc').textContent=t.toFixed(1)+' / '+sb.total.toFixed(1)+' 秒 · '+sh.id+' '+sh.seg;}
function wrapText(s,x,y,maxw,lh){var c=cx,lines=[],cur='';for(var i=0;i<s.length;i++){var t=cur+s[i];if(c.measureText(t).width>maxw&&cur){lines.push(cur);cur=s[i];}else cur=t;}lines.push(cur);var y0=y-(lines.length-1)*lh/2;lines.forEach(function(l,i){c.fillText(l,x,y0+i*lh);});}
function drawAt(t){frame(Math.max(0,Math.min(SBN.total-0.001,t)));PT=t;}
function loop(){var t=(performance.now()-T0)/1000;if(t>=SBN.total){if(rec){drawAt(SBN.total-0.001);stopRec();playing=false;setBtn();return;}T0=performance.now();t=0;}frame(t);PT=t;raf=requestAnimationFrame(loop);}
function play(){if(playing)return;playing=true;T0=performance.now()-PT*1000;raf=requestAnimationFrame(loop);setBtn();}
function pause(){playing=false;cancelAnimationFrame(raf);setBtn();}
function setBtn(){$('pBtn').textContent=playing?'❚❚ 暂停':'▶ 播放';$('pBtn').setAttribute('aria-pressed',String(playing));}
$('pBtn').onclick=function(){playing?pause():play();};
$('rBtn').onclick=function(){PT=0;T0=performance.now();if(!playing)drawAt(0);};
$('genForm').addEventListener('change',function(){pause();PT=0;});
// 导出 WebM：实时录制画布
function stopRec(){if(rec&&rec.state!=='inactive')rec.stop();}
$('xBtn').onclick=function(){if(!cv.captureStream||!window.MediaRecorder){$('xMsg').textContent='这个浏览器不支持 MediaRecorder，请用 Chrome / Edge / Firefox。';return;}
 pause();var chunks=[],mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm';rec=new MediaRecorder(cv.captureStream(30),{mimeType:mime,videoBitsPerSecond:2500000});
 rec.ondataavailable=function(e){if(e.data.size)chunks.push(e.data);};
 rec.onstop=function(){var blob=new Blob(chunks,{type:'video/webm'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fname('webm');document.body.appendChild(a);a.click();
  $('xMsg').textContent='已导出 '+(blob.size/1024).toFixed(0)+' KB 的 WebM 预览（'+SBN.total+' 秒，浏览器实时录制）。浏览器录的 WebM 不写时长信息，播放器里可能拖不动进度条：用 ffmpeg -i 文件.webm -c copy 新文件.webm 重新封装即可。正式成片请用 t3 / t4 脚本渲染 MP4。';$('xBtn').disabled=false;window.__lastExport={bytes:blob.size,name:a.download};rec=null;setTimeout(function(){a.remove();},500);};
 $('xBtn').disabled=true;$('xMsg').textContent='正在实时录制 '+SBN.total+' 秒…';PT=0;rec.start(250);play();};
window.SB15={build:build,checks:checks,md:md,state:function(){return {playing:playing,t:PT,rec:!!rec};},sb:function(){return SBN;}};
render();
})();
