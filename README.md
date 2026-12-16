# 方向 15 · 产品演示录屏 / 发布动效短片模板

在线页面：https://wulinjun007.github.io/sidebiz-15-product-demo-video-templates/

一套「换录屏就能出片」的产品演示视频模板调研与样板，重点是叙事节奏和录屏剪辑（组件动效见方向 08，动效素材见方向 12）。

## 页面里有什么
- **分镜与模板生成器**：5 类产品 × 15 / 30 / 60 秒 × 16:9 / 9:16 / 1:1，生成镜头、时长、字幕、转场、节拍点；画布实时预览，可导出 WebM 预览；下载分镜 JSON / Markdown。
- **两支本机渲染的样片**（16:9、9:16，12.6 秒）：录的是自制的虚构产品「小记」，音轨是 FFmpeg 合成的节拍，字体 Noto Sans CJK（OFL）。
- 20 个 GitHub 项目评分（都用 listCommits 核验过）、Top 3 + 1 实测、第一性原理 7 问、年薪四档、百倍分析、20 条风险、20 多个思维模型、5 轮去 AI 味记录。

## 流程（trials/）
| 步骤 | 脚本 | 说明 |
|---|---|---|
| 录屏 | `t2_record.mjs` | Playwright 驱动 `demo-app/`，注入光标和点击波纹，品红闪帧标零点，输出 `rec/events.json` |
| 对齐 | `t2_analyze.py` | 找闪帧和波纹，算日志与画面的偏差 |
| 渲染 | `t3_ffmpeg.py` | 读分镜，按拍剪切、zoompan 跟随点击、字幕、角标、合成节拍，出 16:9 + 9:16 |
| 渲染（React） | `t4_remotion.mjs` + `remotion/` | 同一份分镜用 Remotion 渲染；`t4_check.py` 对比两版 |
| 粗剪 | `t5_autoeditor.py` | auto-editor 按运动量剪静止段 |
| 网页检查 | `t1_tool.mjs`、`shot15.mjs` | 生成器 45 种组合、预览、WebM 导出、axe、移动端 |

```
cd trials && npm i && pip install auto-editor
node t2_record.mjs && NO_OVERLAY=1 node t2_record.mjs && python3 t2_analyze.py
python3 t3_ffmpeg.py && node t4_remotion.mjs && python3 t4_check.py && python3 t5_autoeditor.py
python3 -m http.server 8915 --bind 127.0.0.1 &   # 在仓库根目录
node t1_tool.mjs && node shot15.mjs
```
录屏和成片（webm / mp4）没有放进仓库，跑上面的命令会重新生成；页面里的样片以 base64 内嵌在 assets-data-v16.js / assets-data-v9.js。

## 许可提醒
- Remotion：个人和 ≤3 名员工的营利组织免费，更大的公司需要公司授权（见其 LICENSE.md）。
- FFmpeg：LGPL 2.1+，启用 libx264 的构建按 GPL 分发；不影响你渲染出的视频。
- 定价、时长、倍率、阈值都是建议值。
