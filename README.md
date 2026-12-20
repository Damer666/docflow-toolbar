# DocFlow Toolbar

A lightweight, handy editing toolbar for Obsidian. Common formatting actions are gathered in a fixed toolbar, and a floating toolbar appears when you select text — reducing the back-and-forth between mouse and keyboard.

## Preview

![DocFlow Toolbar above a formatted note in Obsidian](./images/docflow-toolbar-main.png)

![Font color palette with 60 built-in colors and custom colors](./images/docflow-toolbar-colors.png)

![Floating toolbar displayed after selecting text](./images/docflow-toolbar-floating.png)

![DocFlow Toolbar plugin settings](./images/docflow-toolbar-settings.png)

## Features

### Basic formatting

- Undo and Redo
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

Enable **Enhanced HTML formatting** in the plugin settings to use:

- Font size (same dropdown style as Paragraph style and Font color; shows the current size following the cursor, and the reference size of the body text or heading under the cursor; choose "Default" to clear)
- Font color with 60 built-in swatches and custom colors; the color bar is synchronized between the top toolbar and the floating toolbar in both directions
- Highlight / background color with common swatches and custom colors, also synchronized between both toolbars
- Recently used colors and reset to default

Enhanced HTML formatting uses `<span style="...">` and native inline HTML tags supported by Obsidian. Outside Obsidian, some Markdown editors may not render these styles fully.

Selections spanning multiple lines or paragraphs are split per line so each line is styled independently; heading, blockquote and list prefixes are never wrapped inside style tags.

### Format Painter

1. Select text with the formatting you want to copy, then click **Format Painter**.
2. Select the target text, then click **Format Painter** again.
3. Press `Esc` to cancel.

Format Painter copies bold, italic, strikethrough, highlight, inline code, underline, superscript/subscript, font color, font size and background color, as well as paragraph formats such as headings, lists, to-dos and blockquotes.

### Floating toolbar for selected text

After you select text, a floating toolbar appears above the selection, and moves below it when space is tight. It supports bold, italic, underline, font color, highlight / background color, insert link, insert wikilink, format painter and clear formatting.

You can turn off the **Floating toolbar for selected text** in the plugin settings.

### Interface language

The toolbar, menus, notices and settings page follow Obsidian's interface language automatically: Chinese when Obsidian is set to a Chinese language, English otherwise.

### Appearance

The toolbar uses a compact pill-style look: a rounded card with soft shadow, every toolbar icon has its own rounded bottom frame with a thin border, dropdowns use rounded chips, the active state is a solid accent-colored pill, and clear-formatting buttons use red icons. Every color comes from Obsidian's theme variables (`--background-secondary`, `--background-modifier-border`, `--text-normal`, `--interactive-accent`, `--color-red`, theme shadows, …), so switching between light and dark themes, changing **Settings → Appearance → Accent color**, or using a third-party community theme updates the toolbar, dropdown menus, color palettes, "More" menu and the floating selection toolbar automatically.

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

- **Enhanced HTML formatting**: enable font size, font color and background color.
- **Floating toolbar for selected text**: show quick formatting tools when text is selected.
- **Show more formatting**: show entries such as code block, callout, horizontal rule, list indentation, superscript/subscript, date & time, footnote, comment and remove link.
- **Icon size**: adjust toolbar icon size.
- **Compact mode**: reduce button size and spacing.
- **Sticky toolbar**: keep the toolbar pinned at the top while scrolling the document.
- **Follow current formatting**: synchronize button states with the cursor position.

## Development

```bash
npm install
npm run typecheck
npm run build
```

Build output goes to `dist/`:

- `main.js`
- `styles.css`
- `manifest.json`

## Privacy

DocFlow Toolbar does not collect, upload or analyze any note content. All formatting operations are performed locally.

## License

[MIT](./LICENSE)

---

## 中文说明

为 Obsidian 提供轻量、顺手的文档编辑工具栏。常用格式操作集中在固定工具栏中，选中文字后还会出现浮动工具栏，减少鼠标和键盘之间的切换。

### 功能

**基础格式**：撤销与重做；正文与 1–6 级标题；加粗、斜体、下划线、删除线；高亮与行内代码；无序列表、有序列表、待办事项与引用；链接、双链、附件与表格；代码块、提示框与分割线；上标与下标；脚注（自动编号并在文末生成对应定义）；注释（`%%...%%`，可切换显示/隐藏）；插入当前日期与时间；移除链接并保留显示文字。

**HTML 增强格式**（需在插件设置中开启）：字号（下拉样式与段落样式、字体颜色一致，随光标同步显示当前字号，选「默认」可清除）；字体颜色（内置 60 色色板与自定义颜色，顶栏与悬浮气泡的色条双向联动）；高亮与背景颜色（常用色板与自定义颜色，同样双向联动）；最近使用颜色与恢复默认颜色。使用 Obsidian 支持的 `<span style="...">` 和原生 HTML 行内标签，离开 Obsidian 后部分 Markdown 编辑器可能无法完整显示。跨行或多段选区会自动按行拆分样式，标题、引用和列表前缀不会被包进样式标签。

**格式刷**：选中带格式的文字 → 点击格式刷 → 选中目标文字 → 再次点击格式刷；按 `Esc` 取消。支持加粗、斜体、删除线、高亮、行内代码、下划线、上下标、字体颜色、字号、背景色，以及标题、列表、待办和引用等段落格式。

**选中文字浮动工具栏**：选中文字后出现在选区上方，空间不足时移到下方；支持加粗、斜体、下划线、字体颜色、高亮/背景颜色、插入链接、插入双链、格式刷和清除格式。可在设置中关闭。

**界面语言**：工具栏、菜单、提示和设置页会自动跟随 Obsidian 的界面语言：Obsidian 使用中文时显示中文，其余语言显示英文。

**外观主题**：工具栏采用紧凑的胶囊风格——圆角卡片配柔和阴影，每个图标都带独立的圆角底框与 1px 细边框，下拉为圆角灰筹码，选中态是实心强调色胶囊，清理类按钮用红色图标。所有颜色都取自 Obsidian 的主题变量（`--background-secondary`、`--background-modifier-border`、`--text-normal`、`--interactive-accent`、`--color-red`、主题阴影等），因此切换浅色 / 深色主题、修改「设置 → 外观 → 强调色」或使用第三方社区主题时，顶栏、下拉菜单、色板、「更多」菜单与浮动工具栏都会自动跟随。

### 安装

需要 Obsidian 1.8.7 或更高版本。

- 社区插件目录：在 **设置 → 第三方插件 → 浏览** 中搜索 `DocFlow Toolbar` 并安装。
- 手动安装：从最新 [Release](https://github.com/Damer666/docflow-toolbar/releases) 下载 `main.js`、`manifest.json`、`styles.css`，放入 `.obsidian/plugins/docflow-toolbar/`，重新加载 Obsidian 后在第三方插件中启用。

### 设置

HTML 增强格式、选中文字浮动工具栏、显示更多格式、图标大小、紧凑模式、工具栏吸顶、跟随当前格式更新。

### 开发

```bash
npm install
npm run typecheck
npm run build
```

构建产物输出到 `dist/`：`main.js`、`styles.css`、`manifest.json`。

### 隐私

DocFlow Toolbar 不收集、不上传、不分析任何笔记内容，所有格式操作均在本地完成。

### 许可证

[MIT](./LICENSE)
