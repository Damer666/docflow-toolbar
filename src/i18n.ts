import { getLanguage } from "obsidian";

export type UiLanguage = "zh" | "en";

export interface UiStrings {
  lang: UiLanguage;
  toolbarAria: string;
  floatingAria: string;
  undo: string;
  redo: string;
  paragraphStyle: string;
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
}

const ZH: UiStrings = {
  lang: "zh",
  toolbarAria: "DocFlow 文档编辑工具栏",
  floatingAria: "选中文字格式",
  undo: "撤销",
  redo: "重做",
  paragraphStyle: "段落样式",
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
    '参考腾讯文档的紧凑编辑体验。默认使用 Obsidian 原生 Markdown；开启 HTML 增强格式后，可使用字号、字体颜色及合并的高亮/背景色，内容会写入 <span style="..."> 或 <mark>。这类样式离开 Obsidian 后可能无法显示。',
  iconSizeName: "图标大小",
  iconSizeDesc: "调整工具栏按钮图标的尺寸。",
  compactName: "紧凑模式",
  compactDesc: "缩小按钮间距，让更多按钮在一行内显示。",
  stickyName: "顶部吸顶",
  stickyDesc: "滚动笔记时让工具栏停留在编辑区顶部。",
  htmlEnhancedName: "HTML 增强格式",
  htmlEnhancedDesc:
    "显示字号、60 色字体色板、合并的高亮/背景色和移除 HTML 样式按钮；均支持自定义颜色。默认关闭；开启后部分内容写入 HTML，离开 Obsidian 可能失效。",
  selectionToolbarName: "选中文字浮动工具栏",
  selectionToolbarDesc:
    "选中文字后，在选区附近显示加粗、斜体、下划线、删除线、高亮、行内代码、字体颜色和链接。",
  showMoreName: "显示更多格式",
  showMoreDesc: "显示代码块、提示框、分割线、列表缩进、上标/下标、日期时间和移除链接入口。",
  remountName: "重新挂载工具栏",
  remountDesc: "如果切换视图后工具栏没有出现，可点击这里重新挂载。",
  remountButton: "重新挂载",
};

const EN: UiStrings = {
  lang: "en",
  toolbarAria: "DocFlow editing toolbar",
  floatingAria: "Selection formatting",
  undo: "Undo",
  redo: "Redo",
  paragraphStyle: "Paragraph style",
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
    'Inspired by Tencent Docs\' compact editing experience. Obsidian Markdown is used by default; with HTML enhanced formatting enabled you can use font size, text color, and combined highlight/background colors, written as <span style="..."> or <mark>. These styles may not display outside Obsidian.',
  iconSizeName: "Icon size",
  iconSizeDesc: "Adjust the size of toolbar button icons.",
  compactName: "Compact mode",
  compactDesc: "Reduce button spacing so more buttons fit on one row.",
  stickyName: "Sticky toolbar",
  stickyDesc: "Keep the toolbar at the top of the editor while scrolling.",
  htmlEnhancedName: "HTML enhanced formatting",
  htmlEnhancedDesc:
    "Show font size, a 60-color text palette, combined highlight/background colors, and a button to remove HTML styles. Custom colors are supported. Off by default; when enabled, some content is written as HTML and may not display outside Obsidian.",
  selectionToolbarName: "Selection floating toolbar",
  selectionToolbarDesc:
    "Show bold, italic, underline, strikethrough, highlight, inline code, text color, and link controls near selected text.",
  showMoreName: "Show more formatting",
  showMoreDesc:
    "Show code block, callout, divider, list indent, superscript/subscript, date/time, and remove link entries.",
  remountName: "Remount toolbar",
  remountDesc: "If the toolbar does not appear after switching views, click here to remount it.",
  remountButton: "Remount",
};

/** Obsidian 应用语言（getLanguage 自 1.8.7 起提供，manifest 的 minAppVersion 已同步为 1.8.7）。 */
export function resolveLanguage(): UiLanguage {
  const code = getLanguage() || "en";
  return code.toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function getStrings(): UiStrings {
  return resolveLanguage() === "zh" ? ZH : EN;
}
