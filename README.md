# Sidebiz 15 · 产品演示视频模板

在线页面：https://wulinjun007.github.io/sidebiz-15-product-demo-video-templates/

第 3 秒，先让人看到结果。一套「换录屏就能出片」的产品演示视频模板：分镜结构、可重录录屏脚本、点击跟随缩放、按拍剪切、一次出三种比例；重点是叙事节奏和录屏剪辑（组件动效见方向 08，动效素材见方向 12）。

## 2026-12-18 改版

页面从长报告改成 Apple 发布页 + appleslides.com 式 bento 展示：

- **深色主视觉**：真实样片循环预览 + 9:16 竖版画中画，四个数据锚点（12.6 秒 / 6.1 秒 / 20 个项目 / 50 个设计参考）。
- **样片与拉片**：16:9 与 9:16 同步播放，四个镜头可点跳转，支持进度条拖拽、静音切换、全屏拉片弹层（左右键 / Esc）。
- **模板 bento**：叙事结构（15 / 30 / 60 秒可切换）、点击跟随缩放、三种比例、按拍剪切、可重录脚本、6 道自动检查。
- **分镜生成器**：浅色 Studio 区；保留 5 类产品 × 3 种时长 × 3 种比例、画布预览、WebM 导出、JSON / Markdown 下载，重画了预览画面与表格样式。
- **20 个开源项目**：Top 3 实测卡片 + auto-editor 补测条 + 可按类型筛选、逐行展开的完整排名；覆盖环节由真实数据生成。
- **全球参照**：Screen Studio、Tella、Arcade、Supademo、Storylane、Navattic、Jitter、Rotato、Apple Slides 九张卡片，「是什么 / 借什么」分开写。
- **设计规范**：参考 50 个 GitHub 高星设计系统、组件、动效、反 AI 味与排版仓库，收敛为 10 条页面规矩 + 色板 / 字体 / 动效样张 + 5 轮迭代记录。
- **研究档案**：7 个标签页收纳需求与定价、第一性原理、百倍分析、20 风险、20 模型、AI 用法与流程、验证与版权；支持方向键与 `?tab=risks#archive` 深链。

## 页面文件

| 文件 | 说明 |
|---|---|
| `index.html` | 页面结构；研究档案为静态 HTML，无框架 |
| `styles.css` | 设计系统、响应式、动效与减少动态效果降级 |
| `app.js` | 导航、样片同步播放、拉片弹层、bento 切换、排名 / 全球参照渲染、标签页、分镜生成器 |
| `shots-data.js` | 生成器的 5 类产品 / 3 种时长 / 3 种比例数据 |
| `repos-data.js` | 由 `samples/ranked-repos.json` 生成的 20 个开源项目数据（含类型与覆盖环节） |
| `refs-data.js` | 由 `samples/design-refs.json`、`samples/global-refs.json` 生成的参考数据 |
| `media/` | `sample-16x9.mp4`、`sample-9x16.mp4`、poster、`frames/s1–s4.jpg`、`sample.vtt` |
| `samples/raw-info.json` | 20 个 GitHub 候选仓库的核验原始信息（Stars / 许可证 / 最新 commit） |
| `samples/ranked-repos.json` | 评分、实测证据、试跑命令与合并结果 |
| `samples/design-refs.json` | 50 个设计 / 组件 / 动效参考仓库，5 类，2026-12-18 核验 Stars |
| `samples/global-refs.json` | 9 个全球参照产品及「借什么」，2026-12-17 检索官网 |
| `report.md` | 完整调研报告（选题、定价、7 天验证、工具实测、风险与版权） |
| `trials/` | t1–t5 试验脚本与原始结果；样片由 `t3_ffmpeg.py` 渲染 |
| `iterations/ROUND_LOG.md` | 5 轮去 AI 味 / 修问题的完整记录 |

`_gen_site.py`、`_sections.py`、`_content.py`、`_shots.py`、`diagrams/`、`assets-data-*.js` 是第一版「暗房冲印」页面的生成脚本与内嵌素材，已不再被新页面加载；保留在仓库里作历史记录。

## 本地预览

```bash
python3 -m http.server 8915 --bind 127.0.0.1
# 打开 http://127.0.0.1:8915/index.html
```

无构建步骤、无外部字体 / CDN / 追踪脚本；视频与图片全部同源静态文件。

## 设计口径

- **颜色**：Obsidian `#060607`、Graphite `#131316`、Paper `#F5F5F7`、Signal `#FF4F38`（拍点 / 剪点 / 记录）、Verify `#30D158`（只报通过）。其余用黑白灰与留白。
- **字体**：系统字体栈（SF Pro / 苹方 / Noto Sans CJK）；标题 −0.04em 左右字距，三档字重 400 / 600 / 700；数字用等宽数字。
- **动效**：入场 `cubic-bezier(.22,1,.36,1)` 520ms、位移 16px；UI 过渡 180–260ms；只动 `transform` / `opacity`（进度条读数除外）；`prefers-reduced-motion` 下停自动播放、关动画并直接显示内容。
- **去 AI 味**：不用紫蓝渐变、漂浮光球、emoji 图标、标题彩色词、每节标题上方的小 eyebrow；不编数字，推断与建议值明标；图片只用真实样片帧与代码生成的界面示意。

### 50 个设计参考仓库（分类）

| 分类 | 数量 | 代表仓库 |
|---|---|---|
| 设计系统与规范 | 10 | ant-design、material-ui、chakra-ui、mantine、react-spectrum、primer/css、carbon |
| 组件与可访问性 | 10 | shadcn-ui、radix-ui/primitives、headlessui、base-ui、ariakit、lucide、octicons |
| 动效与交互 | 12 | motion、GSAP、anime、mojs、auto-animate、lottie-web、react-spring、remotion、motion-canvas、theatre、react-bits |
| 去 AI 味与设计判断 | 8 | awesome-design-md、emilkowalski/skills、taste-skill、hallmark、web-interface-guidelines、awesome-design-systems |
| 排版与图形工具 | 10 | tailwindcss、bootstrap、daisyui、google/fonts、inter、source-han-sans、plex、penpot、excalidraw、tldraw |

完整清单、Stars 与许可证见 `samples/design-refs.json`；页面「设计规范」区可展开查看。

## 样片与实测

样片录的是自制虚构产品「小记」（会议纪要工具），两版均 12.6 秒、100 BPM、4 个镜头；同一份分镜 JSON 与缩放关键帧，经 `trials/t3_ffmpeg.py` 渲染出 16:9 与 9:16，6.1 秒完成。音轨由 FFmpeg `aevalsrc` 合成；字幕字体 Noto Sans CJK（SIL OFL 1.1）。

| 步骤 | 脚本 | 说明 |
|---|---|---|
| 录屏 | `trials/t2_record.mjs` | Playwright 驱动 `trials/demo-app/`，注入光标与点击波纹，品红闪帧标零点 |
| 对齐 | `trials/t2_analyze.py` | 找闪帧和波纹，算日志与画面偏差（实测 67–88 ms） |
| 渲染 | `trials/t3_ffmpeg.py` | 读分镜，按拍切、zoompan 跟随点击、字幕、角标、合成节拍，出 16:9 + 9:16 |
| 渲染（React） | `trials/t4_remotion.mjs` + `trials/remotion/` | 同一份分镜用 Remotion 渲染；`t4_check.py` 对比两版（焦点差 ≤ 5 px） |
| 粗剪 | `trials/t5_autoeditor.py` | auto-editor 按运动量剪静止段（结果画面需人工补回 ≥ 1.5 秒） |

```bash
cd trials && npm i && pip install auto-editor
node t2_record.mjs && NO_OVERLAY=1 node t2_record.mjs && python3 t2_analyze.py
python3 t3_ffmpeg.py && node t4_remotion.mjs && python3 t4_check.py && python3 t5_autoeditor.py
```

`trials/t1_tool.mjs` 与 `trials/shot15.mjs` 是第一版页面的自动检查脚本（其中的页面断言和截图针对旧版「暗房冲印」页面）；生成器逻辑与数据在新页面中保留，`trials/t1_out.json` 等结果仍作为历史证据。

## 本次改版检查（2026-12-18，Chromium + Playwright）

- 交互 24 / 24 通过：样片同步播放、章节跳转、进度条键盘、静音切换、拉片弹层、结构切换、筛选与行展开、50 个参考仓库、档案标签与深链、45 种生成器组合、JSON / Markdown 下载。
- WebM 导出：15 秒样片实测 450 帧、解码时长 15.00 秒、约 1.26 MB。
- 可访问性：首页、生成器、全部 7 个档案标签 axe（WCAG 2.0 / 2.1 / 2.2 AA）0 违规；键盘可走完、焦点可见、减少动态效果时视频不自动播放。
- 响应式：1440 / 1280 / 1024 / 768 / 390 / 360 宽度无横向溢出；390 宽度下 9:16 预览不超出一屏。
- 无外部请求、无 4xx/5xx、无控制台错误。

## 许可提醒

- Remotion：个人和 ≤3 名员工的营利组织免费，更大的公司需要公司授权（见其 LICENSE.md）。
- FFmpeg：LGPL 2.1+，启用 libx264 的构建按 GPL 分发；不影响渲染出的视频。
- 定价、时长、倍率、阈值都是建议值；Star 数与产品功能会变化，页面已标注核对日期。
