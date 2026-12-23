import {
  App,
  Editor,
  MarkdownView,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  type SettingDefinitionItem,
} from "obsidian";
import {
  PREFIX_RULES,
  applyAlignment,
  applyHtmlTextStyle,
  clearFormatting,
  clearHtmlTextStyle,
  indentListLines,
  insertCallout,
  insertDateTime,
  insertDivider,
  insertFootnote,
  outdentListLines,
  removeLink,
  setHeading,
  toggleBold,
  toggleCodeBlock,
  toggleComment,
  toggleHtmlTag,
  toggleInlineFormat,
  toggleLinePrefix,
  type TextAlignment,
} from "./formatting";
import { alignmentNotice, getStrings } from "./i18n";
import { HelpModal, WelcomeModal, openPluginSettings } from "./onboarding";
import {
  defaultButtonPrefs,
  isFreshInstall,
  makeDefaultSettings,
  normalizeSettings,
  presetButtonPrefs,
  type ButtonPreset,
} from "./settings";
import {
  attachButtonEditor,
  attachHelpEntry,
  attachPresets,
  attachPreview,
  attachRemount,
  attachReset,
  attachResetButtons,
  buildPreview,
  type SettingsUiContext,
} from "./settings-ui";
import { EditorToolbar } from "./toolbar";

export default class DocToolbarPlugin extends Plugin {
  settings = makeDefaultSettings();

  private toolbar: EditorToolbar | null = null;
  private mountedView: MarkdownView | null = null;
  private refreshTimer: number | null = null;
  private previewHost: HTMLElement | null = null;
  /** 本次加载时是否没有任何已保存数据（全新安装）；只有这时才弹首次欢迎。 */
  private freshInstall = false;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.addSettingTab(new DocToolbarSettingTab(this.app, this));
    this.registerCommands();

    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.scheduleRefresh()));
    this.registerEvent(this.app.workspace.on("layout-change", () => this.scheduleRefresh()));
    this.registerEvent(this.app.workspace.on("file-open", () => this.scheduleRefresh()));

    this.scheduleRefresh();
    this.maybeShowWelcome();
  }

  onunload(): void {
    this.destroyToolbar();
    if (this.refreshTimer !== null) window.clearTimeout(this.refreshTimer);
    this.refreshTimer = null;
    this.previewHost = null;
  }

  async loadSettings(): Promise<void> {
    const raw: unknown = await this.loadData();
    this.freshInstall = isFreshInstall(raw);
    this.settings = normalizeSettings(raw);
  }

  /** 全新安装：标记已展示并写入 data.json，等布局就绪后弹一次欢迎弹窗。 */
  private maybeShowWelcome(): void {
    if (!this.freshInstall || this.settings.welcomeSeen) return;
    this.settings.welcomeSeen = true;
    void this.saveSettings();
    this.app.workspace.onLayoutReady(() => {
      window.setTimeout(() => {
        const t = getStrings();
        new WelcomeModal({
          app: this.app,
          lang: t.lang,
          onEnableHtml: async () => {
            this.settings.htmlEnhanced = true;
            await this.saveSettings();
            new Notice(t.noticeHtmlEnabled);
          },
          onOpenSettings: () => openPluginSettings(this.app, this.manifest.id),
          onOpenGuide: () => this.openHelp(),
        }).open();
      }, 500);
    });
  }

  /** 打开内置离线使用说明（欢迎弹窗、⋯ 更多菜单、设置页与命令共用）。 */
  openHelp(): void {
    new HelpModal(this.app, getStrings().lang, this.manifest.version).open();
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.toolbar?.applySettings(this.settings);
    this.refreshPreview();
  }

  setPreviewHost(host: HTMLElement | null): void {
    this.previewHost = host;
    if (host) this.renderPreview();
  }

  refreshPreview(): void {
    if (!this.previewHost || !this.previewHost.isConnected) return;
    this.renderPreview();
  }

  private renderPreview(): void {
    const host = this.previewHost;
    if (!host) return;
    host.empty();
    host.appendChild(buildPreview(this.settings, getStrings()));
  }

  applyPreset(preset: ButtonPreset): Promise<void> | void {
    this.settings.buttons = presetButtonPrefs(preset);
    if (preset === "full") this.settings.showAdvanced = true;
    return this.saveSettings();
  }

  /** 只恢复默认按钮布局，保留其余设置与最近使用颜色。 */
  resetButtonLayout(): Promise<void> | void {
    this.settings.buttons = defaultButtonPrefs();
    return this.saveSettings();
  }

  resetSettings(): Promise<void> | void {
    Object.assign(this.settings, makeDefaultSettings());
    return this.saveSettings();
  }

  refreshToolbar(): void {
    const view = this.app.workspace.activeEditor;
    if (!(view instanceof MarkdownView) || !view.contentEl.querySelector(".cm-editor")) {
      this.destroyToolbar();
      return;
    }

    if (this.mountedView === view && this.toolbar) {
      this.toolbar.update(true);
      return;
    }

    this.destroyToolbar();
    const toolbar = new EditorToolbar(
      view,
      this.app,
      this.settings,
      (commandId) => {
        void this.runCommand(commandId);
      },
      () => {
        void this.saveSettings();
      },
      () => this.openHelp(),
    );
    if (toolbar.mount()) {
      this.toolbar = toolbar;
      this.mountedView = view;
    }
  }

  private registerCommands(): void {
    const t = getStrings();
    const addEditorCommand = (id: string, name: string, run: (editor: Editor) => void): void => {
      this.addCommand({
        id,
        name,
        editorCallback: (editor: Editor) => {
          run(editor);
          this.toolbar?.update(true);
        },
      });
    };

    addEditorCommand("bold", t.bold, (editor) => toggleBold(editor, t.placeholderBold));
    addEditorCommand("italic", t.italic, (editor) => toggleInlineFormat(editor, "_", t.placeholderItalic));
    addEditorCommand("underline", t.underline, (editor) => toggleInlineFormat(editor, "<u>", t.placeholderUnderline));
    addEditorCommand("strike", t.strikethrough, (editor) => toggleInlineFormat(editor, "~~", t.placeholderStrikethrough));
    addEditorCommand("highlight", t.highlight, (editor) => toggleInlineFormat(editor, "==", t.placeholderHighlight));
    addEditorCommand("inline-code", t.inlineCode, (editor) => toggleInlineFormat(editor, "`", t.placeholderCode));
    addEditorCommand("bullet", t.bulletedList, (editor) => toggleLinePrefix(editor, PREFIX_RULES.bullet));
    addEditorCommand("numbered", t.numberedList, (editor) => toggleLinePrefix(editor, PREFIX_RULES.numbered));
    addEditorCommand("task", t.checklist, (editor) => toggleLinePrefix(editor, PREFIX_RULES.task));
    addEditorCommand("quote", t.blockquote, (editor) => toggleLinePrefix(editor, PREFIX_RULES.quote));
    addEditorCommand("link", t.insertLink, () => {
      void this.runCommand("editor:insert-link");
    });
    addEditorCommand("wikilink", t.insertWikilink, () => {
      void this.runCommand("editor:insert-wikilink");
    });
    addEditorCommand("attach", t.insertImage, () => {
      void this.runCommand("editor:attach-file");
    });
    addEditorCommand("table", t.insertTable, () => {
      void this.runCommand("editor:insert-table");
    });
    addEditorCommand("clear", t.clearFormatting, clearFormatting);
    addEditorCommand("clear-html-style", t.removeHtmlStyles, clearHtmlTextStyle);
    addEditorCommand("code-block", t.codeBlock, (editor) => toggleCodeBlock(editor, t.placeholderCode));
    addEditorCommand("callout", t.callout, (editor) =>
      insertCallout(editor, t.placeholderCallout, t.calloutTitle),
    );
    addEditorCommand("divider", t.divider, insertDivider);
    addEditorCommand("indent", t.increaseIndent, indentListLines);
    addEditorCommand("outdent", t.decreaseIndent, outdentListLines);
    addEditorCommand("superscript", t.superscript, (editor) =>
      toggleHtmlTag(editor, "sup", t.placeholderSuperscript),
    );
    addEditorCommand("subscript", t.subscript, (editor) =>
      toggleHtmlTag(editor, "sub", t.placeholderSubscript),
    );
    addEditorCommand("insert-date", t.insertDate, (editor) => insertDateTime(editor, "date"));
    addEditorCommand("insert-time", t.insertTime, (editor) => insertDateTime(editor, "time"));
    addEditorCommand("insert-footnote", t.insertFootnote, (editor) =>
      insertFootnote(editor, t.placeholderFootnote),
    );
    addEditorCommand("toggle-comment", t.toggleComment, (editor) =>
      toggleComment(editor, t.placeholderComment),
    );
    addEditorCommand("remove-link", t.removeLink, removeLink);
    for (let level = 0; level <= 6; level += 1) {
      addEditorCommand(`heading-${level}`, t.commandSetHeading(level), (editor) => setHeading(editor, level));
    }
    const addAlignCommand = (id: string, label: string, target: TextAlignment): void => {
      addEditorCommand(id, label, (editor) => {
        const outcome = applyAlignment(editor, target);
        const notice = alignmentNotice(t, outcome);
        if (notice) new Notice(notice);
      });
    };
    addAlignCommand("align-left", t.alignLeft, "left");
    addAlignCommand("align-center", t.alignCenter, "center");
    addAlignCommand("align-right", t.alignRight, "right");
    addAlignCommand("align-justify", t.alignJustify, "justify");
    addEditorCommand("text-color", t.commandApplyTextColor, (editor) => {
      const color = this.toolbar?.getColorValue("text-color") ?? "#ff0000";
      applyHtmlTextStyle(editor, { color });
    });
    addEditorCommand("highlight-bg", t.commandApplyHighlightColor, (editor) => {
      const color = this.toolbar?.getColorValue("highlighter") ?? "#ffff00";
      if (color.toLowerCase() === "#ffff00") {
        toggleInlineFormat(editor, "==", t.placeholderHighlight);
      } else {
        applyHtmlTextStyle(editor, { backgroundColor: color });
      }
    });

    this.addCommand({
      id: "format-painter",
      name: t.formatPainter,
      callback: () => {
        this.refreshToolbar();
        this.toolbar?.toggleFormatPainterFromCommand();
      },
    });
    this.addCommand({
      id: "toggle-compact",
      name: t.commandToggleCompact,
      callback: () => {
        this.settings.compact = !this.settings.compact;
        void this.saveSettings();
      },
    });
    this.addCommand({
      id: "toggle-floating-toolbar",
      name: t.commandToggleFloating,
      callback: () => {
        this.settings.selectionToolbar = !this.settings.selectionToolbar;
        void this.saveSettings();
      },
    });
    this.addCommand({
      id: "open-help",
      name: t.helpCommandName,
      callback: () => {
        this.openHelp();
      },
    });
  }

  private scheduleRefresh(): void {
    if (this.refreshTimer !== null) window.clearTimeout(this.refreshTimer);
    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      this.refreshToolbar();
    }, 0);
  }

  private async runCommand(commandId: string): Promise<void> {
    const appWithCommands = this.app as App & {
      commands: { executeCommandById(commandId: string): unknown };
    };
    await appWithCommands.commands.executeCommandById(commandId);
    this.toolbar?.update(true);
  }

  private destroyToolbar(): void {
    this.toolbar?.destroy();
    this.toolbar = null;
    this.mountedView = null;
  }
}

class DocToolbarSettingTab extends PluginSettingTab {
  private previewHost: HTMLElement | null = null;
  private ctx: SettingsUiContext;

  constructor(
    app: App,
    private readonly plugin: DocToolbarPlugin,
  ) {
    super(app, plugin);
    this.ctx = this.makeContext();
  }

  getControlValue(key: string): unknown {
    return this.plugin.settings[key as keyof typeof this.plugin.settings];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    const settings = this.plugin.settings as unknown as Record<string, unknown>;
    settings[key] = value;
    await this.plugin.saveSettings();
  }

  private makeContext(): SettingsUiContext {
    return {
      t: getStrings(),
      getSettings: () => this.plugin.settings,
      commit: async (patch) => {
        Object.assign(this.plugin.settings, patch);
        await this.plugin.saveSettings();
      },
      applyPreset: async (preset) => {
        await this.plugin.applyPreset(preset);
        this.rerender();
      },
      resetButtons: async () => {
        await this.plugin.resetButtonLayout();
        this.rerender();
      },
      resetAll: async () => {
        await this.plugin.resetSettings();
        this.rerender();
      },
      remountToolbar: () => this.plugin.refreshToolbar(),
      openHelp: () => this.plugin.openHelp(),
      registerPreviewHost: (host) => {
        this.previewHost = host;
        this.plugin.setPreviewHost(host);
      },
    };
  }

  /** 预设 / 恢复默认后整页重绘：重开当前设置页（干净重建），旧版回退 display()。 */
  private rerender(): void {
    this.ctx = this.makeContext();
    const setting = (this.app as unknown as { setting?: { openTabById?: (id: string) => void } }).setting;
    if (typeof setting?.openTabById === "function") {
      const tabId = (this as unknown as { id?: string }).id ?? this.plugin.manifest.id;
      setting.openTabById(tabId);
      return;
    }
    const maybeUpdate = (this as unknown as { update?: () => void }).update;
    if (typeof maybeUpdate === "function") {
      maybeUpdate.call(this);
    } else {
      this.display();
    }
  }

  /** Obsidian 1.13+ 声明式设置（支持全局设置搜索）。 */
  getSettingDefinitions(): SettingDefinitionItem[] {
    const t = getStrings();
    this.ctx = this.makeContext();
    const defaults = makeDefaultSettings();
    return [
      {
        type: "group",
        cls: "docflow-settings-help-group",
        items: [
          { name: t.helpEntryName, desc: t.helpEntryDesc, render: (setting) => attachHelpEntry(setting, this.ctx) },
        ],
      },
      {
        type: "group",
        heading: t.settingsPreviewHeading,
        items: [
          { name: t.previewName, desc: t.previewDesc, render: (setting) => attachPreview(setting, this.ctx) },
          { name: t.presetsName, desc: t.presetsDesc, render: (setting) => attachPresets(setting, this.ctx) },
        ],
      },
      {
        type: "group",
        heading: t.settingsAppearanceHeading,
        items: [
          {
            name: t.iconSizeName,
            desc: t.iconSizeDesc,
            control: { type: "slider", key: "iconSize", min: 14, max: 24, step: 1, defaultValue: defaults.iconSize },
          },
          {
            name: t.compactName,
            desc: t.compactDesc,
            control: { type: "toggle", key: "compact", defaultValue: defaults.compact },
          },
          {
            name: t.stickyName,
            desc: t.stickyDesc,
            control: { type: "toggle", key: "sticky", defaultValue: defaults.sticky },
          },
        ],
      },
      {
        type: "group",
        heading: t.settingsFeaturesHeading,
        items: [
          {
            name: t.htmlEnhancedName,
            desc: t.htmlEnhancedDesc,
            control: { type: "toggle", key: "htmlEnhanced", defaultValue: defaults.htmlEnhanced },
          },
          {
            name: t.selectionToolbarName,
            desc: t.selectionToolbarDesc,
            control: { type: "toggle", key: "selectionToolbar", defaultValue: defaults.selectionToolbar },
          },
          {
            name: t.showMoreName,
            desc: t.showMoreDesc,
            control: { type: "toggle", key: "showAdvanced", defaultValue: defaults.showAdvanced },
          },
          {
            name: t.followFormattingName,
            desc: t.followFormattingDesc,
            control: { type: "toggle", key: "followFormatting", defaultValue: defaults.followFormatting },
          },
        ],
      },
      {
        type: "group",
        heading: t.settingsButtonsHeading,
        items: [
          {
            name: t.buttonsTopName,
            desc: t.buttonsTopDesc,
            render: (setting) => attachButtonEditor(setting, this.ctx, "top"),
          },
          {
            name: t.buttonsFloatName,
            desc: t.buttonsFloatDesc,
            render: (setting) => attachButtonEditor(setting, this.ctx, "float"),
          },
          {
            name: t.resetButtonsName,
            desc: t.resetButtonsDesc,
            render: (setting) => attachResetButtons(setting, this.ctx),
          },
        ],
      },
      {
        type: "group",
        heading: t.settingsOtherHeading,
        items: [
          { name: t.remountName, desc: t.remountDesc, render: (setting) => attachRemount(setting, this.ctx) },
          { name: t.resetSettingsName, desc: t.resetSettingsDesc, render: (setting) => attachReset(setting, this.ctx) },
        ],
      },
    ];
  }

  /** Obsidian 1.13 之前的回退渲染。 */
  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const t = getStrings();
    this.ctx = this.makeContext();
    this.plugin.setPreviewHost(null);
    this.previewHost = null;

    attachHelpEntry(new Setting(containerEl), this.ctx);

    new Setting(containerEl).setName(t.settingsPreviewHeading).setHeading();
    attachPreview(new Setting(containerEl), this.ctx);
    attachPresets(new Setting(containerEl), this.ctx);

    new Setting(containerEl).setName(t.settingsAppearanceHeading).setHeading();
    new Setting(containerEl)
      .setName(t.iconSizeName)
      .setDesc(t.iconSizeDesc)
      .addSlider((slider) =>
        slider
          .setLimits(14, 24, 1)
          .setValue(this.plugin.settings.iconSize)
          .onChange(async (value) => {
            this.plugin.settings.iconSize = value;
            await this.plugin.saveSettings();
          }),
      );
    this.addToggleSetting(containerEl, t.compactName, t.compactDesc, "compact");
    this.addToggleSetting(containerEl, t.stickyName, t.stickyDesc, "sticky");

    new Setting(containerEl).setName(t.settingsFeaturesHeading).setHeading();
    this.addToggleSetting(containerEl, t.htmlEnhancedName, t.htmlEnhancedDesc, "htmlEnhanced");
    this.addToggleSetting(containerEl, t.selectionToolbarName, t.selectionToolbarDesc, "selectionToolbar");
    this.addToggleSetting(containerEl, t.showMoreName, t.showMoreDesc, "showAdvanced");
    this.addToggleSetting(containerEl, t.followFormattingName, t.followFormattingDesc, "followFormatting");
    containerEl.createEl("p", { text: t.settingsNote, cls: "docflow-setting-note" });

    new Setting(containerEl).setName(t.settingsButtonsHeading).setHeading();
    attachButtonEditor(new Setting(containerEl), this.ctx, "top");
    attachButtonEditor(new Setting(containerEl), this.ctx, "float");
    attachResetButtons(new Setting(containerEl), this.ctx);

    new Setting(containerEl).setName(t.settingsOtherHeading).setHeading();
    attachRemount(new Setting(containerEl), this.ctx);
    attachReset(new Setting(containerEl), this.ctx);
  }

  private addToggleSetting(
    containerEl: HTMLElement,
    name: string,
    desc: string,
    key: "compact" | "sticky" | "htmlEnhanced" | "selectionToolbar" | "showAdvanced" | "followFormatting",
  ): void {
    new Setting(containerEl)
      .setName(name)
      .setDesc(desc)
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings[key]).onChange(async (value) => {
          this.plugin.settings[key] = value;
          await this.plugin.saveSettings();
        }),
      );
  }
}
