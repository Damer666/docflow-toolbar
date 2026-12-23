import { Setting, setIcon } from "obsidian";
import type { UiStrings } from "./i18n";
import {
  FLOAT_BUTTONS,
  TOP_BUTTONS,
  buttonLabel,
  catalogGroup,
  orderFor,
  visibleButtons,
  type ButtonCatalogItem,
  type ButtonPrefs,
  type ButtonPreset,
  type DocToolbarSettings,
} from "./settings";

export interface SettingsUiContext {
  readonly t: UiStrings;
  getSettings(): DocToolbarSettings;
  /** 修改设置并持久化、同步工具栏与预览（不整页重绘）。 */
  commit(patch: Partial<DocToolbarSettings>): Promise<void>;
  /** 应用按钮预设（整页重绘设置面板）。 */
  applyPreset(preset: ButtonPreset): Promise<void>;
  /** 只恢复默认按钮布局（整页重绘设置面板）。 */
  resetButtons(): Promise<void>;
  /** 恢复默认设置（整页重绘设置面板）。 */
  resetAll(): Promise<void>;
  remountToolbar(): void;
  /** 打开内置使用说明弹窗。 */
  openHelp(): void;
  /** 设置标签页登记预览宿主元素，之后设置变化时由标签页重绘预览。 */
  registerPreviewHost(host: HTMLElement): void;
}

const HTML_ONLY_IDS = new Set([
  "align",
  "size",
  "text-color",
  "highlight-bg",
  "clear-html-style",
  "floating-text-color",
  "floating-highlight-bg",
]);

function clonePrefs(prefs: ButtonPrefs): ButtonPrefs {
  return {
    topOrder: [...prefs.topOrder],
    topHidden: [...prefs.topHidden],
    floatOrder: [...prefs.floatOrder],
    floatHidden: [...prefs.floatHidden],
  };
}

/** 预览用「A」字图标（与工具栏字体颜色控件一致）。 */
function createTextColorGlyph(): HTMLElement {
  const glyphEl = createSpan({ cls: "docflow-color-glyph docflow-text-color-glyph" });
  glyphEl.setAttribute("aria-hidden", "true");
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
  return glyphEl;
}

function createPreviewColorControl(kind: "text-color" | "highlight-bg", settings: DocToolbarSettings): HTMLElement {
  const control = createDiv({ cls: "docflow-color-control docflow-preview-color" });
  const split = createDiv({ cls: "docflow-color-split" });
  const main = createEl("button", { cls: "docflow-toolbar-button docflow-color-main", attr: { type: "button", tabindex: "-1" } });
  if (kind === "text-color") main.appendChild(createTextColorGlyph());
  else {
    const glyph = createSpan({ cls: "docflow-color-glyph" });
    glyph.setAttribute("aria-hidden", "true");
    setIcon(glyph, "highlighter");
    main.appendChild(glyph);
  }
  const bar = createSpan({ cls: "docflow-color-preview" });
  bar.style.backgroundColor = kind === "text-color" ? "#ff0000" : "#ffff00";
  main.appendChild(bar);
  const toggle = createEl("button", { cls: "docflow-color-toggle", attr: { type: "button", tabindex: "-1" } });
  const arrow = createSpan({ cls: "docflow-dropdown-arrow docflow-color-arrow" });
  arrow.setAttribute("aria-hidden", "true");
  setIcon(arrow, "chevron-down");
  toggle.appendChild(arrow);
  split.append(main, toggle);
  control.appendChild(split);
  control.dataset.previewColor = kind;
  control.dataset.iconSize = String(settings.iconSize);
  return control;
}

function createPreviewItem(item: ButtonCatalogItem, settings: DocToolbarSettings, t: UiStrings): HTMLElement | null {
  switch (item.kind) {
    case "icon": {
      const el = createSpan({ cls: "docflow-toolbar-button docflow-preview-button" });
      el.dataset.command = item.id;
      el.dataset.previewId = item.id;
      setIcon(el, item.icon ?? "circle");
      return el;
    }
    case "more": {
      const el = createSpan({ cls: "docflow-toolbar-button docflow-preview-button docflow-preview-more" });
      el.dataset.previewId = item.id;
      setIcon(el, "more-horizontal");
      const arrow = createSpan({ cls: "docflow-dropdown-arrow" });
      arrow.setAttribute("aria-hidden", "true");
      setIcon(arrow, "chevron-down");
      el.appendChild(arrow);
      return el;
    }
    case "clear-html": {
      const el = createSpan({ cls: "docflow-toolbar-button docflow-preview-button docflow-preview-glyph-text", text: "A̸" });
      el.dataset.command = item.id;
      el.dataset.previewId = item.id;
      return el;
    }
    case "align": {
      const control = createDiv({ cls: "docflow-heading-control docflow-align-control docflow-preview-chip is-derived" });
      const trigger = createEl("button", { cls: "docflow-heading-trigger", attr: { type: "button", tabindex: "-1" } });
      const glyph = createSpan({ cls: "docflow-align-glyph" });
      glyph.setAttribute("aria-hidden", "true");
      setIcon(glyph, "align-left");
      const arrow = createSpan({ cls: "docflow-dropdown-arrow" });
      arrow.setAttribute("aria-hidden", "true");
      setIcon(arrow, "chevron-down");
      trigger.append(glyph, arrow);
      control.appendChild(trigger);
      control.dataset.previewId = item.id;
      return control;
    }
    case "heading":
    case "size": {
      const control = createDiv({
        cls: item.kind === "size" ? "docflow-heading-control docflow-size-control docflow-preview-chip" : "docflow-heading-control docflow-preview-chip",
      });
      const trigger = createEl("button", {
        cls: "docflow-heading-trigger",
        attr: { type: "button", tabindex: "-1" },
      });
      const label = createSpan({
        cls: "docflow-heading-current",
        text: item.kind === "heading" ? t.headingName(0) : "16",
      });
      const arrow = createSpan({ cls: "docflow-dropdown-arrow" });
      arrow.setAttribute("aria-hidden", "true");
      setIcon(arrow, "chevron-down");
      trigger.append(label, arrow);
      control.appendChild(trigger);
      if (item.kind === "size") control.addClass("is-derived");
      control.dataset.previewId = item.id;
      return control;
    }
    case "text-color":
    case "highlight-bg": {
      const control = createPreviewColorControl(item.kind, settings);
      control.dataset.previewId = item.id;
      return control;
    }
    default:
      return null;
  }
}

/** 根据当前设置生成一条静态预览工具栏（不可点击、不参与 Tab 焦点）。 */
export function buildPreview(settings: DocToolbarSettings, t: UiStrings): HTMLElement {
  const wrap = createDiv({ cls: "docflow-preview" });

  const buildBar = (area: "top" | "float"): HTMLElement => {
    const bar = createDiv({
      cls:
        area === "top"
          ? "docflow-toolbar docflow-preview-toolbar"
          : "docflow-floating-toolbar docflow-preview-toolbar docflow-preview-floating",
    });
    bar.setAttribute("aria-hidden", "true");
    if (area === "top" && settings.compact) bar.addClass("docflow-compact");
    bar.style.setProperty("--docflow-icon-size", `${settings.iconSize}px`);
    const items = visibleButtons(area, settings);
    let previousGroup: number | null = null;
    items.forEach((item) => {
      if (area === "top") {
        const group = catalogGroup(item.id);
        if (previousGroup !== null && group !== previousGroup) {
          const separator = createSpan({ cls: "docflow-separator" });
          separator.setAttribute("aria-hidden", "true");
          bar.appendChild(separator);
        }
        previousGroup = group;
      }
      const el = createPreviewItem(item, settings, t);
      if (el) bar.appendChild(el);
    });
    if (items.length === 0) {
      bar.appendChild(createSpan({ cls: "docflow-preview-empty", text: "—" }));
    }
    bar.dataset.previewArea = area;
    return bar;
  };

  wrap.appendChild(buildBar("top"));
  if (settings.selectionToolbar) {
    wrap.appendChild(buildBar("float"));
  }
  return wrap;
}

/** 设置页顶部：第一次用？打开内置使用说明。 */
export function attachHelpEntry(setting: Setting, ctx: SettingsUiContext): void {
  const t = ctx.t;
  setting.setName(t.helpEntryName).setDesc(t.helpEntryDesc);
  setting.settingEl.addClass("docflow-setting-help");
  setting.addButton((button) =>
    button.setButtonText(t.helpEntryButton).onClick(() => ctx.openHelp()),
  );
}

/** 设置页：顶部实时预览（宿主由标签页登记并重绘）。 */
export function attachPreview(setting: Setting, ctx: SettingsUiContext): void {
  const t = ctx.t;
  setting.setName(t.previewName).setDesc(t.previewDesc);
  setting.settingEl.addClass("docflow-setting-stack");
  const host = setting.settingEl.createDiv({ cls: "docflow-preview-host" });
  ctx.registerPreviewHost(host);
}

/** 设置页：三个按钮预设。 */
export function attachPresets(setting: Setting, ctx: SettingsUiContext): void {
  const t = ctx.t;
  setting.setName(t.presetsName).setDesc(t.presetsDesc);
  const presets: Array<[ButtonPreset, string]> = [
    ["minimal", t.presetMinimal],
    ["standard", t.presetStandard],
    ["full", t.presetFull],
  ];
  presets.forEach(([preset, label]) => {
    setting.addButton((button) =>
      button.setButtonText(label).onClick(() => {
        void ctx.applyPreset(preset);
      }),
    );
  });
}

/** 设置页：按钮显隐 + 拖拽/箭头排序（顶栏与浮动栏共用）。 */
export function attachButtonEditor(setting: Setting, ctx: SettingsUiContext, area: "top" | "float"): void {
  const t = ctx.t;
  setting.setName(area === "top" ? t.buttonsTopName : t.buttonsFloatName);
  setting.setDesc(area === "top" ? t.buttonsTopDesc : t.buttonsFloatDesc);
  setting.settingEl.addClass("docflow-setting-stack");
  const list = setting.settingEl.createDiv({ cls: "docflow-buttonlist" });
  const catalog = area === "top" ? TOP_BUTTONS : FLOAT_BUTTONS;
  const orderKey = area === "top" ? "topOrder" : "floatOrder";
  const hiddenKey = area === "top" ? "topHidden" : "floatHidden";
  const byId = new Map(catalog.map((item) => [item.id, item]));

  const clearDropMarkers = () => {
    list.querySelectorAll(".is-drop-before, .is-drop-after").forEach((el) => el.removeClass("is-drop-before", "is-drop-after"));
  };

  const commitPrefs = async (prefs: ButtonPrefs): Promise<void> => {
    await ctx.commit({ buttons: prefs });
  };

  const moveTo = async (dragId: string, targetId: string, before: boolean): Promise<void> => {
    const prefs = clonePrefs(ctx.getSettings().buttons);
    const order = prefs[orderKey];
    const from = order.indexOf(dragId);
    if (from < 0) return;
    order.splice(from, 1);
    let target = order.indexOf(targetId);
    if (target < 0) target = before ? 0 : order.length;
    else if (!before) target += 1;
    order.splice(target, 0, dragId);
    await commitPrefs(prefs);
    render();
  };

  const shift = async (id: string, delta: -1 | 1): Promise<void> => {
    const prefs = clonePrefs(ctx.getSettings().buttons);
    const order = prefs[orderKey];
    const index = order.indexOf(id);
    const next = index + delta;
    if (index < 0 || next < 0 || next >= order.length) return;
    [order[index], order[next]] = [order[next], order[index]];
    await commitPrefs(prefs);
    render();
  };

  const toggleHidden = async (id: string, visible: boolean): Promise<void> => {
    const prefs = clonePrefs(ctx.getSettings().buttons);
    const hidden = prefs[hiddenKey];
    if (visible) {
      const index = hidden.indexOf(id);
      if (index >= 0) hidden.splice(index, 1);
    } else if (!hidden.includes(id)) {
      hidden.push(id);
    }
    await commitPrefs(prefs);
    render();
  };

  const render = (): void => {
    list.empty();
    let dragId: string | null = null;
    const prefs = ctx.getSettings().buttons;
    const order = orderFor(area, ctx.getSettings());
    const hidden = new Set(area === "top" ? prefs.topHidden : prefs.floatHidden);

    order.forEach((id, index) => {
      const item = byId.get(id);
      if (!item) return;
      const label = buttonLabel(item, t.lang);
      const row = list.createDiv({ cls: "docflow-buttonlist-row" });
      row.dataset.id = id;
      row.draggable = true;

      const grip = row.createSpan({ cls: "docflow-buttonlist-grip" });
      grip.setAttribute("aria-hidden", "true");
      setIcon(grip, "grip-vertical");

      const check = row.createEl("input", { cls: "docflow-buttonlist-check", attr: { type: "checkbox" } });
      check.checked = !hidden.has(id);
      check.setAttribute("aria-label", t.toggleButtonAria(label));
      check.addEventListener("change", () => {
        void toggleHidden(id, check.checked);
      });

      const name = row.createSpan({ cls: "docflow-buttonlist-label", text: label });
      if (HTML_ONLY_IDS.has(id)) {
        row.createSpan({ cls: "docflow-buttonlist-tag", text: "HTML" });
      }
      name.addEventListener("click", () => check.click());

      const actions = row.createSpan({ cls: "docflow-buttonlist-actions" });
      const up = actions.createEl("button", {
        cls: "clickable-icon docflow-buttonlist-move",
        attr: { type: "button", "aria-label": t.moveUp },
      });
      setIcon(up, "chevron-up");
      up.disabled = index === 0;
      up.addEventListener("click", (event) => {
        event.preventDefault();
        void shift(id, -1);
      });
      const down = actions.createEl("button", {
        cls: "clickable-icon docflow-buttonlist-move",
        attr: { type: "button", "aria-label": t.moveDown },
      });
      setIcon(down, "chevron-down");
      down.disabled = index === order.length - 1;
      down.addEventListener("click", (event) => {
        event.preventDefault();
        void shift(id, 1);
      });

      row.addEventListener("dragstart", (event) => {
        dragId = id;
        row.addClass("is-dragging");
        event.dataTransfer?.setData("text/plain", id);
        if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
      });
      row.addEventListener("dragend", () => {
        dragId = null;
        row.removeClass("is-dragging");
        clearDropMarkers();
      });
      row.addEventListener("dragover", (event) => {
        if (!dragId || dragId === id) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        const rect = row.getBoundingClientRect();
        const before = event.clientY < rect.top + rect.height / 2;
        clearDropMarkers();
        row.addClass(before ? "is-drop-before" : "is-drop-after");
      });
      row.addEventListener("dragleave", () => {
        row.removeClass("is-drop-before", "is-drop-after");
      });
      row.addEventListener("drop", (event) => {
        event.preventDefault();
        if (!dragId || dragId === id) return;
        const before = row.hasClass("is-drop-before");
        clearDropMarkers();
        const source = dragId;
        dragId = null;
        void moveTo(source, id, before);
      });
    });
  };

  render();
}

/** 设置页：重新挂载工具栏按钮行。 */
export function attachRemount(setting: Setting, ctx: SettingsUiContext): void {
  const t = ctx.t;
  setting.setName(t.remountName).setDesc(t.remountDesc);
  setting.addButton((button) =>
    button.setButtonText(t.remountButton).onClick(() => ctx.remountToolbar()),
  );
}

/** 设置页：只恢复默认按钮布局（不动其他设置与颜色）。 */
export function attachResetButtons(setting: Setting, ctx: SettingsUiContext): void {
  const t = ctx.t;
  setting.setName(t.resetButtonsName).setDesc(t.resetButtonsDesc);
  setting.addButton((button) =>
    button.setButtonText(t.resetButtonsButton).onClick(() => {
      void ctx.resetButtons();
    }),
  );
}

/** 设置页：恢复默认设置（警告色按钮）。 */
export function attachReset(setting: Setting, ctx: SettingsUiContext): void {
  const t = ctx.t;
  setting.setName(t.resetSettingsName).setDesc(t.resetSettingsDesc);
  setting.addButton((button) =>
    button.setButtonText(t.resetSettingsButton).setClass("mod-warning").onClick(() => {
      void ctx.resetAll();
    }),
  );
}
