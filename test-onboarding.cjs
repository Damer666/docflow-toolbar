// 测试：内置欢迎文案与离线使用说明（中英文完整性、关键内容）
const fs = require("fs");
const path = require("path");
const esbuild = require("./node_modules/esbuild");
const Module = require("module");

const file = path.resolve(__dirname, "src/onboarding-content.ts");
const src = fs.readFileSync(file, "utf8");
const out = esbuild.transformSync(src, { loader: "ts", format: "cjs", target: "es2020" }).code;
const m = new Module(file, module);
m.filename = file;
m.paths = module.paths;
m._compile(out, file);
const C = m.exports;

let pass = 0, fail = 0;
function eq(name, actual, expected) {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a === b) pass++; else { fail++; console.error("FAIL:", name, "\n  actual:  ", a, "\n  expected:", b); }
}
function ok(name, cond) { if (cond) pass++; else { fail++; console.error("FAIL:", name); } }

const zh = C.getOnboardingCopy("zh");
const en = C.getOnboardingCopy("en");

for (const [lang, copy] of [["zh", zh], ["en", en]]) {
  ok(`${lang}: title`, copy.welcomeTitle.length > 4);
  ok(`${lang}: brand`, copy.brand === "DocFlow Toolbar");
  eq(`${lang}: three tips`, copy.welcomeTips.length, 3);
  ok(`${lang}: tips complete`, copy.welcomeTips.every((t) => t.icon && t.title && t.desc));
  eq(`${lang}: six guide sections`, copy.helpSections.length, 6);
  ok(`${lang}: sections complete`, copy.helpSections.every((s) => s.icon && s.title && s.points.length >= 3));
  ok(`${lang}: points non-empty`, copy.helpSections.every((s) => s.points.every((p) => typeof p === "string" && p.length > 8)));
  ok(`${lang}: mentions HTML default off`, /默认关闭|off by default/i.test(copy.welcomeHtmlTitle + copy.helpSections[1].title));
  ok(`${lang}: alignment covered`, copy.helpSections.some((s) => /对齐|alignment/i.test(s.title)));
  ok(`${lang}: actions present`, Boolean(copy.enableHtml && copy.openSettings && copy.openGuide && copy.closeLabel));
  eq(`${lang}: version label`, copy.version("1.0.31"), "v1.0.31");
  ok(`${lang}: no empty copy fields`, [copy.welcomeLead, copy.welcomeHtmlDesc, copy.welcomeHtmlCaveat, copy.welcomeFootHint, copy.helpLead, copy.helpFooter, copy.repoLabel].every((v) => typeof v === "string" && v.length > 0));
}
ok("repo url", C.REPO_URL === "https://github.com/Damer666/docflow-toolbar");
ok("zh and en differ", zh.welcomeTitle !== en.welcomeTitle);
ok("zh html caveat mentions Obsidian", zh.welcomeHtmlCaveat.includes("Obsidian"));
ok("en help covers HTML blocks", en.helpSections.some((s) => s.points.some((p) => p.includes("<div style"))));
ok("en help uses the actual Remove HTML text styles label", en.helpSections.some((s) => s.points.some((p) => p.includes("Remove HTML text styles"))));

// 弹窗兼容：Obsidian 1.15+ 自带 .modal-header / .modal-header-button，1.8.7–1.14 自带 .modal-close-button，都要在引导弹窗里隐藏，否则与自绘关闭按钮重复。
const css = fs.readFileSync(path.resolve(__dirname, "styles.css"), "utf8");
ok("onboarding modal hides Obsidian 1.15 header + close button", /\.modal\.docflow-onboarding-modal \.modal-header,\s*\n\.modal\.docflow-onboarding-modal \.modal-header-button/.test(css));
ok("onboarding modal hides legacy (pre-1.15) modal-close-button", /\.modal\.docflow-onboarding-modal \.modal-close-button\s*\{[^}]*display:\s*none/.test(css));

console.log(`test-onboarding: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
