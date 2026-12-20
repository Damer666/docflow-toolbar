import { App, MarkdownView, Plugin, PluginSettingTab, Setting, type SettingDefinitionItem } from "obsidian";
import { getStrings } from "./i18n";
import { EditorToolbar, type DocToolbarSettings } from "./toolbar";

const DEFAULT_SETTINGS: DocToolbarSettings = {
  iconSize: 15,
  compact: false,
  sticky: true,
  showAdvanced: true,
  htmlEnhanced: false,
  selectionToolbar: true,
};

export default class DocToolbarPlugin extends Plugin {
  settings: DocToolbarSettings = { ...DEFAULT_SETTINGS };

  private toolbar: EditorToolbar | null = null;
  private mountedView: MarkdownView | null = null;
  private refreshTimer: number | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.addSettingTab(new DocToolbarSettingTab(this.app, this));

    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.scheduleRefresh()));
    this.registerEvent(this.app.workspace.on("layout-change", () => this.scheduleRefresh()));
    this.registerEvent(this.app.workspace.on("file-open", () => this.scheduleRefresh()));

    this.scheduleRefresh();
  }

  onunload(): void {
    this.destroyToolbar();
    if (this.refreshTimer !== null) window.clearTimeout(this.refreshTimer);
    this.refreshTimer = null;
  }

  async loadSettings(): Promise<void> {
    const loaded = (await this.loadData()) as Partial<DocToolbarSettings> | null;
    this.settings = {
      iconSize: this.clamp(loaded?.iconSize ?? DEFAULT_SETTINGS.iconSize, 14, 24),
      compact: loaded?.compact ?? DEFAULT_SETTINGS.compact,
      sticky: loaded?.sticky ?? DEFAULT_SETTINGS.sticky,
      showAdvanced: loaded?.showAdvanced ?? DEFAULT_SETTINGS.showAdvanced,
      htmlEnhanced: loaded?.htmlEnhanced ?? DEFAULT_SETTINGS.htmlEnhanced,
      selectionToolbar: loaded?.selectionToolbar ?? DEFAULT_SETTINGS.selectionToolbar,
    };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.toolbar?.applySettings(this.settings);
  }

  refreshToolbar(): void {
    const view = this.app.workspace.activeEditor;
    if (!(view instanceof MarkdownView) || !view.contentEl.querySelector(".cm-editor")) {
      this.destroyToolbar();
      return;
    }

    if (this.mountedView === view && this.toolbar) {
      this.toolbar.update();
      return;
    }

    this.destroyToolbar();
    const toolbar = new EditorToolbar(view, this.app, this.settings, (commandId) => {
      void this.runCommand(commandId);
    });
    if (toolbar.mount()) {
      this.toolbar = toolbar;
      this.mountedView = view;
    }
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
    this.toolbar?.update();
  }

  private destroyToolbar(): void {
    this.toolbar?.destroy();
    this.toolbar = null;
    this.mountedView = null;
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }
}

class DocToolbarSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: DocToolbarPlugin,
  ) {
    super(app, plugin);
  }

  getControlValue(key: string): unknown {
    return this.plugin.settings[key as keyof DocToolbarSettings];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    const settings = this.plugin.settings as unknown as Record<string, unknown>;
    settings[key] = value;
    await this.plugin.saveSettings();
  }

  /** Obsidian 1.13+ 声明式设置（支持全局设置搜索）。 */
  getSettingDefinitions(): SettingDefinitionItem[] {
    const t = getStrings();
    return [
      {
        type: "group",
        heading: t.settingsHeading,
        items: [
          {
            name: t.iconSizeName,
            desc: t.iconSizeDesc,
            control: { type: "slider", key: "iconSize", min: 14, max: 24, step: 1, defaultValue: DEFAULT_SETTINGS.iconSize },
          },
          {
            name: t.compactName,
            desc: t.compactDesc,
            control: { type: "toggle", key: "compact", defaultValue: DEFAULT_SETTINGS.compact },
          },
          {
            name: t.stickyName,
            desc: t.stickyDesc,
            control: { type: "toggle", key: "sticky", defaultValue: DEFAULT_SETTINGS.sticky },
          },
          {
            name: t.htmlEnhancedName,
            desc: t.htmlEnhancedDesc,
            control: { type: "toggle", key: "htmlEnhanced", defaultValue: DEFAULT_SETTINGS.htmlEnhanced },
          },
          {
            name: t.selectionToolbarName,
            desc: t.selectionToolbarDesc,
            control: { type: "toggle", key: "selectionToolbar", defaultValue: DEFAULT_SETTINGS.selectionToolbar },
          },
          {
            name: t.showMoreName,
            desc: t.showMoreDesc,
            control: { type: "toggle", key: "showAdvanced", defaultValue: DEFAULT_SETTINGS.showAdvanced },
          },
          {
            name: t.remountName,
            desc: t.remountDesc,
            render: (setting) => {
              setting.addButton((button) =>
                button.setButtonText(t.remountButton).onClick(() => this.plugin.refreshToolbar()),
              );
            },
          },
        ],
      },
    ];
  }

  /** Obsidian 1.13 之前的回退渲染；1.13+ 使用 getSettingDefinitions()。 */
  display(): void {
    const { containerEl } = this;
    const t = getStrings();
    containerEl.empty();

    new Setting(containerEl).setName(t.settingsHeading).setHeading();
    containerEl.createEl("p", {
      text: t.settingsNote,
      cls: "docflow-setting-note",
    });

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

    new Setting(containerEl)
      .setName(t.compactName)
      .setDesc(t.compactDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.compact)
          .onChange(async (value) => {
            this.plugin.settings.compact = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName(t.stickyName)
      .setDesc(t.stickyDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.sticky)
          .onChange(async (value) => {
            this.plugin.settings.sticky = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName(t.htmlEnhancedName)
      .setDesc(t.htmlEnhancedDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.htmlEnhanced)
          .onChange(async (value) => {
            this.plugin.settings.htmlEnhanced = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName(t.selectionToolbarName)
      .setDesc(t.selectionToolbarDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.selectionToolbar)
          .onChange(async (value) => {
            this.plugin.settings.selectionToolbar = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName(t.showMoreName)
      .setDesc(t.showMoreDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.showAdvanced)
          .onChange(async (value) => {
            this.plugin.settings.showAdvanced = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName(t.remountName)
      .setDesc(t.remountDesc)
      .addButton((button) =>
        button.setButtonText(t.remountButton).onClick(() => this.plugin.refreshToolbar()),
      );
  }
}
