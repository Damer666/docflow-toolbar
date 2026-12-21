// 测试：normalizeHexColor 与 getHtmlColorAtCursor（色条跟随光标）
const fs = require("fs");
const path = require("path");
const esbuild = require("./node_modules/esbuild");
const Module = require("module");

const file = path.resolve(__dirname, "src/formatting.ts");
const src = fs.readFileSync(file, "utf8");
const out = esbuild.transformSync(src, { loader: "ts", format: "cjs", target: "es2020" }).code;
const m = new Module(file, module);
m.filename = file;
m.paths = module.paths;
m._compile(out, file);
const { normalizeHexColor, getHtmlColorAtCursor } = m.exports;

let pass = 0, fail = 0;
function eq(name, actual, expected) {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a === b) pass++; else { fail++; console.error("FAIL:", name, "\n  actual:  ", a, "\n  expected:", b); }
}

// normalizeHexColor
eq("hex 6", normalizeHexColor("#FF00AA"), "#ff00aa");
eq("hex 3", normalizeHexColor("#f0a"), "#ff00aa");
eq("hex spaces", normalizeHexColor("  #123456 "), "#123456");
eq("rgb", normalizeHexColor("rgb(255, 0, 128)"), "#ff0080");
eq("rgba spaces", normalizeHexColor("rgba(0 16 255 / 50%)"), "#0010ff");
eq("clamp rgb", normalizeHexColor("rgb(300, 0, 10)"), "#ff000a");
eq("negative rgb invalid", normalizeHexColor("rgb(-1, 0, 10)"), null);
eq("named invalid", normalizeHexColor("red"), null);
eq("hex 4 invalid", normalizeHexColor("#ffff"), null);
eq("empty", normalizeHexColor(""), null);

function at(text, ch, property = "color") {
  const editor = { getCursor: () => ({ line: 0, ch }), getLine: () => text };
  return getHtmlColorAtCursor(editor, property);
}

// 基本 span 颜色
const c1 = '<span style="color:#ff0000">abc</span>';
eq("inside span", at(c1, c1.indexOf("b")), "#ff0000");
eq("at span content start", at(c1, c1.indexOf(">") + 1), "#ff0000");
eq("at span content end (before close)", at(c1, c1.indexOf("</span>")), "#ff0000");
eq("outside span after", at(c1 + " x", c1.length + 1), null);
eq("before span", at("x " + c1, 0), null);
eq("background not color", at(c1, c1.indexOf("b"), "backgroundColor"), null);

// 嵌套：内层优先，内层无该属性时回退外层
const c2 = '<span style="color: #00ff00"><span style="background-color: rgb(0, 0, 255)">xy</span></span>';
eq("nested inner bg", at(c2, c2.indexOf("xy") + 1, "backgroundColor"), "#0000ff");
eq("nested fallback outer color", at(c2, c2.indexOf("xy") + 1, "color"), "#00ff00");

// 内层覆盖外层
const c3 = '<span style="color:#111111"><span style="color:#222222">z</span></span>';
eq("inner overrides", at(c3, c3.indexOf("z")), "#222222");

// mark 与 ==高亮==
const c4 = 'a <mark>hi</mark> b';
eq("inside mark bg", at(c4, c4.indexOf("h"), "backgroundColor"), "#ffff00");
eq("inside mark color", at(c4, c4.indexOf("h"), "color"), null);
eq("outside mark bg", at(c4, 0, "backgroundColor"), null);
const c5 = '前 ==高亮文字== 后';
eq("inside == bg", at(c5, c5.indexOf("亮"), "backgroundColor"), "#ffff00");
eq("inside == boundary", at(c5, c5.indexOf("==") + 2, "backgroundColor"), "#ffff00");
eq("outside == bg", at(c5, 0, "backgroundColor"), null);

// span 背景色优先于 mark
const c6 = '<mark><span style="background-color:#abcdef">q</span></mark>';
eq("span bg over mark", at(c6, c6.indexOf("q"), "backgroundColor"), "#abcdef");

// 属性顺序与单引号
const c7 = "<span data-x='1' style='font-size: 18px; color: #a1b2c3'>t</span>";
eq("single quote & order", at(c7, c7.indexOf(">t") + 1), "#a1b2c3");

console.log(`test-color-cursor: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
