// 回归测试：加粗与颜色组合的四种操作顺序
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
const { toggleBold, applyHtmlTextStyle } = m.exports;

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

function selectWord(text, word, nth = 0) {
  let i = -1;
  for (let k = 0; k <= nth; k += 1) i = text.indexOf(word, i + 1);
  return [i, i + word.length];
}

const cases = [
  {
    name: "先改色再加粗（本次 bug）",
    run() {
      const text = '<span style="color: #ff0000">文字</span>';
      const [a, b] = selectWord(text, "文字");
      const e = makeEditor(text, pos(text, a), pos(text, b));
      toggleBold(e);
      return {
        got: e.text,
        want: '<span style="color: #ff0000"><strong>文字</strong></span>',
      };
    },
  },
  {
    name: "先加粗再改色（已修复，回归）",
    run() {
      const text = "**文字**";
      const [a, b] = selectWord(text, "文字");
      const e = makeEditor(text, pos(text, a), pos(text, b));
      applyHtmlTextStyle(e, { color: "#0070c0" });
      return {
        got: e.text,
        want: '<span style="color: #0070c0"><strong>文字</strong></span>',
      };
    },
  },
  {
    name: "先色后粗，再取消加粗",
    run() {
      const text = '<span style="color: #ff0000"><strong>文字</strong></span>';
      const [a, b] = selectWord(text, "文字");
      const e = makeEditor(text, pos(text, a), pos(text, b));
      toggleBold(e);
      return {
        got: e.text,
        want: '<span style="color: #ff0000">文字</span>',
      };
    },
  },
  {
    name: "改色后改色（已有 span，不套娃）",
    run() {
      const text = '<span style="color: #ff0000"><strong>文字</strong></span>';
      const [a, b] = selectWord(text, "文字");
      const e = makeEditor(text, pos(text, a), pos(text, b));
      applyHtmlTextStyle(e, { color: "#00ff00" });
      return {
        got: e.text,
        want: '<span style="color: #00ff00"><strong>文字</strong></span>',
      };
    },
  },
  {
    name: "纯 Markdown 文字加粗（不受影响）",
    run() {
      const text = "普通文字";
      const [a, b] = selectWord(text, "文字");
      const e = makeEditor(text, pos(text, a), pos(text, b));
      toggleBold(e);
      return { got: e.text, want: "普通**文字**" };
    },
  },
  {
    name: "选中完整 <strong> 标签取消（含标签包裹选区）",
    run() {
      const text = '<span style="color: #ff0000"><strong>文字</strong></span>';
      const a = text.indexOf("<strong>");
      const b = text.indexOf("</strong>") + "</strong>".length;
      const e = makeEditor(text, pos(text, a), pos(text, b));
      toggleBold(e);
      return {
        got: e.text,
        want: '<span style="color: #ff0000">文字</span>',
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
