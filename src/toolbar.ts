import type { App, Editor, Hotkey, MarkdownView } from "obsidian";
import { Notice, Platform, setIcon } from "obsidian";
import { alignmentNotice, getStrings, type UiStrings } from "./i18n";
import {
  ALIGNMENT_ICONS,
  PREFIX_RULES,
  applyAlignment,
  applyHtmlTextStyle,
  applyTextFormat,
  captureTextFormat,
  clearFormatting,
  clearHighlightFormatting,
  clearHtmlTextStyle,
  clearHtmlTextStyleProperty,
  getAlignmentState,
  getHeadingLevel,
  getHistoryAvailability,
  getHtmlColorAtCursor,
  getHtmlFontSize,
  isAlignmentAppliedToSelection,
  type CopiedTextFormat,
  type TextAlignment,
  indentListLines,
  insertCallout,
  insertDateTime,
  insertDivider,
  insertFootnote,
  outdentListLines,
  removeLink,
  isInlineFormatActive,
  isLinePrefixActive,
  normalizeHexColor,
  setHeading,
  toggleComment,
  toggleBold,
  toggleCodeBlock,
  toggleHtmlTag,
  toggleInlineFormat,
  toggleLinePrefix,
} from "./formatting";
import {
  MAX_RECENT_COLORS,
  catalogItem,
  hiddenSetFor,
  itemAvailable,
  orderFor,
  type ButtonCatalogItem,
  type ColorChannel,
  type DocToolbarSettings,
} from "./settings";

interface ButtonSpec {
  id: string;
  icon: string;
  label: string;
  action: (event?: MouseEvent) => void;
  isActive?: () => boolean;
}

type ColorPreset = [color: string, zh: string, en: string];

const TEXT_COLOR_PRESETS: ColorPreset[] = [
  // 基础色
  ["#000000", "纯黑", "Pure black"], ["#404040", "深灰", "Dark gray"], ["#808080", "中灰", "Medium gray"], ["#bfbfbf", "浅灰", "Light gray"], ["#ffffff", "白色", "White"],
  // 红色
  ["#800000", "深红", "Dark red"], ["#c00000", "深红 2", "Dark red 2"], ["#ff0000", "红色", "Red"], ["#ff6666", "浅红", "Light red"], ["#ffc7ce", "淡红", "Pale red"],
  // 橙色
  ["#833c0c", "深棕", "Dark brown"], ["#c55a11", "棕色", "Brown"], ["#ed7d31", "橙色", "Orange"], ["#f4b183", "浅橙", "Light orange"], ["#fce4d6", "淡橙", "Pale orange"],
  // 黄色
  ["#806000", "深金", "Dark gold"], ["#bf9000", "金色", "Gold"], ["#ffc000", "金黄", "Golden yellow"], ["#ffd966", "浅黄", "Light yellow"], ["#fff2cc", "淡黄", "Pale yellow"],
  // 绿色
  ["#375623", "深绿", "Dark green"], ["#548235", "草绿", "Grass green"], ["#70ad47", "绿色", "Green"], ["#a9d18e", "浅绿", "Light green"], ["#e2f0d9", "淡绿", "Pale green"],
  // 青色
  ["#006666", "深青", "Dark teal"], ["#008080", "青色", "Teal"], ["#00b0f0", "天蓝", "Sky blue"], ["#9fe6e6", "浅青", "Light teal"], ["#ddf5f5", "淡青", "Pale teal"],
  // 蓝色
  ["#002060", "深蓝", "Dark blue"], ["#0070c0", "蓝色", "Blue"], ["#3370ff", "亮蓝", "Bright blue"], ["#9dc3e6", "浅蓝", "Light blue"], ["#ddebf7", "淡蓝", "Pale blue"],
  // 紫色
  ["#3f3151", "深紫", "Dark purple"], ["#7030a0", "紫色", "Purple"], ["#9b59b6", "紫罗兰", "Violet"], ["#c9b2e8", "浅紫", "Light purple"], ["#e9e1f5", "淡紫", "Pale purple"],
  // 粉色
  ["#7f274f", "深粉", "Dark pink"], ["#c2185b", "玫红", "Rose red"], ["#ff4fa3", "粉色", "Pink"], ["#f4a7c3", "浅粉", "Light pink"], ["#fce4ec", "淡粉", "Pale pink"],
  // 棕色
  ["#4d2600", "深棕", "Deep brown"], ["#7f6000", "咖啡", "Coffee"], ["#a67c52", "卡其", "Khaki"], ["#d6b656", "沙金", "Sand gold"], ["#f5e6ca", "米色", "Beige"],
  // 深色
  ["#1f1f1f", "炭黑", "Charcoal"], ["#333399", "藏青", "Navy"], ["#004d40", "墨绿", "Forest green"], ["#5d4037", "深褐", "Dark umber"], ["#263238", "石板灰", "Slate gray"],
  // 其他
  ["#00a86b", "翡翠绿", "Jade green"], ["#00ced1", "宝石青", "Turquoise"], ["#4169e1", "宝蓝", "Royal blue"], ["#daa520", "金菊黄", "Goldenrod"], ["#f5f5f5", "雪白", "Snow white"],
];

const HIGHLIGHT_COLOR_PRESETS: ColorPreset[] = [
  ["#ffff00", "亮黄", "Bright yellow"], ["#ffd966", "金黄", "Golden yellow"], ["#fff2cc", "淡黄", "Pale yellow"], ["#fce4d6", "浅橙", "Light orange"],
  ["#ffc7ce", "浅红", "Light red"], ["#f4a7c3", "浅粉", "Light pink"], ["#e9e1f5", "浅紫", "Light purple"], ["#ddebf7", "浅蓝", "Light blue"],
  ["#ddf5f5", "浅青", "Light teal"], ["#e2f0d9", "浅绿", "Light green"], ["#d9d9d9", "浅灰", "Light gray"], ["#1f2329", "深灰", "Dark gray"],
];

/** 字号下拉的固定档位（px）。 */
const FONT_SIZE_PRESETS: number[] = [12, 14, 16, 18, 20, 24, 28, 32, 36, 48];
/**
 * 标题级别的参考字号（px）：正文与各级标题在无显式 HTML 字号时，
 * 用这套映射让字号框随段落样式同步变化（只作显示，不写入正文）。
 */
const HEADING_REFERENCE_SIZE: Record<number, number> = {
  0: 16,
  1: 28,
  2: 24,
  3: 20,
  4: 18,
  5: 16,
  6: 14,
};

/** 颜色通道：字体颜色与高亮 / 背景色各一条，顶栏与悬浮气泡共用同一份当前色。 */
const DEFAULT_COLOR_VALUE: Record<ColorChannel, string> = {
  "text-color": "#ff0000",
  highlighter: "#ffff00",
};

/** 插件命令 id → 按钮 id 的映射：用于在按钮悬停提示里显示已绑定的快捷键。 */
const HOTKEY_COMMAND_BY_BUTTON: Record<string, string> = {
  bold: "bold",
  italic: "italic",
  underline: "underline",
  strike: "strike",
  highlight: "highlight",
  "inline-code": "inline-code",
  bullet: "bullet",
  numbered: "numbered",
  task: "task",
  quote: "quote",
  link: "link",
  wikilink: "wikilink",
  attach: "attach",
  table: "table",
  "format-painter": "format-painter",
  clear: "clear",
  "clear-html-style": "clear-html-style",
  "code-block": "code-block",
  callout: "callout",
  divider: "divider",
  indent: "indent",
  outdent: "outdent",
  superscript: "superscript",
  subscript: "subscript",
  "insert-date": "insert-date",
  "insert-time": "insert-time",
  "insert-footnote": "insert-footnote",
  "toggle-comment": "toggle-comment",
  "remove-link": "remove-link",
  "floating-bold": "bold",
  "floating-italic": "italic",
  "floating-underline": "underline",
  "floating-highlight": "highlight",
  "floating-link": "link",
  "floating-wikilink": "wikilink",
  "floating-format-painter": "format-painter",
  "floating-clear": "clear",
};

interface HotkeyManagerLike {
  getHotkeys?: (commandId: string) => Hotkey[] | undefined;
  on?: (event: string, callback: () => void) => unknown;
  offref?: (ref: unknown) => void;
}

export class EditorToolbar {
  private root: HTMLDivElement | null = null;
  private headingControl: HTMLDivElement | null = null;
  private headingTrigger: HTMLButtonElement | null = null;
  private headingCurrentLabel: HTMLSpanElement | null = null;
  private headingMenu: HTMLDivElement | null = null;
  private fontSizeControl: HTMLDivElement | null = null;
  private fontSizeTrigger: HTMLButtonElement | null = null;
  private fontSizeCurrentLabel: HTMLSpanElement | null = null;
  private fontSizeMenu: HTMLDivElement | null = null;
  /** 当前字号框显示的数值，用于「点同一档位不重复写样式」的判重。 */
  private fontSizeValue = "";
  private alignControl: HTMLDivElement | null = null;
  private alignTrigger: HTMLButtonElement | null = null;
  private alignGlyph: HTMLSpanElement | null = null;
  private alignMenu: HTMLDivElement | null = null;
  /** 对齐控件的上一次状态键，避免每次光标移动都重设图标。 */
  private alignStateKey = "";
  private advancedMenu: HTMLDetailsElement | null = null;
  private floatingRoot: HTMLDivElement | null = null;
  private floatingMore: HTMLDetailsElement | null = null;
  private floatingMoreMenu: HTMLDivElement | null = null;
  private floatingCaret: HTMLSpanElement | null = null;
  /** 顶栏 / 浮动栏可排序控件（按按钮 id 登记，DOM 顺序由设置决定）。 */
  private topItems = new Map<string, HTMLElement>();
  private floatItems = new Map<string, HTMLElement>();
  /** 每条色道的当前色：顶栏与悬浮气泡的「当前色」共用这一份，任一处选色后同步各自色条。 */
  private colorValues: Record<ColorChannel, string> = { ...DEFAULT_COLOR_VALUE };
  /** 光标所在文字的实际颜色 / 背景色（临时跟随，不改写当前色）。 */
  private cursorColors: Record<ColorChannel, string | null> = { "text-color": null, highlighter: null };
  /** 每条色道在所有控件里注册的色条元素，选色/恢复默认时统一刷新。 */
  private colorPreviews: Record<ColorChannel, Set<HTMLElement>> = {
    "text-color": new Set(),
    highlighter: new Set(),
  };
  /** 每条色道的控件根节点：用于切换「跟随光标」样式与提示。 */
  private colorControls: Record<ColorChannel, Set<HTMLElement>> = {
    "text-color": new Set(),
    highlighter: new Set(),
  };
  private buttons = new Map<string, HTMLButtonElement>();
  private buttonSpecs = new Map<string, ButtonSpec>();
  private copiedFormat: CopiedTextFormat | null = null;
  private formatPainterLocked = false;
  /** 格式刷单击的延后执行定时器（给双击留判定窗口）。 */
  private formatPainterTimer: number | null = null;
  private cleanup: Array<() => void> = [];
  private savedSelection: { from: { line: number; ch: number }; to: { line: number; ch: number } } | null = null;
  private overflowRow: HTMLDivElement | null = null;
  private overflowObserver: ResizeObserver | null = null;
  private overflowCount = 0;
  private topSignature = "";
  private floatSignature = "";
  private floatLayoutKey = "";
  private floatingLayoutRetry = 0;
  private readonly t: UiStrings = getStrings();

  /**
   * 工具栏始终跟随编辑器所在的文档与窗口（弹出窗口 / 独立设置窗场景）。
   * 不能用全局 activeDocument：设置窗获得焦点时它指向设置窗，会把浮动工具栏挂进设置窗。
   */
  private get doc(): Document {
    return this.view.contentEl.ownerDocument;
  }

  private get win(): Window {
    return this.doc.defaultView ?? window;
  }

  /** 当前文档里有弹窗打开（帮助 / 欢迎 / 命令面板 / 旧版设置弹窗等）时，浮动工具栏让位。 */
  private hasOpenModal(): boolean {
    return this.doc.querySelector(".modal-container") !== null;
  }

  constructor(
    private readonly view: MarkdownView,
    private readonly app: App,
    private settings: DocToolbarSettings,
    private readonly runCommand: (commandId: string) => void,
    private readonly persistSettings: () => void,
    private readonly openHelp: () => void = () => {},
  ) {}

  mount(): boolean {
    if (this.root || !this.view.contentEl.querySelector(".cm-editor")) return false;

    const root = createDiv();
    root.className = "docflow-toolbar";
    root.setAttribute("role", "toolbar");
    root.setAttribute("aria-label", this.t.toolbarAria);
    this.root = root;

    this.buildHistoryGroup(root);
    this.buildStyleGroup(root);
    this.buildHtmlStyleGroup(root);
    this.buildInlineGroup(root);
    this.buildBlockGroup(root);
    this.buildInsertGroup(root);
    this.buildUtilityGroup(root);
    this.buildFloatingToolbar();

    this.view.contentEl.addClass("docflow-editor");
    this.view.contentEl.prepend(root);
    this.setupOverflow(root);
    const onToolbarPointerDown = () => this.captureSelection();
    root.addEventListener("pointerdown", onToolbarPointerDown, true);
    this.cleanup.push(() => root.removeEventListener("pointerdown", onToolbarPointerDown, true));
    if (this.floatingRoot) {
      this.floatingRoot.addEventListener("pointerdown", onToolbarPointerDown, true);
      this.cleanup.push(() => this.floatingRoot?.removeEventListener("pointerdown", onToolbarPointerDown, true));
    }
    this.bindEditorEvents();
    this.applySettings(this.settings);
    this.update(true);
    return true;
  }

  destroy(): void {
    this.cleanup.forEach((dispose) => dispose());
    this.cleanup = [];
    this.overflowObserver?.disconnect();
    this.overflowObserver = null;
    this.root?.remove();
    this.root = null;
    this.headingControl = null;
    this.headingTrigger = null;
    this.headingCurrentLabel = null;
    this.headingMenu = null;
    this.fontSizeControl = null;
    this.fontSizeTrigger = null;
    this.fontSizeCurrentLabel = null;
    this.fontSizeMenu = null;
    this.fontSizeValue = "";
    this.alignControl = null;
    this.alignTrigger = null;
    this.alignGlyph = null;
    this.alignMenu = null;
    this.alignStateKey = "";
    this.advancedMenu = null;
    this.floatingRoot?.remove();
    this.floatingRoot = null;
    this.floatingMore = null;
    this.floatingMoreMenu = null;
    this.floatingCaret = null;
    this.topItems.clear();
    this.floatItems.clear();
    this.colorValues = { ...DEFAULT_COLOR_VALUE };
    this.cursorColors = { "text-color": null, highlighter: null };
    this.colorPreviews = { "text-color": new Set(), highlighter: new Set() };
    this.colorControls = { "text-color": new Set(), highlighter: new Set() };
    this.buttons.clear();
    this.buttonSpecs.clear();
    this.clearFormatPainterTimer();
    this.copiedFormat = null;
    this.formatPainterLocked = false;
    this.topSignature = "";
    this.floatSignature = "";
    this.floatLayoutKey = "";
    this.floatingLayoutRetry = 0;
    this.overflowCount = 0;
    this.view.contentEl.removeClass("docflow-editor");
  }

  applySettings(settings: DocToolbarSettings): void {
    this.settings = settings;
    if (!this.root) return;
    this.root.classList.toggle("docflow-compact", settings.compact);
    this.root.classList.toggle("docflow-static", !settings.sticky);
    this.root.style.setProperty("--docflow-icon-size", `${settings.iconSize}px`);
    if (!settings.htmlEnhanced) {
      this.cursorColors = { "text-color": null, highlighter: null };
    }

    const topSignature = this.computeTopSignature();
    const topChanged = topSignature !== this.topSignature;
    this.topSignature = topSignature;
    const floatSignature = this.computeFloatSignature();
    const floatChanged = floatSignature !== this.floatSignature;
    this.floatSignature = floatSignature;

    if (topChanged) {
      this.reflowOverflow();
    }
    if (floatChanged) {
      this.floatLayoutKey = "";
    }
    this.refreshColorPreviews("text-color");
    this.refreshColorPreviews("highlighter");
    this.update(true);
  }

  private computeTopSignature(): string {
    const s = this.settings;
    return [
      s.htmlEnhanced ? "h1" : "h0",
      s.showAdvanced ? "m1" : "m0",
      s.compact ? "c1" : "c0",
      String(s.iconSize),
      orderFor("top", s).join(","),
      [...hiddenSetFor("top", s)].join(","),
    ].join("|");
  }

  private computeFloatSignature(): string {
    const s = this.settings;
    return [
      s.htmlEnhanced ? "h1" : "h0",
      orderFor("float", s).join(","),
      [...hiddenSetFor("float", s)].join(","),
    ].join("|");
  }

  private registerItem(area: "top" | "float", id: string, element: HTMLElement): void {
    element.dataset.docflowItem = id;
    (area === "top" ? this.topItems : this.floatItems).set(id, element);
  }

  private itemShown(area: "top" | "float", id: string): boolean {
    return !hiddenSetFor(area, this.settings).has(id) && itemAvailable(id, this.settings);
  }

  private makeSeparator(): HTMLElement {
    const separator = createSpan();
    separator.className = "docflow-separator";
    separator.setAttribute("aria-hidden", "true");
    return separator;
  }

  private visibleEntries(area: "top" | "float"): Array<{ id: string; item: ButtonCatalogItem; el: HTMLElement }> {
    const items = area === "top" ? this.topItems : this.floatItems;
    const entries: Array<{ id: string; item: ButtonCatalogItem; el: HTMLElement }> = [];
    for (const id of orderFor(area, this.settings)) {
      if (!this.itemShown(area, id)) continue;
      const item = catalogItem(area, id);
      const el = items.get(id);
      if (!item || !el) continue;
      entries.push({ id, item, el });
    }
    return entries;
  }

  /**
   * 顶栏保持单行：按用户配置渲染顺序与分组留白，容器变窄时从右向左把普通按钮
   * 折叠进「更多」菜单的溢出行。复杂控件（下拉、颜色、更多）始终留在顶栏。
   */
  private setupOverflow(root: HTMLElement): void {
    const menu = this.advancedMenu?.querySelector<HTMLElement>(".docflow-more-menu");
    if (!menu) return;

    const row = createDiv();
    row.className = "docflow-overflow-row";
    menu.insertBefore(row, menu.firstChild);
    this.overflowRow = row;

    let lastWidth = 0;
    if (typeof ResizeObserver !== "undefined") {
      this.overflowObserver = new ResizeObserver(() => {
        const width = root.clientWidth;
        if (Math.abs(width - lastWidth) < 1) return;
        lastWidth = width;
        this.reflowOverflow();
      });
      // 观察工具栏自身：宽度随侧栏/窗口变化时能重新计算，启动早期偏窄也会在稳定后纠正。
      this.overflowObserver.observe(root);
    }
    // 启动瞬间布局可能未就绪，延后一帧再测一次，避免误折叠。
    window.requestAnimationFrame(() => this.reflowOverflow());
  }

  private renderTopBar(overflowCount: number): void {
    const root = this.root;
    if (!root) return;
    root.empty();
    this.overflowRow?.empty();
    const entries = this.visibleEntries("top");
    const candidateIds = entries.filter((entry) => entry.el.tagName === "BUTTON").map((entry) => entry.id);
    const count = Math.min(overflowCount, candidateIds.length);
    const overflowIds = new Set(candidateIds.slice(candidateIds.length - count));

    let previousGroup: number | null = null;
    let visibleCount = 0;
    for (const entry of entries) {
      const el = entry.el;
      el.hidden = false;
      if (overflowIds.has(entry.id) && this.overflowRow) {
        this.overflowRow.appendChild(el);
        continue;
      }
      if (previousGroup !== null && previousGroup !== entry.item.group) {
        root.appendChild(this.makeSeparator());
      }
      root.appendChild(el);
      previousGroup = entry.item.group;
      visibleCount += 1;
    }
    root.style.display = visibleCount === 0 ? "none" : "";
  }

  private reflowOverflow(): void {
    const root = this.root;
    const row = this.overflowRow;
    if (!root || !row || root.clientWidth <= 0) return;
    const candidateCount = this.visibleEntries("top").filter((entry) => entry.el.tagName === "BUTTON").length;
    const fits = () => root.scrollWidth <= root.clientWidth + 1;
    const balance = (): number => {
      let count = 0;
      this.renderTopBar(count);
      while (!fits() && count < candidateCount) {
        count += 1;
        this.renderTopBar(count);
      }
      return count;
    };
    root.classList.remove("docflow-cramped");
    let count = balance();
    // 分屏 / 窄窗口：普通折叠仍放不下时进入紧凑态（文字筹码、间距缩小），再收一遍。
    if (!fits()) {
      root.classList.add("docflow-cramped");
      count = balance();
    }
    this.overflowCount = count;
  }

  private renderFloatingBar(overflowCount: number): void {
    const root = this.floatingRoot;
    if (!root) return;
    root.empty();
    this.floatingMoreMenu?.empty();
    const entries = this.visibleEntries("float");
    const count = Math.min(overflowCount, entries.length);
    const overflowIds = new Set(entries.slice(entries.length - count).map((entry) => entry.id));
    for (const entry of entries) {
      const el = entry.el;
      el.hidden = false;
      if (overflowIds.has(entry.id) && this.floatingMoreMenu) {
        this.floatingMoreMenu.appendChild(el);
      } else {
        root.appendChild(el);
      }
    }
    if (this.floatingMore) {
      this.floatingMore.hidden = count === 0;
      root.appendChild(this.floatingMore);
    }
    if (this.floatingCaret) root.appendChild(this.floatingCaret);
    root.classList.toggle("is-empty", entries.length === 0);
  }

  /** 浮动栏宽度不够（分屏、手机）时，把末尾按钮收进「⋯」而不是被裁切。返回是否完成测量。 */
  private layoutFloatingOverflow(): boolean {
    const root = this.floatingRoot;
    if (!root || root.hidden) return false;
    // 运行时重载插件时样式表可能晚一拍生效：此时浮动栏还是普通块级元素（宽度≈窗口宽度），
    // 会把所有按钮误判为溢出、整栏缩成一个「⋯」。等样式就绪（position: fixed）后再测。
    if (getComputedStyle(root).position !== "fixed") {
      if (this.floatingLayoutRetry < 30) {
        this.floatingLayoutRetry += 1;
        this.win.requestAnimationFrame(() => this.updateFloatingToolbar());
      }
      return false;
    }
    this.floatingLayoutRetry = 0;
    const entries = this.visibleEntries("float");
    const limit = Math.max(140, this.win.innerWidth - 16);
    const naturalWidth = () => {
      root.classList.add("is-measuring");
      const width = root.scrollWidth;
      root.classList.remove("is-measuring");
      return width;
    };
    let count = 0;
    this.renderFloatingBar(0);
    while (naturalWidth() > limit && count < entries.length) {
      count += 1;
      this.renderFloatingBar(count);
    }
    return true;
  }

  update(force = false): void {
    if (!this.root) return;
    const editor = this.view.editor;
    const follow = force || this.settings.followFormatting;

    if (follow) {
      this.syncHeadingControl(getHeadingLevel(editor));
      this.syncFontSizeControl(editor);
      this.syncAlignControl(editor);
      this.syncCursorColors(editor);
      this.buttons.forEach((button, id) => {
        const spec = this.buttonSpecs.get(id);
        const active = spec?.isActive?.() ?? false;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
    }
    this.syncFormatPainterState();
    this.syncHistoryButtons(editor);
    this.updateFloatingToolbar();
    if (force) this.refreshHotkeyHints();
  }

  /** 撤销 / 重做没有可用历史时置灰按钮（不依赖「跟随当前格式更新」开关）。 */
  private syncHistoryButtons(editor: Editor): void {
    const { canUndo, canRedo } = getHistoryAvailability(editor);
    this.setHistoryButtonDisabled("undo", !canUndo);
    this.setHistoryButtonDisabled("redo", !canRedo);
  }

  private setHistoryButtonDisabled(id: "undo" | "redo", disabled: boolean): void {
    const button = this.buttons.get(id);
    if (!button || button.disabled === disabled) return;
    button.disabled = disabled;
    button.setAttribute("aria-disabled", String(disabled));
  }

  private buildHistoryGroup(root: HTMLElement): void {
    this.addButton(root, {
      id: "undo",
      icon: "undo-2",
      label: this.t.undo,
      action: () => this.withEditor((editor) => {
        editor.focus();
        editor.undo();
      }),
    });
    this.addButton(root, {
      id: "redo",
      icon: "redo-2",
      label: this.t.redo,
      action: () => this.withEditor((editor) => {
        editor.focus();
        editor.redo();
      }),
    });
  }

  private buildStyleGroup(root: HTMLElement): void {
    const control = createDiv();
    control.className = "docflow-heading-control";

    const trigger = createEl("button");
    trigger.type = "button";
    trigger.className = "docflow-heading-trigger";
    trigger.setAttribute("aria-label", this.t.paragraphStyle);
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.addEventListener("mousedown", (event) => event.preventDefault());

    const currentLabel = createSpan();
    currentLabel.className = "docflow-heading-current";
    currentLabel.textContent = this.t.headingName(0);
    const arrow = createSpan();
    arrow.className = "docflow-dropdown-arrow";
    arrow.setAttribute("aria-hidden", "true");
    setIcon(arrow, "chevron-down");
    trigger.append(currentLabel, arrow);

    const menu = createDiv();
    menu.className = "docflow-heading-menu";
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", this.t.paragraphStyle);

    const options = [0, 1, 2, 3, 4, 5, 6];
    options.forEach((value) => {
      const label = this.t.headingName(value);
      const item = createEl("button");
      item.type = "button";
      item.className = "docflow-heading-option";
      item.dataset.level = String(value);
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", "false");
      item.addEventListener("mousedown", (event) => event.preventDefault());

      const preview = createSpan();
      preview.className = `docflow-heading-preview docflow-heading-preview-${value}`;
      preview.textContent = label;
      item.appendChild(preview);

      const check = createSpan();
      check.className = "docflow-heading-check";
      check.setAttribute("aria-hidden", "true");
      setIcon(check, "check");
      item.appendChild(check);

      item.addEventListener("click", (event) => {
        this.withEditor((editor) => setHeading(editor, value));
        this.setHeadingOpen(false);
        if (event.detail === 0) trigger.focus();
      });
      menu.appendChild(item);
    });

    const setOpen = (open: boolean) => {
      control.classList.toggle("is-open", open);
      trigger.setAttribute("aria-expanded", String(open));
    };
    trigger.addEventListener("click", () => setOpen(!control.classList.contains("is-open")));
    const onPointerDown = (event: PointerEvent) => {
      if (!control.contains(event.target as Node)) setOpen(false);
    };
    this.doc.addEventListener("pointerdown", onPointerDown);
    this.cleanup.push(() => this.doc.removeEventListener("pointerdown", onPointerDown));
    this.bindDropdownKeyboard(control, trigger, menu, setOpen);

    control.append(trigger, menu);
    this.registerItem("top", "heading", control);
    root.appendChild(control);
    this.headingControl = control;
    this.headingTrigger = trigger;
    this.headingCurrentLabel = currentLabel;
    this.headingMenu = menu;

    const alignControl = this.makeAlignControl();
    this.registerItem("top", "align", alignControl);
    root.appendChild(alignControl);
  }

  /**
   * 段落对齐下拉：与段落样式同款的自定义下拉。图标显示当前段落的对齐方式，
   * 未显式设置时以弱化色显示「左对齐（默认）」；再次点击当前生效项可切回默认。
   */
  private makeAlignControl(): HTMLDivElement {
    const control = createDiv();
    control.className = "docflow-heading-control docflow-align-control";

    const trigger = createEl("button");
    trigger.type = "button";
    trigger.className = "docflow-heading-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.addEventListener("mousedown", (event) => event.preventDefault());

    const glyph = createSpan();
    glyph.className = "docflow-align-glyph";
    glyph.setAttribute("aria-hidden", "true");
    setIcon(glyph, ALIGNMENT_ICONS.left);
    const arrow = createSpan();
    arrow.className = "docflow-dropdown-arrow";
    arrow.setAttribute("aria-hidden", "true");
    setIcon(arrow, "chevron-down");
    trigger.append(glyph, arrow);

    const menu = createDiv();
    menu.className = "docflow-heading-menu docflow-align-menu";
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", this.t.alignment);

    const setOpen = (open: boolean) => {
      control.classList.toggle("is-open", open);
      trigger.setAttribute("aria-expanded", String(open));
    };

    const choices: Array<{ value: TextAlignment; label: string; icon: string }> = [
      { value: "left", label: this.t.alignLeft, icon: ALIGNMENT_ICONS.left },
      { value: "center", label: this.t.alignCenter, icon: ALIGNMENT_ICONS.center },
      { value: "right", label: this.t.alignRight, icon: ALIGNMENT_ICONS.right },
      { value: "justify", label: this.t.alignJustify, icon: ALIGNMENT_ICONS.justify },
    ];
    choices.forEach((choice) => {
      const item = createEl("button");
      item.type = "button";
      item.className = "docflow-heading-option docflow-align-option";
      item.dataset.align = choice.value;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", "false");
      item.addEventListener("mousedown", (event) => event.preventDefault());

      const preview = createSpan();
      preview.className = "docflow-align-preview";
      const optionIcon = createSpan();
      optionIcon.className = "docflow-align-option-icon";
      optionIcon.setAttribute("aria-hidden", "true");
      setIcon(optionIcon, choice.icon);
      const optionLabel = createSpan();
      optionLabel.className = "docflow-align-option-label";
      optionLabel.textContent = choice.label;
      preview.append(optionIcon, optionLabel);
      item.appendChild(preview);

      const check = createSpan();
      check.className = "docflow-heading-check";
      check.setAttribute("aria-hidden", "true");
      setIcon(check, "check");
      item.appendChild(check);

      item.addEventListener("click", (event) => {
        this.applyAlignChoice(choice.value);
        setOpen(false);
        if (event.detail === 0) trigger.focus();
      });
      menu.appendChild(item);
    });

    trigger.addEventListener("click", () => setOpen(!control.classList.contains("is-open")));
    const onPointerDown = (event: PointerEvent) => {
      if (!control.contains(event.target as Node)) setOpen(false);
    };
    this.doc.addEventListener("pointerdown", onPointerDown);
    this.cleanup.push(() => this.doc.removeEventListener("pointerdown", onPointerDown));
    this.bindDropdownKeyboard(control, trigger, menu, setOpen);

    control.append(trigger, menu);
    this.alignControl = control;
    this.alignTrigger = trigger;
    this.alignGlyph = glyph;
    this.alignMenu = menu;
    return control;
  }

  private alignmentLabel(value: TextAlignment): string {
    if (value === "center") return this.t.alignCenter;
    if (value === "right") return this.t.alignRight;
    if (value === "justify") return this.t.alignJustify;
    return this.t.alignLeft;
  }

  /** 选中对齐项：当前生效项再点一次切回默认（左对齐）；已显式左对齐时选「左对齐」才执行清除。 */
  private applyAlignChoice(value: TextAlignment): void {
    this.withEditor((editor) => {
      let target: TextAlignment = value;
      if (target === "left") {
        if (!getAlignmentState(editor).explicit) return;
      } else if (isAlignmentAppliedToSelection(editor, target)) {
        target = "left";
      }
      const outcome = applyAlignment(editor, target);
      const notice = alignmentNotice(this.t, outcome);
      if (notice) new Notice(notice);
    });
  }

  /** 根据光标所在段落的对齐方式，同步对齐下拉的图标、提示与选中项。 */
  private syncAlignControl(editor: Editor): void {
    const control = this.alignControl;
    if (!control) return;
    const state = getAlignmentState(editor);
    control.classList.toggle("is-derived", !state.explicit);
    const key = `${state.alignment}|${state.explicit ? 1 : 0}`;
    if (key === this.alignStateKey) return;
    this.alignStateKey = key;

    const label = this.alignmentLabel(state.alignment);
    if (this.alignGlyph) setIcon(this.alignGlyph, ALIGNMENT_ICONS[state.alignment]);
    if (this.alignTrigger) {
      const title = this.t.alignLabel(label, !state.explicit);
      this.alignTrigger.setAttribute("aria-label", title);
      this.alignTrigger.title = title;
    }
    this.alignMenu?.querySelectorAll<HTMLElement>(".docflow-align-option").forEach((item) => {
      const active = item.dataset.align === state.alignment;
      item.classList.toggle("is-selected", active);
      item.setAttribute("aria-selected", String(active));
    });
  }

  /** 自定义下拉的键盘操作：↑↓ 进入/移动，Home/End 首尾，Esc 关闭并回到触发按钮。 */
  private bindDropdownKeyboard(
    control: HTMLElement,
    trigger: HTMLButtonElement,
    menu: HTMLElement,
    setOpen: (open: boolean) => void,
  ): void {
    const options = () => Array.from(menu.querySelectorAll<HTMLElement>(".docflow-heading-option:not([hidden])"));
    const isOpen = () => control.classList.contains("is-open");
    const focusOption = (edge?: "first" | "last") => {
      const items = options();
      if (!items.length) return;
      const selected = items.find((item) => item.classList.contains("is-selected"));
      const target = edge === "first" ? items[0] : edge === "last" ? items[items.length - 1] : selected ?? items[0];
      target.focus();
    };
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      if (!isOpen()) setOpen(true);
      focusOption(event.key === "ArrowUp" ? "last" : undefined);
    });
    control.addEventListener("keydown", (event) => {
      const key = event.key;
      if (key === "Escape") {
        if (!isOpen()) return;
        event.stopPropagation();
        setOpen(false);
        trigger.focus();
        return;
      }
      if (!isOpen()) return;
      if (key !== "ArrowDown" && key !== "ArrowUp" && key !== "Home" && key !== "End") return;
      const active = this.doc.activeElement as HTMLElement | null;
      if (!active || active === trigger || !menu.contains(active)) return;
      const items = options();
      const index = items.indexOf(active);
      if (index < 0) return;
      let next = index;
      if (key === "ArrowDown") next = index + 1;
      else if (key === "ArrowUp") next = index - 1;
      else if (key === "Home") next = 0;
      else if (key === "End") next = items.length - 1;
      event.preventDefault();
      if (next >= 0 && next < items.length) items[next].focus();
    });
  }

  /** 根据当前光标所在段落级别，同步自定义下拉的显示文字与选中项。 */
  private syncHeadingControl(level: number): void {
    if (this.headingCurrentLabel) this.headingCurrentLabel.textContent = this.t.headingName(level);
    this.headingMenu?.querySelectorAll<HTMLElement>(".docflow-heading-option").forEach((item) => {
      const active = Number(item.dataset.level) === level;
      item.classList.toggle("is-selected", active);
      item.setAttribute("aria-selected", String(active));
    });
  }

  private setHeadingOpen(open: boolean): void {
    if (!this.headingControl || !this.headingTrigger) return;
    this.headingControl.classList.toggle("is-open", open);
    this.headingTrigger.setAttribute("aria-expanded", String(open));
  }

  /**
   * 光标移动时同步字号框：
   * 1. 有显式 HTML 字号 → 显示该值（非预设值临时插入一项）；
   * 2. 无显式字号 → 按当前段落级别（正文 / 标题 1-6）显示参考字号，
   *    这样字号会像段落样式一样随光标所在段落变化。
   */
  private syncFontSizeControl(editor: Editor): void {
    const control = this.fontSizeControl;
    if (!control) return;

    const explicit = getHtmlFontSize(editor);
    const level = getHeadingLevel(editor);
    const reference = HEADING_REFERENCE_SIZE[level] ?? HEADING_REFERENCE_SIZE[0];
    const value = explicit !== null ? String(explicit) : String(reference);
    this.fontSizeValue = value;

    if (this.fontSizeCurrentLabel) this.fontSizeCurrentLabel.textContent = value;
    control.classList.toggle("is-derived", explicit === null);
    control.setAttribute(
      "title",
      explicit === null ? this.t.referenceSizeTitle(level, value) : this.t.explicitSizeTitle(value),
    );

    // 非预设字号（如外部粘贴的 15px）临时补一项，保持可见可选中。
    const menu = this.fontSizeMenu;
    if (menu) {
      menu.querySelectorAll<HTMLElement>('.docflow-heading-option[data-dynamic="true"]').forEach((item) => {
        if (item.dataset.size !== value) item.remove();
      });
      const exists = Array.from(menu.querySelectorAll<HTMLElement>(".docflow-heading-option"))
        .some((item) => item.dataset.size === value);
      if (!exists) {
        const numeric = Number(value);
        const item = createEl("button");
        item.type = "button";
        item.className = "docflow-heading-option";
        item.dataset.size = value;
        item.dataset.dynamic = "true";
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", "false");
        item.addEventListener("mousedown", (event) => event.preventDefault());

        const preview = createSpan();
        preview.className = "docflow-size-preview";
        preview.textContent = value;
        item.appendChild(preview);

        const check = createSpan();
        check.className = "docflow-heading-check";
        check.setAttribute("aria-hidden", "true");
        setIcon(check, "check");
        item.appendChild(check);
        item.addEventListener("click", (event) => {
          this.applyFontSizeChoice(value);
          this.fontSizeControl?.classList.remove("is-open");
          this.fontSizeTrigger?.setAttribute("aria-expanded", "false");
          if (event.detail === 0) this.fontSizeTrigger?.focus();
        });

        // 按数值顺序插入，避免临时项跑到菜单末尾。
        const siblings = Array.from(menu.querySelectorAll<HTMLElement>(".docflow-heading-option"));
        const next = siblings.find((sibling) => {
          const size = Number(sibling.dataset.size);
          return Number.isFinite(size) && size > numeric;
        });
        menu.insertBefore(item, next ?? null);
      }

      menu.querySelectorAll<HTMLElement>(".docflow-heading-option").forEach((item) => {
        const active = item.dataset.size === value;
        item.classList.toggle("is-selected", active);
        item.setAttribute("aria-selected", String(active));
      });
    }
  }

  private buildFloatingToolbar(): void {
    const root = createDiv();
    root.className = "docflow-floating-toolbar";
    root.setAttribute("role", "toolbar");
    root.setAttribute("aria-label", this.t.floatingAria);
    root.hidden = true;
    this.floatingRoot = root;

    this.addButton(root, {
      id: "floating-bold",
      icon: "bold",
      label: this.t.bold,
      action: () => this.withEditor((editor) => toggleBold(editor, this.t.placeholderBold)),
      isActive: () => isInlineFormatActive(this.view.editor, "**"),
    });
    this.addButton(root, {
      id: "floating-italic",
      icon: "italic",
      label: this.t.italic,
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "_", this.t.placeholderItalic)),
      isActive: () => isInlineFormatActive(this.view.editor, "_"),
    });
    this.addButton(root, {
      id: "floating-underline",
      icon: "underline",
      label: this.t.underline,
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "<u>", this.t.placeholderUnderline)),
      isActive: () => isInlineFormatActive(this.view.editor, "<u>"),
    });
    const colorControl = this.makeColorControl(this.t.textColor, "text-color", TEXT_COLOR_PRESETS, (color) => {
      this.withEditor((editor) => applyHtmlTextStyle(editor, { color }));
    });
    this.registerItem("float", "floating-text-color", colorControl);
    root.appendChild(colorControl);
    this.addButton(root, {
      id: "floating-highlight",
      icon: "highlighter",
      label: this.t.highlight,
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "==", this.t.placeholderHighlight)),
      isActive: () => isInlineFormatActive(this.view.editor, "=="),
    });
    const highlightBg = this.makeHighlightControl();
    this.registerItem("float", "floating-highlight-bg", highlightBg);
    root.appendChild(highlightBg);
    this.addButton(root, {
      id: "floating-link",
      icon: "link",
      label: this.t.insertLink,
      action: () => this.runCommand("editor:insert-link"),
    });
    this.addButton(root, {
      id: "floating-wikilink",
      icon: "file-code-2",
      label: this.t.insertWikilink,
      action: () => this.runCommand("editor:insert-wikilink"),
    });
    this.addButton(root, {
      id: "floating-format-painter",
      icon: "paintbrush",
      label: this.t.formatPainter,
      action: (event) => this.handleFormatPainterClick(event),
    });
    this.addButton(root, {
      id: "floating-clear",
      icon: "eraser",
      label: this.t.clearFormatting,
      action: () => this.withEditor((editor) => clearFormatting(editor)),
    });
    this.buildFloatingMore(root);
    this.doc.body.appendChild(root);
  }

  private buildFloatingMore(root: HTMLElement): void {
    const details = createEl("details");
    details.className = "docflow-floating-more";
    details.hidden = true;
    const summary = createEl("summary");
    summary.className = "docflow-toolbar-button";
    summary.setAttribute("aria-label", this.t.moreFormatting);
    summary.setAttribute("aria-haspopup", "menu");
    summary.addEventListener("mousedown", (event) => event.preventDefault());
    setIcon(summary, "more-horizontal");
    details.appendChild(summary);
    const menu = createDiv();
    menu.className = "docflow-floating-more-menu";
    details.appendChild(menu);
    menu.addEventListener("click", (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("button.docflow-toolbar-button, button.docflow-color-main")) details.open = false;
    });
    const onPointerDown = (event: PointerEvent) => {
      if (!details.contains(event.target as Node)) details.open = false;
    };
    this.doc.addEventListener("pointerdown", onPointerDown);
    this.cleanup.push(() => this.doc.removeEventListener("pointerdown", onPointerDown));

    const caret = createSpan();
    caret.className = "docflow-floating-caret";
    caret.setAttribute("aria-hidden", "true");
    this.floatingCaret = caret;
    this.floatingMore = details;
    this.floatingMoreMenu = menu;
  }

  private updateFloatingToolbar(): void {
    const root = this.floatingRoot;
    if (!root) return;
    if (
      !this.settings.selectionToolbar ||
      !this.view.editor.getSelection() ||
      this.visibleEntries("float").length === 0 ||
      this.hasOpenModal()
    ) {
      root.hidden = true;
      return;
    }
    root.hidden = false;
    const layoutKey = [
      this.floatSignature,
      this.win.innerWidth,
      this.settings.selectionToolbar ? "1" : "0",
    ].join("|");
    if (layoutKey !== this.floatLayoutKey && this.layoutFloatingOverflow()) {
      this.floatLayoutKey = layoutKey;
    }
    this.positionFloatingToolbar();
  }

  private positionFloatingToolbar(): void {
    const root = this.floatingRoot;
    if (!root || root.hidden) return;
    if (this.hasOpenModal()) {
      root.hidden = true;
      return;
    }
    const domSelection = this.win.getSelection();
    if (!domSelection || domSelection.rangeCount === 0 || domSelection.isCollapsed) {
      root.hidden = true;
      return;
    }
    if (
      !domSelection.anchorNode ||
      !domSelection.focusNode ||
      !this.view.contentEl.contains(domSelection.anchorNode) ||
      !this.view.contentEl.contains(domSelection.focusNode)
    ) {
      root.hidden = true;
      return;
    }
    const selectionRect = domSelection.getRangeAt(0).getBoundingClientRect();
    if (!selectionRect || (selectionRect.width === 0 && selectionRect.height === 0)) {
      root.hidden = true;
      return;
    }

    const width = root.offsetWidth;
    const height = root.offsetHeight;
    const gap = 10;
    const viewportPadding = 8;
    const selectionCenter = (selectionRect.left + selectionRect.right) / 2;
    const left = Math.max(
      viewportPadding,
      Math.min(this.win.innerWidth - width - viewportPadding, selectionCenter - width / 2),
    );
    let top = selectionRect.top - height - gap;
    let placement = "above";
    if (top < viewportPadding) {
      top = selectionRect.bottom + gap;
      placement = "below";
    }
    if (top + height > this.win.innerHeight - viewportPadding) {
      top = Math.max(viewportPadding, selectionRect.top - height - gap);
      placement = "above";
    }
    root.style.left = `${Math.round(left)}px`;
    root.style.top = `${Math.round(top)}px`;
    root.dataset.placement = placement;
    // 小尖角指向选区中心，并限制在工具栏圆角范围内。
    const caretX = Math.max(16, Math.min(width - 16, selectionCenter - left));
    root.style.setProperty("--docflow-caret-x", `${Math.round(caretX)}px`);
  }

  /**
   * 字号下拉：与段落样式同款的自定义下拉（原生 select 的展开层无法定制样式，
   * 与段落样式、颜色下拉放在一起会明显不协调）。
   */
  private makeFontSizeControl(): HTMLDivElement {
    const control = createDiv();
    control.className = "docflow-heading-control docflow-size-control";

    const trigger = createEl("button");
    trigger.type = "button";
    trigger.className = "docflow-heading-trigger";
    trigger.setAttribute("aria-label", this.t.fontSize);
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.addEventListener("mousedown", (event) => event.preventDefault());

    const currentLabel = createSpan();
    currentLabel.className = "docflow-heading-current";
    currentLabel.textContent = this.t.fontSize;
    const arrow = createSpan();
    arrow.className = "docflow-dropdown-arrow";
    arrow.setAttribute("aria-hidden", "true");
    setIcon(arrow, "chevron-down");
    trigger.append(currentLabel, arrow);

    const menu = createDiv();
    menu.className = "docflow-heading-menu docflow-size-menu";
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", this.t.fontSize);

    const setOpen = (open: boolean) => {
      control.classList.toggle("is-open", open);
      trigger.setAttribute("aria-expanded", String(open));
    };

    const appendOption = (value: string, label: string, dynamic = false): void => {
      const item = createEl("button");
      item.type = "button";
      item.className = "docflow-heading-option";
      item.dataset.size = value;
      if (dynamic) item.dataset.dynamic = "true";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", "false");
      item.addEventListener("mousedown", (event) => event.preventDefault());

      const preview = createSpan();
      preview.className = "docflow-size-preview";
      preview.textContent = label;
      item.appendChild(preview);

      const check = createSpan();
      check.className = "docflow-heading-check";
      check.setAttribute("aria-hidden", "true");
      setIcon(check, "check");
      item.appendChild(check);

      item.addEventListener("click", (event) => {
        this.applyFontSizeChoice(value);
        setOpen(false);
        if (event.detail === 0) trigger.focus();
      });
      menu.appendChild(item);
    };

    appendOption("", this.t.defaultSize);
    FONT_SIZE_PRESETS.forEach((size) => appendOption(String(size), String(size)));

    trigger.addEventListener("click", () => setOpen(!control.classList.contains("is-open")));
    const onPointerDown = (event: PointerEvent) => {
      if (!control.contains(event.target as Node)) setOpen(false);
    };
    this.doc.addEventListener("pointerdown", onPointerDown);
    this.cleanup.push(() => this.doc.removeEventListener("pointerdown", onPointerDown));
    this.bindDropdownKeyboard(control, trigger, menu, setOpen);

    control.append(trigger, menu);
    this.fontSizeControl = control;
    this.fontSizeTrigger = trigger;
    this.fontSizeCurrentLabel = currentLabel;
    this.fontSizeMenu = menu;
    return control;
  }

  /** 选中字号档位：数值档写入 font-size，默认档清除 font-size。 */
  private applyFontSizeChoice(value: string): void {
    if (value === this.fontSizeValue) return; // 已是该字号，避免写入冗余 span。
    if (value) {
      const fontSize = Number(value);
      if (!fontSize) return;
      this.withEditor((editor) => applyHtmlTextStyle(editor, { fontSize }));
    } else {
      this.withEditor((editor) => clearHtmlTextStyleProperty(editor, "fontSize"));
    }
  }

  private buildHtmlStyleGroup(root: HTMLElement): void {
    const sizeControl = this.makeFontSizeControl();
    this.registerItem("top", "size", sizeControl);
    root.appendChild(sizeControl);

    const textColor = this.makeColorControl(this.t.textColor, "text-color", TEXT_COLOR_PRESETS, (color) => {
      this.withEditor((editor) => applyHtmlTextStyle(editor, { color }));
    });
    this.registerItem("top", "text-color", textColor);
    root.appendChild(textColor);

    const highlight = this.makeHighlightControl();
    this.registerItem("top", "highlight-bg", highlight);
    root.appendChild(highlight);

    const clearButton = createEl("button");
    clearButton.type = "button";
    clearButton.className = "docflow-toolbar-button";
    clearButton.dataset.command = "clear-html-style";
    clearButton.dataset.baseLabel = this.t.removeHtmlStyles;
    clearButton.setAttribute("aria-label", this.t.removeHtmlStyles);
    clearButton.textContent = "A̸";
    clearButton.addEventListener("mousedown", (event) => event.preventDefault());
    clearButton.addEventListener("click", () => {
      this.withEditor(clearHtmlTextStyle);
      this.update(true);
    });
    this.registerItem("top", "clear-html-style", clearButton);
    root.appendChild(clearButton);
  }

  /**
   * 把某个色条元素登记到色道：初始化成当前显示色，并在之后任意改色/光标移动时统一刷新。
   * 顶栏与悬浮气泡各有一个同色道的控件，靠这里实现「一处选色，两处色条同步」。
   */
  private trackColorPreview(channel: ColorChannel, preview: HTMLElement): void {
    preview.style.backgroundColor = this.shownColor(channel);
    this.colorPreviews[channel].add(preview);
    this.cleanup.push(() => {
      this.colorPreviews[channel].delete(preview);
    });
  }

  private shownColor(channel: ColorChannel): string {
    return this.cursorColors[channel] ?? this.colorValues[channel];
  }

  /** 更新色道当前色，并同步所有已登记的色条（顶栏 + 悬浮气泡）。 */
  private setColorChannel(channel: ColorChannel, color: string): void {
    this.colorValues[channel] = color;
    this.cursorColors[channel] = null;
    this.refreshColorPreviews(channel);
  }

  private refreshColorPreviews(channel: ColorChannel): void {
    const shown = this.shownColor(channel);
    this.colorPreviews[channel].forEach((preview) => {
      preview.style.backgroundColor = shown;
    });
    const derived = this.cursorColors[channel] !== null;
    this.colorControls[channel].forEach((control) => {
      control.classList.toggle("is-derived", derived);
      const label = control.dataset.colorLabel ?? "";
      control.title = derived && label ? this.t.derivedColorTitle(label, shown) : "";
    });
  }

  /** 光标落在已有颜色 / 高亮的文字上时，色条临时显示该处实际颜色；离开后回到当前色。 */
  private syncCursorColors(editor: Editor): void {
    const textColor = this.settings.htmlEnhanced ? getHtmlColorAtCursor(editor, "color") : null;
    const background = this.settings.htmlEnhanced ? getHtmlColorAtCursor(editor, "backgroundColor") : null;
    if (this.cursorColors["text-color"] !== textColor) {
      this.cursorColors["text-color"] = textColor;
      this.refreshColorPreviews("text-color");
    }
    if (this.cursorColors.highlighter !== background) {
      this.cursorColors.highlighter = background;
      this.refreshColorPreviews("highlighter");
    }
  }

  private closeColorPopup(details: HTMLElement): void {
    details.classList.remove("is-open");
    details.querySelectorAll("[aria-expanded]").forEach((el) => el.setAttribute("aria-expanded", "false"));
  }

  private makeColorControl(
    label: string,
    channel: ColorChannel,
    presets: ColorPreset[],
    onChange: (color: string) => void,
  ): HTMLDivElement {
    const initialColor = DEFAULT_COLOR_VALUE[channel];
    const details = this.makeColorPopup(label, channel === "text-color" ? "text-color" : "highlighter", this.colorValues[channel], () =>
      onChange(this.colorValues[channel]),
    );
    const palette = details.querySelector<HTMLElement>(".docflow-color-palette");
    const preview = details.querySelector<HTMLElement>(".docflow-color-preview");
    if (palette && preview) {
      this.trackColorPreview(channel, preview);
      const renderPalette = () => {
        palette.empty();
        this.appendColorSection(
          palette,
          label,
          channel,
          presets,
          (color) => {
            this.setColorChannel(channel, color);
            onChange(color);
            this.closeColorPopup(details);
          },
          () => {
            this.setColorChannel(channel, initialColor);
            this.withEditor((editor) => clearHtmlTextStyleProperty(editor, "color"));
            this.closeColorPopup(details);
          },
        );
      };
      renderPalette();
      details.addEventListener("docflow-open", (event) => {
        if ((event as CustomEvent<boolean>).detail) renderPalette();
      });
    }
    return details;
  }

  private makeHighlightControl(): HTMLDivElement {
    const channel: ColorChannel = "highlighter";
    const label = this.t.highlightBg;
    const initialColor = DEFAULT_COLOR_VALUE[channel];
    const applyColor = (color: string) => {
      this.withEditor((editor) => {
        if (color.toLowerCase() === initialColor) {
          toggleInlineFormat(editor, "==", this.t.placeholderHighlight);
        } else {
          applyHtmlTextStyle(editor, { backgroundColor: color });
        }
      });
    };
    // 主按钮点击 = 应用当前高亮色（与字体颜色一致）；箭头展开色板。
    const details = this.makeColorPopup(
      label,
      "highlighter",
      this.colorValues[channel],
      () => applyColor(this.colorValues[channel]),
    );
    const palette = details.querySelector<HTMLElement>(".docflow-color-palette");
    const preview = details.querySelector<HTMLElement>(".docflow-color-preview");
    if (palette && preview) {
      this.trackColorPreview(channel, preview);
      const renderPalette = () => {
        palette.empty();
        this.appendColorSection(
          palette,
          label,
          channel,
          HIGHLIGHT_COLOR_PRESETS,
          (color) => {
            this.setColorChannel(channel, color);
            applyColor(color);
            this.closeColorPopup(details);
          },
          () => {
            this.setColorChannel(channel, initialColor);
            this.withEditor(clearHighlightFormatting);
            this.closeColorPopup(details);
          },
        );
      };
      renderPalette();
      details.addEventListener("docflow-open", (event) => {
        if ((event as CustomEvent<boolean>).detail) renderPalette();
      });
    }
    return details;
  }

  private makeColorPopup(
    label: string,
    glyph: string,
    initialColor: string,
    onMainClick?: () => void,
  ): HTMLDivElement {
    const details = createDiv();
    details.className = "docflow-color-control";
    details.dataset.colorLabel = label;
    const split = createDiv();
    split.className = "docflow-color-split";

    const mainButton = createEl("button");
    mainButton.type = "button";
    mainButton.className = "docflow-toolbar-button docflow-color-main";
    mainButton.setAttribute("aria-label", onMainClick ? this.t.applyCurrentColor(label) : label);
    if (onMainClick) mainButton.removeAttribute("aria-expanded");
    else mainButton.setAttribute("aria-expanded", "false");
    mainButton.addEventListener("mousedown", (event) => event.preventDefault());

    const glyphEl = createSpan();
    glyphEl.className = glyph === "text-color" ? "docflow-color-glyph docflow-text-color-glyph" : "docflow-color-glyph";
    glyphEl.setAttribute("aria-hidden", "true");
    if (glyph === "text-color") {
      const svg = createSvg("svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      const outline = createSvg("path");
      outline.setAttribute("d", "M4 20 12 4l8 16");
      const crossbar = createSvg("path");
      crossbar.setAttribute("d", "M7.5 14h9");
      svg.append(outline, crossbar);
      glyphEl.appendChild(svg);
    } else {
      setIcon(glyphEl, glyph);
    }
    mainButton.appendChild(glyphEl);
    const preview = createSpan();
    preview.className = "docflow-color-preview";
    preview.style.backgroundColor = initialColor;
    mainButton.appendChild(preview);

    const toggleButton = createEl("button");
    toggleButton.type = "button";
    toggleButton.className = "docflow-color-toggle";
    toggleButton.setAttribute("aria-label", this.t.expandColorPalette(label));
    toggleButton.setAttribute("aria-expanded", "false");
    toggleButton.addEventListener("mousedown", (event) => event.preventDefault());
    const arrow = createSpan();
    arrow.className = "docflow-dropdown-arrow docflow-color-arrow";
    arrow.setAttribute("aria-hidden", "true");
    setIcon(arrow, "chevron-down");
    toggleButton.appendChild(arrow);

    const palette = createDiv();
    palette.className = "docflow-color-palette";
    palette.setAttribute("role", "listbox");
    palette.setAttribute("aria-label", label);

    const setOpen = (open: boolean) => {
      details.classList.toggle("is-open", open);
      if (onMainClick) mainButton.removeAttribute("aria-expanded");
      else mainButton.setAttribute("aria-expanded", String(open));
      toggleButton.setAttribute("aria-expanded", String(open));
      details.dispatchEvent(new CustomEvent("docflow-open", { detail: open }));
    };
    mainButton.addEventListener("click", () => {
      if (onMainClick) {
        setOpen(false);
        onMainClick();
      } else {
        setOpen(!details.classList.contains("is-open"));
      }
    });
    toggleButton.addEventListener("click", () => setOpen(!details.classList.contains("is-open")));

    // 色板键盘操作：↑↓ 展开并聚焦当前色块；方向键在 6 列网格中移动，Esc 关闭回到箭头按钮。
    const swatches = () => Array.from(palette.querySelectorAll<HTMLElement>(".docflow-color-swatch"));
    const focusCurrentSwatch = () => {
      const all = swatches();
      if (!all.length) return;
      (all.find((swatch) => swatch.classList.contains("is-current")) ?? all[0]).focus();
    };
    toggleButton.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      event.stopPropagation();
      if (!details.classList.contains("is-open")) setOpen(true);
      focusCurrentSwatch();
    });
    details.addEventListener("keydown", (event) => {
      const key = event.key;
      if (key === "Escape") {
        if (!details.classList.contains("is-open")) return;
        event.stopPropagation();
        setOpen(false);
        toggleButton.focus();
        return;
      }
      if (!details.classList.contains("is-open")) return;
      if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "ArrowUp" && key !== "ArrowDown" && key !== "Home" && key !== "End") {
        return;
      }
      const active = this.doc.activeElement as HTMLElement | null;
      if (!active || !active.classList.contains("docflow-color-swatch")) return;
      // 在当前色块所在的 6 列网格内移动（「最近使用」是独立网格，不参与行列计算）。
      const grid = active.closest(".docflow-color-grid") ?? palette;
      const all = Array.from(grid.querySelectorAll<HTMLElement>(".docflow-color-swatch"));
      const index = all.indexOf(active);
      if (index < 0) return;
      const columns = 6;
      let next = index;
      if (key === "ArrowRight") next = index + 1;
      else if (key === "ArrowLeft") next = index - 1;
      else if (key === "ArrowDown") next = index + columns;
      else if (key === "ArrowUp") next = index - columns;
      else if (key === "Home") next = 0;
      else if (key === "End") next = all.length - 1;
      if (next < 0 || next >= all.length || (key === "ArrowRight" && next % columns === 0) || (key === "ArrowLeft" && index % columns === 0)) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      all[next].focus();
    });

    split.append(mainButton, toggleButton);
    details.appendChild(split);
    details.appendChild(palette);
    const onPointerDown = (event: PointerEvent) => {
      if (!details.contains(event.target as Node)) setOpen(false);
    };
    this.doc.addEventListener("pointerdown", onPointerDown);
    this.cleanup.push(() => this.doc.removeEventListener("pointerdown", onPointerDown));

    // 登记控件根节点：用于「跟随光标」样式与提示。
    const channel: ColorChannel = glyph === "text-color" ? "text-color" : "highlighter";
    this.colorControls[channel].add(details);
    this.cleanup.push(() => {
      this.colorControls[channel].delete(details);
    });
    return details;
  }

  private presetName(preset: ColorPreset): string {
    return this.t.lang === "zh" ? preset[1] : preset[2];
  }

  private appendColorSection(
    palette: HTMLElement,
    label: string,
    channel: ColorChannel,
    presets: ColorPreset[],
    onSelect: (color: string) => void,
    onReset: () => void,
  ): void {
    const current = normalizeHexColor(this.shownColor(channel));
    const addSwatch = (grid: HTMLElement, color: string, name: string) => {
      const swatch = createEl("button");
      swatch.type = "button";
      swatch.className = "docflow-color-swatch";
      swatch.dataset.color = color;
      const normalized = normalizeHexColor(color);
      if (normalized && normalized === current) {
        swatch.classList.add("is-current");
        swatch.setAttribute("aria-current", "true");
      }
      swatch.style.backgroundColor = color;
      swatch.title = name;
      swatch.setAttribute("aria-label", this.t.swatchAria(label, name));
      swatch.addEventListener("mousedown", (event) => event.preventDefault());
      swatch.addEventListener("click", () => {
        this.rememberRecentColor(channel, color);
        onSelect(color);
      });
      grid.appendChild(swatch);
    };

    const recentColors = this.settings.recentColors[channel] ?? [];
    if (recentColors.length > 0) {
      const recentSection = createDiv();
      recentSection.className = "docflow-color-section docflow-recent-colors";
      const recentTitle = createDiv();
      recentTitle.className = "docflow-color-section-title";
      recentTitle.textContent = this.t.recentlyUsed;
      recentSection.appendChild(recentTitle);
      const recentGrid = createDiv();
      recentGrid.className = "docflow-color-grid";
      recentColors.forEach((color) => addSwatch(recentGrid, color, color));
      recentSection.appendChild(recentGrid);
      palette.appendChild(recentSection);
    }

    const section = createDiv();
    section.className = "docflow-color-section";
    const title = createDiv();
    title.className = "docflow-color-section-title";
    title.textContent = label;
    section.appendChild(title);
    const grid = createDiv();
    grid.className = "docflow-color-grid";
    presets.forEach((preset) => addSwatch(grid, preset[0], this.presetName(preset)));
    section.appendChild(grid);

    const customLabel = createEl("label");
    customLabel.className = "docflow-custom-color";
    const plus = createSpan();
    plus.className = "docflow-custom-plus";
    plus.setAttribute("aria-hidden", "true");
    const customText = createSpan();
    customText.textContent = this.t.customColor;
    customLabel.append(plus, customText);
    const input = createEl("input");
    input.type = "color";
    input.value = current ?? presets[0]?.[0] ?? "#ffff00";
    input.className = "docflow-color-input";
    input.setAttribute("aria-label", this.t.customColorAria(label));
    input.addEventListener("change", () => {
      this.rememberRecentColor(channel, input.value);
      onSelect(input.value);
    });
    customLabel.appendChild(input);
    section.appendChild(customLabel);

    const resetButton = createEl("button");
    resetButton.type = "button";
    resetButton.className = "docflow-color-reset";
    resetButton.textContent = this.t.resetDefault;
    resetButton.setAttribute("aria-label", this.t.resetColorAria(label));
    resetButton.addEventListener("mousedown", (event) => event.preventDefault());
    resetButton.addEventListener("click", onReset);
    section.appendChild(resetButton);
    palette.appendChild(section);
  }

  private rememberRecentColor(channel: ColorChannel, color: string): void {
    const normalized = normalizeHexColor(color) ?? color.toLowerCase();
    const recent = [normalized, ...(this.settings.recentColors[channel] ?? []).filter((item) => item !== normalized)];
    this.settings.recentColors[channel] = recent.slice(0, MAX_RECENT_COLORS);
    this.persistSettings();
  }

  private buildInlineGroup(root: HTMLElement): void {
    this.addButton(root, {
      id: "bold",
      icon: "bold",
      label: this.t.bold,
      action: () => this.withEditor((editor) => toggleBold(editor, this.t.placeholderBold)),
      isActive: () => isInlineFormatActive(this.view.editor, "**"),
    });
    this.addButton(root, {
      id: "italic",
      icon: "italic",
      label: this.t.italic,
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "_", this.t.placeholderItalic)),
      isActive: () => isInlineFormatActive(this.view.editor, "_"),
    });
    this.addButton(root, {
      id: "underline",
      icon: "underline",
      label: this.t.underline,
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "<u>", this.t.placeholderUnderline)),
      isActive: () => isInlineFormatActive(this.view.editor, "<u>"),
    });
    this.addButton(root, {
      id: "strike",
      icon: "strikethrough",
      label: this.t.strikethrough,
      action: () =>
        this.withEditor((editor) => toggleInlineFormat(editor, "~~", this.t.placeholderStrikethrough)),
      isActive: () => isInlineFormatActive(this.view.editor, "~~"),
    });
    this.addButton(root, {
      id: "highlight",
      icon: "highlighter",
      label: this.t.highlight,
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "==", this.t.placeholderHighlight)),
      isActive: () => isInlineFormatActive(this.view.editor, "=="),
    });
    this.addButton(root, {
      id: "inline-code",
      icon: "code",
      label: this.t.inlineCode,
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "`", this.t.placeholderCode)),
      isActive: () => isInlineFormatActive(this.view.editor, "`"),
    });
  }

  private buildBlockGroup(root: HTMLElement): void {
    this.addButton(root, {
      id: "bullet",
      icon: "list",
      label: this.t.bulletedList,
      action: () => this.withEditor((editor) => toggleLinePrefix(editor, PREFIX_RULES.bullet)),
      isActive: () => isLinePrefixActive(this.view.editor, PREFIX_RULES.bullet),
    });
    this.addButton(root, {
      id: "numbered",
      icon: "list-ordered",
      label: this.t.numberedList,
      action: () => this.withEditor((editor) => toggleLinePrefix(editor, PREFIX_RULES.numbered)),
      isActive: () => isLinePrefixActive(this.view.editor, PREFIX_RULES.numbered),
    });
    this.addButton(root, {
      id: "task",
      icon: "list-checks",
      label: this.t.checklist,
      action: () => this.withEditor((editor) => toggleLinePrefix(editor, PREFIX_RULES.task)),
      isActive: () => isLinePrefixActive(this.view.editor, PREFIX_RULES.task),
    });
    this.addButton(root, {
      id: "quote",
      icon: "quote",
      label: this.t.blockquote,
      action: () => this.withEditor((editor) => toggleLinePrefix(editor, PREFIX_RULES.quote)),
      isActive: () => isLinePrefixActive(this.view.editor, PREFIX_RULES.quote),
    });
  }

  private buildInsertGroup(root: HTMLElement): void {
    this.addButton(root, {
      id: "link",
      icon: "link",
      label: this.t.insertLink,
      action: () => this.runCommand("editor:insert-link"),
    });
    this.addButton(root, {
      id: "wikilink",
      icon: "file-code-2",
      label: this.t.insertWikilink,
      action: () => this.runCommand("editor:insert-wikilink"),
    });
    this.addButton(root, {
      id: "attach",
      icon: "image",
      label: this.t.insertImage,
      action: () => this.runCommand("editor:attach-file"),
    });
    this.addButton(root, {
      id: "table",
      icon: "table-2",
      label: this.t.insertTable,
      action: () => this.runCommand("editor:insert-table"),
    });
  }

  private syncFormatPainterState(): void {
    ["format-painter", "floating-format-painter"].forEach((id) => {
      const button = this.buttons.get(id);
      if (!button) return;
      const active = this.copiedFormat !== null;
      const locked = active && this.formatPainterLocked;
      button.classList.toggle("is-active", active);
      button.classList.toggle("is-locked", locked);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  private clearFormatPainterTimer(): void {
    if (this.formatPainterTimer !== null) {
      window.clearTimeout(this.formatPainterTimer);
      this.formatPainterTimer = null;
    }
  }

  private resetFormatPainter(notify: boolean): void {
    this.clearFormatPainterTimer();
    const had = this.copiedFormat !== null;
    this.copiedFormat = null;
    this.formatPainterLocked = false;
    this.syncFormatPainterState();
    if (notify && had) new Notice(this.t.noticeFormatCancelled);
  }

  /**
   * 格式刷按钮点击：
   * 单击稍作延后（240ms）再执行，避免双击的第一下就把格式「用掉」——未复制则复制选中格式，
   * 已复制则应用一次；双击直接进入连续模式（未复制时先复制当前选区），锁定中双击/Esc 退出；
   * 锁定中带选区单击继续应用，不带选区单击退出。
   */
  private handleFormatPainterClick(event?: MouseEvent): void {
    const detail = event?.detail ?? 1;
    if (detail === 1) {
      this.clearFormatPainterTimer();
      this.formatPainterTimer = window.setTimeout(() => {
        this.formatPainterTimer = null;
        this.performFormatPainterClick();
      }, 240);
      return;
    }
    this.clearFormatPainterTimer();
    if (detail >= 2) {
      this.lockFormatPainter();
      return;
    }
    this.performFormatPainterClick();
  }

  private lockFormatPainter(): void {
    if (this.formatPainterLocked) {
      this.resetFormatPainter(true);
      return;
    }
    if (!this.copiedFormat) {
      const format = captureTextFormat(this.view.editor);
      if (!format) {
        new Notice(this.t.noticeSelectFormattedText);
        return;
      }
      this.copiedFormat = format;
    }
    this.formatPainterLocked = true;
    this.syncFormatPainterState();
    new Notice(this.t.noticeFormatLocked);
  }

  private performFormatPainterClick(): void {
    if (this.copiedFormat && this.formatPainterLocked) {
      if (!this.view.editor.getSelection()) {
        this.resetFormatPainter(true);
        return;
      }
      const format = this.copiedFormat;
      this.withEditor((editor) => applyTextFormat(editor, format));
      this.syncFormatPainterState();
      return;
    }
    this.toggleFormatPainter();
  }

  private toggleFormatPainter(): void {
    if (this.copiedFormat) {
      if (!this.view.editor.getSelection()) {
        new Notice(this.t.noticeSelectTextForFormat);
        return;
      }
      const format = this.copiedFormat;
      this.withEditor((editor) => applyTextFormat(editor, format));
      this.copiedFormat = null;
      this.formatPainterLocked = false;
      this.syncFormatPainterState();
      new Notice(this.t.noticeFormatApplied);
      return;
    }
    const format = captureTextFormat(this.view.editor);
    if (!format) {
      new Notice(this.t.noticeSelectFormattedText);
      return;
    }
    this.copiedFormat = format;
    this.formatPainterLocked = false;
    this.syncFormatPainterState();
    new Notice(this.t.noticeFormatCopied);
  }

  private buildUtilityGroup(root: HTMLElement): void {
    this.addButton(root, {
      id: "format-painter",
      icon: "paintbrush",
      label: this.t.formatPainter,
      action: (event) => this.handleFormatPainterClick(event),
    });
    this.addButton(root, {
      id: "clear",
      icon: "eraser",
      label: this.t.clearFormatting,
      action: () => this.withEditor((editor) => clearFormatting(editor)),
    });

    const details = createEl("details");
    details.className = "docflow-more";
    const summary = createEl("summary");
    summary.className = "docflow-toolbar-button";
    summary.setAttribute("aria-label", this.t.moreFormatting);
    summary.addEventListener("mousedown", (event) => event.preventDefault());
    setIcon(summary, "more-horizontal");
    const arrow = createSpan();
    arrow.className = "docflow-dropdown-arrow";
    setIcon(arrow, "chevron-down");
    summary.appendChild(arrow);
    details.appendChild(summary);

    const menu = createDiv();
    menu.className = "docflow-more-menu";
    menu.appendChild(
      this.makeMenuButton("code-block", "square-code", this.t.codeBlock, () =>
        this.withEditor((editor) => toggleCodeBlock(editor, this.t.placeholderCode)),
      ),
    );
    menu.appendChild(
      this.makeMenuButton("callout", "quote", this.t.callout, () =>
        this.withEditor((editor) =>
          insertCallout(editor, this.t.placeholderCallout, this.t.calloutTitle),
        ),
      ),
    );
    menu.appendChild(
      this.makeMenuButton("divider", "minus", this.t.divider, () => this.withEditor(insertDivider)),
    );
    menu.appendChild(
      this.makeMenuButton("indent", "indent-increase", this.t.increaseIndent, () =>
        this.withEditor(indentListLines),
      ),
    );
    menu.appendChild(
      this.makeMenuButton("outdent", "indent-decrease", this.t.decreaseIndent, () =>
        this.withEditor(outdentListLines),
      ),
    );
    menu.appendChild(
      this.makeMenuButton("superscript", "superscript", this.t.superscript, () =>
        this.withEditor((editor) => toggleHtmlTag(editor, "sup", this.t.placeholderSuperscript)),
      ),
    );
    menu.appendChild(
      this.makeMenuButton("subscript", "subscript", this.t.subscript, () =>
        this.withEditor((editor) => toggleHtmlTag(editor, "sub", this.t.placeholderSubscript)),
      ),
    );
    menu.appendChild(
      this.makeMenuButton("insert-date", "calendar-days", this.t.insertDate, () =>
        this.withEditor((editor) => insertDateTime(editor, "date")),
      ),
    );
    menu.appendChild(
      this.makeMenuButton("insert-time", "clock", this.t.insertTime, () =>
        this.withEditor((editor) => insertDateTime(editor, "time")),
      ),
    );
    menu.appendChild(
      this.makeMenuButton("insert-footnote", "pencil", this.t.insertFootnote, () =>
        this.withEditor((editor) => insertFootnote(editor, this.t.placeholderFootnote)),
      ),
    );
    menu.appendChild(
      this.makeMenuButton("toggle-comment", "comment", this.t.toggleComment, () =>
        this.withEditor((editor) => toggleComment(editor, this.t.placeholderComment)),
      ),
    );
    menu.appendChild(
      this.makeMenuButton("remove-link", "unlink", this.t.removeLink, () => this.withEditor(removeLink)),
    );
    const helpSeparator = createDiv({ cls: "docflow-more-separator" });
    helpSeparator.setAttribute("aria-hidden", "true");
    menu.appendChild(helpSeparator);
    menu.appendChild(
      this.makeMenuButton("help", "book-open", this.t.helpMenuLabel, () => this.openHelp()),
    );
    details.appendChild(menu);
    this.registerItem("top", "more", details);
    root.appendChild(details);
    this.advancedMenu = details;

    const onPointerDown = (event: PointerEvent) => {
      if (!details.contains(event.target as Node)) details.open = false;
    };
    this.doc.addEventListener("pointerdown", onPointerDown);
    this.cleanup.push(() => this.doc.removeEventListener("pointerdown", onPointerDown));
  }

  private addButton(root: HTMLElement, spec: ButtonSpec): void {
    const button = createEl("button");
    button.type = "button";
    button.className = "docflow-toolbar-button";
    button.dataset.command = spec.id;
    button.dataset.baseLabel = spec.label;
    button.setAttribute("aria-label", spec.label);
    button.setAttribute("aria-pressed", "false");
    setIcon(button, spec.icon);
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", (event) => {
      spec.action(event);
      this.update(true);
    });
    const area: "top" | "float" = root === this.floatingRoot ? "float" : "top";
    this.registerItem(area, spec.id, button);
    this.buttons.set(spec.id, button);
    this.buttonSpecs.set(spec.id, spec);
    root.appendChild(button);
  }

  private makeMenuButton(
    id: string,
    icon: string,
    label: string,
    action: () => void,
  ): HTMLButtonElement {
    const button = createEl("button");
    button.type = "button";
    button.className = "docflow-menu-button";
    button.dataset.command = id;
    button.dataset.baseLabel = label;
    button.setAttribute("aria-label", label);
    setIcon(button, icon);
    const text = createSpan();
    text.textContent = label;
    button.appendChild(text);
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => {
      action();
      if (this.advancedMenu) this.advancedMenu.open = false;
      this.update(true);
    });
    return button;
  }

  // ── 公开给命令系统的入口 ─────────────────────────────────────────────

  getColorValue(channel: ColorChannel): string {
    return this.colorValues[channel];
  }

  applyCurrentTextColor(): void {
    this.withEditor((editor) => applyHtmlTextStyle(editor, { color: this.colorValues["text-color"] }));
    this.update(true);
  }

  applyCurrentHighlightColor(): void {
    const color = this.colorValues.highlighter;
    this.withEditor((editor) => {
      if (color.toLowerCase() === DEFAULT_COLOR_VALUE.highlighter) {
        toggleInlineFormat(editor, "==", this.t.placeholderHighlight);
      } else {
        applyHtmlTextStyle(editor, { backgroundColor: color });
      }
    });
    this.update(true);
  }

  toggleFormatPainterFromCommand(): void {
    this.toggleFormatPainter();
    this.update(true);
  }

  // ── 快捷键提示 ─────────────────────────────────────────────────────

  private hotkeyManager(): HotkeyManagerLike | null {
    const app = this.app as unknown as { hotkeyManager?: HotkeyManagerLike };
    return app.hotkeyManager ?? null;
  }

  private formatHotkey(hotkey: Hotkey): string {
    const isMac = Platform.isMacOS;
    const modifiers = (hotkey.modifiers ?? []).map((modifier) => {
      switch (modifier) {
        case "Mod":
          return isMac ? "⌘" : "Ctrl";
        case "Ctrl":
          return "Ctrl";
        case "Alt":
          return isMac ? "⌥" : "Alt";
        case "Shift":
          return isMac ? "⇧" : "Shift";
        case "Meta":
          return isMac ? "⌘" : "Win";
        default:
          return String(modifier);
      }
    });
    const key = hotkey.key.length === 1 ? hotkey.key.toUpperCase() : hotkey.key;
    return [...modifiers, key].join(isMac ? "" : "+");
  }

  /** 按钮悬停提示追加已绑定的快捷键（读取 Obsidian hotkeyManager）。 */
  refreshHotkeyHints(): void {
    const manager = this.hotkeyManager();
    const containers = [this.root, this.floatingRoot].filter((el): el is HTMLDivElement => Boolean(el));
    for (const container of containers) {
      container.querySelectorAll<HTMLElement>("[data-command]").forEach((el) => {
        const commandKey = HOTKEY_COMMAND_BY_BUTTON[el.dataset.command ?? ""];
        if (!commandKey) return;
        const base = el.dataset.baseLabel ?? el.getAttribute("aria-label") ?? "";
        el.dataset.baseLabel = base;
        let hint = "";
        try {
          const hotkeys = manager?.getHotkeys?.(`docflow-toolbar:${commandKey}`) ?? [];
          if (hotkeys.length > 0) hint = ` (${this.formatHotkey(hotkeys[0])})`;
        } catch {
          hint = "";
        }
        el.setAttribute("aria-label", `${base}${hint}`);
      });
    }
  }

  private withEditor(action: (editor: Editor) => void): void {
    const editor = this.view.editor;
    if (this.savedSelection) {
      const currentFrom = editor.getCursor("from");
      const currentTo = editor.getCursor("to");
      if (
        !this.samePosition(currentFrom, this.savedSelection.from) ||
        !this.samePosition(currentTo, this.savedSelection.to)
      ) {
        editor.setSelection(this.savedSelection.from, this.savedSelection.to);
      }
    }
    action(editor);
    this.captureSelection(true);
  }

  private captureSelection(force = false): void {
    const editor = this.view.editor;
    this.savedSelection = {
      from: { ...editor.getCursor("from") },
      to: { ...editor.getCursor("to") },
    };
    this.update(force);
  }

  private samePosition(a: { line: number; ch: number }, b: { line: number; ch: number }): boolean {
    return a.line === b.line && a.ch === b.ch;
  }

  private bindEditorEvents(): void {
    const scheduleUpdate = () => {
      const activeElement = this.doc.activeElement;
      if (
        (activeElement && this.root?.contains(activeElement)) ||
        (activeElement && this.floatingRoot?.contains(activeElement))
      ) return;
      this.captureSelection();
    };
    const events: Array<keyof HTMLElementEventMap> = ["input", "keyup", "mouseup", "click"];
    events.forEach((eventName) => {
      this.view.contentEl.addEventListener(eventName, scheduleUpdate);
      this.cleanup.push(() => this.view.contentEl.removeEventListener(eventName, scheduleUpdate));
    });

    this.doc.addEventListener("selectionchange", scheduleUpdate);
    this.cleanup.push(() => this.doc.removeEventListener("selectionchange", scheduleUpdate));

    const cancelFormatPainter = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !this.copiedFormat) return;
      this.resetFormatPainter(true);
    };
    this.doc.addEventListener("keydown", cancelFormatPainter);
    this.cleanup.push(() => this.doc.removeEventListener("keydown", cancelFormatPainter));

    const repositionFloatingToolbar = () => this.positionFloatingToolbar();
    this.win.addEventListener("scroll", repositionFloatingToolbar, true);
    this.cleanup.push(() => this.win.removeEventListener("scroll", repositionFloatingToolbar, true));

    const onWindowResize = () => {
      this.reflowOverflow();
      if (!this.floatingRoot || this.floatingRoot.hidden) return;
      this.floatLayoutKey = "";
      this.updateFloatingToolbar();
    };
    this.win.addEventListener("resize", onWindowResize);
    this.cleanup.push(() => this.win.removeEventListener("resize", onWindowResize));

    const onWindowFocus = () => this.refreshHotkeyHints();
    this.win.addEventListener("focus", onWindowFocus);
    this.cleanup.push(() => this.win.removeEventListener("focus", onWindowFocus));

    // 弹窗（帮助 / 欢迎 / 命令面板 / 旧版设置弹窗）打开或关闭时，立即收起或恢复浮动工具栏。
    const modalObserver = new MutationObserver(() => this.updateFloatingToolbar());
    modalObserver.observe(this.doc.body, { childList: true });
    this.cleanup.push(() => modalObserver.disconnect());

    const manager = this.hotkeyManager();
    if (manager?.on) {
      try {
        const ref = manager.on("changed", () => this.refreshHotkeyHints());
        this.cleanup.push(() => {
          try {
            manager.offref?.(ref);
          } catch {
            // 忽略：窗口销毁后管理器可能已不可用
          }
        });
      } catch {
        // 旧版本没有该事件时忽略，靠窗口 focus 兜底刷新
      }
    }
  }
}

