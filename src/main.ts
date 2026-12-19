import { App, MarkdownView, Plugin, PluginSettingTab, Setting, type SettingDefinitionItem } from "obsidian";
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

const SETTING_NOTE =
  "参考腾讯文档的紧凑编辑体验。默认使用 Obsidian 原生 Markdown；开启 HTML 增强格式后，可使用字号、字体颜色及合并的高亮/背景色，内容会写入 <span style=\"...\"> 或 <mark>。这类样式离开 Obsidian 后可能无法显示。";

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
    return [
      {
        type: "group",
        heading: "基础设置",
        items: [
          {
            name: "图标大小",
            desc: "调整工具栏按钮图标的尺寸。",
            control: { type: "slider", key: "iconSize", min: 14, max: 24, step: 1, defaultValue: DEFAULT_SETTINGS.iconSize },
          },
          {
            name: "紧凑模式",
            desc: "缩小按钮间距，让更多按钮在一行内显示。",
            control: { type: "toggle", key: "compact", defaultValue: DEFAULT_SETTINGS.compact },
          },
          {
            name: "顶部吸顶",
            desc: "滚动笔记时让工具栏停留在编辑区顶部。",
            control: { type: "toggle", key: "sticky", defaultValue: DEFAULT_SETTINGS.sticky },
          },
          {
            name: "HTML 增强格式",
            desc: "显示字号、60 色字体色板、合并的高亮/背景色和移除 HTML 样式按钮；均支持自定义颜色。默认关闭；开启后部分内容写入 HTML，离开 Obsidian 可能失效。",
            control: { type: "toggle", key: "htmlEnhanced", defaultValue: DEFAULT_SETTINGS.htmlEnhanced },
          },
          {
            name: "选中文字浮动工具栏",
            desc: "选中文字后，在选区附近显示加粗、斜体、下划线、删除线、高亮、行内代码、字体颜色和链接。",
            control: { type: "toggle", key: "selectionToolbar", defaultValue: DEFAULT_SETTINGS.selectionToolbar },
          },
          {
            name: "显示更多格式",
            desc: "显示代码块、提示框、分割线、列表缩进、上标/下标、日期时间和移除链接入口。",
            control: { type: "toggle", key: "showAdvanced", defaultValue: DEFAULT_SETTINGS.showAdvanced },
          },
          {
            name: "重新挂载工具栏",
            desc: "如果切换视图后工具栏没有出现，可点击这里重新挂载。",
            render: (setting) => {
              setting.addButton((button) =>
                button.setButtonText("重新挂载").onClick(() => this.plugin.refreshToolbar()),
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
    containerEl.empty();

    new Setting(containerEl).setName("基础设置").setHeading();
    containerEl.createEl("p", {
      text: SETTING_NOTE,
      cls: "docflow-setting-note",
    });

    new Setting(containerEl)
      .setName("图标大小")
      .setDesc("调整工具栏按钮图标的尺寸。")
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
      .setName("紧凑模式")
      .setDesc("缩小按钮间距，让更多按钮在一行内显示。")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.compact)
          .onChange(async (value) => {
            this.plugin.settings.compact = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("顶部吸顶")
      .setDesc("滚动笔记时让工具栏停留在编辑区顶部。")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.sticky)
          .onChange(async (value) => {
            this.plugin.settings.sticky = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("HTML 增强格式")
      .setDesc("显示字号、60 色字体色板、合并的高亮/背景色和移除 HTML 样式按钮；均支持自定义颜色。默认关闭；开启后部分内容写入 HTML，离开 Obsidian 可能失效。")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.htmlEnhanced)
          .onChange(async (value) => {
            this.plugin.settings.htmlEnhanced = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("选中文字浮动工具栏")
      .setDesc("选中文字后，在选区附近显示加粗、斜体、下划线、删除线、高亮、行内代码、字体颜色和链接。")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.selectionToolbar)
          .onChange(async (value) => {
            this.plugin.settings.selectionToolbar = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("显示更多格式")
      .setDesc("显示代码块、提示框、分割线、列表缩进、上标/下标、日期时间和移除链接入口。")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.showAdvanced)
          .onChange(async (value) => {
            this.plugin.settings.showAdvanced = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("重新挂载工具栏")
      .setDesc("如果切换视图后工具栏没有出现，可点击这里重新挂载。")
      .addButton((button) =>
        button.setButtonText("重新挂载").onClick(() => this.plugin.refreshToolbar()),
      );
  }
}
