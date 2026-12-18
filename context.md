# context.md — LearnHW-Max-Ye

给 AI 和自己看的项目备忘：记录现状和已定的决定，不记流水账。有变化就直接改这里。

## 项目是什么
- Harvard-Westlake 课程网站 LearnHW 的个人 fork，用来完成 **Learning Widget Project** 作业。
- 已核对 [作业原文](https://github.com/Harvard-Westlake/Topics/blob/theiss/LearningWidget/LearningWidget/ASSIGNMENT.md) 和 [Widget-2](https://github.com/Harvard-Westlake/Topics/blob/theiss/LearningWidget/LearningWidget/milestones/widget-2.md)。可从 `raw.githubusercontent.com/Harvard-Westlake/Topics/theiss/LearningWidget/LearningWidget/` 直接读 Markdown。截止时间是下一课上课前，原文没指定 PR 目标分支。
- 本地：`~/git/Topics CS/LearnHW-Max-Ye`（原来在 `~/git/LearnHW-Max-Ye`，后来移到这里）。
- GitHub：`origin` = `git@github.com:Leeklinghu/LearnHW-Max-Ye.git`；`upstream` = `Harvard-Westlake/LearnHW`。
- Firebase 项目 `learnhw-max-ye` → https://learnhw-max-ye.web.app（`.firebaserc` 已指向它，已部署过一次原版）。
- 参考站：https://learnhw.web.app，样式规范：https://learnhw.web.app/admin。

## 结构
- 前端在 `app/`：React 19 + TypeScript + Vite + react-router-dom 7，测试用 Vitest。
- 路由在 `app/src/App.tsx`；较重的页面用 `lazy()` 加载。
- 通用小工具路由读 `app/src/pages/widgetMaps.ts`（`HISTORY_WIDGETS` 等）。旧历史小工具在 `public/static/history/widgets/` 下；React 小工具放 `app/src/widgets/<科目>/<名字>/`，Causal Web 单独走 React 路由。
- 历史板块：`/history`（`app/src/history/History.tsx`），另有 `/history/world`、`/history/lecture`。
- 首页：`app/src/pages/Home.tsx`。
- 样式：`app/src/index.css`、`secondary.css`；共用组件在 `app/src/components/`（`widget.tsx` 里有 `WidgetShell`、`OperationField`、`MetricsDisplay`，图标在 `icons.tsx`）。
- 样式规范源码：`app/src/admin/StyleGuide.tsx`（`/admin` 页面）。做界面前先看它；只能用 HW 品牌色和现有 class。

## 构建与部署
```bash
cd app && npm ci          # 首次
npm run dev               # 本地 127.0.0.1:5180
npm test                  # Vitest
npm run build             # 输出到 ../public（emptyOutDir: false）
cd .. && firebase deploy --only hosting
```
- `firebase.json` 已有 `/history/**` → `/index.html` 的 rewrite，新的 `/history/...` 页面不用改它。
- Firebase CLI：部署前用 `firebase login:list` 核对当前登录账号，并确认目标项目为 `learnhw-max-ye`。

## 注意事项
- `package.json` 里**还没有 `firebase` 前端 SDK**；装它需要用户同意。
- Firebase 的 Google 登录和 Firestore **还没开启**，用户说先不做（开启前要征得同意）。
- 用户不希望未经同意就新建文件、安装依赖或改设置；只读检查可以直接做。
- 作业要求：`PLAN.md` 先于小工具代码；控制台零报错；刷新保留进度（允许 localStorage）；实机验收；Firebase 上首页按钮直达；提交 `(Widget-2): Shipped Widget`，PR 保持打开并写明为谁解决什么问题，最后在 Canvas 交文字和链接。部署、推送、PR 和提交须用户批准。
- 提交风险：作业明确禁止默认分支上有 widget 提交，和此前阶段 1–3 已 squash 到 `main` 冲突。不要继续合入 `main` 或重写历史，先和老师确认。首版和当前 `PLAN.md` 的开头都缺真实用户、原话和最接近的已有工具及差异；需要本人提供证据、教学来源及确认老师事前批准，不能编造或倒填历史。

## 样式规范（来自 /admin，原 learnhw-dev 技能）
只在本项目使用：这里按 HW 品牌规范来，**不要**套用户个人网页审美档案（那是给他自己的网站的），除非他另外说。`app/src/admin/StyleGuide.tsx` 是最新标准，与下面不符时以它为准。

**品牌色（CSS 变量）**
- 主色（只用实色）：`--hw-brand-black #000`、`--hw-brand-red #DA0016`、`--hw-brand-gold #EDA300`。
- 辅色，各有 100 / `-50` / `-20` 三档：`--hw-secondary-blue #539ADC`、`-black #4D4D4D`、`-khaki #BFC299`、`-orange #FA7300`、`-green #9CCA00`。
- 也会用到：`--hw-red`、`--hw-gold`、`--hw-success(-20)`、`--hw-warning`、`--hw-brand-red-20`、`--hw-brand-gold-20/-50`、`--hw-border`、`--hw-radius-sm`。只能用这些颜色。
- 内存格背景：`--hw-memory-grid-bg` = `color-mix(in srgb, var(--hw-secondary-khaki) 12%, white)`。

**字体**：Source Sans。标题 Black，副标题 Semibold，正文 Light/Regular（备用 Arial）。class：`.h1`–`.h6`、`.lead`、`.eyebrow`（面板标题写成 `h2.h5.eyebrow`）、`.muted`、`.red`、`.link`。

**组件 class**
- 布局：`.page`、`.container`、`.panel`、`.stack-xs/sm/md`、`.grid .grid-2/3`、`.grid-3@md`、`.gap-sm/md/lg`、`.divider`、`.divider--labeled`。
- 按钮：`.btn` + `--outline --ghost --caps --sm --lg --block`。
- 徽标 `.badge--primary/neutral/accent`；提示 `.alert--info/success/warning`；toast：`.toast-stack > .toast--info/success/warning/error`，含 `__icon`、`__close`。
- 表单：`.form .label .input .select .textarea .input-group .input-prefix .input-suffix .helper-text .checkbox .radio .switch .switch__slider .range .input-file .is-valid/.is-invalid .valid-text .error-text`。控件高度 ≥44px、1px 边框、清楚的焦点环、不能溢出。
- 表格 `.table .table--sm`；代码 `pre.code-block` + `.code-block__lang`，行内 `<code>`。
- 提示气泡 `.tooltip-wrap > .tooltip-tip`。弹窗：`.popup-overlay` > `section.panel.popup(.popup--sm)`，带 `role=dialog aria-modal aria-labelledby`、`.popup__header`、`.popup__close`（`btn--outline btn--sm`）；打开时锁滚动，Esc 和点外面都能关闭。
- 进度 `.progress(--sm/--lg) > .progress__bar(--success/--gold)`、`.progress-labeled__header`；骨架屏 `.skeleton--heading/text/rect/circle`；空状态 `.empty-state`（`__icon __title __body`）。
- 导航：`.breadcrumb`（`__item __link __sep __current`）、`.tabs > .tab.active` + `.tab-panel.active`、`.accordion__item/__trigger[aria-expanded]/__chevron/__body`、`.segment-group > .segment.active`、`.chip(--active/--gold) .chip__remove`。
- 数据展示：`.selectable-card(.active)`（`__icon __title __sub`）、`.callout(--info/--error)` + `__title`、`.step-cards > .step-card(--gold)`（`__num __title __body`）、`.stat-card`（`__label __value __delta--up/down`）、`.metrics-grid > .metric`（`__label __value __note`）、`.canvas-card`（`__label __area`）、`.legend-key > .legend-key__item > .legend-key__dot`。
- 内存格：`.mem-viz-frame[data-label]` > `.mem-grid`（`--mem-cols`，默认 10）> `.mem-cell` + `--allocated --filled --current --copy`。比特：`.bit-word-container > .bit-byte-group > .bit-tile--zero/--one(--highlight)`。
- 图例颜色约定：红 = 激活 / 已填 / 1；金 = 修改 / 当前；卡其 = 空闲 / 未用 / 0；绿 = 已访问 / 复制中。

**图标**：`components/icons.tsx` 里有 IconCpu、Memory、Binary、Stack、Hash、Key、Lock、Graph、Grid、Function、Inbox、Search、Gamepad、Floppy、Phone、Desktop；参数 `size`（默认 32）、`color`（默认 currentColor）、`className`。界面里用 SVG 图标，不用 emoji。

**页面模板**
- 小工具：`WidgetShell`（`controls`、`children`、`info?`）→ `.widget-shell--two-col`（左栏 300px，720px 以下变一栏）或 `--three-col`（300 + 自适应 + 280；1100px 以下 info 移到下面，720px 以下全部堆叠）。每组“输入框 + 按钮”用 `OperationField`（`htmlFor label buttonLabel onAction disabled? hint?`）；指标用 `MetricsDisplay`（`metrics:{label,value,note?}[]`）。旧写法：`.controls-container > .sidebar + .chartarea`。
- 概览页：`OverviewPage(eyebrow,title,blurb,backTo?)` → `OverviewGroup(label, accent gray|red|gold|black)` → `OverviewSection(eyebrow,title,blurb,takeaways,links,hero,watermark,accent)`；`OverviewConnector` 只用在叙事上前后相连的段落之间。路由 `/<科目>/overview`，没有的话重定向到 `/#subject-<key>`。
- 首页 / 科目页：`.widgets-page`、h1、`.widgets-grid > a.widget-card > .title-row h3 + p + span.button`；科目页面板标题用 `h2.h5.eyebrow`。

## 当前任务：Causal Web（因果网）历史小工具

`causal-web` 首个提交 `20e7287`（`(Widget-1): Committed Plan`）仅含 [PLAN.md](PLAN.md)。方案、原型和项目说明已合入个人 `main`，空白预览仅留本地。小工具在功能分支开发，PR 目标和截止日期待确认。后续提交一并包含 `context.md` 相关更新，不记录个人登录邮箱。

- 阶段 1（可视化 + 初始输入）：在 `Phase-1-Visualization` 开发（`c736f26`），squash 合入 `main` 为 `e1219c2` 并已推送。`/history/causal-web` 懒加载 `app/src/widgets/history/causal-web/`，独立页头。**首次打开是空白画布**，三个入口：新建（首个事件 → Add event / Connect，连线必须选类型并写解释）、加载一战示例（只读，默认选中 Britain enters）、导入 JSON（粘贴或选文件，整体校验，失败不动草稿）。阶段 1 时学生草稿只有一份（`learnhw.causal-web.draft`，version 1）；阶段 4 起改为多份网，见下。
- 文件：`model.ts`（类型 + 示例与手调坐标 preset）、`validate.ts`（日期、事件、连线、导入校验）、`library.ts`（多份网的读写与旧草稿迁移，取代原 `draft.ts`）、`layout.ts`（示例用 preset；学生网按因果层级自动排布，无连线事件单独放最后）、`graph.tsx`（SVG，无图片时显示首字母）、`forms.tsx`（原生 `<dialog>` 表单）、`start.tsx`、`workspace.tsx`、`sample.ts`（导入示例：美国革命，Boston Massacre 故意不连）、`index.tsx`。局部测试：在 `app/` 下运行 `npm test -- src/widgets/history/causal-web`。
- 阶段 2（图探索）：在 `Phase-2-Exploration` 开发（`2a856df`），已部署到 learnhw-max-ye.web.app，用户检查后 squash 合入 `main` 为 `e203c0d` 并已推送。根目录 `Causal-Web-Graph-Studio.html` 的删除和 `preview/` 按用户决定不提交。纯逻辑在 `explore.ts`（BFS 距离、Focus 邻域、Trace 分层、Path 最短有向路径、搜索、`viewOf` 算出可见/高亮集合）和 `camera.ts`（相机 = SVG viewBox，平移/缩放/Fit 只改视野，不动位置）；`layout.ts` 加了 `reflow`、`placeNodes`、`keepInside`。UI：工具栏搜索框（实时结果 + 画布高亮）、Path 按钮；画布上方黄色提示条显示当前模式（Focus/+1 step/Trace/Path/筛选/Move）；底部图例即类型筛选（再点一次恢复全部）+ Reflow、缩放、百分比（按实际像素算）、Fit、Reset layout；右栏顶部 Focus / Trace causes / Trace effects / Path from here / Move，Trace 和 Path 的每一步带解释。拖动节点（邻居短暂跟随后回弹）、拖空白平移、滚轮/双指缩放；无障碍替代：Move 后点空白处、Shift+方向键。
- 位置存草稿 `positions.{landscape|portrait}`，只记被移动的事件；示例的移动只存在本次访问内存里。手势逻辑里相机和拖动终点用 ref 保存，避免连续事件在同一帧内丢失（曾出现过）。窄屏 `.cw-graph` 用 `touch-action: pan-y`，保证手指能滚动页面。
- 阶段 3（时间轴）：在 `Phase-3-Timeline` 开发（`d5870f3`），已部署到 learnhw-max-ye.web.app，用户检查后 squash 合入 `main` 并已推送。纯逻辑在 `timeline.ts`：`chronology` 先按开始日期、再按结束日期、最后按 `web.events` 数组顺序排序（数组顺序就是同日事件的手动顺序）；`dateKey`（在 `validate.ts`）把缺失的月/日记为 0，所以精度低的日期排在同一时期的前面，`c.` 不影响排序，1 BCE 紧挨在 1 CE 之前。日期未知（`?`）的事件单独放进 tray，只在 All dates 时上图。滑块每一步代表一个事件，最后一步固定是 All dates；有未知日期时会多出这一步。`through`（当前最后一个上图的事件 id）只存在 Workspace 状态里，**不存进草稿**。`viewOf(..., shown)` 只保留两端事件都已上图的连线，所以 Focus/Trace/Path 只在已出现的事件里工作。UI 在 `player.tsx`：播放/暂停（每步 1.5 秒）、读数、滑块（底下自绘轨道和刻度）、Date order 列表（点击跳到对应日期；草稿里同日事件可以用 ↑/↓ 交换数组位置）、未知日期 tray。选中一个还没上图的事件，会把时间轴推进到它；新增事件或连线时回到 All dates。顶部下拉菜单按日期排序。截取时间段时，检查器只列出已经上图的连线，并提示还有几条会稍后出现；节点大小和角标仍按全部连线计算，保证布局不跳动。
- 阶段 4（完整编辑与保存）：在 `Phase-4-Editing` 开发（`1dd35cd`），未合入 `main`。旧页面可能被 Hosting 缓存，先用无痕窗口核对，不要清除含学生草稿的网站数据。
  - 存储：`library.ts`，键 `learnhw.causal-web.library`（version 2）= `{ current, webs: SavedWeb[] }`，每份含 id、web、selected、positions、created/updated、`fromExample`。没有该键时把旧 v1 草稿读成第一份网（旧键原样保留当备份；库一旦存在就不再读旧键）。每份网单独校验，坏一份只丢那一份。示例图片按名字存（`model.ts` 的 `pictures`），因为构建后的图片地址会变；`fromExample` 的网加载时重新挂上示例的手调 preset，新增事件由 `layout.ts` 的 `extend` 排在 preset 下方。
  - 编辑：纯函数在 `edit.ts`（改事件保留 id 和图片、标题变了就去掉短标签；删事件连带删相关连线；连线原位替换；Add effect 一步建事件 + 连线）。批量输入 `batch.ts`（`date | title`，逐行报错，有错不保存，最多 50 个事件）。推理提醒 `reasoning.ts`：少于 8 个词、只讲时间先后、结果明显早于原因（日期重叠、不完整或 `c.` 都不算）、成环、同名同日；只提醒不拦截。示例里的 17 条解释不会触发提醒（有测试）。
  - 撤销：`undo.ts`，每步存整份 web + selected + positions，最多 50 步，只属于当前打开的网，只在本次访问内存里；移动、Reflow、Reset layout 也能撤销。Ctrl/⌘+Z 撤销，Ctrl/⌘+Shift+Z 或 Ctrl+Y 重做（输入框里和弹窗打开时不触发）。
  - 示例：工具栏和检查器显示编辑按钮，第一次编辑就在 My webs 里生成“(my copy)”副本并切过去，撤销可退回未改动的副本，原示例不变。示例里移动节点仍只在本次访问有效（会带进副本）。
  - UI：头部 “My webs”（原 “New or open”）进入列表，可打开、改名、复制、删除（删除需确认、不可撤销）；新建/导入不再替换，而是新增一份。工具栏 Undo/Redo、Connect（选中原因 → 点 Connect → 在图上点结果，或 “Use a form”）。检查器：Edit event / Add effect / Connect from here / Delete event（只剩一个事件时禁用）；展开的连线下有推理提醒、Edit link / Delete link。重复连线时可跳到 “Edit that link instead”。
  - 暂不含 JSON 导出。
- 阶段 5（集成与交付）：`Phase-5-Integration` 基于阶段 4。首页 Featured widgets 和 History 的 Tools & Maps 共用 `History.tsx` 的 `CausalWebCard`，直达 `/history/causal-web`，不提前加载画布。窄屏导航和卡片换行，导入格式示例在卡片内滚动；键盘焦点与选中状态区分。桌面 Shift 拖动从原因到结果打开同一 Connect 表单，普通拖动仍为移动。正式交付前还需核对上面的提交风险、真机和线上验收。

- 选定原型 `Causal-Web-Graph-Studio.html` 的 **Social** 视图：圆形黑白图像节点、曲线箭头、底部时间轴、可展开详情。其他四种视觉模式为选做。
- 五视图原型（含一战示例）单独发布在 https://learnhw-max-ye-graph-studio.web.app/ 。更新时仅将该 HTML 作为 `index.html`，用独立 Hosting 配置指定 `site: learnhw-max-ye-graph-studio`，项目仍为 `learnhw-max-ye`。不要覆盖 LearnHW 主站。访客草稿仅保存在各自浏览器中。
- 核心是解释“先发生”与“导致”的区别。示例为一战爆发（13 个事件、17 条连线），保留 Titanic 反例。Focus 展开邻居，Trace 逐层追踪，Path 查找有向最短路径；节点布局不表示时间顺序。
- 英文界面，手写 SVG，不引入图形库。无需登录即可编辑本地副本；云端保存、登录和分享须另行批准。