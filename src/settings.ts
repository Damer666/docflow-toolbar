/** 插件设置模型、按钮目录与预设。toolbar / settings-ui / main 共用，避免各处硬编码按钮顺序。 */

export type ColorChannel = "text-color" | "highlighter";

export interface ButtonPrefs {
  topOrder: string[];
  topHidden: string[];
  floatOrder: string[];
  floatHidden: string[];
}

export interface DocToolbarSettings {
  iconSize: number;
  compact: boolean;
  sticky: boolean;
  showAdvanced: boolean;
  htmlEnhanced: boolean;
  /** 首次安装的欢迎弹窗是否已展示（只用于全新安装的一次性引导，不影响重置设置后的行为）。 */
  welcomeSeen: boolean;
  selectionToolbar: boolean;
  followFormatting: boolean;
  recentColors: Record<ColorChannel, string[]>;
  buttons: ButtonPrefs;
}

export type ButtonKind = "icon" | "heading" | "align" | "size" | "text-color" | "highlight-bg" | "clear-html" | "more";

export interface ButtonCatalogItem {
  id: string;
  group: number;
  zh: string;
  en: string;
  kind: ButtonKind;
  /** 预览渲染用的 Lucide 图标名（仅 icon / more 类）。 */
  icon?: string;
}

export const MAX_RECENT_COLORS = 6;

/** 顶栏按钮目录（顺序即默认顺序，group 用来在组之间生成留白）。 */
export const TOP_BUTTONS: ButtonCatalogItem[] = [
  { id: "undo", group: 0, zh: "撤销", en: "Undo", kind: "icon", icon: "undo-2" },
  { id: "redo", group: 0, zh: "重做", en: "Redo", kind: "icon", icon: "redo-2" },
  { id: "heading", group: 1, zh: "段落样式", en: "Paragraph style", kind: "heading" },
  { id: "align", group: 1, zh: "对齐（HTML）", en: "Alignment (HTML)", kind: "align" },
  { id: "size", group: 2, zh: "字号（HTML）", en: "Font size (HTML)", kind: "size" },
  { id: "text-color", group: 2, zh: "字体颜色（HTML）", en: "Text color (HTML)", kind: "text-color" },
  { id: "highlight-bg", group: 2, zh: "高亮 / 背景色（HTML）", en: "Highlight / background (HTML)", kind: "highlight-bg" },
  { id: "clear-html-style", group: 2, zh: "移除 HTML 文字样式", en: "Remove HTML styles", kind: "clear-html" },
  { id: "bold", group: 3, zh: "加粗", en: "Bold", kind: "icon", icon: "bold" },
  { id: "italic", group: 3, zh: "斜体", en: "Italic", kind: "icon", icon: "italic" },
  { id: "underline", group: 3, zh: "下划线", en: "Underline", kind: "icon", icon: "underline" },
  { id: "strike", group: 3, zh: "删除线", en: "Strikethrough", kind: "icon", icon: "strikethrough" },
  { id: "highlight", group: 3, zh: "高亮（Markdown）", en: "Highlight (Markdown)", kind: "icon", icon: "highlighter" },
  { id: "inline-code", group: 3, zh: "行内代码", en: "Inline code", kind: "icon", icon: "code" },
  { id: "bullet", group: 4, zh: "无序列表", en: "Bulleted list", kind: "icon", icon: "list" },
  { id: "numbered", group: 4, zh: "有序列表", en: "Numbered list", kind: "icon", icon: "list-ordered" },
  { id: "task", group: 4, zh: "待办列表", en: "Checklist", kind: "icon", icon: "list-checks" },
  { id: "quote", group: 4, zh: "引用", en: "Blockquote", kind: "icon", icon: "quote" },
  { id: "link", group: 5, zh: "插入链接", en: "Insert link", kind: "icon", icon: "link" },
  { id: "wikilink", group: 5, zh: "插入双链", en: "Insert wikilink", kind: "icon", icon: "file-code-2" },
  { id: "attach", group: 5, zh: "插入图片或附件", en: "Insert image or attachment", kind: "icon", icon: "image" },
  { id: "table", group: 5, zh: "插入表格", en: "Insert table", kind: "icon", icon: "table-2" },
  { id: "format-painter", group: 6, zh: "格式刷", en: "Format painter", kind: "icon", icon: "paintbrush" },
  { id: "clear", group: 6, zh: "清除格式", en: "Clear formatting", kind: "icon", icon: "eraser" },
  { id: "more", group: 7, zh: "更多格式", en: "More formatting", kind: "more", icon: "more-horizontal" },
];

/** 选中文字浮动工具栏按钮目录。 */
export const FLOAT_BUTTONS: ButtonCatalogItem[] = [
  { id: "floating-bold", group: 0, zh: "加粗", en: "Bold", kind: "icon", icon: "bold" },
  { id: "floating-italic", group: 0, zh: "斜体", en: "Italic", kind: "icon", icon: "italic" },
  { id: "floating-underline", group: 0, zh: "下划线", en: "Underline", kind: "icon", icon: "underline" },
  { id: "floating-text-color", group: 1, zh: "字体颜色（HTML）", en: "Text color (HTML)", kind: "text-color" },
  { id: "floating-highlight", group: 1, zh: "高亮（Markdown）", en: "Highlight (Markdown)", kind: "icon", icon: "highlighter" },
  { id: "floating-highlight-bg", group: 1, zh: "高亮 / 背景色（HTML）", en: "Highlight / background (HTML)", kind: "highlight-bg" },
  { id: "floating-link", group: 2, zh: "插入链接", en: "Insert link", kind: "icon", icon: "link" },
  { id: "floating-wikilink", group: 2, zh: "插入双链", en: "Insert wikilink", kind: "icon", icon: "file-code-2" },
  { id: "floating-format-painter", group: 3, zh: "格式刷", en: "Format painter", kind: "icon", icon: "paintbrush" },
  { id: "floating-clear", group: 3, zh: "清除格式", en: "Clear formatting", kind: "icon", icon: "eraser" },
];

const TOP_BY_ID = new Map(TOP_BUTTONS.map((item) => [item.id, item]));
const FLOAT_BY_ID = new Map(FLOAT_BUTTONS.map((item) => [item.id, item]));

export function catalogItem(area: "top" | "float", id: string): ButtonCatalogItem | undefined {
  return (area === "top" ? TOP_BY_ID : FLOAT_BY_ID).get(id);
}

export function catalogGroup(id: string): number {
  return TOP_BY_ID.get(id)?.group ?? FLOAT_BY_ID.get(id)?.group ?? 0;
}

export function buttonLabel(item: ButtonCatalogItem, lang: "zh" | "en"): string {
  return lang === "zh" ? item.zh : item.en;
}

/**
 * 新增按钮在老用户已保存的顺序里缺失时的落位锚点：插到锚点按钮后面，
 * 而不是一律追加到末尾（否则「对齐」会跑到「更多」旁边）。
 */
const NEW_BUTTON_ANCHOR: Record<string, string> = {
  align: "heading",
};

function mergeOrder(catalog: ButtonCatalogItem[], raw: unknown): string[] {
  const known = catalog.map((item) => item.id);
  const out: string[] = [];
  if (Array.isArray(raw)) {
    for (const value of raw) {
      if (typeof value === "string" && known.includes(value) && !out.includes(value)) out.push(value);
    }
  }
  for (const id of known) {
    if (out.includes(id)) continue;
    const anchor = NEW_BUTTON_ANCHOR[id];
    const anchorIndex = anchor ? out.indexOf(anchor) : -1;
    if (anchorIndex >= 0) out.splice(anchorIndex + 1, 0, id);
    else out.push(id);
  }
  return out;
}

function mergeHidden(catalog: ButtonCatalogItem[], raw: unknown): string[] {
  const known = new Set(catalog.map((item) => item.id));
  const out: string[] = [];
  if (Array.isArray(raw)) {
    for (const value of raw) {
      if (typeof value === "string" && known.has(value) && !out.includes(value)) out.push(value);
    }
  }
  return out;
}

export function normalizeButtonPrefs(raw: unknown): ButtonPrefs {
  const source = raw && typeof raw === "object" ? (raw as Partial<Record<keyof ButtonPrefs, unknown>>) : {};
  return {
    topOrder: mergeOrder(TOP_BUTTONS, source.topOrder),
    topHidden: mergeHidden(TOP_BUTTONS, source.topHidden),
    floatOrder: mergeOrder(FLOAT_BUTTONS, source.floatOrder),
    floatHidden: mergeHidden(FLOAT_BUTTONS, source.floatHidden),
  };
}

export function defaultButtonPrefs(): ButtonPrefs {
  return normalizeButtonPrefs(null);
}

export type ButtonPreset = "minimal" | "standard" | "full";

const MINIMAL_TOP_HIDDEN = [
  "align",
  "size",
  "clear-html-style",
  "inline-code",
  "task",
  "quote",
  "wikilink",
  "attach",
  "table",
  "clear",
];
const MINIMAL_FLOAT_HIDDEN = ["floating-wikilink", "floating-format-painter"];

export function presetButtonPrefs(preset: ButtonPreset): ButtonPrefs {
  const base = defaultButtonPrefs();
  if (preset === "minimal") {
    return {
      ...base,
      topHidden: [...MINIMAL_TOP_HIDDEN],
      floatHidden: [...MINIMAL_FLOAT_HIDDEN],
    };
  }
  return base;
}

export function normalizeRecentColors(raw: unknown): Record<ColorChannel, string[]> {
  const source = raw && typeof raw === "object" ? (raw as Partial<Record<ColorChannel, unknown>>) : {};
  const clean = (value: unknown): string[] => {
    if (!Array.isArray(value)) return [];
    const out: string[] = [];
    for (const item of value) {
      if (typeof item !== "string" || !/^#[0-9a-f]{6}$/i.test(item)) continue;
      const normalized = item.toLowerCase();
      if (!out.includes(normalized)) out.push(normalized);
    }
    return out.slice(0, MAX_RECENT_COLORS);
  };
  return { "text-color": clean(source["text-color"]), highlighter: clean(source.highlighter) };
}

export function makeDefaultSettings(): DocToolbarSettings {
  return {
    iconSize: 15,
    compact: false,
    sticky: true,
    showAdvanced: true,
    htmlEnhanced: false,
    welcomeSeen: false,
    selectionToolbar: true,
    followFormatting: true,
    recentColors: { "text-color": [], highlighter: [] },
    buttons: defaultButtonPrefs(),
  };
}

/** 没有任何已保存数据（全新安装）才弹首次欢迎；老用户升级不打扰。 */
export function isFreshInstall(raw: unknown): boolean {
  return raw === null || raw === undefined;
}

export function normalizeSettings(raw: unknown): DocToolbarSettings {
  const loaded = raw && typeof raw === "object" ? (raw as Partial<DocToolbarSettings>) : {};
  const defaults = makeDefaultSettings();
  const iconSize = typeof loaded.iconSize === "number" && Number.isFinite(loaded.iconSize)
    ? Math.min(24, Math.max(14, Math.round(loaded.iconSize)))
    : defaults.iconSize;
  return {
    iconSize,
    compact: loaded.compact ?? defaults.compact,
    sticky: loaded.sticky ?? defaults.sticky,
    showAdvanced: loaded.showAdvanced ?? defaults.showAdvanced,
    htmlEnhanced: loaded.htmlEnhanced ?? defaults.htmlEnhanced,
    welcomeSeen: loaded.welcomeSeen ?? defaults.welcomeSeen,
    selectionToolbar: loaded.selectionToolbar ?? defaults.selectionToolbar,
    followFormatting: loaded.followFormatting ?? defaults.followFormatting,
    recentColors: normalizeRecentColors(loaded.recentColors),
    buttons: normalizeButtonPrefs(loaded.buttons),
  };
}

/** 模式相关可用性：HTML 增强 / Markdown 原生高亮 / 更多菜单随对应开关显隐。 */
export function itemAvailable(id: string, settings: DocToolbarSettings): boolean {
  if (
    id === "align" ||
    id === "size" ||
    id === "text-color" ||
    id === "highlight-bg" ||
    id === "clear-html-style" ||
    id === "floating-text-color" ||
    id === "floating-highlight-bg"
  ) {
    return settings.htmlEnhanced;
  }
  if (id === "highlight" || id === "floating-highlight") return !settings.htmlEnhanced;
  if (id === "more") return settings.showAdvanced;
  return true;
}

export function orderFor(area: "top" | "float", settings: DocToolbarSettings): string[] {
  const prefs = settings.buttons;
  const catalog = area === "top" ? TOP_BUTTONS : FLOAT_BUTTONS;
  return mergeOrder(catalog, area === "top" ? prefs.topOrder : prefs.floatOrder);
}

export function hiddenSetFor(area: "top" | "float", settings: DocToolbarSettings): Set<string> {
  return new Set(area === "top" ? settings.buttons.topHidden : settings.buttons.floatHidden);
}

/** 当前设置下实际会显示的按钮（保持用户顺序）。 */
export function visibleButtons(area: "top" | "float", settings: DocToolbarSettings): ButtonCatalogItem[] {
  const hidden = hiddenSetFor(area, settings);
  const catalog = area === "top" ? TOP_BUTTONS : FLOAT_BUTTONS;
  const byId = new Map(catalog.map((item) => [item.id, item]));
  return orderFor(area, settings)
    .map((id) => byId.get(id))
    .filter((item): item is ButtonCatalogItem => Boolean(item && !hidden.has(item.id) && itemAvailable(item.id, settings)));
}
