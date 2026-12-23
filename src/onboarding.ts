import { App, Modal, setIcon } from "obsidian";
import type { UiLanguage } from "./i18n";
import { REPO_URL, getOnboardingCopy, type OnboardingCopy, type WelcomeTip } from "./onboarding-content";

/** 打开指定插件的设置页；兼容声明式设置页与旧版设置窗口。 */
export function openPluginSettings(app: App, pluginId: string): void {
  const setting = (
    app as unknown as {
      setting?: { open?: () => void; openTabById?: (id: string) => void };
    }
  ).setting;
  if (typeof setting?.open === "function") setting.open();
  if (typeof setting?.openTabById === "function") {
    setting.openTabById(pluginId);
    return;
  }
  const commands = app as unknown as { commands?: { executeCommandById?: (id: string) => unknown } };
  void commands.commands?.executeCommandById?.("app:open-settings");
}

function buildHeader(root: HTMLElement, copy: OnboardingCopy, icon: string, onClose: () => void): void {
  const head = root.createDiv({ cls: "docflow-guide-head" });
  const brand = head.createDiv({ cls: "docflow-guide-brand" });
  const mark = brand.createSpan({ cls: "docflow-guide-brand-icon" });
  mark.setAttribute("aria-hidden", "true");
  setIcon(mark, icon);
  brand.createSpan({ cls: "docflow-guide-brand-name", text: copy.brand });
  const close = head.createEl("button", {
    cls: "docflow-guide-close",
    attr: { type: "button", "aria-label": copy.closeLabel, title: copy.closeLabel },
  });
  setIcon(close, "x");
  close.addEventListener("click", onClose);
}

function buildActionButton(
  parent: HTMLElement,
  label: string,
  cls: string,
  onClick: () => void,
): HTMLButtonElement {
  const button = parent.createEl("button", {
    cls: `docflow-guide-btn ${cls}`,
    text: label,
    attr: { type: "button" },
  });
  button.addEventListener("click", onClick);
  return button;
}

/** 两个引导弹窗共用：在弹窗所在窗口捕获 Esc 关闭（设置独立窗口里也同样生效）。 */
abstract class OnboardingModal extends Modal {
  private keydownDoc: Document | null = null;

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    this.close();
  };

  protected bindEscape(): void {
    this.keydownDoc = this.containerEl.ownerDocument;
    this.keydownDoc.addEventListener("keydown", this.onKeyDown, true);
  }

  onClose(): void {
    this.keydownDoc?.removeEventListener("keydown", this.onKeyDown, true);
    this.keydownDoc = null;
    this.contentEl.empty();
  }
}

export interface WelcomeModalOptions {
  app: App;
  lang: UiLanguage;
  /** 一键开启 HTML 增强格式（由插件保存设置并弹出提示，随后关闭弹窗）。 */
  onEnableHtml: () => Promise<void> | void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
}

/** 首次安装时的一次性欢迎弹窗：说明关键功能，并可直接开启 HTML 增强格式。 */
export class WelcomeModal extends OnboardingModal {
  constructor(private readonly options: WelcomeModalOptions) {
    super(options.app);
  }

  onOpen(): void {
    this.bindEscape();
    this.modalEl.addClass("docflow-onboarding-modal", "docflow-welcome-modal");
    this.contentEl.empty();
    const copy = getOnboardingCopy(this.options.lang);
    const root = this.contentEl.createDiv({ cls: "docflow-guide docflow-welcome" });
    buildHeader(root, copy, "sparkles", () => this.close());

    root.createEl("h2", { cls: "docflow-guide-title", text: copy.welcomeTitle });
    root.createEl("p", { cls: "docflow-guide-lead", text: copy.welcomeLead });

    const spotlight = root.createDiv({ cls: "docflow-spotlight" });
    const spotlightIcon = spotlight.createSpan({ cls: "docflow-spotlight-icon" });
    spotlightIcon.setAttribute("aria-hidden", "true");
    setIcon(spotlightIcon, "sliders-horizontal");
    const spotlightBody = spotlight.createDiv({ cls: "docflow-spotlight-body" });
    spotlightBody.createDiv({ cls: "docflow-spotlight-title", text: copy.welcomeHtmlTitle });
    spotlightBody.createDiv({ cls: "docflow-spotlight-desc", text: copy.welcomeHtmlDesc });
    spotlightBody.createDiv({ cls: "docflow-spotlight-caveat", text: copy.welcomeHtmlCaveat });

    const tips = root.createEl("ul", { cls: "docflow-welcome-tips" });
    copy.welcomeTips.forEach((tip: WelcomeTip) => {
      const li = tips.createEl("li", { cls: "docflow-welcome-tip" });
      const icon = li.createSpan({ cls: "docflow-welcome-tip-icon" });
      icon.setAttribute("aria-hidden", "true");
      setIcon(icon, tip.icon);
      const body = li.createDiv({ cls: "docflow-welcome-tip-body" });
      body.createDiv({ cls: "docflow-welcome-tip-title", text: tip.title });
      body.createDiv({ cls: "docflow-welcome-tip-desc", text: tip.desc });
    });

    const actions = root.createDiv({ cls: "docflow-guide-actions" });
    const primary = buildActionButton(actions, copy.enableHtml, "docflow-guide-btn-primary", () => {
      if (primary.disabled) return;
      primary.disabled = true;
      const restore = () => {
        primary.disabled = false;
      };
      Promise.resolve(this.options.onEnableHtml())
        .then(() => {
          this.close();
        })
        .catch((error: unknown) => {
          restore();
          console.error("DocFlow Toolbar: failed to enable HTML enhanced formatting", error);
        });
    });
    buildActionButton(actions, copy.openSettings, "docflow-guide-btn-secondary", () => {
      this.close();
      this.options.onOpenSettings();
    });
    buildActionButton(actions, copy.openGuide, "docflow-guide-btn-link", () => {
      this.close();
      this.options.onOpenGuide();
    });

    root.createEl("p", { cls: "docflow-guide-foot", text: copy.welcomeFootHint });
  }
}

/** 内置离线使用说明弹窗，可从欢迎弹窗、「⋯ 更多」菜单、设置页与命令面板打开。 */
export class HelpModal extends OnboardingModal {
  constructor(
    app: App,
    private readonly lang: UiLanguage,
    private readonly version: string,
  ) {
    super(app);
  }

  onOpen(): void {
    this.bindEscape();
    this.modalEl.addClass("docflow-onboarding-modal", "docflow-help-modal");
    this.contentEl.empty();
    const copy = getOnboardingCopy(this.lang);
    const root = this.contentEl.createDiv({ cls: "docflow-guide docflow-help" });
    buildHeader(root, copy, "book-open", () => this.close());

    root.createEl("h2", { cls: "docflow-guide-title", text: copy.helpTitle });
    root.createEl("p", { cls: "docflow-guide-lead", text: copy.helpLead });

    const sections = root.createDiv({ cls: "docflow-help-sections" });
    copy.helpSections.forEach((section) => {
      const card = sections.createDiv({ cls: "docflow-help-section" });
      const head = card.createDiv({ cls: "docflow-help-section-head" });
      const icon = head.createSpan({ cls: "docflow-help-section-icon" });
      icon.setAttribute("aria-hidden", "true");
      setIcon(icon, section.icon);
      head.createSpan({ cls: "docflow-help-section-title", text: section.title });
      const points = card.createEl("ul", { cls: "docflow-help-points" });
      section.points.forEach((point) => {
        points.createEl("li", { text: point });
      });
    });

    const foot = root.createDiv({ cls: "docflow-guide-foot docflow-help-foot" });
    foot.createDiv({ cls: "docflow-help-foot-note", text: copy.helpFooter });
    const footRow = foot.createDiv({ cls: "docflow-help-foot-row" });
    footRow.createEl("a", {
      cls: "docflow-guide-repo",
      text: copy.repoLabel,
      attr: { href: REPO_URL, target: "_blank", rel: "noopener" },
    });
    footRow.createSpan({ cls: "docflow-guide-version", text: copy.version(this.version) });
  }
}
