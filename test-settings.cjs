// 测试：设置规范化、按钮目录/预设、最近颜色与显隐可用性判断
const fs = require("fs");
const path = require("path");
const esbuild = require("./node_modules/esbuild");
const Module = require("module");

const file = path.resolve(__dirname, "src/settings.ts");
const src = fs.readFileSync(file, "utf8");
const out = esbuild.transformSync(src, { loader: "ts", format: "cjs", target: "es2020" }).code;
const m = new Module(file, module);
m.filename = file;
m.paths = module.paths;
m._compile(out, file);
const S = m.exports;

let pass = 0, fail = 0;
function eq(name, actual, expected) {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a === b) { pass++; } else { fail++; console.error("FAIL:", name, "\n  actual:  ", a, "\n  expected:", b); }
}
function ok(name, cond) { if (cond) pass++; else { fail++; console.error("FAIL:", name); } }

// 默认设置
const d = S.makeDefaultSettings();
eq("defaults", [d.iconSize, d.compact, d.sticky, d.showAdvanced, d.htmlEnhanced, d.selectionToolbar, d.followFormatting], [15, false, true, true, false, true, true]);
eq("default top count", d.buttons.topOrder.length, S.TOP_BUTTONS.length);
eq("default float count", d.buttons.floatOrder.length, S.FLOAT_BUTTONS.length);
eq("default no hidden", [d.buttons.topHidden.length, d.buttons.floatHidden.length], [0, 0]);

// 规范化：空 / 非法
eq("normalize null == defaults", S.normalizeSettings(null), d);
eq("normalize garbage iconSize", S.normalizeSettings({ iconSize: "big" }).iconSize, 15);
eq("clamp low", S.normalizeSettings({ iconSize: 2 }).iconSize, 14);
eq("clamp high", S.normalizeSettings({ iconSize: 99 }).iconSize, 24);
eq("round", S.normalizeSettings({ iconSize: 17.6 }).iconSize, 18);
eq("followFormatting false kept", S.normalizeSettings({ followFormatting: false }).followFormatting, false);
eq("welcomeSeen default off", d.welcomeSeen, false);
eq("welcomeSeen kept when true", S.normalizeSettings({ welcomeSeen: true }).welcomeSeen, true);
eq("old data without welcomeSeen stays off", S.normalizeSettings({ htmlEnhanced: true }).welcomeSeen, false);
ok("fresh install: null/undefined only", S.isFreshInstall(null) && S.isFreshInstall(undefined));
ok("existing data is not fresh install", !S.isFreshInstall({}) && !S.isFreshInstall({ welcomeSeen: false }) && !S.isFreshInstall("x"));

// 按钮顺序：保留用户顺序，过滤未知与重复，补齐缺失
const prefs = S.normalizeButtonPrefs({
  topOrder: ["bold", "unknown", "bold", "heading"],
  topHidden: ["italic", "italic", "nope"],
  floatOrder: ["floating-clear"],
  floatHidden: ["ghost"],
});
// 老设置里没有 align：迁移时把新按钮插到锚点 heading 之后
eq("order keeps head", prefs.topOrder.slice(0, 4), ["bold", "heading", "align", "undo"]);
eq("align anchored after heading", S.makeDefaultSettings().buttons.topOrder.indexOf("align"), S.makeDefaultSettings().buttons.topOrder.indexOf("heading") + 1);
eq("align catalog group", S.TOP_BUTTONS.find((i) => i.id === "align").group, 1);

ok("order has all top ids", S.TOP_BUTTONS.every((it) => prefs.topOrder.includes(it.id)));
eq("order dedup length", prefs.topOrder.length, S.TOP_BUTTONS.length);
eq("hidden filters unknown/dups", prefs.topHidden, ["italic"]);
eq("float order head", prefs.floatOrder.slice(0, 2), ["floating-clear", "floating-bold"]);
eq("float hidden unknown dropped", prefs.floatHidden, []);

// 预设
const minimal = S.presetButtonPrefs("minimal");
ok("minimal hides size", minimal.topHidden.includes("size"));
ok("minimal hides clear", minimal.topHidden.includes("clear"));
ok("minimal hides float painter", minimal.floatHidden.includes("floating-format-painter"));
ok("minimal hides align", minimal.topHidden.includes("align"));
const standard = S.presetButtonPrefs("standard");
eq("standard == defaults", standard, d.buttons);
ok("standard keeps align", !standard.topHidden.includes("align"));
const full = S.presetButtonPrefs("full");
eq("full no hidden", [full.topHidden.length, full.floatHidden.length], [0, 0]);

// 最近颜色
const recent = S.normalizeRecentColors({
  "text-color": ["#FF0000", "#ff0000", "red", "#abc", "#12345", "#00ff00", "#000001", "#000002", "#000003", "#000004", "#000005"],
  highlighter: "oops",
});
eq("recent text count cap", recent["text-color"].length, S.MAX_RECENT_COLORS);
eq("recent lowercase & dedup", recent["text-color"].slice(0, 2), ["#ff0000", "#00ff00"]);
eq("recent invalid dropped", recent["text-color"].some((c) => !/^#[0-9a-f]{6}$/.test(c)), false);
eq("recent bad shape", recent.highlighter, []);

// 可用性与可见按钮
const s1 = S.normalizeSettings({ htmlEnhanced: true, showAdvanced: false });
ok("html: size available", S.itemAvailable("size", s1));
ok("html: markdown highlight unavailable", !S.itemAvailable("highlight", s1));
ok("html: more unavailable", !S.itemAvailable("more", s1));
ok("align available only with htmlEnhanced", S.itemAvailable("align", s1) && !S.itemAvailable("align", S.makeDefaultSettings()));
const visibleFull = S.visibleButtons("top", S.normalizeSettings({ htmlEnhanced: true })).map((i) => i.id);
ok("visible includes align when html on", visibleFull.includes("align"));
const visible = S.visibleButtons("top", s1).map((i) => i.id);
ok("visible excludes highlight", !visible.includes("highlight"));
ok("visible includes text-color", visible.includes("text-color"));
ok("visible excludes more", !visible.includes("more"));

const s2 = S.normalizeSettings({ buttons: { topOrder: ["clear", "bold"], topHidden: ["redo"] } });
const vis2 = S.visibleButtons("top", s2).map((i) => i.id);
eq("visible respects order", vis2.slice(0, 2), ["clear", "bold"]);
ok("visible respects hidden", !vis2.includes("redo"));
ok("visible excludes html-only when off", !vis2.includes("size") && !vis2.includes("text-color"));

// 每项目录 id 唯一
eq("top ids unique", new Set(S.TOP_BUTTONS.map((i) => i.id)).size, S.TOP_BUTTONS.length);
eq("float ids unique", new Set(S.FLOAT_BUTTONS.map((i) => i.id)).size, S.FLOAT_BUTTONS.length);

// 单独重置按钮布局：defaultButtonPrefs 每次返回全新副本，不共享引用
const resetA = S.defaultButtonPrefs();
resetA.topHidden.push("bold");
resetA.topOrder.reverse();
const resetB = S.defaultButtonPrefs();
ok("defaultButtonPrefs fresh copy", !resetB.topHidden.includes("bold"));
eq("defaultButtonPrefs order intact", resetB.topOrder, S.TOP_BUTTONS.map((i) => i.id));

console.log(`test-settings: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
