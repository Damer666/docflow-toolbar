/** 首次安装欢迎弹窗与内置使用说明的中英文案（离线内置，不依赖网络）。 */
import type { UiLanguage } from "./i18n";

export interface WelcomeTip {
  icon: string;
  title: string;
  desc: string;
}

export interface GuideSection {
  icon: string;
  title: string;
  points: string[];
}

export interface OnboardingCopy {
  closeLabel: string;
  brand: string;
  welcomeTitle: string;
  welcomeLead: string;
  welcomeHtmlTitle: string;
  welcomeHtmlDesc: string;
  welcomeHtmlCaveat: string;
  welcomeTips: WelcomeTip[];
  enableHtml: string;
  openSettings: string;
  openGuide: string;
  welcomeFootHint: string;
  helpTitle: string;
  helpLead: string;
  helpSections: GuideSection[];
  helpFooter: string;
  repoLabel: string;
  version: (version: string) => string;
}

export const REPO_URL = "https://github.com/Damer666/docflow-toolbar";

const ZH: OnboardingCopy = {
  closeLabel: "关闭",
  brand: "DocFlow Toolbar",
  welcomeTitle: "欢迎使用 DocFlow Toolbar",
  welcomeLead: "一个常驻笔记顶部的格式工具栏。开始前，先了解这几件事：",
  welcomeHtmlTitle: "HTML 增强格式默认关闭",
  welcomeHtmlDesc: "开启后可多用 4 类格式：字号、字体颜色、高亮 / 背景色、段落对齐。",
  welcomeHtmlCaveat: "这些样式会以 HTML 写入笔记；在 Obsidian 里显示正常，导出或换编辑器时可能失效。",
  welcomeTips: [
    {
      icon: "layout-panel-top",
      title: "顶栏可以完全自定义",
      desc: "在插件设置里拖动排序、勾选显示或隐藏，也可以一键切换「精简 / 标准 / 完整」预设。",
    },
    {
      icon: "mouse-pointer-click",
      title: "划词弹出浮动工具栏",
      desc: "选中文字后自动出现常用格式，不需要的话可以在设置中关闭。",
    },
    {
      icon: "command",
      title: "所有功能都有命令",
      desc: "在命令面板搜索「DocFlow」，或到「快捷键」里给常用操作绑定组合键。",
    },
  ],
  enableHtml: "开启 HTML 增强格式",
  openSettings: "打开设置",
  openGuide: "查看使用说明",
  welcomeFootHint: "之后可以在工具栏「⋯ 更多」菜单或设置页顶部再次打开使用说明。",
  helpTitle: "DocFlow Toolbar 使用说明",
  helpLead: "照着下面几节，几分钟就能上手。",
  helpSections: [
    {
      icon: "layout-panel-top",
      title: "顶栏与浮动工具栏",
      points: [
        "打开任意笔记，顶栏会出现在编辑区上方；选中文字时，选区旁会弹出浮动工具栏（可在设置中关闭）。",
        "设置 → 按钮布局里可以拖动排序、勾选显示或隐藏；「精简 / 标准 / 完整」三个预设可一键切换。",
        "顶部吸顶、紧凑模式、图标大小都在设置里调整。",
      ],
    },
    {
      icon: "code",
      title: "HTML 增强格式（默认关闭）",
      points: [
        "开启位置：设置 → 功能 → HTML 增强格式；首次安装的欢迎弹窗里也能一键开启。",
        "开启后新增：字号、字体颜色（60 色 + 自定义）、高亮 / 背景色、段落对齐、移除 HTML 文字样式。",
        '这些样式通过 <span style="...">、<mark> 或 HTML 块写入笔记；离开 Obsidian 后部分编辑器可能无法显示，跨平台发布前请留意。',
      ],
    },
    {
      icon: "align-center",
      title: "段落对齐",
      points: [
        "按钮在顶栏「段落样式」右侧，提供左对齐 / 居中 / 右对齐 / 两端对齐。",
        '对齐会把整段写成 HTML 块（如 <div style="text-align: center">…</div>），标题写成 <h2 style="...">…</h2>。',
        "再次点击当前项、选「左对齐」、清除格式或移除 HTML 文字样式，都能把它还原成普通 Markdown。",
        "列表、引用、表格、代码块、公式、脚注、嵌入和含 #标签 的段落会跳过并提示。",
      ],
    },
    {
      icon: "palette",
      title: "字体颜色与高亮",
      points: [
        "点击色块直接应用，或点「＋」自定义颜色；最近使用的颜色按色板分别记住。",
        "光标停在已着色的文字里时，色条会临时显示光标处的实际颜色。",
        "顶栏和浮动工具栏的色条双向同步。",
      ],
    },
    {
      icon: "sliders-horizontal",
      title: "常用设置",
      points: [
        "显示更多格式：开启后「⋯ 更多」菜单里会有代码块、提示框、分割线、缩进、上下标、日期时间等。",
        "跟随当前格式更新：光标移动时同步段落样式、对齐、字号和按钮状态。",
        "「恢复默认按钮布局」只重置按钮顺序和显隐；「恢复默认设置」会重置全部设置。",
      ],
    },
    {
      icon: "keyboard",
      title: "命令与快捷键",
      points: [
        "命令面板搜索「DocFlow Toolbar」可以找到全部命令。",
        "在 设置 → 快捷键 里搜索 DocFlow，可为加粗、对齐、颜色等命令绑定快捷键。",
        "格式刷：单击用一次，双击锁定可连续刷多处，按 Esc 退出。",
      ],
    },
  ],
  helpFooter: "完整文档与更新记录见 GitHub 仓库",
  repoLabel: "Damer666/docflow-toolbar",
  version: (version) => `v${version}`,
};

const EN: OnboardingCopy = {
  closeLabel: "Close",
  brand: "DocFlow Toolbar",
  welcomeTitle: "Welcome to DocFlow Toolbar",
  welcomeLead: "A formatting toolbar that sits at the top of your notes. A few things worth knowing first:",
  welcomeHtmlTitle: "HTML enhanced formatting is off by default",
  welcomeHtmlDesc: "Turn it on to unlock four more groups of controls: font size, text color, highlight / background color, and paragraph alignment.",
  welcomeHtmlCaveat: "These styles are saved as HTML in your notes. They render in Obsidian, but may not survive export or other editors.",
  welcomeTips: [
    {
      icon: "layout-panel-top",
      title: "Fully customizable toolbar",
      desc: "Drag to reorder, tick to show or hide, or switch between Minimal / Standard / Full presets in plugin settings.",
    },
    {
      icon: "mouse-pointer-click",
      title: "Floating selection toolbar",
      desc: "Select text to bring up common formats next to the selection. Can be turned off in settings.",
    },
    {
      icon: "command",
      title: "Every action is a command",
      desc: "Search “DocFlow” in the command palette, or bind hotkeys under Settings → Hotkeys.",
    },
  ],
  enableHtml: "Enable HTML enhanced formatting",
  openSettings: "Open settings",
  openGuide: "View usage guide",
  welcomeFootHint: "You can reopen the guide later from the “More” (⋯) menu or the top of the plugin settings.",
  helpTitle: "DocFlow Toolbar guide",
  helpLead: "A few short sections to get you up and running in minutes.",
  helpSections: [
    {
      icon: "layout-panel-top",
      title: "Top toolbar and floating toolbar",
      points: [
        "Open any note and the toolbar appears above the editor. Selecting text brings up the floating toolbar next to the selection (can be turned off in settings).",
        "Under Settings → Button layout you can drag to reorder and tick to show or hide; the Minimal / Standard / Full presets switch the whole layout in one click.",
        "Sticky mode, compact mode, and icon size are all adjusted in settings.",
      ],
    },
    {
      icon: "code",
      title: "HTML enhanced formatting (off by default)",
      points: [
        "Turn it on under Settings → Features → HTML enhanced formatting, or with one click in the welcome dialog shown on first install.",
        "What it adds: font size, text color (60 swatches + custom), highlight / background color, paragraph alignment, and Remove HTML text styles.",
        'These styles are written to notes as <span style="...">, <mark>, or HTML blocks. Other editors may not display them outside Obsidian, so check before cross-posting.',
      ],
    },
    {
      icon: "align-center",
      title: "Paragraph alignment",
      points: [
        "The button sits to the right of Paragraph style and offers Align left / Center / Align right / Justify.",
        'Alignment stores the whole paragraph as an HTML block (e.g. <div style="text-align: center">…</div>); headings become <h2 style="...">…</h2>.',
        "Click the active option again, choose Align left, or use Clear formatting / Remove HTML text styles to convert it back to plain Markdown.",
        "Lists, blockquotes, tables, code blocks, math, footnotes, embeds, and paragraphs containing #tags are skipped with a notice.",
      ],
    },
    {
      icon: "palette",
      title: "Text color and highlight",
      points: [
        "Click a swatch to apply it, or use ＋ for a custom color; recently used colors are remembered per palette.",
        "When the cursor sits inside colored text, the color bar temporarily shows the actual color at the cursor.",
        "The color bars in the top toolbar and floating toolbar stay in sync both ways.",
      ],
    },
    {
      icon: "sliders-horizontal",
      title: "Useful settings",
      points: [
        "Show more formatting: adds code blocks, callouts, dividers, indentation, superscript/subscript, and date/time to the More (⋯) menu.",
        "Follow current formatting: syncs paragraph style, alignment, font size, and button states as the cursor moves.",
        "Reset button layout only restores button order and visibility; Reset to defaults restores every setting.",
      ],
    },
    {
      icon: "keyboard",
      title: "Commands and hotkeys",
      points: [
        "Search “DocFlow Toolbar” in the command palette to find every command.",
        "Under Settings → Hotkeys, search for DocFlow to bind shortcuts for bold, alignment, colors, and more.",
        "Format painter: click once to apply once, double-click to lock it for multiple spots, press Esc to exit.",
      ],
    },
  ],
  helpFooter: "Full documentation and release notes live in the GitHub repository",
  repoLabel: "Damer666/docflow-toolbar",
  version: (version) => `v${version}`,
};

export function getOnboardingCopy(lang: UiLanguage): OnboardingCopy {
  return lang === "zh" ? ZH : EN;
}
