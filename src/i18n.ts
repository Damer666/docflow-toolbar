import { getLanguage } from "obsidian";
import type { AlignmentOutcome, AlignmentSkipReason } from "./formatting";

export type UiLanguage = "zh" | "en";

export interface UiStrings {
  lang: UiLanguage;
  toolbarAria: string;
  floatingAria: string;
  undo: string;
  redo: string;
  paragraphStyle: string;
  alignment: string;
  alignLeft: string;
  alignCenter: string;
  alignRight: string;
  alignJustify: string;
  alignLabel: (label: string, derived: boolean) => string;
  alignUnsupported: (what: string) => string;
  alignReason: (reason: AlignmentSkipReason) => string;
  headingName: (level: number) => string;
  fontSize: string;
  defaultSize: string;
  referenceSizeTitle: (level: number, value: string) => string;
  explicitSizeTitle: (value: string) => string;
  textColor: string;
  highlightBg: string;
  bold: string;
  italic: string;
  underline: string;
  strikethrough: string;
  highlight: string;
  inlineCode: string;
  bulletedList: string;
  numberedList: string;
  checklist: string;
  blockquote: string;
  insertLink: string;
  insertWikilink: string;
  insertImage: string;
  insertTable: string;
  formatPainter: string;
  clearFormatting: string;
  moreFormatting: string;
  codeBlock: string;
  callout: string;
  divider: string;
  increaseIndent: string;
  decreaseIndent: string;
  superscript: string;
  subscript: string;
  insertDate: string;
  insertTime: string;
  insertFootnote: string;
  toggleComment: string;
  removeLink: string;
  htmlEnhancedGroup: string;
  removeHtmlStyles: string;
  applyCurrentColor: (label: string) => string;
  expandColorPalette: (label: string) => string;
  swatchAria: (label: string, name: string) => string;
  customColorAria: (label: string) => string;
  resetColorAria: (label: string) => string;
  recentlyUsed: string;
  customColor: string;
  resetDefault: string;
  noticeSelectTextForFormat: string;
  noticeFormatApplied: string;
  noticeSelectFormattedText: string;
  noticeFormatCopied: string;
  noticeFormatCancelled: string;
  placeholderBold: string;
  placeholderItalic: string;
  placeholderUnderline: string;
  placeholderStrikethrough: string;
  placeholderHighlight: string;
  placeholderCode: string;
  placeholderText: string;
  placeholderSuperscript: string;
  placeholderSubscript: string;
  placeholderCallout: string;
  calloutTitle: string;
  placeholderFootnote: string;
  placeholderComment: string;
  settingsHeading: string;
  settingsNote: string;
  iconSizeName: string;
  iconSizeDesc: string;
  compactName: string;
  compactDesc: string;
  stickyName: string;
  stickyDesc: string;
  htmlEnhancedName: string;
  htmlEnhancedDesc: string;
  selectionToolbarName: string;
  selectionToolbarDesc: string;
  showMoreName: string;
  showMoreDesc: string;
  remountName: string;
  remountDesc: string;
  remountButton: string;
  followFormattingName: string;
  followFormattingDesc: string;
  derivedColorTitle: (label: string, color: string) => string;
  noticeFormatLocked: string;
  settingsPreviewHeading: string;
  settingsAppearanceHeading: string;
  settingsFeaturesHeading: string;
  settingsButtonsHeading: string;
  settingsOtherHeading: string;
  previewName: string;
  previewDesc: string;
  presetsName: string;
  presetsDesc: string;
  presetMinimal: string;
  presetStandard: string;
  presetFull: string;
  buttonsTopName: string;
  buttonsTopDesc: string;
  buttonsFloatName: string;
  buttonsFloatDesc: string;
  moveUp: string;
  moveDown: string;
  toggleButtonAria: (label: string) => string;
  resetButtonsName: string;
  resetButtonsDesc: string;
  resetButtonsButton: string;
  resetSettingsName: string;
  resetSettingsDesc: string;
  resetSettingsButton: string;
  commandSetHeading: (level: number) => string;
  commandApplyTextColor: string;
  commandApplyHighlightColor: string;
  commandToggleCompact: string;
  commandToggleFloating: string;
  helpMenuLabel: string;
  helpEntryName: string;
  helpEntryDesc: string;
  helpEntryButton: string;
  helpCommandName: string;
  noticeHtmlEnabled: string;
}

const ALIGN_REASON_ZH: Record<AlignmentSkipReason, string> = {
  frontmatter: "属性区",
  code: "代码块",
  math: "公式",
  list: "列表",
  quote: "引用",
  table: "表格",
  divider: "分割线",
  footnote: "脚注",
  html: "HTML 块",
  tag: "含标签的段落",
  embed: "嵌入内容",
  comment: "注释",
};

const ALIGN_REASON_EN: Record<AlignmentSkipReason, string> = {
  frontmatter: "frontmatter",
  code: "code blocks",
  math: "math",
  list: "lists",
  quote: "blockquotes",
  table: "tables",
  divider: "dividers",
  footnote: "footnotes",
  html: "HTML blocks",
  tag: "paragraphs with tags",
  embed: "embedded content",
  comment: "comments",
};

const ZH: UiStrings = {
  lang: "zh",
  toolbarAria: "DocFlow 文档编辑工具栏",
  floatingAria: "选中文字格式",
  undo: "撤销",
  redo: "重做",
  paragraphStyle: "段落样式",
  alignment: "对齐",
  alignLeft: "左对齐",
  alignCenter: "居中",
  alignRight: "右对齐",
  alignJustify: "两端对齐",
  alignLabel: (label, derived) => `对齐：${label}${derived ? "（默认）" : ""}`,
  alignUnsupported: (what) => `以下内容暂不支持对齐，未修改：${what}`,
  alignReason: (reason) => ALIGN_REASON_ZH[reason],
  headingName: (level) => (level > 0 ? `标题 ${level}` : "正文"),
  fontSize: "字号",
  defaultSize: "默认",
  referenceSizeTitle: (level, value) => `${level > 0 ? `标题 ${level}` : "正文"}参考字号 ${value}`,
  explicitSizeTitle: (value) => `字号 ${value}`,
  textColor: "字体颜色",
  highlightBg: "高亮 / 背景颜色",
  bold: "加粗",
  italic: "斜体",
  underline: "下划线",
  strikethrough: "删除线",
  highlight: "高亮",
  inlineCode: "行内代码",
  bulletedList: "无序列表",
  numberedList: "有序列表",
  checklist: "待办列表",
  blockquote: "引用",
  insertLink: "插入链接",
  insertWikilink: "插入双链",
  insertImage: "插入图片或附件",
  insertTable: "插入表格",
  formatPainter: "格式刷",
  clearFormatting: "清除格式",
  moreFormatting: "更多格式",
  codeBlock: "代码块",
  callout: "提示框",
  divider: "分割线",
  increaseIndent: "增加列表缩进",
  decreaseIndent: "减少列表缩进",
  superscript: "上标",
  subscript: "下标",
  insertDate: "插入日期",
  insertTime: "插入时间",
  insertFootnote: "插入脚注",
  toggleComment: "切换注释",
  removeLink: "移除链接",
  htmlEnhancedGroup: "HTML 增强格式",
  removeHtmlStyles: "移除 HTML 文字样式",
  applyCurrentColor: (label) => `${label}：应用当前颜色`,
  expandColorPalette: (label) => `展开${label}`,
  swatchAria: (label, name) => `${label}：${name}`,
  customColorAria: (label) => `${label}：自定义颜色`,
  resetColorAria: (label) => `${label}：恢复默认`,
  recentlyUsed: "最近使用",
  customColor: "自定义",
  resetDefault: "恢复默认",
  noticeSelectTextForFormat: "请先选中要应用格式的文字",
  noticeFormatApplied: "格式已应用",
  noticeSelectFormattedText: "请先选中带有格式的文字，再点击格式刷",
  noticeFormatCopied: "格式已复制，请选中目标文字后再次点击格式刷",
  noticeFormatCancelled: "已取消格式刷",
  placeholderBold: "加粗文本",
  placeholderItalic: "斜体文本",
  placeholderUnderline: "下划线文本",
  placeholderStrikethrough: "删除线文本",
  placeholderHighlight: "高亮文本",
  placeholderCode: "代码",
  placeholderText: "文本",
  placeholderSuperscript: "上标",
  placeholderSubscript: "下标",
  placeholderCallout: "在这里输入内容",
  calloutTitle: "提示",
  placeholderFootnote: "脚注说明",
  placeholderComment: "注释",
  settingsHeading: "基础设置",
  settingsNote:
    '参考腾讯文档的紧凑编辑体验。默认使用 Obsidian 原生 Markdown；开启 HTML 增强格式后，可使用字号、字体颜色、合并的高亮/背景色及段落对齐，内容会写入 <span style="...">、<mark> 或对齐用的 HTML 块。这类样式离开 Obsidian 后可能无法显示。',
  iconSizeName: "图标大小",
  iconSizeDesc: "调整工具栏按钮图标的尺寸。",
  compactName: "紧凑模式",
  compactDesc: "缩小按钮尺寸与间距，让更多按钮在一行内显示。",
  stickyName: "顶部吸顶",
  stickyDesc: "滚动笔记时让工具栏停留在编辑区顶部。",
  htmlEnhancedName: "HTML 增强格式",
  htmlEnhancedDesc:
    "显示字号、60 色字体色板、合并的高亮/背景色、段落对齐和移除 HTML 样式按钮；均支持自定义颜色。默认关闭；开启后部分内容写入 HTML（段落对齐会把整段写成 HTML 块），离开 Obsidian 可能失效。",
  selectionToolbarName: "选中文字浮动工具栏",
  selectionToolbarDesc:
    "选中文字后，在选区附近显示加粗、斜体、下划线、删除线、高亮、行内代码、字体颜色和链接。",
  showMoreName: "显示更多格式",
  showMoreDesc: "显示代码块、提示框、分割线、列表缩进、上标/下标、日期时间和移除链接入口。",
  remountName: "重新挂载工具栏",
  remountDesc: "如果切换视图后工具栏没有出现，可点击这里重新挂载。",
  remountButton: "重新挂载",
  followFormattingName: "跟随当前格式更新",
  followFormattingDesc:
    "光标移动时同步段落样式、字号、按钮激活状态和文字颜色；关闭后只在点击按钮时更新工具栏状态。",
  derivedColorTitle: (label, color) => `${label}：光标处 ${color}`,
  noticeFormatLocked: "格式刷已锁定：可连续刷多处，再次双击或按 Esc 退出",
  settingsPreviewHeading: "预览与预设",
  settingsAppearanceHeading: "外观",
  settingsFeaturesHeading: "功能",
  settingsButtonsHeading: "按钮布局",
  settingsOtherHeading: "其他",
  previewName: "工具栏预览",
  previewDesc: "按当前设置实时生成，仅作预览、不可点击。",
  presetsName: "按钮预设",
  presetsDesc: "精简会隐藏使用频率较低的按钮；完整会显示全部按钮并打开「显示更多格式」。",
  presetMinimal: "精简",
  presetStandard: "标准",
  presetFull: "完整",
  buttonsTopName: "顶栏按钮",
  buttonsTopDesc: "勾选控制显隐，拖动或使用箭头调整顺序；标注 HTML 的按钮只在开启 HTML 增强格式后出现。",
  buttonsFloatName: "选中文字浮动栏按钮",
  buttonsFloatDesc: "勾选控制显隐并调整顺序；需开启「选中文字浮动工具栏」才会显示。",
  moveUp: "上移",
  moveDown: "下移",
  toggleButtonAria: (label) => `显示${label}`,
  resetButtonsName: "恢复默认按钮布局",
  resetButtonsDesc: "只把顶栏和浮动栏的按钮显隐与顺序恢复为默认，不影响其他设置和颜色。",
  resetButtonsButton: "恢复默认按钮布局",
  resetSettingsName: "恢复默认设置",
  resetSettingsDesc: "把全部设置、按钮布局和最近使用颜色恢复为默认值。",
  resetSettingsButton: "恢复默认设置",
  commandSetHeading: (level) => `设为${level > 0 ? `标题 ${level}` : "正文"}`,
  commandApplyTextColor: "应用当前字体颜色",
  commandApplyHighlightColor: "应用当前高亮颜色",
  commandToggleCompact: "切换紧凑模式",
  commandToggleFloating: "切换选中文字浮动工具栏",
  helpMenuLabel: "使用帮助",
  helpEntryName: "第一次用？",
  helpEntryDesc: "一页了解顶栏、HTML 增强格式和常用技巧，随时可以再次打开。",
  helpEntryButton: "打开使用说明",
  helpCommandName: "打开使用说明",
  noticeHtmlEnabled: "已开启 HTML 增强格式：字号、字体颜色、高亮 / 背景色和段落对齐现在出现在顶栏。",
};

const EN: UiStrings = {
  lang: "en",
  toolbarAria: "DocFlow editing toolbar",
  floatingAria: "Selection formatting",
  undo: "Undo",
  redo: "Redo",
  paragraphStyle: "Paragraph style",
  alignment: "Alignment",
  alignLeft: "Align left",
  alignCenter: "Center",
  alignRight: "Align right",
  alignJustify: "Justify",
  alignLabel: (label, derived) => `Alignment: ${label}${derived ? " (default)" : ""}`,
  alignUnsupported: (what) => `Alignment is not supported and was left unchanged: ${what}`,
  alignReason: (reason) => ALIGN_REASON_EN[reason],
  headingName: (level) => (level > 0 ? `Heading ${level}` : "Body"),
  fontSize: "Font size",
  defaultSize: "Default",
  referenceSizeTitle: (level, value) =>
    `${level > 0 ? `Heading ${level}` : "Body"} reference size ${value}`,
  explicitSizeTitle: (value) => `Font size ${value}`,
  textColor: "Text color",
  highlightBg: "Highlight / background",
  bold: "Bold",
  italic: "Italic",
  underline: "Underline",
  strikethrough: "Strikethrough",
  highlight: "Highlight",
  inlineCode: "Inline code",
  bulletedList: "Bulleted list",
  numberedList: "Numbered list",
  checklist: "Checklist",
  blockquote: "Blockquote",
  insertLink: "Insert link",
  insertWikilink: "Insert wikilink",
  insertImage: "Insert image or attachment",
  insertTable: "Insert table",
  formatPainter: "Format painter",
  clearFormatting: "Clear formatting",
  moreFormatting: "More formatting",
  codeBlock: "Code block",
  callout: "Callout",
  divider: "Divider",
  increaseIndent: "Increase list indent",
  decreaseIndent: "Decrease list indent",
  superscript: "Superscript",
  subscript: "Subscript",
  insertDate: "Insert date",
  insertTime: "Insert time",
  insertFootnote: "Insert footnote",
  toggleComment: "Toggle comment",
  removeLink: "Remove link",
  htmlEnhancedGroup: "HTML enhanced formatting",
  removeHtmlStyles: "Remove HTML text styles",
  applyCurrentColor: (label) => `${label}: apply current color`,
  expandColorPalette: (label) => `Show ${label.toLowerCase()} palette`,
  swatchAria: (label, name) => `${label}: ${name}`,
  customColorAria: (label) => `${label}: custom color`,
  resetColorAria: (label) => `${label}: reset to default`,
  recentlyUsed: "Recently used",
  customColor: "Custom",
  resetDefault: "Reset to default",
  noticeSelectTextForFormat: "Select the text you want to apply the format to first",
  noticeFormatApplied: "Format applied",
  noticeSelectFormattedText: "Select some formatted text before using the format painter",
  noticeFormatCopied: "Format copied. Select the target text and click Format painter again",
  noticeFormatCancelled: "Format painter cancelled",
  placeholderBold: "bold text",
  placeholderItalic: "italic text",
  placeholderUnderline: "underlined text",
  placeholderStrikethrough: "strikethrough text",
  placeholderHighlight: "highlighted text",
  placeholderCode: "code",
  placeholderText: "text",
  placeholderSuperscript: "superscript",
  placeholderSubscript: "subscript",
  placeholderCallout: "Type here",
  calloutTitle: "Note",
  placeholderFootnote: "Footnote description",
  placeholderComment: "Comment",
  settingsHeading: "General",
  settingsNote:
    'Inspired by Tencent Docs\' compact editing experience. Obsidian Markdown is used by default; with HTML enhanced formatting enabled you can use font size, text color, combined highlight/background colors, and paragraph alignment, written as <span style="...">, <mark>, or an HTML block for alignment. These styles may not display outside Obsidian.',
  iconSizeName: "Icon size",
  iconSizeDesc: "Adjust the size of toolbar button icons.",
  compactName: "Compact mode",
  compactDesc: "Shrink buttons and spacing so more fit on one row.",
  stickyName: "Sticky toolbar",
  stickyDesc: "Keep the toolbar at the top of the editor while scrolling.",
  htmlEnhancedName: "HTML enhanced formatting",
  htmlEnhancedDesc:
    "Show font size, a 60-color text palette, combined highlight/background colors, paragraph alignment, and a button to remove HTML styles. Custom colors are supported. Off by default; when enabled, some content is written as HTML (alignment turns a whole paragraph into an HTML block) and may not display outside Obsidian.",
  selectionToolbarName: "Selection floating toolbar",
  selectionToolbarDesc:
    "Show bold, italic, underline, strikethrough, highlight, inline code, text color, and link controls near selected text.",
  showMoreName: "Show more formatting",
  showMoreDesc:
    "Show code block, callout, divider, list indent, superscript/subscript, date/time, and remove link entries.",
  remountName: "Remount toolbar",
  remountDesc: "If the toolbar does not appear after switching views, click here to remount it.",
  remountButton: "Remount",
  followFormattingName: "Follow current formatting",
  followFormattingDesc:
    "Sync paragraph style, font size, active button states, and cursor text colors as the cursor moves. When off, the toolbar state updates only after you click a button.",
  derivedColorTitle: (label, color) => `${label}: cursor ${color}`,
  noticeFormatLocked: "Format painter locked: apply to as many places as you like. Double-click again or press Esc to exit",
  settingsPreviewHeading: "Preview & presets",
  settingsAppearanceHeading: "Appearance",
  settingsFeaturesHeading: "Features",
  settingsButtonsHeading: "Button layout",
  settingsOtherHeading: "Other",
  previewName: "Toolbar preview",
  previewDesc: "Live preview generated from the current settings. Not clickable.",
  presetsName: "Button presets",
  presetsDesc: "Minimal hides lower-frequency buttons; Full shows every button and turns on more formatting.",
  presetMinimal: "Minimal",
  presetStandard: "Standard",
  presetFull: "Full",
  buttonsTopName: "Top toolbar buttons",
  buttonsTopDesc: "Tick to show, drag or use the arrows to reorder. Items marked HTML appear when HTML enhanced formatting is on.",
  buttonsFloatName: "Selection floating toolbar buttons",
  buttonsFloatDesc: "Tick to show and reorder. Visible only when the selection floating toolbar is enabled.",
  moveUp: "Move up",
  moveDown: "Move down",
  toggleButtonAria: (label) => `Show ${label}`,
  resetButtonsName: "Reset button layout",
  resetButtonsDesc: "Restore default visibility and order for the top and floating toolbars only. Other settings and colors are kept.",
  resetButtonsButton: "Reset button layout",
  resetSettingsName: "Reset to defaults",
  resetSettingsDesc: "Restore all settings, button layout, and recently used colors to their defaults.",
  resetSettingsButton: "Reset to defaults",
  commandSetHeading: (level) => `Set to ${level > 0 ? `Heading ${level}` : "Body"}`,
  commandApplyTextColor: "Apply current text color",
  commandApplyHighlightColor: "Apply current highlight color",
  commandToggleCompact: "Toggle compact mode",
  commandToggleFloating: "Toggle selection floating toolbar",
  helpMenuLabel: "Usage help",
  helpEntryName: "New here?",
  helpEntryDesc: "A one-page tour of the toolbar, HTML enhanced formatting, and handy tips. Reopen it anytime.",
  helpEntryButton: "Open usage guide",
  helpCommandName: "Open usage guide",
  noticeHtmlEnabled: "HTML enhanced formatting enabled: font size, text color, highlight / background, and paragraph alignment are now in the toolbar.",
};

/** Obsidian 应用语言（getLanguage 自 1.8.7 起提供，manifest 的 minAppVersion 已同步为 1.8.7）。 */
export function resolveLanguage(): UiLanguage {
  const code = getLanguage() || "en";
  return code.toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function getStrings(): UiStrings {
  return resolveLanguage() === "zh" ? ZH : EN;
}

/** 对齐操作被跳过时的提示文案；没有跳过返回 null（成功不弹提示）。 */
export function alignmentNotice(t: UiStrings, outcome: AlignmentOutcome): string | null {
  if (!outcome.skipped.length) return null;
  const labels = Array.from(new Set(outcome.skipped)).map((reason) => t.alignReason(reason));
  return t.alignUnsupported(labels.join(t.lang === "zh" ? "、" : ", "));
}
