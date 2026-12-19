import type { App, Editor, MarkdownView } from "obsidian";
import { Notice, setIcon } from "obsidian";
import {
  PREFIX_RULES,
  applyHtmlTextStyle,
  applyTextFormat,
  captureTextFormat,
  clearFormatting,
  clearHighlightFormatting,
  clearHtmlTextStyle,
  clearHtmlTextStyleProperty,
  getHeadingLevel,
  getHtmlFontSize,
  type CopiedTextFormat,
  indentListLines,
  insertCallout,
  insertDateTime,
  insertDivider,
  insertFootnote,
  outdentListLines,
  removeLink,
  isInlineFormatActive,
  isLinePrefixActive,
  setHeading,
  toggleComment,
  toggleBold,
  toggleCodeBlock,
  toggleHtmlTag,
  toggleInlineFormat,
  toggleLinePrefix,
} from "./formatting";

export interface DocToolbarSettings {
  iconSize: number;
  compact: boolean;
  sticky: boolean;
  showAdvanced: boolean;
  htmlEnhanced: boolean;
  selectionToolbar: boolean;
}

interface ButtonSpec {
  id: string;
  icon: string;
  label: string;
  action: () => void;
  isActive?: () => boolean;
}

type ColorPreset = [color: string, name: string];

const TEXT_COLOR_PRESETS: ColorPreset[] = [
  // 基础色
  ["#000000", "纯黑"], ["#404040", "深灰"], ["#808080", "中灰"], ["#bfbfbf", "浅灰"], ["#ffffff", "白色"],
  // 红色
  ["#800000", "深红"], ["#c00000", "深红 2"], ["#ff0000", "红色"], ["#ff6666", "浅红"], ["#ffc7ce", "淡红"],
  // 橙色
  ["#833c0c", "深棕"], ["#c55a11", "棕色"], ["#ed7d31", "橙色"], ["#f4b183", "浅橙"], ["#fce4d6", "淡橙"],
  // 黄色
  ["#806000", "深金"], ["#bf9000", "金色"], ["#ffc000", "金黄"], ["#ffd966", "浅黄"], ["#fff2cc", "淡黄"],
  // 绿色
  ["#375623", "深绿"], ["#548235", "草绿"], ["#70ad47", "绿色"], ["#a9d18e", "浅绿"], ["#e2f0d9", "淡绿"],
  // 青色
  ["#006666", "深青"], ["#008080", "青色"], ["#00b0f0", "天蓝"], ["#9fe6e6", "浅青"], ["#ddf5f5", "淡青"],
  // 蓝色
  ["#002060", "深蓝"], ["#0070c0", "蓝色"], ["#3370ff", "亮蓝"], ["#9dc3e6", "浅蓝"], ["#ddebf7", "淡蓝"],
  // 紫色
  ["#3f3151", "深紫"], ["#7030a0", "紫色"], ["#9b59b6", "紫罗兰"], ["#c9b2e8", "浅紫"], ["#e9e1f5", "淡紫"],
  // 粉色
  ["#7f274f", "深粉"], ["#c2185b", "玫红"], ["#ff4fa3", "粉色"], ["#f4a7c3", "浅粉"], ["#fce4ec", "淡粉"],
  // 棕色
  ["#4d2600", "深棕"], ["#7f6000", "咖啡"], ["#a67c52", "卡其"], ["#d6b656", "沙金"], ["#f5e6ca", "米色"],
  // 深色
  ["#1f1f1f", "炭黑"], ["#333399", "藏青"], ["#004d40", "墨绿"], ["#5d4037", "深褐"], ["#263238", "石板灰"],
  // 其他
  ["#00a86b", "翡翠绿"], ["#00ced1", "宝石青"], ["#4169e1", "宝蓝"], ["#daa520", "金菊黄"], ["#f5f5f5", "雪白"],
];

const HIGHLIGHT_COLOR_PRESETS: ColorPreset[] = [
  ["#ffff00", "亮黄"], ["#ffd966", "金黄"], ["#fff2cc", "淡黄"], ["#fce4d6", "浅橙"],
  ["#ffc7ce", "浅红"], ["#f4a7c3", "浅粉"], ["#e9e1f5", "浅紫"], ["#ddebf7", "浅蓝"],
  ["#ddf5f5", "浅青"], ["#e2f0d9", "浅绿"], ["#d9d9d9", "浅灰"], ["#1f2329", "深灰"],
];

const RECENT_COLORS = new Map<string, string[]>();
const MAX_RECENT_COLORS = 6;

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
type ColorChannel = "text-color" | "highlighter";
const DEFAULT_COLOR_VALUE: Record<ColorChannel, string> = {
  "text-color": "#ff0000",
  highlighter: "#ffff00",
};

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
  private htmlStyleGroup: HTMLDivElement | null = null;
  private advancedMenu: HTMLDetailsElement | null = null;
  private highlightButton: HTMLButtonElement | null = null;
  private floatingRoot: HTMLDivElement | null = null;
  private floatingColorControl: HTMLDivElement | null = null;
  /** 每条色道的当前色：顶栏与悬浮气泡的「当前色」共用这一份，任一处选色后同步各自色条。 */
  private colorValues: Record<ColorChannel, string> = { ...DEFAULT_COLOR_VALUE };
  /** 每条色道在所有控件里注册的色条元素，选色/恢复默认时统一刷新。 */
  private colorPreviews: Record<ColorChannel, Set<HTMLElement>> = {
    "text-color": new Set(),
    highlighter: new Set(),
  };
  private buttons = new Map<string, HTMLButtonElement>();
  private copiedFormat: CopiedTextFormat | null = null;
  private cleanup: Array<() => void> = [];
  private savedSelection: { from: { line: number; ch: number }; to: { line: number; ch: number } } | null = null;
  private overflowRow: HTMLDivElement | null = null;
  private overflowOrder: HTMLElement[] = [];
  private overflowAnchors = new Map<HTMLElement, Comment>();
  private overflowObserver: ResizeObserver | null = null;

  constructor(
    private readonly view: MarkdownView,
    private readonly app: App,
    private settings: DocToolbarSettings,
    private readonly runCommand: (commandId: string) => void,
  ) {}

  mount(): boolean {
    if (this.root || !this.view.contentEl.querySelector(".cm-editor")) return false;

    const root = document.createElement("div");
    root.className = "docflow-toolbar";
    root.setAttribute("role", "toolbar");
    root.setAttribute("aria-label", "DocFlow 文档编辑工具栏");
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
    this.applySettings(this.settings);
    this.bindEditorEvents();
    this.update();
    return true;
  }

  destroy(): void {
    this.cleanup.forEach((dispose) => dispose());
    this.cleanup = [];
    this.overflowObserver?.disconnect();
    this.overflowObserver = null;
    this.overflowAnchors.clear();
    this.overflowOrder = [];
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
    this.htmlStyleGroup = null;
    this.advancedMenu = null;
    this.floatingRoot?.remove();
    this.floatingRoot = null;
    this.floatingColorControl = null;
    this.colorValues = { ...DEFAULT_COLOR_VALUE };
    this.colorPreviews = { "text-color": new Set(), highlighter: new Set() };
    this.buttons.clear();
    this.view.contentEl.removeClass("docflow-editor");
  }

  applySettings(settings: DocToolbarSettings): void {
    this.settings = settings;
    if (!this.root) return;
    this.root.classList.toggle("docflow-compact", settings.compact);
    this.root.classList.toggle("docflow-static", !settings.sticky);
    this.root.style.setProperty("--docflow-icon-size", `${settings.iconSize}px`);
    if (this.htmlStyleGroup) this.htmlStyleGroup.hidden = !settings.htmlEnhanced;
    if (this.advancedMenu) this.advancedMenu.hidden = !settings.showAdvanced;
    // HTML 模式下由合并按钮同时负责高亮和背景色；普通模式保留原生高亮按钮。
    if (this.highlightButton) this.highlightButton.hidden = settings.htmlEnhanced;
    if (this.floatingRoot) this.floatingRoot.hidden = !settings.selectionToolbar || !this.view.editor.getSelection();
    if (this.floatingColorControl) this.floatingColorControl.hidden = !settings.htmlEnhanced;
    if (settings.selectionToolbar && this.view.editor.getSelection()) this.positionFloatingToolbar();
    this.reflowOverflow();
  }

  /**
   * 顶栏保持单行：容器变窄时，从右向左把普通按钮折叠进「更多」菜单的溢出行。
   * 复杂控件（标题下拉、颜色控件、更多按钮本身）始终保留在顶栏。
   */
  private setupOverflow(root: HTMLElement): void {
    const menu = this.advancedMenu?.querySelector<HTMLElement>(".docflow-more-menu");
    if (!menu) return;

    const row = document.createElement("div");
    row.className = "docflow-overflow-row";
    menu.insertBefore(row, menu.firstChild);
    this.overflowRow = row;

    // 只有顶栏的直接子 button 参与折叠；撤销/重做、summary、select、div 始终常驻。
    const keepCommands = new Set(["undo", "redo"]);
    const candidates = Array.from(root.children).filter(
      (el): el is HTMLButtonElement =>
        el instanceof HTMLButtonElement && !keepCommands.has(el.dataset.command ?? ""),
    );
    this.overflowOrder = candidates;
    candidates.forEach((el) => {
      const anchor = document.createComment("docflow-overflow-slot");
      el.parentNode?.insertBefore(anchor, el);
      this.overflowAnchors.set(el, anchor);
    });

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
    requestAnimationFrame(() => this.reflowOverflow());
    this.reflowOverflow();
  }

  private reflowOverflow(): void {
    const root = this.root;
    const row = this.overflowRow;
    if (!root || !row) return;
    // 容器宽度未就绪时不折叠，避免把所有按钮误塞进溢出菜单。
    if (root.clientWidth <= 0) return;

    // 先全部归位，再按当前宽度重新计算，保证放大窗口时能恢复。
    for (const el of this.overflowOrder) {
      if (el.parentElement !== row) continue;
      const anchor = this.overflowAnchors.get(el);
      if (anchor?.parentNode) anchor.parentNode.insertBefore(el, anchor.nextSibling);
    }
    root.querySelectorAll<HTMLElement>(".docflow-separator").forEach((sep) => {
      sep.hidden = false;
    });

    const fits = () => root.scrollWidth <= root.clientWidth + 1;
    if (fits()) return;

    for (let i = this.overflowOrder.length - 1; i >= 0; i -= 1) {
      if (fits()) break;
      row.insertBefore(this.overflowOrder[i], row.firstChild);
    }

    // 隐藏折叠后悬空的分隔留白。
    const children = Array.from(root.children);
    children.forEach((child, index) => {
      if (!child.classList.contains("docflow-separator")) return;
      const next = children[index + 1] as HTMLElement | undefined;
      if (!next || next.hidden || next.classList.contains("docflow-separator")) {
        (child as HTMLElement).hidden = true;
      }
    });
  }

  update(): void {
    if (!this.root) return;
    const editor = this.view.editor;

    this.syncHeadingControl(getHeadingLevel(editor));
    this.syncFontSizeControl(editor);

    this.buttons.forEach((button, id) => {
      const spec = this.buttonSpecs.get(id);
      const active = spec?.isActive?.() ?? false;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    this.syncFormatPainterState();
    this.updateFloatingToolbar();
  }

  private buttonSpecs = new Map<string, ButtonSpec>();

  private buildHistoryGroup(root: HTMLElement): void {
    this.addGroup(root);
    this.addButton(root, {
      id: "undo",
      icon: "undo-2",
      label: "撤销",
      action: () => this.withEditor((editor) => {
        editor.focus();
        editor.undo();
      }),
    });
    this.addButton(root, {
      id: "redo",
      icon: "redo-2",
      label: "重做",
      action: () => this.withEditor((editor) => {
        editor.focus();
        editor.redo();
      }),
    });
  }

  private buildStyleGroup(root: HTMLElement): void {
    this.addGroup(root);
    const control = document.createElement("div");
    control.className = "docflow-heading-control";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "docflow-heading-trigger";
    trigger.setAttribute("aria-label", "段落样式");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.addEventListener("mousedown", (event) => event.preventDefault());

    const currentLabel = document.createElement("span");
    currentLabel.className = "docflow-heading-current";
    currentLabel.textContent = "正文";
    const arrow = document.createElement("span");
    arrow.className = "docflow-dropdown-arrow";
    arrow.setAttribute("aria-hidden", "true");
    setIcon(arrow, "chevron-down");
    trigger.append(currentLabel, arrow);

    const menu = document.createElement("div");
    menu.className = "docflow-heading-menu";
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", "段落样式");

    const options: Array<[number, string]> = [
      [0, "正文"],
      [1, "标题 1"],
      [2, "标题 2"],
      [3, "标题 3"],
      [4, "标题 4"],
      [5, "标题 5"],
      [6, "标题 6"],
    ];
    options.forEach(([value, label]) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "docflow-heading-option";
      item.dataset.level = String(value);
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", "false");
      item.addEventListener("mousedown", (event) => event.preventDefault());

      const preview = document.createElement("span");
      preview.className = `docflow-heading-preview docflow-heading-preview-${value}`;
      preview.textContent = label;
      item.appendChild(preview);

      const check = document.createElement("span");
      check.className = "docflow-heading-check";
      check.setAttribute("aria-hidden", "true");
      setIcon(check, "check");
      item.appendChild(check);

      item.addEventListener("click", () => {
        this.withEditor((editor) => setHeading(editor, value));
        this.setHeadingOpen(false);
      });
      menu.appendChild(item);
    });

    const setOpen = (open: boolean) => {
      control.classList.toggle("is-open", open);
      trigger.setAttribute("aria-expanded", String(open));
    };
    trigger.addEventListener("click", () => setOpen(!control.classList.contains("is-open")));
    control.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setOpen(false);
    });
    const onPointerDown = (event: PointerEvent) => {
      if (!control.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    this.cleanup.push(() => document.removeEventListener("pointerdown", onPointerDown));

    control.append(trigger, menu);
    root.appendChild(control);
    this.headingControl = control;
    this.headingTrigger = trigger;
    this.headingCurrentLabel = currentLabel;
    this.headingMenu = menu;
  }

  /** 根据当前光标所在段落级别，同步自定义下拉的显示文字与选中项。 */
  private syncHeadingControl(level: number): void {
    const labels = ["正文", "标题 1", "标题 2", "标题 3", "标题 4", "标题 5", "标题 6"];
    if (this.headingCurrentLabel) this.headingCurrentLabel.textContent = labels[level] ?? "正文";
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
      explicit === null ? `${level > 0 ? `标题 ${level}` : "正文"}参考字号 ${value}` : `字号 ${value}`,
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
        const item = document.createElement("button");
        item.type = "button";
        item.className = "docflow-heading-option";
        item.dataset.size = value;
        item.dataset.dynamic = "true";
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", "false");
        item.addEventListener("mousedown", (event) => event.preventDefault());

        const preview = document.createElement("span");
        preview.className = "docflow-size-preview";
        preview.textContent = value;
        item.appendChild(preview);

        const check = document.createElement("span");
        check.className = "docflow-heading-check";
        check.setAttribute("aria-hidden", "true");
        setIcon(check, "check");
        item.appendChild(check);
        item.addEventListener("click", () => {
          this.applyFontSizeChoice(value);
          this.fontSizeControl?.classList.remove("is-open");
          this.fontSizeTrigger?.setAttribute("aria-expanded", "false");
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
    const root = document.createElement("div");
    root.className = "docflow-floating-toolbar";
    root.setAttribute("role", "toolbar");
    root.setAttribute("aria-label", "选中文字格式");
    root.hidden = true;
    this.floatingRoot = root;

    this.addButton(root, {
      id: "floating-bold",
      icon: "bold",
      label: "加粗",
      action: () => this.withEditor((editor) => toggleBold(editor)),
      isActive: () => isInlineFormatActive(this.view.editor, "**"),
    });
    this.addButton(root, {
      id: "floating-italic",
      icon: "italic",
      label: "斜体",
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "_", "斜体文本")),
      isActive: () => isInlineFormatActive(this.view.editor, "_"),
    });
    this.addButton(root, {
      id: "floating-underline",
      icon: "underline",
      label: "下划线",
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "<u>", "下划线文本")),
      isActive: () => isInlineFormatActive(this.view.editor, "<u>"),
    });
    const colorControl = this.makeColorControl("字体颜色", "text-color", TEXT_COLOR_PRESETS, (color) => {
      this.withEditor((editor) => applyHtmlTextStyle(editor, { color }));
    });
    root.appendChild(colorControl);
    this.floatingColorControl = colorControl;
    root.appendChild(this.makeHighlightControl());
    this.addButton(root, {
      id: "floating-link",
      icon: "link",
      label: "插入链接",
      action: () => this.runCommand("editor:insert-link"),
    });
    this.addButton(root, {
      id: "floating-wikilink",
      icon: "file-code-2",
      label: "插入双链",
      action: () => this.runCommand("editor:insert-wikilink"),
    });
    this.addButton(root, {
      id: "floating-format-painter",
      icon: "paintbrush",
      label: "格式刷",
      action: () => this.toggleFormatPainter(),
    });
    this.addButton(root, {
      id: "floating-clear",
      icon: "eraser",
      label: "清除格式",
      action: () => this.withEditor((editor) => clearFormatting(editor)),
    });

    document.body.appendChild(root);
  }

  private updateFloatingToolbar(): void {
    const root = this.floatingRoot;
    if (!root) return;
    if (!this.settings.selectionToolbar || !this.view.editor.getSelection()) {
      root.hidden = true;
      return;
    }
    root.hidden = false;
    this.positionFloatingToolbar();
  }

  private positionFloatingToolbar(): void {
    const root = this.floatingRoot;
    if (!root || root.hidden) return;
    const domSelection = window.getSelection();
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
    const gap = 8;
    const viewportPadding = 8;
    const selectionCenter = (selectionRect.left + selectionRect.right) / 2;
    const left = Math.max(
      viewportPadding,
      Math.min(window.innerWidth - width - viewportPadding, selectionCenter - width / 2),
    );
    let top = selectionRect.top - height - gap;
    let placement = "above";
    if (top < viewportPadding) {
      top = selectionRect.bottom + gap;
      placement = "below";
    }
    if (top + height > window.innerHeight - viewportPadding) {
      top = Math.max(viewportPadding, selectionRect.top - height - gap);
      placement = "above";
    }
    root.style.left = `${Math.round(left)}px`;
    root.style.top = `${Math.round(top)}px`;
    root.dataset.placement = placement;
  }

  /**
   * 字号下拉：与段落样式同款的自定义下拉（原生 select 的展开层无法定制样式，
   * 与段落样式、颜色下拉放在一起会明显不协调）。
   */
  private makeFontSizeControl(): HTMLDivElement {
    const control = document.createElement("div");
    control.className = "docflow-heading-control docflow-size-control";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "docflow-heading-trigger";
    trigger.setAttribute("aria-label", "字号");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.addEventListener("mousedown", (event) => event.preventDefault());

    const currentLabel = document.createElement("span");
    currentLabel.className = "docflow-heading-current";
    currentLabel.textContent = "字号";
    const arrow = document.createElement("span");
    arrow.className = "docflow-dropdown-arrow";
    arrow.setAttribute("aria-hidden", "true");
    setIcon(arrow, "chevron-down");
    trigger.append(currentLabel, arrow);

    const menu = document.createElement("div");
    menu.className = "docflow-heading-menu docflow-size-menu";
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", "字号");

    const setOpen = (open: boolean) => {
      control.classList.toggle("is-open", open);
      trigger.setAttribute("aria-expanded", String(open));
    };

    const appendOption = (value: string, label: string, dynamic = false): void => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "docflow-heading-option";
      item.dataset.size = value;
      if (dynamic) item.dataset.dynamic = "true";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", "false");
      item.addEventListener("mousedown", (event) => event.preventDefault());

      const preview = document.createElement("span");
      preview.className = "docflow-size-preview";
      preview.textContent = label;
      item.appendChild(preview);

      const check = document.createElement("span");
      check.className = "docflow-heading-check";
      check.setAttribute("aria-hidden", "true");
      setIcon(check, "check");
      item.appendChild(check);

      item.addEventListener("click", () => {
        this.applyFontSizeChoice(value);
        setOpen(false);
      });
      menu.appendChild(item);
    };

    appendOption("", "默认");
    FONT_SIZE_PRESETS.forEach((size) => appendOption(String(size), String(size)));

    trigger.addEventListener("click", () => setOpen(!control.classList.contains("is-open")));
    control.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setOpen(false);
    });
    const onPointerDown = (event: PointerEvent) => {
      if (!control.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    this.cleanup.push(() => document.removeEventListener("pointerdown", onPointerDown));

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
    this.addGroup(root);
    const group = document.createElement("div");
    group.className = "docflow-html-style-group";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "HTML 增强格式");

    group.appendChild(this.makeFontSizeControl());

    group.appendChild(this.makeColorControl("字体颜色", "text-color", TEXT_COLOR_PRESETS, (color) => {
      this.withEditor((editor) => applyHtmlTextStyle(editor, { color }));
    }));
    group.appendChild(this.makeHighlightControl());

    const clearButton = document.createElement("button");
    clearButton.type = "button";
    clearButton.className = "docflow-toolbar-button";
    clearButton.dataset.command = "clear-html-style";
    clearButton.setAttribute("aria-label", "移除 HTML 文字样式");
    clearButton.textContent = "A̸";
    clearButton.addEventListener("mousedown", (event) => event.preventDefault());
    clearButton.addEventListener("click", () => this.withEditor(clearHtmlTextStyle));
    group.appendChild(clearButton);

    root.appendChild(group);
    this.htmlStyleGroup = group;
  }

  /**
   * 把某个色条元素登记到色道：初始化成共享当前色，并在之后任意控件改色时统一刷新。
   * 顶栏与悬浮气泡各有一个同色道的控件，靠这里实现「一处选色，两处色条同步」。
   */
  private trackColorPreview(channel: ColorChannel, preview: HTMLElement): void {
    preview.style.backgroundColor = this.colorValues[channel];
    this.colorPreviews[channel].add(preview);
    this.cleanup.push(() => {
      this.colorPreviews[channel].delete(preview);
    });
  }

  /** 更新色道当前色，并同步所有已登记的色条（顶栏 + 悬浮气泡）。 */
  private setColorChannel(channel: ColorChannel, color: string): void {
    this.colorValues[channel] = color;
    this.colorPreviews[channel].forEach((preview) => {
      preview.style.backgroundColor = color;
    });
  }

  private closeColorPopup(details: HTMLElement): void {
    details.classList.remove("is-open");
    details.querySelectorAll("[aria-expanded]").forEach((el) => el.setAttribute("aria-expanded", "false"));
  }

  private makeColorControl(
    label: string,
    glyph: string,
    presets: ColorPreset[],
    onChange: (color: string) => void,
  ): HTMLDivElement {
    const channel: ColorChannel = "text-color";
    const initialColor = DEFAULT_COLOR_VALUE[channel];
    const details = this.makeColorPopup(label, glyph, this.colorValues[channel], () =>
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
    const initialColor = DEFAULT_COLOR_VALUE[channel];
    const details = this.makeColorPopup("高亮 / 背景颜色", "highlighter", this.colorValues[channel]);
    const palette = details.querySelector<HTMLElement>(".docflow-color-palette");
    const preview = details.querySelector<HTMLElement>(".docflow-color-preview");
    if (palette && preview) {
      this.trackColorPreview(channel, preview);
      const renderPalette = () => {
        palette.empty();
        this.appendColorSection(
          palette,
          "高亮 / 背景颜色",
          HIGHLIGHT_COLOR_PRESETS,
          (color) => {
            this.setColorChannel(channel, color);
            this.withEditor((editor) => {
              if (color.toLowerCase() === initialColor) {
                toggleInlineFormat(editor, "==", "高亮文本");
              } else {
                applyHtmlTextStyle(editor, { backgroundColor: color });
              }
            });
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
    const details = document.createElement("div");
    details.className = "docflow-color-control";
    const split = document.createElement("div");
    split.className = "docflow-color-split";

    const mainButton = document.createElement("button");
    mainButton.type = "button";
    mainButton.className = "docflow-toolbar-button docflow-color-main";
    mainButton.setAttribute("aria-label", onMainClick ? `${label}：应用当前颜色` : label);
    if (onMainClick) mainButton.removeAttribute("aria-expanded");
    else mainButton.setAttribute("aria-expanded", "false");
    mainButton.addEventListener("mousedown", (event) => event.preventDefault());

    const glyphEl = document.createElement("span");
    glyphEl.className = glyph === "text-color" ? "docflow-color-glyph docflow-text-color-glyph" : "docflow-color-glyph";
    glyphEl.setAttribute("aria-hidden", "true");
    if (glyph === "text-color") {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      const outline = document.createElementNS("http://www.w3.org/2000/svg", "path");
      outline.setAttribute("d", "M4 20 12 4l8 16");
      const crossbar = document.createElementNS("http://www.w3.org/2000/svg", "path");
      crossbar.setAttribute("d", "M7.5 14h9");
      svg.append(outline, crossbar);
      glyphEl.appendChild(svg);
    } else {
      setIcon(glyphEl, glyph as Parameters<typeof setIcon>[1]);
    }
    mainButton.appendChild(glyphEl);
    const preview = document.createElement("span");
    preview.className = "docflow-color-preview";
    preview.style.backgroundColor = initialColor;
    mainButton.appendChild(preview);

    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "docflow-color-toggle";
    toggleButton.setAttribute("aria-label", `展开${label}`);
    toggleButton.setAttribute("aria-expanded", "false");
    toggleButton.addEventListener("mousedown", (event) => event.preventDefault());
    const arrow = document.createElement("span");
    arrow.className = "docflow-dropdown-arrow docflow-color-arrow";
    arrow.setAttribute("aria-hidden", "true");
    setIcon(arrow, "chevron-down");
    toggleButton.appendChild(arrow);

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
    details.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setOpen(false);
    });

    split.append(mainButton, toggleButton);
    details.appendChild(split);
    const palette = document.createElement("div");
    palette.className = "docflow-color-palette";
    details.appendChild(palette);
    const onPointerDown = (event: PointerEvent) => {
      if (!details.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    this.cleanup.push(() => document.removeEventListener("pointerdown", onPointerDown));
    return details;
  }

  private appendColorSection(
    palette: HTMLElement,
    label: string,
    presets: ColorPreset[],
    onSelect: (color: string) => void,
    onReset: () => void,
  ): void {
    const addSwatch = (grid: HTMLElement, color: string, name: string) => {
      const swatch = document.createElement("button");
      swatch.type = "button";
      swatch.className = "docflow-color-swatch";
      swatch.style.backgroundColor = color;
      swatch.title = name;
      swatch.setAttribute("aria-label", `${label}：${name}`);
      swatch.addEventListener("mousedown", (event) => event.preventDefault());
      swatch.addEventListener("click", () => {
        this.rememberRecentColor(label, color);
        onSelect(color);
      });
      grid.appendChild(swatch);
    };

    const recentColors = RECENT_COLORS.get(label) ?? [];
    if (recentColors.length > 0) {
      const recentSection = document.createElement("div");
      recentSection.className = "docflow-color-section docflow-recent-colors";
      const recentTitle = document.createElement("div");
      recentTitle.className = "docflow-color-section-title";
      recentTitle.textContent = "最近使用";
      recentSection.appendChild(recentTitle);
      const recentGrid = document.createElement("div");
      recentGrid.className = "docflow-color-grid";
      recentColors.forEach((color) => addSwatch(recentGrid, color, color));
      recentSection.appendChild(recentGrid);
      palette.appendChild(recentSection);
    }

    const section = document.createElement("div");
    section.className = "docflow-color-section";
    const title = document.createElement("div");
    title.className = "docflow-color-section-title";
    title.textContent = label;
    section.appendChild(title);
    const grid = document.createElement("div");
    grid.className = "docflow-color-grid";
    presets.forEach(([color, name]) => addSwatch(grid, color, name));
    section.appendChild(grid);
    const customLabel = document.createElement("label");
    customLabel.className = "docflow-custom-color";
    const customText = document.createElement("span");
    customText.textContent = "自定义";
    customLabel.appendChild(customText);
    const input = document.createElement("input");
    input.type = "color";
    input.value = presets[0]?.[0] ?? "#ffff00";
    input.className = "docflow-color-input";
    input.setAttribute("aria-label", `${label}：自定义颜色`);
    input.addEventListener("change", () => {
      this.rememberRecentColor(label, input.value);
      onSelect(input.value);
    });
    customLabel.appendChild(input);
    section.appendChild(customLabel);

    const resetButton = document.createElement("button");
    resetButton.type = "button";
    resetButton.className = "docflow-color-reset";
    resetButton.textContent = "恢复默认";
    resetButton.setAttribute("aria-label", `${label}：恢复默认`);
    resetButton.addEventListener("mousedown", (event) => event.preventDefault());
    resetButton.addEventListener("click", onReset);
    section.appendChild(resetButton);
    palette.appendChild(section);
  }

  private rememberRecentColor(label: string, color: string): void {
    const normalized = color.toLowerCase();
    const recent = [normalized, ...(RECENT_COLORS.get(label) ?? []).filter((item) => item !== normalized)];
    RECENT_COLORS.set(label, recent.slice(0, MAX_RECENT_COLORS));
  }

  private buildInlineGroup(root: HTMLElement): void {
    this.addGroup(root);
    this.addButton(root, {
      id: "bold",
      icon: "bold",
      label: "加粗",
      action: () => this.withEditor((editor) => toggleBold(editor)),
      isActive: () => isInlineFormatActive(this.view.editor, "**"),
    });
    this.addButton(root, {
      id: "italic",
      icon: "italic",
      label: "斜体",
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "_", "斜体文本")),
      isActive: () => isInlineFormatActive(this.view.editor, "_"),
    });
    this.addButton(root, {
      id: "underline",
      icon: "underline",
      label: "下划线",
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "<u>", "下划线文本")),
      isActive: () => isInlineFormatActive(this.view.editor, "<u>"),
    });
    this.addButton(root, {
      id: "strike",
      icon: "strikethrough",
      label: "删除线",
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "~~", "删除线文本")),
      isActive: () => isInlineFormatActive(this.view.editor, "~~"),
    });
    this.addButton(root, {
      id: "highlight",
      icon: "highlighter",
      label: "高亮",
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "==", "高亮文本")),
      isActive: () => isInlineFormatActive(this.view.editor, "=="),
    });
    this.highlightButton = this.buttons.get("highlight") ?? null;
    this.addButton(root, {
      id: "inline-code",
      icon: "code",
      label: "行内代码",
      action: () => this.withEditor((editor) => toggleInlineFormat(editor, "`", "代码")),
      isActive: () => isInlineFormatActive(this.view.editor, "`"),
    });
  }

  private buildBlockGroup(root: HTMLElement): void {
    this.addGroup(root);
    this.addButton(root, {
      id: "bullet",
      icon: "list",
      label: "无序列表",
      action: () => this.withEditor((editor) => toggleLinePrefix(editor, PREFIX_RULES.bullet)),
      isActive: () => isLinePrefixActive(this.view.editor, PREFIX_RULES.bullet),
    });
    this.addButton(root, {
      id: "numbered",
      icon: "list-ordered",
      label: "有序列表",
      action: () => this.withEditor((editor) => toggleLinePrefix(editor, PREFIX_RULES.numbered)),
      isActive: () => isLinePrefixActive(this.view.editor, PREFIX_RULES.numbered),
    });
    this.addButton(root, {
      id: "task",
      icon: "list-checks",
      label: "待办列表",
      action: () => this.withEditor((editor) => toggleLinePrefix(editor, PREFIX_RULES.task)),
      isActive: () => isLinePrefixActive(this.view.editor, PREFIX_RULES.task),
    });
    this.addButton(root, {
      id: "quote",
      icon: "quote",
      label: "引用",
      action: () => this.withEditor((editor) => toggleLinePrefix(editor, PREFIX_RULES.quote)),
      isActive: () => isLinePrefixActive(this.view.editor, PREFIX_RULES.quote),
    });
  }

  private buildInsertGroup(root: HTMLElement): void {
    this.addGroup(root);
    this.addButton(root, {
      id: "link",
      icon: "link",
      label: "插入链接",
      action: () => this.runCommand("editor:insert-link"),
    });
    this.addButton(root, {
      id: "wikilink",
      icon: "file-code-2",
      label: "插入双链",
      action: () => this.runCommand("editor:insert-wikilink"),
    });
    this.addButton(root, {
      id: "attach",
      icon: "image",
      label: "插入图片或附件",
      action: () => this.runCommand("editor:attach-file"),
    });
    this.addButton(root, {
      id: "table",
      icon: "table-2",
      label: "插入表格",
      action: () => this.runCommand("editor:insert-table"),
    });
  }

  private syncFormatPainterState(): void {
    ["format-painter", "floating-format-painter"].forEach((id) => {
      const button = this.buttons.get(id);
      if (!button) return;
      const active = this.copiedFormat !== null;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  private toggleFormatPainter(): void {
    if (this.copiedFormat) {
      if (!this.view.editor.getSelection()) {
        new Notice("请先选中要应用格式的文字");
        return;
      }
      const format = this.copiedFormat;
      this.withEditor((editor) => applyTextFormat(editor, format));
      this.copiedFormat = null;
      this.syncFormatPainterState();
      new Notice("格式已应用");
      return;
    }
    const format = captureTextFormat(this.view.editor);
    if (!format) {
      new Notice("请先选中带有格式的文字，再点击格式刷");
      return;
    }
    this.copiedFormat = format;
    this.syncFormatPainterState();
    new Notice("格式已复制，请选中目标文字后再次点击格式刷");
  }

  private buildUtilityGroup(root: HTMLElement): void {
    this.addGroup(root);
    this.addButton(root, {
      id: "format-painter",
      icon: "paintbrush",
      label: "格式刷",
      action: () => this.toggleFormatPainter(),
    });
    this.addButton(root, {
      id: "clear",
      icon: "eraser",
      label: "清除格式",
      action: () => this.withEditor((editor) => clearFormatting(editor)),
    });

    const details = document.createElement("details");
    details.className = "docflow-more";
    const summary = document.createElement("summary");
    summary.className = "docflow-toolbar-button";
    summary.setAttribute("aria-label", "更多格式");
    setIcon(summary, "more-horizontal" as Parameters<typeof setIcon>[1]);
    const arrow = document.createElement("span");
    arrow.className = "docflow-dropdown-arrow";
    setIcon(arrow, "chevron-down");
    summary.appendChild(arrow);
    details.appendChild(summary);

    const menu = document.createElement("div");
    menu.className = "docflow-more-menu";
    menu.appendChild(this.makeMenuButton("code-block", "square-code", "代码块", () => this.withEditor(toggleCodeBlock)));
    menu.appendChild(this.makeMenuButton("callout", "quote", "提示框", () => this.withEditor(insertCallout)));
    menu.appendChild(this.makeMenuButton("divider", "minus", "分割线", () => this.withEditor(insertDivider)));
    menu.appendChild(this.makeMenuButton("indent", "indent-increase", "增加列表缩进", () => this.withEditor(indentListLines)));
    menu.appendChild(this.makeMenuButton("outdent", "indent-decrease", "减少列表缩进", () => this.withEditor(outdentListLines)));
    menu.appendChild(this.makeMenuButton("superscript", "superscript", "上标", () => this.withEditor((editor) => toggleHtmlTag(editor, "sup", "上标"))));
    menu.appendChild(this.makeMenuButton("subscript", "subscript", "下标", () => this.withEditor((editor) => toggleHtmlTag(editor, "sub", "下标"))));
    menu.appendChild(this.makeMenuButton("insert-date", "calendar-days", "插入日期", () => this.withEditor((editor) => insertDateTime(editor, "date"))));
    menu.appendChild(this.makeMenuButton("insert-time", "clock", "插入时间", () => this.withEditor((editor) => insertDateTime(editor, "time"))));
    menu.appendChild(this.makeMenuButton("insert-footnote", "pencil", "插入脚注", () => this.withEditor((editor) => insertFootnote(editor))));
    menu.appendChild(this.makeMenuButton("toggle-comment", "comment", "切换注释", () => this.withEditor((editor) => toggleComment(editor))));
    menu.appendChild(this.makeMenuButton("remove-link", "unlink", "移除链接", () => this.withEditor(removeLink)));
    details.appendChild(menu);
    root.appendChild(details);
    this.advancedMenu = details;

    const onPointerDown = (event: PointerEvent) => {
      if (!details.contains(event.target as Node)) details.open = false;
    };
    document.addEventListener("pointerdown", onPointerDown);
    this.cleanup.push(() => document.removeEventListener("pointerdown", onPointerDown));
  }

  private addGroup(root: HTMLElement): void {
    const separator = document.createElement("span");
    separator.className = "docflow-separator";
    separator.setAttribute("aria-hidden", "true");
    root.appendChild(separator);
  }

  private addButton(root: HTMLElement, spec: ButtonSpec): void {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "docflow-toolbar-button";
    button.dataset.command = spec.id;
    button.setAttribute("aria-label", spec.label);
    button.setAttribute("aria-pressed", "false");
    setIcon(button, spec.icon as Parameters<typeof setIcon>[1]);
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => {
      spec.action();
      this.update();
    });
    root.appendChild(button);
    this.buttons.set(spec.id, button);
    this.buttonSpecs.set(spec.id, spec);
  }

  private makeMenuButton(
    id: string,
    icon: string,
    label: string,
    action: () => void,
  ): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "docflow-menu-button";
    button.dataset.command = id;
    button.setAttribute("aria-label", label);
    setIcon(button, icon as Parameters<typeof setIcon>[1]);
    const text = document.createElement("span");
    text.textContent = label;
    button.appendChild(text);
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => {
      action();
      if (this.advancedMenu) this.advancedMenu.open = false;
      this.update();
    });
    return button;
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
    this.captureSelection();
  }

  private captureSelection(): void {
    const editor = this.view.editor;
    this.savedSelection = {
      from: { ...editor.getCursor("from") },
      to: { ...editor.getCursor("to") },
    };
    this.update();
  }

  private samePosition(a: { line: number; ch: number }, b: { line: number; ch: number }): boolean {
    return a.line === b.line && a.ch === b.ch;
  }

  private bindEditorEvents(): void {
    const scheduleUpdate = () => {
      const activeElement = document.activeElement;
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

    document.addEventListener("selectionchange", scheduleUpdate);
    this.cleanup.push(() => document.removeEventListener("selectionchange", scheduleUpdate));

    const cancelFormatPainter = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !this.copiedFormat) return;
      this.copiedFormat = null;
      this.update();
      new Notice("已取消格式刷");
    };
    document.addEventListener("keydown", cancelFormatPainter);
    this.cleanup.push(() => document.removeEventListener("keydown", cancelFormatPainter));

    const repositionFloatingToolbar = () => this.positionFloatingToolbar();
    window.addEventListener("scroll", repositionFloatingToolbar, true);
    window.addEventListener("resize", repositionFloatingToolbar);
    this.cleanup.push(() => window.removeEventListener("scroll", repositionFloatingToolbar, true));
    this.cleanup.push(() => window.removeEventListener("resize", repositionFloatingToolbar));
  }
}
