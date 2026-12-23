# DocFlow Toolbar

A lightweight, handy editing toolbar for Obsidian. Common formatting actions are gathered in a fixed toolbar, and a floating toolbar appears when you select text — reducing the back-and-forth between mouse and keyboard.

## Preview

![DocFlow Toolbar above a formatted note in Obsidian](./images/docflow-toolbar-main.png)

![One-time welcome dialog shown after a fresh install, with a one-click button to enable HTML enhanced formatting](./images/docflow-toolbar-welcome.png)

![Font color palette with 60 built-in colors, recently used colors and custom colors](./images/docflow-toolbar-colors.png)

![Floating toolbar with a caret pointing at the selected text](./images/docflow-toolbar-floating.png)

![DocFlow Toolbar plugin settings with live preview, presets and button layout](./images/docflow-toolbar-settings.png)

## Features

### Basic formatting

- Undo and Redo (the buttons dim when there is nothing to undo or redo)
- Paragraph and Headings 1–6
- Bold, Italic, Underline, Strikethrough
- Highlight and Inline code
- Bulleted list, Numbered list, To-do and Blockquote
- Link, Wikilink, Attachment and Table
- Code block, Callout and Horizontal rule
- Superscript and Subscript
- Footnote: automatically numbers and appends the matching definition at the end of the note
- Comment (`%%...%%`): toggle show/hide
- Insert current date and time
- Remove link while keeping its display text

### Enhanced HTML formatting

Enable **HTML enhanced formatting** in the plugin settings to use:

- Font size (same dropdown style as Paragraph style and Font color; shows the current size following the cursor, and the reference size of the body text or heading under the cursor; choose "Default" to clear)
- **Paragraph alignment** (dropdown to the right of Paragraph style, with Align left / Center / Align right / Justify icons; the icon follows the paragraph under the cursor and dims when the alignment is the default left): an aligned paragraph is written as a single HTML block — `<div style="text-align: …">…</div>` for body text or `<h2 style="text-align: …">…</h2>` for a heading. Inline Markdown inside the paragraph (bold, italic, strikethrough, highlight, inline code, links, wikilinks and existing `<span>` colors) is converted to the equivalent HTML. Clicking the active alignment again — or choosing Align left — unwraps the block back to plain Markdown, and one undo restores the previous state. Selecting several paragraphs aligns all of them at once. List items, blockquotes, tables, code blocks, math, footnotes, embeds, paragraphs containing `#tags` and existing HTML blocks are left untouched and listed in a notice instead.
- Font color with 60 built-in swatches and custom colors; the color bar is synchronized between the top toolbar and the floating toolbar in both directions
- Highlight / background color with common swatches and custom colors, also synchronized between both toolbars
- **Recently used colors** are saved per palette (text color and highlight are tracked separately) and survive restarts; they are stored in the plugin's `data.json` as plain `#rrggbb` values
- **Current color ring**: the swatch matching the active color is outlined with the accent color, so you can see at a glance which color is in use
- **Cursor-follow colors**: when the cursor moves into text that already has a color or highlight, the color bar temporarily shows that actual color, marked with an accent border, a small accent dot at the end of the color bar and a tooltip such as "Text color: cursor #7f274f"; your own chosen color is restored when you leave the colored text
- **Custom color** entry is a single round "+" button either way (text color and highlight); "Reset to default" clears the color / highlight
- Recently used colors, presets, and custom colors are kept in the same palette, with a divider between "Recently used" and the fixed swatches

Enhanced HTML formatting uses `<span style="...">` and native inline HTML tags supported by Obsidian. Alignment turns a paragraph into an HTML block (`<div>` / `<h1>`–`<h6>` with `text-align`), which is the part with the largest trade-off: it renders in Obsidian's Live Preview and Reading view, but outside Obsidian some Markdown editors may not render aligned blocks fully, and Markdown syntax inside the block is stored as HTML. Choosing Align left, Clear formatting or Remove HTML text styles unwraps the block back to Markdown.

Selections spanning multiple lines or paragraphs are split per line so each line is styled independently; heading, blockquote and list prefixes are never wrapped inside style tags.

### Format Painter

1. Select text with the formatting you want to copy, then click **Format Painter**.
2. Select the target text, then click **Format Painter** again.
3. Press `Esc` to cancel.

**Double-click Format Painter to lock it**: after locking, select each target and click once to keep painting as many places as you like; the button shows a locked (double-ring) state. Double-click it again, click it with no selection, or press `Esc` to exit.

Format Painter copies bold, italic, strikethrough, highlight, inline code, underline, superscript/subscript, font color, font size and background color, as well as paragraph formats such as headings, lists, to-dos and blockquotes.

### Floating toolbar for selected text

After you select text, a floating toolbar appears above the selection, and moves below it when space is tight. A small caret points at the selection and flips with the toolbar (pointing down when the bar is above, up when the bar is below). It supports bold, italic, underline, font color, highlight / background color, insert link, insert wikilink, format painter and clear formatting. When the window is narrow or the buttons do not fit, the extra buttons collapse into an in-bar **⋯** (more) menu instead of being clipped; the layout is measured only after the plugin styles are active, so reloading the plugin while text is selected no longer shrinks the bar to a lone **⋯**.

When the window is narrow or the toolbar is too wide for the available space, the remaining buttons collapse into a **⋯** (More) button inside the floating toolbar instead of being clipped; the menu opens on the opposite side if needed.

You can turn off the **Selection floating toolbar** in the plugin settings.

The floating toolbar belongs to the window of the note you are editing and steps aside while a dialog is open in that window (the usage guide, the welcome dialog, the command palette, or the settings dialog on older Obsidian versions), then comes back when the dialog closes.

### Button layout and presets

In **Settings → DocFlow Toolbar → Button layout**:

- **Top toolbar buttons** and **Selection floating toolbar buttons** each have their own list; tick a checkbox to show or hide a button, and drag the row handle (or use the up / down arrow buttons) to reorder. Buttons marked **HTML** only appear when HTML enhanced formatting is on.
- The top toolbar, its "More" menu and the floating toolbar share one configuration, so changes apply everywhere immediately.
- Three presets are available: **Minimal** (hides lower-frequency buttons), **Standard** (the default layout) and **Full** (shows every button and turns on more formatting).
- **Reset button layout** restores the default visibility and order of the top and floating toolbars only, keeping other settings and colors.
- **Reset to defaults** restores all settings, the button layout and recently used colors.

### First-run guide and usage help

There is no separate "after install" hook in Obsidian, so the plugin treats a completely empty plugin data file (a fresh install) as the trigger: after the workspace is ready, a one-time welcome dialog appears. Existing users upgrading never see it, and the flag is saved immediately so reloading or restarting does not show it again. Nothing is written into your vault.

- The dialog highlights the four things worth knowing first: **HTML enhanced formatting is off by default** (it unlocks font size, text color, highlight / background color and paragraph alignment), the toolbar can be reordered and shown/hidden or switched between presets, selecting text brings up the floating toolbar, and every action is available as a command.
- **Enable HTML enhanced formatting** turns the setting on, saves it, refreshes the toolbar and shows a confirmation notice in one click; **Open settings** jumps straight to this plugin's settings tab; **View usage guide** opens the built-in guide. Close it with the × button, `Esc`, or by clicking outside.
- The **usage guide** is bundled with the plugin and works offline, following Obsidian's interface language (Chinese / English). It covers the top and floating toolbars, HTML enhanced formatting, paragraph alignment, text color and highlight, useful settings, and commands / hotkeys.
- The guide stays available afterwards from the **⋯ More** menu → **Usage help**, the **New here?** row at the top of the plugin settings → **Open usage guide**, the command **Open usage guide**, or the command ID `docflow-toolbar:open-help`.

### Commands and hotkeys

Common actions are registered as Obsidian commands, so you can bind any of them in **Settings → Hotkeys** (search for "DocFlow"):

- Undo / Redo, Bold, Italic, Underline, Strikethrough, Highlight, Inline code, Superscript, Subscript, Clear formatting, Format painter, etc.
- Paragraph / Heading 1–6, Bulleted list, Numbered list, Checklist, Blockquote, Insert link, Insert wikilink, Insert footnote, Toggle comment, Remove link
- Text color: apply current text color; Highlight: apply current highlight color; Remove HTML text styles
- Alignment: Align left, Center, Align right, Justify
- Toggle compact mode; Toggle selection floating toolbar
- Open usage guide

When a command already has a hotkey bound, the tooltip of the matching toolbar button shows it, e.g. "Bold (Ctrl+Shift+B)". The hints refresh after you change hotkeys.

### Keyboard operation

- **Dropdowns** (Paragraph style, Alignment, Font size, and the color palettes): press `Enter` / `Space` to open, `↑` / `↓` to move, `Home` / `End` to jump to the first / last item, `Enter` to choose, `Esc` to close and return focus to the trigger.
- **Color palettes**: when opened from the keyboard, focus starts on the current swatch; arrow keys move within the same grid section (Recently used and fixed swatches do not cross over) and skip disabled items.
- **Welcome and usage guide dialogs**: press `Esc` or click the × button to close; buttons are reachable with `Tab` / `Enter`.

### Interface language

The toolbar, menus, notices and settings page follow Obsidian's interface language automatically: Chinese when Obsidian is set to a Chinese language, English otherwise.

### Appearance

The toolbar uses a compact pill-style look: both the top toolbar and the floating selection toolbar sit in a light floating glass frame (a translucent theme surface at about half strength, a 1px hairline border that is lighter than the button borders, a soft shadow and backdrop blur, in the same visual language as the dropdowns), so every icon's own rounded bottom frame with a thin border still stands out clearly against the note while scrolled text no longer shows through. Dropdowns (Paragraph style, Font size) use light text chips that are lighter than the icon frames, and open with accent-colored text and a thin accent border instead of a solid gray block; the active state is a solid accent-colored pill, and clear-formatting buttons use red icons. Hovering any icon button, text chip or color control gives a clear, animated feedback: the background picks up a light accent tint, the border turns accent-colored and the icon / label switches to the readable accent text color (clear-formatting buttons use a red tint and red border instead). Buttons are grouped with breathing room between groups (no divider lines). The default icon size is 15px. Every color comes from Obsidian's theme variables (`--background-secondary`, `--background-modifier-border`, `--text-normal`, `--interactive-accent`, `--text-accent`, `--color-red`, theme shadows, …), so switching between light and dark themes, changing **Settings → Appearance → Accent color**, or using a third-party community theme updates the toolbar, dropdown menus, color palettes, "More" menu and the floating selection toolbar automatically. On touch devices (`pointer: coarse`) buttons and dropdown triggers grow to 36px for easier tapping, and when the system asks for reduced motion (`prefers-reduced-motion: reduce`) transitions and animations are turned off.

## Installation

Requires Obsidian 1.8.7 or later.

### From the Community plugins directory

Once the plugin is approved in the directory, search for `DocFlow Toolbar` in **Settings → Community plugins → Browse** and install it.

### Manual installation

1. Download `main.js`, `manifest.json` and `styles.css` from the latest [Release](https://github.com/Damer666/docflow-toolbar/releases).
2. Put the three files into `.obsidian/plugins/docflow-toolbar/`.
3. Reload Obsidian.
4. Enable **DocFlow Toolbar** in **Settings → Community plugins**.

## Settings

The settings page starts with a **New here?** row that opens the built-in usage guide, followed by five sections:

- **Preview & presets**
  - **Toolbar preview**: a live, non-clickable preview of the toolbar that updates as you change settings (icon size, compact mode, HTML formatting, button visibility and order, etc.).
  - **Button presets**: Minimal / Standard / Full.
- **Appearance**
  - **Icon size**: adjust toolbar icon size (default 15px).
  - **Compact mode**: shrink buttons and spacing so more fit on one row.
  - **Sticky toolbar**: keep the toolbar pinned at the top while scrolling the document.
- **Features**
  - **HTML enhanced formatting**: enable font size, font color, background color and paragraph alignment.
  - **Selection floating toolbar**: show quick formatting tools when text is selected.
  - **Show more formatting**: show entries such as code block, callout, horizontal rule, list indentation, superscript/subscript, date & time, footnote, comment and remove link.
  - **Follow current formatting**: synchronize button states, alignment, font size and cursor colors with the cursor position.
- **Button layout**: Top toolbar buttons / Selection floating toolbar buttons (drag to reorder, tick to show); Reset button layout.
- **Other**: Remount toolbar; Reset to defaults.

## Development

```bash
npm install
npm run typecheck
npm run lint
npm run build
```

Build output goes to `dist/`:

- `main.js`
- `styles.css`
- `manifest.json`

Tests are plain Node scripts (no test framework needed); run them after building:

```bash
node test-bold.cjs
node test-multiline-format.cjs
node test-footnote-comment.cjs
node test-inline-span.cjs
node test-color-cursor.cjs
node test-settings.cjs
node test-history.cjs
node test-align.cjs
node test-onboarding.cjs
node test-floating-layer.cjs
```

## Privacy

DocFlow Toolbar does not collect, upload or analyze any note content. All formatting operations are performed locally.

## License

[MIT](./LICENSE)

---

## 中文说明

为 Obsidian 提供轻量、顺手的文档编辑工具栏。常用格式操作集中在固定工具栏中，选中文字后还会出现浮动工具栏，减少鼠标和键盘之间的切换。

### 功能

**首次安装引导与使用帮助**：全新安装（插件还没有任何已保存数据）时，等 Obsidian 布局就绪后会弹出一次性欢迎弹窗；老用户升级不会看到，弹窗展示后立即写入标记，重载或重启也不会重复弹出，并且不会在你的笔记库里新建任何文件。弹窗说明四件事：**HTML 增强格式默认关闭**（开启后解锁字号、字体颜色、高亮 / 背景色和段落对齐）、顶栏可以拖动排序 / 勾选显隐 / 切换预设、划词会弹出浮动工具栏、所有功能都有命令。底部三个按钮：「开启 HTML 增强格式」一键开启、保存设置、刷新工具栏并弹出提示；「打开设置」直接跳到本插件设置页；「查看使用说明」打开内置帮助。可用 ×、`Esc` 或点击外部关闭。**使用说明**随插件内置、离线可看，自动跟随 Obsidian 界面语言（中文 / 英文），涵盖顶栏与浮动栏、HTML 增强格式、段落对齐、字体颜色与高亮、常用设置、命令与快捷键；之后还可在工具栏「⋯ 更多」→「使用帮助」、设置页顶部「第一次用？」→「打开使用说明」、命令「打开使用说明」（ID `docflow-toolbar:open-help`）再次打开。

**基础格式**：撤销与重做（没有可撤销 / 可重做的历史时对应按钮自动置灰）；正文与 1–6 级标题；加粗、斜体、下划线、删除线；高亮与行内代码；无序列表、有序列表、待办事项与引用；链接、双链、附件与表格；代码块、提示框与分割线；上标与下标；脚注（自动编号并在文末生成对应定义）；注释（`%%...%%`，可切换显示/隐藏）；插入当前日期与时间；移除链接并保留显示文字。

**HTML 增强格式**（需在插件设置中开启）：字号（下拉样式与段落样式、字体颜色一致，随光标同步显示当前字号，选「默认」可清除）；**段落对齐**（位于段落样式右侧的下拉，图标分别是左对齐 / 居中 / 右对齐 / 两端对齐，图标跟随光标所在段落，默认左对齐时用弱化色显示）：对齐后的段落写成一整行 HTML 块——正文为 `<div style="text-align: …">…</div>`，标题为 `<h2 style="text-align: …">…</h2>`；段落里的行内 Markdown（加粗、斜体、删除线、高亮、行内代码、链接、双链以及已有的 `<span>` 颜色）会同步转成对应的 HTML；再次点击当前生效项或选「左对齐」会把块拆回普通 Markdown，撤销一步即可回到对齐前；选中多段时一次全部对齐。列表、引用、表格、代码块、公式、脚注、嵌入、含 `#标签` 的段落以及已有 HTML 块会保持不动，并在提示里列出跳过原因。使用 Obsidian 支持的 `<span style="...">` 和原生 HTML 行内标签，离开 Obsidian 后部分 Markdown 编辑器可能无法完整显示（对齐块是把整段存成 HTML，取舍最大：Obsidian 的实时预览与阅读视图都能正常渲染，但在其他编辑器里可能显示不全）；「左对齐」「清除格式」「移除 HTML 文字样式」都会把对齐块拆回 Markdown。字体颜色（内置 60 色色板与自定义颜色，顶栏与浮动栏的色条双向联动）；高亮与背景颜色（常用色板与自定义颜色，同样双向联动）；**最近使用颜色**按色板分别保存（字体色与高亮色互不干扰），重启后仍保留（写入插件 `data.json`，仅存 `#rrggbb`）；**当前色选中环**：与当前颜色一致的色块带强调色描边，一眼看出正在用什么色；**光标颜色跟随**：光标停在已有颜色/高亮的文字里时，色条临时显示该处实际颜色（带强调色边框、色条右端一枚强调色小圆点，以及「字体颜色：光标处 #7f274f」类提示），离开后恢复你原本选的颜色；**自定义颜色**统一为圆形「＋」入口（字体色与高亮一致），「恢复默认」清除颜色/高亮；「最近使用」与固定色块之间有分隔线。跨行或多段选区会自动按行拆分样式，标题、引用和列表前缀不会被包进样式标签。

**格式刷**：选中带格式的文字 → 点击格式刷 → 选中目标文字 → 再次点击格式刷；按 `Esc` 取消。**双击格式刷可锁定**：锁定后每选中一处目标点一次就连续刷一处，按钮显示锁定双环状态；再次双击、无选区时单击或按 `Esc` 退出。支持加粗、斜体、删除线、高亮、行内代码、下划线、上下标、字体颜色、字号、背景色，以及标题、列表、待办和引用等段落格式。

**选中文字浮动工具栏**：选中文字后出现在选区上方，空间不足时移到下方；带指向选区的小尖角，随位置上下翻转（栏在上方尖角朝下，在下方尖角朝上）。支持加粗、斜体、下划线、字体颜色、高亮/背景颜色、插入链接、插入双链、格式刷和清除格式。窗口较窄或按钮放不下时，放不下的按钮自动收进栏内的 **⋯**（更多）菜单而不是被裁切，菜单会自动选择朝上或朝下展开；溢出宽度在插件样式就绪后才测量，因此选中文字时在运行时重载插件，浮动栏也不会缩成一枚 **⋯**。可在设置中关闭。浮动工具栏始终跟随笔记所在窗口，并在该窗口打开弹窗时（使用说明、欢迎弹窗、命令面板，以及旧版 Obsidian 的设置弹窗）自动收起，关闭弹窗后恢复显示。

**按钮布局与预设**（设置 → DocFlow Toolbar → 按钮布局）：顶栏按钮与选中文字浮动栏按钮各有列表，勾选显示/隐藏，拖动行首手柄或用上下箭头调整顺序，标注 **HTML** 的按钮仅在开启 HTML 增强格式时出现；顶栏、「更多」菜单与浮动栏共用同一份配置，改动立即在所有位置生效。提供三个预设：**精简**（隐藏使用频率较低的按钮）、**标准**（默认布局）、**完整**（显示全部按钮并打开「显示更多格式」）。**恢复默认按钮布局**只把顶栏和浮动栏的按钮显隐与顺序恢复为默认，不影响其他设置和颜色；**恢复默认设置**则把设置、按钮布局和最近使用颜色一并还原。

**命令与快捷键**：常用操作都注册为 Obsidian 命令，可在「设置 → 快捷键」搜索 `DocFlow` 绑定，包括撤销/重做、加粗/斜体/下划线/删除线/高亮/行内代码/上下标/清除格式/格式刷、正文与 1–6 级标题、各类列表与引用、插入链接/双链/脚注、切换注释、移除链接、应用当前字体颜色、应用当前高亮颜色、移除 HTML 文字样式、段落对齐（左对齐 / 居中 / 右对齐 / 两端对齐）、切换紧凑模式、切换选中文字浮动工具栏、打开使用说明。某命令已绑定快捷键时，对应按钮的悬停提示会显示该按键（如 `加粗 (Ctrl+Shift+B)`），修改快捷键后提示随之刷新。

**键盘操作**：段落样式、对齐、字号与各色板下拉支持 `Enter` / `空格` 打开、`↑` / `↓` 移动、`Home` / `End` 跳到首尾、`Enter` 选择、`Esc` 关闭并把焦点还给触发按钮。色板从键盘打开时焦点先落在当前色块上，方向键只在同一组色块内移动（「最近使用」与固定色块互不串位），并自动跳过不可用项。

**界面语言**：工具栏、菜单、提示和设置页会自动跟随 Obsidian 的界面语言：Obsidian 使用中文时显示中文，其余语言显示英文。

**外观主题**：工具栏采用紧凑的胶囊风格——顶栏与**选中文字浮动栏**统一为**轻悬浮玻璃**质感（约五成透明度的主题底色 + 比按钮边框更浅的 1px 细边 + 柔和阴影 + 背景模糊，与下拉框同一套视觉语言），每个图标的独立圆角底框（带细边框）仍然清晰浮在笔记之上，滚动时正文也不会从按钮间透出来；段落样式、字号下拉是比图标底框更轻的文字筹码，打开时用强调色文字加细强调色边框，而不是整块变灰；选中态是实心强调色胶囊，清理类按钮用红色图标；**悬停反馈更明显**：鼠标划过任意图标按钮、文字筹码或颜色控件时，底色染上一层强调色浅底、细边变为强调色、图标 / 文字切换为适合当前主题的强调色（清理类按钮改用红色浅底与红色细边），过渡平滑；按钮分组之间留出空白（不再画分隔线）。图标默认 15px。所有颜色都取自 Obsidian 的主题变量（`--background-secondary`、`--background-modifier-border`、`--text-normal`、`--interactive-accent`、`--text-accent`、`--color-red`、主题阴影等），因此切换浅色 / 深色主题、修改「设置 → 外观 → 强调色」或使用第三方社区主题时，顶栏、下拉菜单、色板、「更多」菜单与浮动工具栏都会自动跟随。触屏设备（`pointer: coarse`）上按钮与下拉触发器放大到 36px，更好点按；系统开启「减少动态效果」（`prefers-reduced-motion: reduce`）时自动关闭过渡与动画。

### 安装

需要 Obsidian 1.8.7 或更高版本。

- 社区插件目录：在 **设置 → 第三方插件 → 浏览** 中搜索 `DocFlow Toolbar` 并安装。
- 手动安装：从最新 [Release](https://github.com/Damer666/docflow-toolbar/releases) 下载 `main.js`、`manifest.json`、`styles.css`，放入 `.obsidian/plugins/docflow-toolbar/`，重新加载 Obsidian 后在第三方插件中启用。

### 设置

设置页顶部先有一行「第一次用？」，点「打开使用说明」可打开内置帮助；下方分为五个分组：

- **预览与预设**：工具栏预览（按当前设置实时生成、不可点击，随图标大小/紧凑模式/HTML 格式/按钮显隐与顺序即时变化）；按钮预设（精简 / 标准 / 完整）。
- **外观**：图标大小（默认 15px）、紧凑模式（缩小按钮尺寸与间距，让更多按钮在一行内显示）、顶部吸顶。
- **功能**：HTML 增强格式（含段落对齐）、选中文字浮动工具栏、显示更多格式、跟随当前格式更新（光标移动时同步段落样式、对齐、字号、按钮状态与光标处颜色）。
- **按钮布局**：顶栏按钮、选中文字浮动栏按钮（拖动或箭头排序，勾选控制显隐）、恢复默认按钮布局（只还原按钮显隐与顺序）。
- **其他**：重新挂载工具栏、恢复默认设置。

### 开发

```bash
npm install
npm run typecheck
npm run lint
npm run build
```

构建产物输出到 `dist/`：`main.js`、`styles.css`、`manifest.json`。

测试为纯 Node 脚本（无需测试框架），构建后运行：

```bash
node test-bold.cjs
node test-multiline-format.cjs
node test-footnote-comment.cjs
node test-inline-span.cjs
node test-color-cursor.cjs
node test-settings.cjs
node test-history.cjs
node test-align.cjs
node test-onboarding.cjs
node test-floating-layer.cjs
```

### 隐私

DocFlow Toolbar 不收集、不上传、不分析任何笔记内容，所有格式操作均在本地完成。

### 许可证

[MIT](./LICENSE)
