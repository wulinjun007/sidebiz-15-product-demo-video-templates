/* Sidebiz 15 · 页面交互 + 分镜生成器 + 样片控制（无外部依赖） */
(function () {
  'use strict';
  var docEl = document.documentElement;
  docEl.classList.add('js');
  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* Captions are burned into the sample videos; keep the WebVTT tracks loaded for AT, but never double-render them. */
  $$('video track').forEach(function (t) { try { t.default = false; if (t.track) t.track.mode = 'hidden'; } catch (e) {} });
  var SANS = '-apple-system,BlinkMacSystemFont,"SF Pro Display","PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  var MONO = '"SF Mono",ui-monospace,Menlo,Consolas,monospace';
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fmtStars(n) { return n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n); }
  function syncScrollRegions(root) {
    $$('.tw,.a-tablewrap', root || document).forEach(function (el) {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.setAttribute('tabindex', '0'); el.setAttribute('role', 'region');
        if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', '可横向滚动查看完整表格');
      } else {
        el.removeAttribute('tabindex'); el.removeAttribute('role'); el.removeAttribute('aria-label');
      }
    });
  }
  var resizeTimer = 0;
  window.addEventListener('resize', function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(function () { syncScrollRegions(); }, 150); });

  /* ============================================================
     Header, nav, scroll state, scroll spy
     ============================================================ */
  var header = $('siteHeader');
  var navToggle = $('navToggle');
  var navLinks = $('navLinks');
  function closeNav() {
    if (!navLinks) return;
    navLinks.classList.remove('is-open');
    if (navToggle) { navToggle.setAttribute('aria-expanded', 'false'); navToggle.setAttribute('aria-label', '打开导航菜单'); }
  }
  if (navToggle && navLinks) {
    navToggle.addEventListener('click', function () {
      var open = navLinks.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
    });
    navLinks.addEventListener('click', function (e) { if (e.target.closest('a')) closeNav(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });
    document.addEventListener('click', function (e) {
      if (!navLinks.classList.contains('is-open')) return;
      if (navLinks.contains(e.target) || navToggle.contains(e.target)) return;
      closeNav();
    });
  }
  function onScroll() { if (header) header.classList.toggle('is-scrolled', window.scrollY > 8); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  if ('IntersectionObserver' in window) {
    var navMap = {};
    $$('.nav-links a').forEach(function (a) { navMap[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        $$('.nav-links a').forEach(function (a) { a.classList.remove('is-active'); });
        var a = navMap[en.target.id];
        if (a) a.classList.add('is-active');
      });
    }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
    ['sample', 'kit', 'studio', 'repos', 'design', 'archive'].forEach(function (id) { var el = $(id); if (el) spy.observe(el); });
  }

  /* ============================================================
     Hero silent loop preview
     ============================================================ */
  var heroV = $('heroVideo'), heroVv = $('heroVideoV'), heroHead = $('heroHead');
  function heroTick() {
    if (!heroV || !heroHead) return;
    var d = heroV.duration || 12.6;
    var p = d ? clamp(heroV.currentTime / d, 0, 1) : 0;
    heroHead.style.left = (p * 100).toFixed(2) + '%';
  }
  if (heroV) {
    heroV.addEventListener('timeupdate', heroTick);
    if (heroVv) heroVv.addEventListener('timeupdate', function () {
      if (Math.abs(heroVv.currentTime - heroV.currentTime) > 0.25) { try { heroVv.currentTime = heroV.currentTime; } catch (e) {} }
    });
    if (!RM) {
      var tryHero = function () {
        var pd = heroV.play(); if (pd && pd.catch) pd.catch(function () {});
        if (heroVv) { var p2 = heroVv.play(); if (p2 && p2.catch) p2.catch(function () {}); }
      };
      if (heroV.readyState >= 2) tryHero(); else heroV.addEventListener('canplay', tryHero, { once: true });
    }
  }

  /* ============================================================
     Sample player: 16:9 + 9:16 synced, chapters, custom controls
     ============================================================ */
  (function sample() {
    var mv = $('mainVideo'), vv = $('vertVideo');
    if (!mv || !vv) return;
    var screen = $('sampleScreen'), bar = document.querySelector('.player-bar');
    var playBtn = $('playPause'), bigPlay = $('bigPlay'), muteBtn = $('muteToggle');
    var timeline = $('sampleTimeline'), fill = $('stFill'), knob = $('stKnob'), tc = $('timecode');
    var chaps = $$('.chap');
    var unmuted = false, playing = false, scrubbing = false, dur = 12.6, raf = 0;

    function setPlayingUI(on) {
      playing = on;
      if (bar) bar.classList.toggle('is-playing', on);
      if (screen) screen.classList.toggle('is-playing', on);
      if (playBtn) {
        playBtn.setAttribute('aria-pressed', String(on));
        playBtn.setAttribute('aria-label', on ? '暂停样片' : '播放样片');
      }
      if (bigPlay) bigPlay.setAttribute('aria-label', on ? '暂停样片' : (mv.currentTime >= dur - 0.05 ? '重播样片' : '播放样片'));
    }
    function fmt(t) {
      t = Math.max(0, t || 0);
      return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    }
    function updateTimeUI() {
      var t = clamp(mv.currentTime || 0, 0, dur);
      var p = dur ? t / dur : 0;
      if (fill) fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      if (knob) knob.style.left = (p * 100).toFixed(2) + '%';
      if (tc) tc.textContent = fmt(t) + ' / ' + fmt(dur);
      if (timeline) {
        timeline.setAttribute('aria-valuenow', t.toFixed(1));
        timeline.setAttribute('aria-valuetext', t.toFixed(1) + ' 秒');
      }
      var active = 0;
      chaps.forEach(function (c, i) {
        var s = parseFloat(c.getAttribute('data-start')) || 0;
        var next = i + 1 < chaps.length ? (parseFloat(chaps[i + 1].getAttribute('data-start')) || dur) : dur;
        if (t >= s - 0.02 && t < next - 0.02) active = i;
        if (t >= dur - 0.05) active = chaps.length - 1;
      });
      chaps.forEach(function (c, i) {
        c.classList.toggle('is-active', i === active);
        if (i === active) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
      });
    }
    function syncVert() {
      if (vv.readyState >= 1 && Math.abs(vv.currentTime - mv.currentTime) > 0.12) {
        try { vv.currentTime = mv.currentTime; } catch (e) {}
      }
    }
    function seek(t, sync) {
      t = clamp(t, 0, dur);
      try { mv.currentTime = t; } catch (e) {}
      if (sync !== false) { try { vv.currentTime = t; } catch (e) {} }
      updateTimeUI();
    }
    function playAll() {
      if (mv.currentTime >= dur - 0.05) seek(0);
      mv.muted = !unmuted;
      try { vv.currentTime = mv.currentTime; } catch (e) {}
      var p = mv.play();
      if (p && p.catch) p.catch(function () { setPlayingUI(false); });
      var p2 = vv.play();
      if (p2 && p2.catch) p2.catch(function () {});
      setPlayingUI(true);
      if (!raf) tickLoop();
    }
    function pauseAll() {
      mv.pause(); vv.pause(); setPlayingUI(false);
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    function toggleAll() { if (mv.paused) playAll(); else pauseAll(); }
    function tickLoop() {
      raf = requestAnimationFrame(function () {
        if (!playing) { raf = 0; return; }
        if (!scrubbing) {
          syncVert();
          updateTimeUI();
        }
        if (mv.ended || (dur && mv.currentTime >= dur - 0.02)) {
          updateTimeUI();
          pauseAll();
          if (bigPlay) bigPlay.setAttribute('aria-label', '重播样片');
          return;
        }
        tickLoop();
      });
    }
    function loaded() {
      dur = (isFinite(mv.duration) && mv.duration > 0) ? mv.duration : 12.6;
      timeline && timeline.setAttribute('aria-valuemax', dur.toFixed(1));
      updateTimeUI();
    }
    if (isFinite(mv.duration) && mv.duration > 0) loaded();
    mv.addEventListener('loadedmetadata', loaded);
    mv.addEventListener('timeupdate', function () { if (!playing) updateTimeUI(); });
    mv.addEventListener('ended', function () { pauseAll(); updateTimeUI(); });
    mv.addEventListener('click', toggleAll);
    if (bigPlay) bigPlay.addEventListener('click', toggleAll);
    if (playBtn) playBtn.addEventListener('click', toggleAll);
    chaps.forEach(function (c) {
      c.addEventListener('click', function () {
        var t = parseFloat(c.getAttribute('data-start')) || 0;
        seek(t); playAll();
      });
    });
    if (muteBtn) {
      muteBtn.addEventListener('click', function () {
        unmuted = !unmuted;
        mv.muted = !unmuted;
        vv.muted = true;
        muteBtn.classList.toggle('is-unmuted', unmuted);
        muteBtn.setAttribute('aria-pressed', String(unmuted));
        muteBtn.setAttribute('aria-label', unmuted ? '静音' : '打开声音');
      });
    }
    function timeFromPointer(e) {
      var r = timeline.getBoundingClientRect();
      return clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1) * dur;
    }
    if (timeline) {
      timeline.addEventListener('pointerdown', function (e) {
        scrubbing = true;
        try { timeline.setPointerCapture(e.pointerId); } catch (err) {}
        seek(timeFromPointer(e));
      });
      timeline.addEventListener('pointermove', function (e) { if (scrubbing) seek(timeFromPointer(e)); });
      var stopScrub = function (e) {
        if (!scrubbing) return;
        scrubbing = false;
        try { timeline.releasePointerCapture(e.pointerId); } catch (err) {}
      };
      timeline.addEventListener('pointerup', stopScrub);
      timeline.addEventListener('pointercancel', stopScrub);
      timeline.addEventListener('keydown', function (e) {
        var t = mv.currentTime || 0, d = 0;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') d = 0.5;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') d = -0.5;
        else if (e.key === 'Home') { e.preventDefault(); seek(0); return; }
        else if (e.key === 'End') { e.preventDefault(); seek(dur); return; }
        if (d) { e.preventDefault(); seek(t + d); }
      });
    }
    updateTimeUI();

    /* ---- Apple Slides style lightbox ---- */
    var dialog = $('slideDialog');
    var slides = [
      { img: 'media/frames/s1.jpg', alt: 'S1 钩子画面：42 分钟会议，整理成 3 条待办', time: '0.0–2.4 秒', title: 'S1 · 钩子', body: '先放结果：42 分钟会议，整理成 3 条待办。片名压在画面上方，2.4 秒后硬切到演示。' },
      { img: 'media/frames/s2.jpg', alt: 'S2 演示画面：选择会议后点击一键整理', time: '2.4–6.0 秒', title: 'S2 · 演示', body: '选会议 → 点「一键整理」。两次点击各缩放 1.7×，缩放比点击早 0.1 秒开始，波纹落在目标上。' },
      { img: 'media/frames/s3.jpg', alt: 'S3 结果画面：3 条待办卡片与导出到待办按钮', time: '6.0–10.2 秒', title: 'S3 · 结果', body: '结果停留 4.2 秒：3 条待办的负责人、截止日都在画面里。同一界面内的跳剪看不出等待，因此左上角标了「已剪掉 2.6 秒等待」。' },
      { img: 'media/frames/s4.jpg', alt: 'S4 收尾画面：小记，虚构产品，仅作模板示例', time: '10.2–12.6 秒', title: 'S4 · 收尾', body: '产品名 + 一句说明 + 「虚构产品 · 仅作模板示例」。最后 0.25 秒淡出，不占观众额外注意力。' }
    ];
    var slideIdx = 0, lastFocus = null;
    function renderSlide(i) {
      slideIdx = (i + slides.length) % slides.length;
      var s = slides[slideIdx];
      if ($('slideImg')) { $('slideImg').src = s.img; $('slideImg').alt = s.alt; }
      if ($('slideCount')) $('slideCount').textContent = (slideIdx + 1) + ' / ' + slides.length;
      if ($('slideTime')) $('slideTime').textContent = s.time;
      if ($('slideTitle')) $('slideTitle').textContent = s.title;
      if ($('slideBody')) $('slideBody').textContent = s.body;
      $$('#slideDots button').forEach(function (b, k) { b.setAttribute('aria-selected', String(k === slideIdx)); b.tabIndex = k === slideIdx ? 0 : -1; });
    }
    if (dialog && $('openSlides')) {
      var dots = $('slideDots');
      slides.forEach(function (s, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', '第 ' + (i + 1) + ' 帧：' + s.title);
        b.addEventListener('click', function () { renderSlide(i); });
        dots.appendChild(b);
      });
      $('openSlides').addEventListener('click', function () {
        lastFocus = document.activeElement;
        // open at the currently active chapter when possible
        var idx = 0;
        chaps.forEach(function (c, i) { if (c.classList.contains('is-active')) idx = i; });
        renderSlide(idx);
        if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
        document.documentElement.style.overflow = 'hidden';
        var closeBtn = $('slideClose'); if (closeBtn) closeBtn.focus();
        pauseAll();
      });
      function closeDialog() {
        if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
      }
      dialog.addEventListener('close', function () {
        document.documentElement.style.overflow = '';
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      });
      dialog.addEventListener('click', function (e) { if (e.target === dialog) closeDialog(); });
      $('slideClose').addEventListener('click', closeDialog);
      $('slidePrev').addEventListener('click', function () { renderSlide(slideIdx - 1); });
      $('slideNext').addEventListener('click', function () { renderSlide(slideIdx + 1); });
      dialog.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); renderSlide(slideIdx - 1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); renderSlide(slideIdx + 1); }
      });
    }
  })();

  /* ============================================================
     Bento: structure switch + beat strip
     ============================================================ */
  (function kit() {
    var STRUCT = {
      '15': { bpm: 120, shots: [['钩子', 'hook', 4], ['演示', 'demo', 14], ['结果', 'result', 6], ['收尾', 'end', 6]] },
      '30': { bpm: 100, shots: [['钩子', 'hook', 5], ['问题', 'problem', 7], ['演示', 'demo', 12], ['演示', 'demo', 10], ['结果', 'result', 8], ['收尾', 'end', 8]] },
      '60': { bpm: 90, shots: [['钩子', 'hook', 6], ['问题', 'problem', 9], ['演示', 'demo', 15], ['演示', 'demo', 15], ['演示', 'demo', 15], ['结果', 'result', 12], ['对比', 'compare', 9], ['收尾', 'end', 9]] }
    };
    var bar = $('structBar'), meta = $('structMeta');
    function renderStruct(sec) {
      var d = STRUCT[sec]; if (!d || !bar) return;
      var total = d.shots.reduce(function (a, s) { return a + s[2]; }, 0);
      var beat = 60 / d.bpm;
      bar.innerHTML = d.shots.map(function (s) {
        return '<span class="sb-seg seg-' + s[1] + '" style="flex:' + s[2] + ' 1 0"><b>' + s[0] + '</b><small>' + s[2] + ' 拍 · ' + (s[2] * beat).toFixed(1) + 's</small></span>';
      }).join('');
      if (meta) meta.textContent = d.bpm + ' BPM · ' + total + ' 拍 · ' + d.shots.length + ' 个镜头';
      $$('.seg-tab').forEach(function (b) {
        var on = b.getAttribute('data-struct') === sec;
        b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
      });
    }
    $$('.seg-tab').forEach(function (b) { b.addEventListener('click', function () { renderStruct(b.getAttribute('data-struct')); }); });
    renderStruct('15');

    var strip = $('beatStrip');
    if (strip) {
      var cuts = [4, 10, 17], html = '';
      for (var i = 1; i <= 20; i++) {
        if (cuts.indexOf(i) > -1) html += '<span class="beat-cut" data-label="切 ' + i + '"></span>';
        else html += '<span class="beat-dot"></span>';
      }
      strip.insertAdjacentHTML('afterbegin', html);
      // move scan to the end so it overlays dots
      var scan = strip.querySelector('.beat-scan'); if (scan) strip.appendChild(scan);
    }
  })();

  /* ============================================================
     Repos: top cards, tested strip, leaderboard, filters
     ============================================================ */
  (function repos() {
    var REPOS = window.SB_REPOS || [];
    var topWrap = $('topRepos'), list = $('repoList');
    if (!topWrap || !list || !REPOS.length) return;
    var TOPINFO = {
      'remotion-dev/remotion': { cat: '代码驱动视频', label: '像写 React 一样写视频', metrics: [['12.6s', '成片时长'], ['17.7s', '渲染耗时'], ['≤ 5px', '与 FFmpeg 焦点差']] },
      'microsoft/playwright': { cat: '脚本录屏', label: '用脚本把操作录成可重放的素材', metrics: [['3/3', '波纹检测'], ['67–88ms', '波纹晚于日志'], ['0', '未注入时暗像素']] },
      'FFmpeg/FFmpeg': { cat: '剪辑渲染', label: '一条命令完成裁剪、缩放、字幕与合成', metrics: [['6.1s', '渲染两版'], ['413KB', '16:9 成片'], ['≤ 22px', '聚焦偏差']] }
    };
    var top = REPOS.filter(function (r) { return r.rank <= 3; });
    var auto = REPOS.filter(function (r) { return r.name === 'WyattBlue/auto-editor'; })[0];
    function stagesHTML(r) {
      return ['录制', '剪辑', '渲染', '交付'].map(function (s, i) {
        var on = (r.stages || []).indexOf(s) > -1;
        return (i ? '<i aria-hidden="true">→</i>' : '') + '<span class="' + (on ? '' : 'off') + '">' + s + '</span>';
      }).join('');
    }
    topWrap.innerHTML = top.map(function (r) {
      var info = TOPINFO[r.name] || { cat: r.cat, label: '', metrics: [] };
      var license = (r.lic === 'NOASSERTION' ? '自定义许可' : (r.lic || '未标注'));
      return '<article class="top-card">' +
        '<div class="tc-head"><span class="tc-rank">' + String(r.rank).padStart(2, '0') + '</span>' +
        '<div class="tc-title"><div class="tc-cat">' + esc(info.cat) + ' <i>· ' + esc(r.status) + '</i></div><h3><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.name) + '</a></h3></div>' +
        '<div class="tc-score"><b>' + r.score + '</b><span>/ 100</span></div></div>' +
        '<p class="tc-desc">' + esc(info.label || r.mech) + '。' + esc((r.borrow || r.mech).split('；')[0]) + '。</p>' +
        '<div class="tc-pipe" aria-label="覆盖环节">' + stagesHTML(r) + '</div>' +
        '<div class="tc-metrics">' + info.metrics.map(function (m) { return '<div><b>' + esc(m[0]) + '</b><span>' + esc(m[1]) + '</span></div>'; }).join('') + '</div>' +
        '<div class="tc-foot"><code>' + esc(r.cmd) + '</code><div class="tc-repo"><span>★ ' + r.stars.toLocaleString('en-US') + ' · ' + esc(license) + ' · ' + esc(r.sha) + '</span><a href="' + esc(r.url) + '" target="_blank" rel="noopener">GitHub ↗</a></div></div>' +
        '</article>';
    }).join('');

    if (auto) {
      topWrap.insertAdjacentHTML('afterend', '<div class="tested-strip">' +
        '<div class="strip-card"><span class="sc-tag">补测</span><div><b>auto-editor：按运动量粗剪，不能全信</b><p>10.88 秒粗剪到 6.16 秒，3.31 秒等待保留 1.27 秒；但「已导出 3 条待办」提示也被剪到只剩 0.36 秒。适合粗剪，结果画面必须人工补回。</p></div></div>' +
        '<div class="strip-card"><span class="sc-tag">生成器</span><div><b>45 种组合 · 18 / 18 项检查 · axe 0 违规</b><p>5 类产品 × 3 种时长 × 3 种比例全部生成；剪切点全部落拍，结果停留全部 ≥ 1.5 秒。生成器代码与导出文件在同一仓库。</p></div></div>' +
        '</div>');
    }

    list.innerHTML = REPOS.map(function (r) {
      var tested = r.status === '实测通过';
      var lic = r.lic_note || (r.lic === 'NOASSERTION' ? 'NOASSERTION（自定义/混合许可，使用前核对）' : (r.lic || '未标注'));
      var stages = r.stages || [];
      return '<div class="repo-row" data-cat="' + esc(r.cat) + '" data-tested="' + (tested ? '1' : '0') + '">' +
        '<button class="repo-sum" type="button" aria-expanded="false" aria-controls="rd-' + r.rank + '">' +
          '<span class="rr-rank">' + String(r.rank).padStart(2, '0') + '</span>' +
          '<span class="rr-main"><span class="rr-name">' + esc(r.name) + (tested ? '<i class="rr-flag">实测通过</i>' : '') + '</span><span class="rr-desc">' + esc(r.mech) + '</span></span>' +
          '<span class="rr-score"><b>' + r.score + '</b><i style="--s:' + r.score + '" aria-hidden="true"></i></span>' +
          '<span class="rr-chev" aria-hidden="true">+</span>' +
        '</button>' +
        '<div class="repo-detail" id="rd-' + r.rank + '" hidden>' +
          '<div class="rd-grid">' +
            '<div><h4>能借给模板什么</h4><p>' + esc(r.borrow) + '</p></div>' +
            '<div><h4>' + (tested ? '实测证据' : '怎么用 / 证据') + '</h4><p>' + esc(r.ev) + '</p></div>' +
            '<div><h4>覆盖环节</h4><div class="rp-pipe">' + ['录制', '剪辑', '渲染', '交付'].map(function (s) { return '<span class="' + (stages.indexOf(s) > -1 ? 'on' : '') + '">' + s + '</span>'; }).join('') + '</div><p style="margin-top:8px;font-size:10.5px;color:var(--dim);line-height:1.5">' + esc(r.cat) + ' · 适配 ' + r.fit + '/40 · 协同 ' + r.collab + '/30 · 追踪 ' + r.track + '/20 · 维护 ' + r.maint + '/10</p></div>' +
          '</div>' +
          '<div class="rd-foot"><code>' + esc(r.cmd) + '</code><a href="' + esc(r.url) + '/commit/' + esc(r.full_sha) + '" target="_blank" rel="noopener">' + esc(r.sha) + ' · ' + esc(r.date) + ' · 许可：' + esc(lic) + ' ↗</a></div>' +
        '</div>' +
      '</div>';
    }).join('');

    list.addEventListener('click', function (e) {
      var btn = e.target.closest('.repo-sum'); if (!btn) return;
      var row = btn.closest('.repo-row');
      var det = document.getElementById(btn.getAttribute('aria-controls'));
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      row.classList.toggle('is-open', !open);
      if (det) det.hidden = open;
    });

    var filters = $('repoFilters');
    if (filters) {
      filters.addEventListener('click', function (e) {
        var b = e.target.closest('.filter'); if (!b) return;
        var f = b.getAttribute('data-filter');
        $$('.filter', filters).forEach(function (x) { var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
        $$('.repo-row', list).forEach(function (row) {
          var show = f === 'all' ? true : (f === 'tested' ? row.getAttribute('data-tested') === '1' : row.getAttribute('data-cat') === f);
          row.hidden = !show;
        });
      });
    }
  })();

  /* ============================================================
     Global reference cards
     ============================================================ */
  (function globalRefs() {
    var wrap = $('globalGrid'), refs = window.SB_GLOBAL_REFS || [];
    if (!wrap || !refs.length) return;
    var arrow = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4.5 11.5l7-7M6 4.5h5.5V10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    wrap.innerHTML = refs.map(function (r) {
      return '<article class="global-card">' +
        '<div class="gc-top"><span class="gc-cat">' + esc(r.category) + '</span><span class="gc-tag">' + esc(r.tag) + '</span></div>' +
        '<h3 class="gc-name"><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.name) + '</a>' + arrow + '</h3>' +
        '<p>' + esc(r.what) + '</p>' +
        '<div class="gc-borrow"><b>借什么</b>' + esc(r.borrow) + '</div>' +
      '</article>';
    }).join('');
  })();

  /* ============================================================
     Design reference groups (50 repos)
     ============================================================ */
  (function designRefs() {
    var wrap = $('refsGroups'), meta = $('refsMeta'), refs = window.SB_DESIGN_REFS || [];
    if (!wrap || !refs.length) return;
    var cats = ['设计系统与规范', '组件与可访问性', '动效与交互', '去 AI 味与设计判断', '排版与图形工具'];
    var totalStars = refs.reduce(function (a, r) { return a + (r.stars || 0); }, 0);
    if (meta) meta.textContent = refs.length + ' 个 · ★ ' + (totalStars / 1000000).toFixed(1) + 'M · 2026-12-18 核验';
    wrap.innerHTML = cats.map(function (cat) {
      var items = refs.filter(function (r) { return r.category === cat; });
      if (!items.length) return '';
      return '<div class="ref-group"><h4>' + esc(cat) + ' · ' + items.length + '</h4><div class="ref-chips">' + items.map(function (r) {
        return '<a class="ref-chip" href="' + esc(r.url) + '" target="_blank" rel="noopener" title="' + esc(r.description || r.repo) + '"><b>' + esc(r.repo) + '</b><span>★ ' + fmtStars(r.stars) + ' · ' + esc(r.lic || '未标注') + '</span></a>';
      }).join('') + '</div></div>';
    }).join('');
  })();

  /* ============================================================
     Archive tabs (WAI-ARIA, arrow keys, URL state)
     ============================================================ */
  (function archive() {
    var tablist = document.querySelector('.archive-tabs');
    if (!tablist) return;
    var tabs = $$('[role="tab"]', tablist);
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
    function selectTab(id, focus, updateUrl) {
      var idx = tabs.findIndex(function (t) { return t.id === 'atab-' + id; });
      if (idx < 0) idx = 0;
      tabs.forEach(function (t, i) {
        var on = i === idx;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (panels[i]) panels[i].hidden = !on;
      });
      if (focus) tabs[idx].focus();
      if (updateUrl) {
        try {
          var u = new URL(window.location.href);
          u.searchParams.set('tab', tabs[idx].id.replace('atab-', ''));
          u.hash = 'archive';
          history.replaceState(null, '', u.pathname + u.search + u.hash);
        } catch (e) {}
      }
      if (panels[idx]) syncScrollRegions(panels[idx]);
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { selectTab(t.id.replace('atab-', ''), false, true); });
      t.addEventListener('keydown', function (e) {
        var d = 0;
        if (e.key === 'ArrowRight') d = 1; else if (e.key === 'ArrowLeft') d = -1;
        else if (e.key === 'Home') { e.preventDefault(); selectTab(tabs[0].id.replace('atab-', ''), true, true); return; }
        else if (e.key === 'End') { e.preventDefault(); selectTab(tabs[tabs.length - 1].id.replace('atab-', ''), true, true); return; }
        if (!d) return;
        e.preventDefault();
        var n = tabs[(i + d + tabs.length) % tabs.length];
        selectTab(n.id.replace('atab-', ''), true, true);
      });
    });
    var initial = 'needs';
    try { initial = new URLSearchParams(window.location.search).get('tab') || 'needs'; } catch (e) {}
    selectTab(initial, false, false);
  })();

  /* ============================================================
     Scroll reveal
     ============================================================ */
  (function reveal() {
    var els = $$('.reveal');
    if (!els.length) return;
    if (RM || !('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var sibs = Array.prototype.filter.call(el.parentNode.children, function (c) { return c.classList && c.classList.contains('reveal'); });
        var idx = Math.max(0, sibs.indexOf(el));
        el.style.setProperty('--d', Math.min(idx * 70, 280) + 'ms');
        el.classList.add('is-in');
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* ============================================================
     Storyboard generator (ported + restyled)
     ============================================================ */
  var S = window.SB;
  if (!S || !$('genForm')) return;
  function cnt(s) { return String(s).replace(/[\s，。、：；！？「」（）·→\-—,.:;!?()]/g, '').length; }
  function form() {
    var f = $('genForm');
    return {
      type: f.querySelector('input[name=ptype]:checked').value,
      dur: f.querySelector('input[name=dur]:checked').value,
      ratio: f.querySelector('input[name=ratio]:checked').value
    };
  }
  function kindOf(seg) { return seg === '问题' ? 'title' : seg === '收尾' ? 'end' : 'screen'; }
  function build() {
    var st = form(), T = S.types.filter(function (t) { return t.id === st.type; })[0], DU = S.dur[st.dur], RA = S.ratios[st.ratio];
    var beat = 60 / DU.bpm, at = 0, fi = 0, shots = [];
    DU.segs.forEach(function (sg, i) {
      var seg = sg[0], b = sg[1], dur = b * beat, cap, vis;
      if (seg === '钩子') { cap = T.caps.hook; vis = '先放结果画面：' + T.hook.replace(/^先给结果：/, ''); }
      else if (seg === '问题') { cap = T.caps.problem; vis = '文字卡：' + T.problem; }
      else if (seg === '演示') { cap = T.caps.feats[fi % T.caps.feats.length]; vis = '录屏：' + T.feats[fi % T.feats.length]; fi++; }
      else if (seg === '结果') { cap = T.caps.proof; vis = T.proof; }
      else if (seg === '对比') { cap = T.caps.compare; vis = '前后对比：左边旧流程，右边新流程'; }
      else { cap = T.caps.cta; vis = '片尾：' + T.cta; }
      var cam = S.camera[seg].replace('1.7×', RA.zoom + '×');
      if (seg === '演示') cam = '光标滑到目标 → 提前 0.1 秒开始缩放到 ' + RA.zoom + '× → 点击波纹 → 停 0.9 秒 → 拉回到 ' + RA.base + '×';
      var cps = cnt(cap) / Math.max(0.1, dur - 0.4);
      var sh = {
        id: 'S' + (i + 1), seg: seg, kind: kindOf(seg), beats: b, start: +at.toFixed(3), startBeat: Math.round(at / beat), dur: +dur.toFixed(2),
        visual: vis, camera: cam, caption: cap, cps: +cps.toFixed(1), trans: S.trans[seg],
        hits: seg === '演示' ? [Math.round(b * 0.45)] : [0], caps: [[0.2, +(dur - 0.2).toFixed(2), cap]]
      };
      if (sh.kind !== 'screen') {
        sh.text = seg === '问题' ? T.problem : (seg === '钩子' ? T.hook.replace(/^先给结果：/, '') : T.product.replace('（示例）', ''));
        sh.sub = seg === '问题' ? '' : (seg === '钩子' ? '示例样片 · 12.6 秒' : T.cta);
      }
      if (seg === '演示' && fi === 2 && T.wait) sh.note = T.wait;
      shots.push(sh); at += dur;
    });
    return { product: T.product, type: T.name, duration: +st.dur, ratio: st.ratio, size: [RA.w, RA.h], bpm: DU.bpm, beatSec: +beat.toFixed(4), total: +at.toFixed(2), zoom: RA.zoom, baseZoom: RA.base, captionRule: RA.cap, shots: shots };
  }
  function checks(sb) {
    var out = [];
    sb.shots.forEach(function (s) { if (s.cps > 5) out.push({ lv: 'warn', t: s.id + ' 字幕每秒 ' + s.cps + ' 字，超过 5 字（建议值）：缩短字幕或加长镜头' }); });
    var res = sb.shots.filter(function (s) { return s.seg === '结果'; });
    res.forEach(function (s) { out.push({ lv: s.dur >= 1.5 ? 'ok' : 'warn', t: s.id + ' 结果停留 ' + s.dur + ' 秒' + (s.dur >= 1.5 ? '，满足 ≥ 1.5 秒' : '，不足 1.5 秒') }); });
    var bt = 60 / sb.bpm, off = sb.shots.filter(function (s) { return Math.abs(s.start - Math.round(s.start / bt) * bt) > 1 / 60; });
    var fpb = bt * 30;
    out.push({ lv: Math.abs(fpb - Math.round(fpb)) < 1e-6 ? 'ok' : 'warn', t: '每拍 ' + bt.toFixed(3) + ' 秒 = ' + (+fpb.toFixed(2)) + ' 帧（30 fps）' + (Math.abs(fpb - Math.round(fpb)) < 1e-6 ? '，剪切点能落在整帧上' : '，不是整帧，剪切点会有 1 帧误差') });
    out.push({ lv: off.length ? 'warn' : 'ok', t: '剪切点 ' + (sb.shots.length - 1) + ' 个，' + (off.length ? off.length + ' 个不在拍上' : '全部落在 ' + sb.bpm + ' BPM 的拍上（误差 < 半帧）') });
    out.push({ lv: Math.abs(sb.total - sb.duration) < 0.01 ? 'ok' : 'warn', t: '总时长 ' + sb.total + ' 秒 / 目标 ' + sb.duration + ' 秒' });
    if (sb.ratio === '9:16') out.push({ lv: 'ok', t: '9:16：基础缩放 ' + sb.baseZoom + '×、聚焦 ' + sb.zoom + '×；按 t3，1280 宽录屏里的 15 px 正文在 720 宽竖版里约为 ' + (15 * 720 / 1280 * sb.baseZoom).toFixed(1) + ' / ' + (15 * 720 / 1280 * sb.zoom).toFixed(1) + ' px' });
    return out;
  }
  var SBN = null;
  function render() {
    SBN = build();
    var sb = SBN;
    $('genSum').textContent = sb.type + ' · ' + sb.duration + ' 秒 · ' + sb.ratio + ' · ' + sb.bpm + ' BPM（每拍 ' + sb.beatSec.toFixed(2) + ' 秒）· ' + sb.shots.length + ' 个镜头';
    $('o-sb').innerHTML = '<div class="tw"><table class="dtable"><thead><tr><th class="n">#</th><th>段落</th><th>时间</th><th>画面</th><th>镜头动作</th><th>字幕</th><th>转场</th><th>节拍点</th></tr></thead><tbody>' +
      sb.shots.map(function (s) {
        return '<tr><td class="n">' + s.id + '</td><td><b>' + esc(s.seg) + '</b></td><td class="mono">' + s.start.toFixed(1) + '–' + (s.start + s.dur).toFixed(1) + ' 秒<br><span class="small">' + s.beats + ' 拍</span></td><td>' + esc(s.visual) + (s.note ? '<br><span class="small">' + esc(s.note) + '</span>' : '') + '</td><td>' + esc(s.camera) + '</td><td>' + esc(s.caption) + '<br><span class="small' + (s.cps > 5 ? ' warn' : '') + '">' + s.cps + ' 字/秒</span></td><td>' + esc(s.trans) + '</td><td class="mono">' + s.hits.map(function (h) { return '第 ' + (h + 1) + ' 拍'; }).join('、') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="note-line">字幕位置：' + esc(sb.captionRule) + '</p>';
    var chs = checks(sb);
    $('o-chk').innerHTML = '<ul class="checklist">' + chs.map(function (c) {
      return '<li class="' + (c.lv === 'warn' ? 'warn' : 'ok') + '"><span class="ck" aria-hidden="true">' + (c.lv === 'warn' ? '!' : '✓') + '</span><div>' + esc(c.t) + '</div></li>';
    }).join('') + '</ul><h4>交付前人工检查</h4><ul class="manual-checks">' + S.checks.map(function (c, i) {
      return '<li><label><input type="checkbox" id="ck' + i + '">' + esc(c) + '</label></li>';
    }).join('') + '</ul>';
    $('o-exp').innerHTML = '<div class="tw"><table class="dtable" style="min-width:560px"><thead><tr><th class="n">#</th><th>项</th><th>建议值</th></tr></thead><tbody>' +
      '<tr><td class="n">01</td><td>尺寸</td><td>' + sb.size[0] + '×' + sb.size[1] + '（' + sb.ratio + '）</td></tr>' +
      S.export.map(function (e, i) { return '<tr><td class="n">' + String(i + 2).padStart(2, '0') + '</td><td>' + esc(e[0]) + '</td><td>' + esc(e[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    beatsBar(sb); resizeCanvas(sb); T0 = performance.now(); PT = 0;
    syncScrollRegions($('studio'));
    if (!playing) drawAt(RM ? sb.shots[1].start + sb.shots[1].dur * 0.5 : 0.6);
    return sb;
  }
  function md() {
    var sb = SBN, L = ['# 分镜 · ' + sb.product, '', '类型：' + sb.type + ' · 时长：' + sb.duration + ' 秒 · 比例：' + sb.ratio + '（' + sb.size.join('×') + '）· 节拍：' + sb.bpm + ' BPM', '', '> 由方向 15 分镜生成器生成（https://wulinjun007.github.io/sidebiz-15-product-demo-video-templates/）。时长、倍率、阈值均为建议值。', '', '| 镜头 | 段落 | 时间 | 拍数 | 画面 | 镜头动作 | 字幕 | 字/秒 | 转场 |', '|---|---|---|---|---|---|---|---|---|'];
    sb.shots.forEach(function (s) {
      L.push('| ' + [s.id, s.seg, s.start.toFixed(1) + '–' + (s.start + s.dur).toFixed(1) + 's', s.beats, s.visual + (s.note ? '（' + s.note + '）' : ''), s.camera, s.caption, s.cps, s.trans].join(' | ').replace(/\n/g, ' ') + ' |');
    });
    L.push('', '## 自动检查', ''); checks(sb).forEach(function (c) { L.push('- ' + (c.lv === 'warn' ? '⚠ ' : '✓ ') + c.t); });
    L.push('', '## 交付前人工检查', ''); S.checks.forEach(function (c) { L.push('- [ ] ' + c); });
    L.push('', '## 导出参数', '', '- 尺寸：' + sb.size.join('×')); S.export.forEach(function (e) { L.push('- ' + e[0] + '：' + e[1]); });
    L.push('', '字幕位置：' + sb.captionRule, ''); return L.join('\n');
  }
  function today() { var d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
  function dl(name, text, type) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function fname(ext) { var sb = SBN; return 'storyboard-' + form().type + '-' + sb.duration + 's-' + sb.ratio.replace(':', 'x') + '-' + today() + '.' + ext; }
  $('dlMd').onclick = function () { dl(fname('md'), md(), 'text/markdown;charset=utf-8'); };
  $('dlJson').onclick = function () { dl(fname('json'), JSON.stringify(SBN, null, 1), 'application/json'); };
  $('genForm').addEventListener('change', function () { render(); });
  var tabs = [].slice.call(document.querySelectorAll('.out-tabs [role=tab]'));
  function selTab(t) { tabs.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; $(x.getAttribute('aria-controls')).hidden = !on; }); }
  tabs.forEach(function (t, i) {
    t.onclick = function () { selTab(t); };
    t.onkeydown = function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      e.preventDefault(); var n = tabs[(i + d + tabs.length) % tabs.length]; selTab(n); n.focus();
    };
  });

  /* ---------- Generator timeline bar ---------- */
  function beatsBar(sb) {
    var h = '';
    sb.shots.forEach(function (s) { h += '<div class="seg" style="left:' + (s.start / sb.total * 100) + '%;width:' + (s.dur / sb.total * 100) + '%">' + s.id + ' ' + esc(s.seg) + '</div>'; });
    for (var b = 0; b * sb.beatSec < sb.total - 1e-6; b++) h += '<div class="tick" style="left:' + (b * sb.beatSec / sb.total * 100) + '%"></div>';
    h += '<div class="ph" id="ph"></div>';
    $('beats').innerHTML = h;
  }

  /* ---------- Canvas preview ---------- */
  var cv = $('pv'), cx = cv.getContext('2d'), playing = false, T0 = 0, PT = 0, raf = 0, rec = null;
  function resizeCanvas(sb) {
    var r = S.ratios[sb.ratio]; cv.width = r.prev[0]; cv.height = r.prev[1];
    cv.setAttribute('aria-label', '分镜预览：' + sb.ratio + ' · ' + sb.duration + ' 秒');
  }
  function sm(t, a, b) { if (t <= a) return 0; if (t >= b) return 1; var u = (t - a) / (b - a); return u * u * (3 - 2 * u); }
  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  var TG = [[120, 182], [341, 574], [1088, 516]];
  function drawUI(state, k) {
    var c = cx;
    c.fillStyle = '#f5f5f7'; c.fillRect(0, 0, 1280, 720);
    /* sidebar */
    c.fillStyle = '#fbfbfc'; c.fillRect(0, 0, 248, 720);
    c.fillStyle = '#e4e4e9'; c.fillRect(247, 0, 1, 720);
    c.fillStyle = '#1d1d1f'; rrect(c, 22, 23, 25, 25, 7); c.fill();
    c.fillStyle = '#ff4f38'; rrect(c, 27, 30, 4, 11, 2); c.fill();
    c.fillStyle = '#f5f5f7'; rrect(c, 35, 30, 7, 3, 1.5); c.fill(); rrect(c, 35, 35, 5, 3, 1.5); c.fill();
    c.fillStyle = '#1d1d1f'; c.font = '600 17px ' + SANS; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('小记 · 纪要', 57, 36);
    var items = [['周一站会', '12 月 14 日 · 18 分钟'], ['新版引导评审', '12 月 16 日 · 42 分钟'], ['供应商对接', '12 月 16 日 · 25 分钟'], ['季度复盘', '12 月 12 日 · 64 分钟']];
    for (var i = 0; i < items.length; i++) {
      var y = 86 + i * 72;
      if (i === 1 && state >= 1) { c.fillStyle = '#e7f5ef'; rrect(c, 11, y - 4, 226, 62, 12); c.fill(); }
      c.fillStyle = '#222225'; c.font = '600 14px ' + SANS; c.fillText(items[i][0], 25, y + 14);
      c.fillStyle = '#8a8a90'; c.font = '400 11.5px ' + SANS; c.fillText(items[i][1], 25, y + 35);
    }
    /* main column */
    c.fillStyle = '#1d1d1f'; c.font = '600 22px ' + SANS; c.fillText('新版引导评审', 278, 50);
    c.fillStyle = '#8a8a90'; c.font = '400 12.5px ' + SANS; c.fillText('原始转写 · 4 人 · 42 分钟', 278, 79);
    c.fillStyle = '#ffffff'; rrect(c, 274, 104, 600, 420, 16); c.fill();
    c.strokeStyle = '#e3e3e8'; c.lineWidth = 1.5; rrect(c, 274, 104, 600, 420, 16); c.stroke();
    for (var j = 0; j < 6; j++) {
      c.fillStyle = '#55555b'; c.beginPath(); c.arc(300, 148 + j * 56, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3a3a40'; rrect(c, 318, 141 + j * 56, 280 - (j % 3) * 46, 10, 5); c.fill();
      c.fillStyle = '#c2c2c8'; rrect(c, 318, 158 + j * 56, 380 - (j % 2) * 70, 7, 3.5); c.fill();
    }
    c.fillStyle = '#1d1d1f'; rrect(c, 274, 546, 138, 44, 10); c.fill();
    c.fillStyle = '#ffffff'; c.font = '600 15px ' + SANS; c.textAlign = 'center'; c.fillText('一键整理', 343, 569);
    c.fillStyle = '#e9e9ed'; rrect(c, 424, 546, 132, 44, 10); c.fill();
    c.fillStyle = '#5c5c61'; c.font = '500 14px ' + SANS; c.fillText('重新转写', 490, 569);
    /* right panel */
    c.fillStyle = '#f7f7f9'; c.fillRect(900, 0, 380, 720);
    c.fillStyle = '#e4e4e9'; c.fillRect(900, 0, 1, 720);
    c.textAlign = 'left'; c.fillStyle = '#1d1d1f'; c.font = '600 17px ' + SANS; c.fillText('整理结果', 926, 50);
    if (state < 2) {
      c.save(); c.setLineDash([7, 6]); c.strokeStyle = '#cfcfd5'; c.lineWidth = 1.5; rrect(c, 926, 86, 330, 124, 14); c.stroke(); c.restore();
      c.fillStyle = '#8f8f95'; c.font = '400 13.5px ' + SANS; c.fillText('点「一键整理」', 946, 140);
      c.fillText('提取决定、待办和负责人', 946, 164);
    } else {
      for (var q = 0; q < 3; q++) {
        var a = Math.min(1, Math.max(0, k * 3 - q * 0.55)); if (a <= 0) continue;
        var yy = 86 + q * 120 + (1 - a) * 10;
        c.globalAlpha = a;
        c.fillStyle = '#ffffff'; rrect(c, 926, yy, 330, 102, 14); c.fill();
        c.strokeStyle = '#e1e1e6'; c.lineWidth = 1.5; rrect(c, 926, yy, 330, 102, 14); c.stroke();
        c.fillStyle = '#dff3ec'; rrect(c, 944, yy + 16, 66, 22, 6); c.fill();
        c.fillStyle = '#1c7a64'; c.font = '600 11px ' + SANS; c.fillText(['待办 · 甲', '待办 · 乙', '待办 · 丙'][q], 955, yy + 27);
        c.fillStyle = '#252528'; rrect(c, 944, yy + 52, 250 - q * 34, 11, 5.5); c.fill();
        c.fillStyle = '#b9b9c0'; rrect(c, 944, yy + 73, 178 + q * 22, 8, 4); c.fill();
        c.globalAlpha = 1;
      }
      c.fillStyle = '#1f8a70'; rrect(c, 926, 492, 330, 48, 12); c.fill();
      c.fillStyle = '#ffffff'; c.font = '600 15px ' + SANS; c.textAlign = 'center'; c.fillText('导出到待办', 1091, 516);
    }
    c.textAlign = 'left';
  }
  function frame(t) {
    var sb = SBN, W = cv.width, H = cv.height, c = cx, R = S.ratios[sb.ratio];
    var sh = sb.shots[sb.shots.length - 1];
    for (var i = 0; i < sb.shots.length; i++) { if (t < sb.shots[i].start + sb.shots[i].dur) { sh = sb.shots[i]; break; } }
    var lt = t - sh.start, u = lt / sh.dur;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillStyle = '#0a0a0c'; c.fillRect(0, 0, W, H);
    var fs = Math.round(Math.min(W, H) * 0.072);
    if (sh.kind !== 'screen') {
      var g = c.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, Math.max(W, H) * 0.62);
      g.addColorStop(0, 'rgba(255,79,56,.20)'); g.addColorStop(0.55, 'rgba(255,79,56,.03)'); g.addColorStop(1, 'rgba(10,10,12,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      var a = Math.min(1, lt / 0.35) * (sh.seg === '收尾' ? Math.min(1, (sh.dur - lt) / 0.3) : 1);
      c.globalAlpha = Math.max(0, a);
      c.fillStyle = '#ff4f38'; c.fillRect(W * 0.075, H * 0.2, 4, H * 0.6);
      c.fillStyle = '#f5f5f7'; c.font = '700 ' + fs + 'px ' + SANS; c.textAlign = 'center'; c.textBaseline = 'middle';
      wrapText(sh.text, W / 2, H * 0.46, W * 0.78, fs * 1.28);
      if (sh.sub) {
        c.fillStyle = '#a1a1a6'; c.font = '500 ' + Math.round(fs * 0.42) + 'px ' + SANS;
        c.fillText(sh.sub, W / 2, H * 0.46 + (sh.text.length > 11 ? fs * 1.5 : fs * 1.25));
      }
      c.globalAlpha = 1; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    } else {
      var fit = Math.min(W / 1280, H / 720), bw = 1280 * fit, bh = 720 * fit;
      var ox = (W - bw) / 2, oy = sb.ratio === '9:16' ? H * 0.29 : (H - bh) / 2;
      var z = R.base, fx = 640, fy = 360, state = 1, k = 0, cur = null, clickT = -1, ti = 0;
      if (sh.seg === '钩子') { state = 2; k = 1; z = R.base + 0.14 * sm(u, 0, 1); fx = 1040; fy = 380; }
      else if (sh.seg === '结果') { state = 2; k = Math.min(1, u * 1.5); }
      else if (sh.seg === '对比') { state = 3; }
      else {
        ti = (sh.id.charCodeAt(1) + sb.duration) % 3; var tg = TG[ti];
        state = ti === 2 ? 2 : (ti === 1 && u > 0.55 ? 2 : 1); k = state === 2 ? Math.min(1, (u - 0.5) * 3) : 0;
        var ct = sh.dur * 0.45; var p0 = [640, 420]; var mv = sm(lt, 0.2, ct - 0.1);
        cur = [p0[0] + (tg[0] - p0[0]) * mv, p0[1] + (tg[1] - p0[1]) * mv]; clickT = lt - ct;
        var zin = sm(lt, ct - 0.1 - 0.35, ct - 0.1), zout = sm(lt, ct + 0.9, ct + 1.25);
        z = R.base + (R.zoom - R.base) * (zin - zout); fx = tg[0]; fy = tg[1];
      }
      c.save(); c.beginPath(); c.rect(ox, oy, bw, bh); c.clip();
      var vw = 1280 / z, vh = 720 / z, x0 = Math.min(Math.max(fx - vw / 2, 0), 1280 - vw), y0 = Math.min(Math.max(fy - vh / 2, 0), 720 - vh);
      c.setTransform(fit * z, 0, 0, fit * z, ox - x0 * fit * z, oy - y0 * fit * z);
      c.fillStyle = '#f5f5f7'; c.fillRect(0, 0, 1280, 720);
      if (state === 3) {
        drawUI(1, 0);
        c.fillStyle = 'rgba(10,10,12,.58)'; c.fillRect(0, 0, 640, 720);
        c.fillStyle = '#f5f5f7'; c.font = '600 42px ' + SANS; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('之前', 320, 360); c.fillStyle = '#0a0a0c'; c.fillText('之后', 960, 360);
      } else drawUI(state, k);
      if (cur) {
        if (clickT >= 0 && clickT < 0.55) {
          var rr = 8 + clickT * 95;
          c.strokeStyle = 'rgba(255,79,56,' + Math.max(0, 1 - clickT * 1.9) + ')'; c.lineWidth = 4;
          c.beginPath(); c.arc(cur[0], cur[1], rr, 0, Math.PI * 2); c.stroke();
        }
        c.fillStyle = 'rgba(12,12,14,.92)'; c.strokeStyle = '#ffffff'; c.lineWidth = 3;
        c.beginPath(); c.arc(cur[0], cur[1], clickT >= 0 && clickT < 0.12 ? 9 : 11, 0, Math.PI * 2); c.fill(); c.stroke();
      }
      c.restore(); c.setTransform(1, 0, 0, 1, 0, 0);
      /* note badge: skipped wait */
      if (sh.note && lt < 1.8) {
        var nt = sh.note.split('：')[0];
        var nfs = Math.round(fs * 0.3);
        c.font = '600 ' + nfs + 'px ' + SANS; c.textAlign = 'left'; c.textBaseline = 'middle';
        var nw = c.measureText(nt).width;
        var nx = W - nw - W * 0.06 - 28, ny = H * 0.055;
        c.fillStyle = 'rgba(10,10,12,.88)'; rrect(c, nx, ny, nw + 28, nfs + 14, 8); c.fill();
        c.fillStyle = '#ff4f38'; c.beginPath(); c.arc(nx + 11, ny + (nfs + 14) / 2, 3.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f5f5f7'; c.fillText(nt, nx + 19, ny + (nfs + 14) / 2 + 0.5);
      }
    }
    /* captions */
    var cp = sh.caps[0];
    if (sh.kind === 'screen' && lt >= cp[0] && lt <= cp[1]) {
      var cf = Math.round(fs * (sb.ratio === '9:16' ? 0.6 : 0.48));
      c.font = '600 ' + cf + 'px ' + SANS; c.textAlign = 'center'; c.textBaseline = 'middle';
      var ty = sb.ratio === '9:16' ? H * 0.665 : sb.ratio === '1:1' ? H * 0.82 : H * 0.865;
      var tw = Math.min(c.measureText(cp[2]).width, W * 0.88);
      c.fillStyle = 'rgba(10,10,12,.88)'; rrect(c, W / 2 - tw / 2 - 14, ty - cf * 0.78, tw + 28, cf * 1.56, 9); c.fill();
      c.fillStyle = '#f5f5f7'; c.fillText(cp[2], W / 2, ty + 0.5, W * 0.86);
    }
    /* beat pulse + shot label */
    var bi = Math.floor(t / sb.beatSec + 1e-6), bp = t - bi * sb.beatSec;
    c.fillStyle = 'rgba(255,79,56,' + Math.max(0.25, 1 - bp / 0.18) + ')';
    c.beginPath(); c.arc(18, 18, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(245,245,247,.78)'; c.font = '11px ' + MONO; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(sh.id + ' ' + t.toFixed(1) + 's', 30, 18);
    var ph = $('ph'); if (ph) ph.style.left = (t / sb.total * 100) + '%';
    $('tc').textContent = t.toFixed(1) + ' / ' + sb.total.toFixed(1) + ' 秒 · ' + sh.id + ' ' + sh.seg;
  }
  function wrapText(s, x, y, maxw, lh) {
    var c = cx, lines = [], cur = '';
    for (var i = 0; i < s.length; i++) {
      var t = cur + s[i];
      if (c.measureText(t).width > maxw && cur) { lines.push(cur); cur = s[i]; } else cur = t;
    }
    lines.push(cur);
    var y0 = y - (lines.length - 1) * lh / 2;
    lines.forEach(function (l, i) { c.fillText(l, x, y0 + i * lh); });
  }
  function drawAt(t) { frame(Math.max(0, Math.min(SBN.total - 0.001, t))); PT = t; }
  function loop() {
    var t = (performance.now() - T0) / 1000;
    if (t >= SBN.total) { if (rec) { drawAt(SBN.total - 0.001); stopRec(); playing = false; setBtn(); return; } T0 = performance.now(); t = 0; }
    frame(t); PT = t; raf = requestAnimationFrame(loop);
  }
  function play() { if (playing) return; playing = true; T0 = performance.now() - PT * 1000; raf = requestAnimationFrame(loop); setBtn(); }
  function pause() { playing = false; cancelAnimationFrame(raf); setBtn(); }
  function setBtn() { $('pBtn').textContent = playing ? '❚❚ 暂停' : '▶ 播放'; $('pBtn').setAttribute('aria-pressed', String(playing)); }
  $('pBtn').onclick = function () { playing ? pause() : play(); };
  $('rBtn').onclick = function () { PT = 0; T0 = performance.now(); if (!playing) drawAt(0); };
  $('genForm').addEventListener('change', function () { pause(); PT = 0; });
  function stopRec() { if (rec && rec.state !== 'inactive') rec.stop(); }
  $('xBtn').onclick = function () {
    if (!cv.captureStream || !window.MediaRecorder) { $('xMsg').textContent = '这个浏览器不支持 MediaRecorder，请用 Chrome / Edge / Firefox。'; return; }
    pause(); var chunks = [], mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    rec = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 2500000 });
    rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      var blob = new Blob(chunks, { type: 'video/webm' }); var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = fname('webm'); document.body.appendChild(a); a.click();
      $('xMsg').textContent = '已导出 ' + (blob.size / 1024).toFixed(0) + ' KB 的 WebM 预览（' + SBN.total + ' 秒，浏览器实时录制）。浏览器录的 WebM 不写时长信息，播放器里可能拖不动进度条：用 ffmpeg -i 文件.webm -c copy 新文件.webm 重新封装即可。正式成片请用 t3 / t4 脚本渲染 MP4。';
      $('xBtn').disabled = false; window.__lastExport = { bytes: blob.size, name: a.download }; rec = null; setTimeout(function () { a.remove(); }, 500);
    };
    $('xBtn').disabled = true; $('xMsg').textContent = '正在实时录制 ' + SBN.total + ' 秒…'; PT = 0; rec.start(250); play();
  };
  window.SB15 = { build: build, checks: checks, md: md, state: function () { return { playing: playing, t: PT, rec: !!rec }; }, sb: function () { return SBN; } };
  render();
  /* keep radio parent styles in sync for browsers without :has */
  (function syncSeg() {
    var f = $('genForm'); if (!f) return;
    function upd() { $$('.seg-opt', f).forEach(function (l) { var i = l.querySelector('input'); l.classList.toggle('is-checked', !!(i && i.checked)); }); }
    f.addEventListener('change', upd); upd();
  })();
})();
