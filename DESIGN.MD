---
version: alpha
name: 研迹 YanJiNotes
description: "Linear 风格的浅色笔记工作区：Obsidian 式双栏（侧栏目录树 + 内容区）、灰白画布、统一控件高度与圆角、克制的靛蓝强调色。"

colors:
  primary: "#5457d6"
  primary-hover: "#4548bd"
  primary-soft: "#eaeafb"
  on-primary: "#ffffff"
  focus-ring: "#5457d6"
  canvas: "#eeeeef"
  surface: "#f9f9fa"
  surface-subtle: "#f0f0f2"
  surface-hover: "#e9e9ed"
  nav-selected: "#e2e2e6"
  sidebar: "#eeeeef"
  hairline: "#e7e7ea"
  hairline-strong: "#cdcdd3"
  control-border: "#86868f"
  ink: "#1f1f23"
  ink-secondary: "#45454c"
  ink-muted: "#64646c"
  kind-learning: "#4650c7"
  kind-learning-soft: "#eaeafb"
  kind-problem: "#8a5a16"
  kind-problem-soft: "#fbf0dc"
  kind-general: "#5a5a63"
  kind-general-soft: "#eaeaed"
  danger: "#a23845"
  danger-soft: "#f9e8eb"
  overlay: "rgba(31, 31, 35, 0.3)"

typography:
  page-title:
    fontFamily: "Inter Variable, SF Pro Display, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Noto Sans SC', sans-serif"
    fontSize: 18px
    fontWeight: 650
    lineHeight: 1.3
  section-title:
    fontFamily: "Inter Variable, SF Pro Display, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Noto Sans SC', sans-serif"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.4
  item-title:
    fontFamily: "Inter Variable, SF Pro Display, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Noto Sans SC', sans-serif"
    fontSize: 14px
    fontWeight: 550
    lineHeight: 1.45
  body:
    fontFamily: "Inter Variable, SF Pro Display, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Noto Sans SC', sans-serif"
    fontSize: 15px
    fontWeight: 450
    lineHeight: 1.65
  body-sm:
    fontFamily: "Inter Variable, SF Pro Display, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Noto Sans SC', sans-serif"
    fontSize: 13px
    fontWeight: 450
    lineHeight: 1.5
  label:
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.4
  caption:
    fontSize: 12px
    fontWeight: 450
    lineHeight: 1.45
  button:
    fontSize: 13px
    fontWeight: 550
    lineHeight: 1.2
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Cascadia Mono, Consolas, monospace"
    fontSize: 13px
    fontWeight: 450
    lineHeight: 1.6

rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 10px
  xl: 12px
  pill: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 40px

control:
  height: 34px
  height-sm: 28px
  height-xs: 26px

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    height: "{control.height}"
  button-secondary:
    backgroundColor: transparent
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.md}"
    height: "{control.height}"
  button-ghost:
    backgroundColor: transparent
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.md}"
  button-danger-text:
    backgroundColor: transparent
    textColor: "{colors.danger}"
    rounded: "{rounded.md}"
  text-input:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "{control.height}"
  select:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "{control.height}"
  nav-item:
    backgroundColor: transparent
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.md}"
    height: "{control.height}"
  nav-item-active:
    backgroundColor: "{colors.nav-selected}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
  filter-chip:
    backgroundColor: transparent
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.pill}"
    height: "{control.height-sm}"
  filter-chip-active:
    backgroundColor: "{colors.nav-selected}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
  kind-pill:
    rounded: "{rounded.pill}"
    typography: "{typography.caption}"
    padding: "2px 9px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
  dialog:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: 24px
---

# 研迹 设计规范

## Overview

研迹是本地优先的双栏笔记工作区（布局参考 Obsidian）：左侧为可展开的树形「笔记本 → 笔记」目录，右侧为笔记「编辑 / 预览」与顶部路径面包屑；视觉与控件规则对齐 Linear 浅色桌面风格。本规范参考 [WorkPack 的 DESIGN.md](../WorkPack/DESIGN.md)（同样以 Linear 浅色桌面界面为基准）与其引用的 [Linear 设计参考](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/linear.app/DESIGN.md)，把研迹现有的暖色「纸张」观感收敛为更克制的灰白工作区 + 单一靛蓝强调色，统一控件尺寸与圆角，减少装饰性分隔线。

品牌图标（左上角圆角方块 Logo）保持现有配色，作为独立品牌标识，不随界面强调色变化。

## Colors

`canvas`/`sidebar` 为冷灰色背景，`surface`/`surface-subtle` 承载可交互区域与输入控件，比画布略亮一级。`primary`（靛蓝）只用于主操作按钮、焦点环、以及“学习”类笔记的状态色；不用作侧栏/列表的选中底色——选中态统一使用中性的 `nav-selected`，悬停统一使用 `surface-hover`，这样滚动浏览大量笔记本/笔记时不会有大片彩色。

三种笔记类型使用独立的语义色（而不是同一种强调色）：学习 = 靛蓝（`kind-learning`），问题 = 琥珀（`kind-problem`，提示待处理/需关注），随记 = 中性灰（`kind-general`）。删除等破坏性操作统一使用 `danger`。

正文与背景对比度 ≥ 4.5:1，控件边框与焦点环对比度 ≥ 3:1。分隔线统一使用更浅的 `hairline`，只保留必要的面板边界，列表行与分组优先靠间距区分，不额外加线。

## Typography

沿用系统界面字体栈，英文数字优先 Inter，依次回退到 SF Pro Display / 系统字体 / Segoe UI，中文由系统选择该栈中支持的 CJK 字体（PingFang SC / Noto Sans SC）。

字号分级：页面级标题（品牌名）18px/650；分区标题（笔记本名、面板标题）15px/600；列表项标题 14px/550；正文（Markdown 预览）15px/450，行高 1.65；辅助文字、输入控件、按钮 13px；说明/角标文字 12px。等宽字体仅用于 Markdown 代码块与原文编辑区。

## Layout

### 结构

双栏网格：`侧栏目录树`（展开约 280px / 收起为 44px 窄轨）、`内容区`（自适应剩余宽度）。侧栏内自上而下为：品牌、新建笔记本、搜索与类型筛选、笔记本树（点击笔记本行展开/收起其子笔记列表，笔记行选中后在中性底色高亮）。内容区顶部为面包屑路径（`笔记本名 / 笔记标题`），其下为编辑器工具栏、标题与正文。

≤900px 时侧栏改为左侧抽屉（汉堡菜单打开），内容区占满宽度；控件高度与圆角不随断点缩小。

### 间距与控件尺寸

间距统一使用 4px 栅格（4/8/12/16/24/32/40）。所有单行控件——按钮、输入框、下拉框、标签筛选——统一高度 34px，圆角 8px；行内次要操作（图标按钮、紧凑筛选）统一 28px。弹窗与面板使用 12px 圆角，状态类胶囊使用全圆角。

### 控件层级

- **主操作**（创建、保存、确认）：实心 `primary`，仅每个场景一个。
- **次操作**（取消、导出、展开/收起）：透明底 + 中性文字，悬停出现浅灰底。
- **破坏操作**（删除）：透明底 + `danger` 文字，悬停出现浅红底。
- **选中态**（笔记本/笔记当前项）：中性 `nav-selected` 底 + 深色文字，不使用强调色填充。
- **下拉框**：原生 `<select>` 统一关闭默认箭头，换成与设计系统同色的自绘箭头图标，视觉上与文本输入框保持同一圆角、同一高度、同一描边逻辑。

## Shapes

按钮、输入框、下拉框、导航项统一 8px 圆角；弹窗、卡片 12px；状态胶囊（笔记类型角标、未来的标签）使用全圆角胶囊。

## Elevation & Depth

工作区本身为单层平面（无阴影），仅弹窗 / 对话框使用浮层阴影 + 半透明遮罩，与背景内容区分层级。

## Components

- **按钮**：`primary-btn`（实心靛蓝）/ `soft-btn`、`ghost-btn`（透明+中性）/ `danger-btn`（透明+红）。统一 34px 高、8px 圆角；禁用态降低透明度并关闭指针事件。
- **输入控件**：搜索框、标签输入框、下拉框、对话框输入统一浅灰底、透明边框，聚焦时描边变为 `hairline-strong` 并切换到 `surface` 底色，outline 使用 `focus-ring` 的半透明描边。
- **笔记类型角标**（`kind-pill`）：胶囊形，按学习/问题/随记三种语义色区分底色与文字色，选中列表项时角标文字提亮但不改变底色逻辑。
- **筛选标签**（`chip`）：全圆角、28px 高；激活态使用中性 `nav-selected` 底，而不是强调色，保持与侧栏选中态一致的视觉语言。
- **弹窗**：12px 圆角、24px 内边距，标题使用分区标题字号，遮罩使用统一的 `overlay` 颜色；Esc 关闭、点击遮罩关闭的行为保持不变。
- **目录树**：笔记本行带 disclosure 箭头；展开后缩进显示笔记列表与「+ 学习 / 问题 / 随记」快捷新建。拖拽把手仅用于笔记本排序，不触发展开。
- **面包屑**（`content-path`）：13–14px 辅助字号，笔记本段 `ink-muted`，当前笔记 `ink` + 略重字重；过长时省略号截断。
- **折叠轨道**：收起态下的窄轨按钮与展开态按钮共享同一组 hover/focus 反馈，不单独设计一套视觉语言。

## Interaction Patterns

- **选中反馈**：鼠标悬停使用 `surface-hover`，当前项使用 `nav-selected`，二者都不借用 `primary` 色，避免大片彩色干扰内容阅读。
- **焦点可见性**：键盘焦点统一使用 2px、`focus-ring` 半透明描边 + 1px 偏移，覆盖按钮、输入框、下拉框、可拖拽把手。
- **目录展开**：单击笔记本行切换展开/收起；选中某条笔记时自动展开其所属笔记本。启用搜索或类型筛选时，自动展开仍有匹配笔记的笔记本，用户仍可手动收起。
- **拖拽排序**：笔记本列表保留现有指针拖拽 + 方向键排序，拖拽指示线使用 `primary` 高亮，作为强调色少数允许出现的场景之一（表示“即将发生的动作”）。
- **对话框**：保留 Esc 关闭、点击遮罩关闭、主操作在文本为空时禁用的现有行为。

## Content & Copy

界面文案保持简体中文，按钮直接描述动作，空状态保留一行说明 + 必要操作入口。

## Do's and Don'ts

- 用：统一的控件高度、圆角与中性选中态；强调色只用于主操作、焦点与“学习”类型语义色。
- 不用：给列表选中项、筛选标签大面积铺强调色；不自定义一次性阴影/圆角数值，统一取自 `rounded` / 间距取自 `spacing`。

## Responsive Behavior

核对桌面常见宽度（≥1280px 双栏完整展示）、900px 断点（侧栏抽屉 + 单栏内容）。窄屏下控件高度与圆角不额外缩小，保证触控可点击面积。

## Agent Prompt Guide

实现任何控件前，先确认其属于“主操作 / 次操作 / 破坏操作 / 选中态 / 状态胶囊”中的哪一类，再套用对应的颜色与形状规则，不单独发明新样式。改动后以 `npm run build`（`web/`）校验类型与构建，并目测核对双栏布局（侧栏展开/收起、目录树、面包屑）及 900px 抽屉断点。

## Known Gaps

本规范覆盖当前已实现的 Obsidian 式双栏界面（目录树 + 内容区 + 面包屑）；尚未引入标签色、通知、底部状态栏词数统计等组件，后续新增需先在本文件补充 token 再实现。
