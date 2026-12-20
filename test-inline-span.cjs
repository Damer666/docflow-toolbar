// 回归测试：选区连带整个 <span> 标签时，加粗/斜体/下划线/删除线/高亮/行内码/改色 不应套娃或失效
const fs = require("fs");
const esbuild = require("./node_modules/esbuild");
const Module = require("module");

const file = require("path").resolve(__dirname, "src/formatting.ts");
const src = fs.readFileSync(file, "utf8");
const out = esbuild.transformSync(src, { loader: "ts", format: "cjs", target: "es2020" }).code;
const m = new Module(file, module);
m.filename = file;
m.paths = module.paths;
m._compile(out, file);
const { toggleBold, toggleInlineFormat, applyHtmlTextStyle, toggleHtmlTag } = m.exports;

function pos(text, offset) {
  const before = text.slice(0, offset).split("\n");
  return { line: before.length - 1, ch: before.at(-1).length };
}

function makeEditor(text, from, to) {
  const e = {
    text,
    from,
    to,
    offset(p) {
      return this.text.split("\n").slice(0, p.line).reduce((n, l) => n + l.length + 1, 0) + p.ch;
    },
    offsets() {
      return [this.offset(this.from), this.offset(this.to)];
    },
    getSelection() {
      const [a, b] = this.offsets();
      return this.text.slice(a, b);
    },
    getCursor(which) {
      return which === "from" ? this.from : this.to;
    },
    getCursorOld() {
      return this.from;
    },
    getLine(line) {
      return this.text.split("\n")[line];
    },
    lastLine() {
      return this.text.split("\n").length - 1;
    },
    replaceRange(value, a, b) {
      const x = this.offset(a);
      const y = this.offset(b);
      this.text = this.text.slice(0, x) + value + this.text.slice(y);
    },
    replaceSelection(value) {
      const [a, b] = this.offsets();
      this.text = this.text.slice(0, a) + value + this.text.slice(b);
      this.to = { line: this.from.line, ch: this.from.ch + value.length };
    },
    setSelection(a, b) {
      this.from = a;
      this.to = b;
    },
  };
  return e;
}

function selectWhole(text) {
  return makeEditor(text, pos(text, 0), pos(text, text.length));
}

function selectWord(text, word) {
  const i = text.indexOf(word);
  return makeEditor(text, pos(text, i), pos(text, i + word.length));
}

const SPAN = '<span style="color: #ff0000">文字</span>';

const cases = [
  {
    name: "整 span 选中再加粗（先改色后加粗，本次 bug）",
    run() {
      const e = selectWhole(SPAN);
      toggleBold(e);
      return { got: e.text, want: '<span style="color: #ff0000"><strong>文字</strong></span>' };
    },
  },
  {
    name: "整 span 加粗结果再次选中取消加粗",
    run() {
      const e = selectWhole('<span style="color: #ff0000"><strong>文字</strong></span>');
      toggleBold(e);
      return { got: e.text, want: SPAN };
    },
  },
  {
    name: "整 span 选中再加粗后再次 toggle（选区仍为整段）",
    run() {
      const e = selectWhole(SPAN);
      toggleBold(e);
      toggleBold(e);
      return { got: e.text, want: SPAN };
    },
  },
  {
    name: "整 span 选中 → 斜体",
    run() {
      const e = selectWhole(SPAN);
      toggleInlineFormat(e, "_", "斜体");
      return { got: e.text, want: '<span style="color: #ff0000"><em>文字</em></span>' };
    },
  },
  {
    name: "整 span 选中 → 下划线",
    run() {
      const e = selectWhole(SPAN);
      toggleInlineFormat(e, "<u>", "下划线");
      return { got: e.text, want: '<span style="color: #ff0000"><u>文字</u></span>' };
    },
  },
  {
    name: "整 span 选中 → 删除线",
    run() {
      const e = selectWhole(SPAN);
      toggleInlineFormat(e, "~~", "删除线");
      return { got: e.text, want: '<span style="color: #ff0000"><del>文字</del></span>' };
    },
  },
  {
    name: "整 span 选中 → 高亮",
    run() {
      const e = selectWhole(SPAN);
      toggleInlineFormat(e, "==", "高亮");
      return { got: e.text, want: '<span style="color: #ff0000"><mark>文字</mark></span>' };
    },
  },
  {
    name: "整 span 选中 → 行内代码",
    run() {
      const e = selectWhole(SPAN);
      toggleInlineFormat(e, "`", "代码");
      return { got: e.text, want: '<span style="color: #ff0000"><code>文字</code></span>' };
    },
  },
  {
    name: "整 span 选中 → 上标",
    run() {
      const e = selectWhole(SPAN);
      toggleHtmlTag(e, "sup", "上标");
      return { got: e.text, want: '<span style="color: #ff0000"><sup>文字</sup></span>' };
    },
  },
  {
    name: "整 span 选中 → 改色（更新 span，不套娃）",
    run() {
      const e = selectWhole(SPAN);
      applyHtmlTextStyle(e, { color: "#00ff00" });
      return { got: e.text, want: '<span style="color: #00ff00">文字</span>' };
    },
  },
  {
    name: "整 span（内已加粗）选中 → 加背景色（保留 strong）",
    run() {
      const text = '<span style="color: #ff0000"><strong>文字</strong></span>';
      const e = selectWhole(text);
      applyHtmlTextStyle(e, { backgroundColor: "#00b0f0" });
      return {
        got: e.text,
        want: '<span style="color: #ff0000; background-color: #00b0f0"><strong>文字</strong></span>',
      };
    },
  },
  {
    name: "改色后改字号（整 span 选中，不套娃）",
    run() {
      const e = selectWhole(SPAN);
      applyHtmlTextStyle(e, { fontSize: 20 });
      return { got: e.text, want: '<span style="color: #ff0000; font-size: 20px">文字</span>' };
    },
  },
  {
    name: "span 内文字（仅内容）加粗：仍嵌在 span 内",
    run() {
      const e = selectWord(SPAN, "文字");
      toggleBold(e);
      return { got: e.text, want: '<span style="color: #ff0000"><strong>文字</strong></span>' };
    },
  },
  {
    name: "整句连 span 全选加粗：span 落在 strong 内层",
    run() {
      const text = '前<span style="color: #ff0000">红</span>后';
      const e = selectWhole(text);
      toggleBold(e);
      return {
        got: e.text,
        want: '<strong>前<span style="color: #ff0000">红</span>后</strong>',
      };
    },
  },
];

let failed = 0;
for (const c of cases) {
  const { got, want } = c.run();
  const ok = got === want;
  console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}`);
  if (!ok) {
    console.log(`    got : ${got}`);
    console.log(`    want: ${want}`);
    failed += 1;
  }
}
if (failed) {
  console.log(`\n${failed} case(s) failed`);
  process.exit(1);
}
console.log(`\n全部 ${cases.length} 组通过`);
