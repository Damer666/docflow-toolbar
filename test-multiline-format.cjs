// 回归测试：跨行选区、加粗/颜色顺序、清除格式等边界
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
const {
  PREFIX_RULES,
  applyHtmlTextStyle,
  applyTextFormat,
  clearFormatting,
  clearHighlightFormatting,
  clearHtmlTextStyleProperty,
  setHeading,
  toggleBold,
  toggleInlineFormat,
  toggleLinePrefix,
} = m.exports;

function pos(text, offset) {
  const before = text.slice(0, offset).split("\n");
  return { line: before.length - 1, ch: before.at(-1).length };
}

function makeEditor(text, from, to = from) {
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
      return which === "from" ? this.from : which === "to" ? this.to : this.from;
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
    setCursor(p) {
      this.from = p;
      this.to = p;
    },
  };
  return e;
}

function selectionFor(text, startWord, endWord) {
  const a = text.indexOf(startWord);
  const b = text.indexOf(endWord, a) + endWord.length;
  return [pos(text, a), pos(text, b)];
}

const red = '<span style="color: #ff0000">';
const cases = [
  {
    name: "跨行改色：逐行 span，不跨段落",
    run() {
      const text = "第一行文字\n第二行文字\n第三行文字";
      const [from, to] = selectionFor(text, "行文字", "第三行文");
      const e = makeEditor(text, from, to);
      applyHtmlTextStyle(e, { color: "#ff0000" });
      return {
        got: e.text,
        want:
          `第一${red}行文字</span>\n` +
          `${red}第二行文字</span>\n` +
          `${red}第三行文</span>字`,
      };
    },
  },
  {
    name: "跨行：先改色再加粗",
    run() {
      const text = "第一行文字\n第二行文字\n第三行文字";
      const [from, to] = selectionFor(text, "行文字", "第三行文");
      const e = makeEditor(text, from, to);
      applyHtmlTextStyle(e, { color: "#ff0000" });
      toggleBold(e);
      return {
        got: e.text,
        want:
          `第一${red}<strong>行文字</strong></span>\n` +
          `${red}<strong>第二行文字</strong></span>\n` +
          `${red}<strong>第三行文</strong></span>字`,
      };
    },
  },
  {
    name: "跨行：先加粗再改色",
    run() {
      const text = "第一行文字\n第二行文字\n第三行文字";
      const [from, to] = selectionFor(text, "行文字", "第三行文");
      const e = makeEditor(text, from, to);
      toggleBold(e);
      applyHtmlTextStyle(e, { color: "#ff0000" });
      return {
        got: e.text,
        want:
          `第一${red}<strong>行文字</strong></span>\n` +
          `${red}<strong>第二行文字</strong></span>\n` +
          `${red}<strong>第三行文</strong></span>字`,
      };
    },
  },
  {
    name: "跨行：再次改色不套娃",
    run() {
      const text = "第一行文字\n第二行文字";
      const [from, to] = selectionFor(text, "行文字", "第二行文字");
      const e = makeEditor(text, from, to);
      applyHtmlTextStyle(e, { color: "#ff0000" });
      applyHtmlTextStyle(e, { color: "#00ff00" });
      return {
        got: e.text,
        want:
          `第一<span style="color: #00ff00">行文字</span>\n` +
          `<span style="color: #00ff00">第二行文字</span>`,
      };
    },
  },
  {
    name: "跨行加粗再取消",
    run() {
      const text = "第一行文字\n第二行文字";
      const [from, to] = selectionFor(text, "行文字", "第二行文字");
      const e = makeEditor(text, from, to);
      toggleBold(e);
      toggleBold(e);
      return { got: e.text, want: "第一行文字\n第二行文字" };
    },
  },
  {
    name: "单行：先改色再斜体，使用 em 而非 Markdown",
    run() {
      const text = '<span style="color: #ff0000">文字</span>';
      const a = text.indexOf("文字");
      const e = makeEditor(text, pos(text, a), pos(text, a + 2));
      toggleInlineFormat(e, "_", "斜体");
      return {
        got: e.text,
        want: '<span style="color: #ff0000"><em>文字</em></span>',
      };
    },
  },
  {
    name: "单行：再点斜体可取消 em",
    run() {
      const text = '<span style="color: #ff0000"><em>文字</em></span>';
      const a = text.indexOf("文字");
      const e = makeEditor(text, pos(text, a), pos(text, a + 2));
      toggleInlineFormat(e, "_", "斜体");
      return {
        got: e.text,
        want: '<span style="color: #ff0000">文字</span>',
      };
    },
  },
  {
    name: "单行：颜色内高亮使用 mark",
    run() {
      const text = '<span style="color: #ff0000">文字</span>';
      const a = text.indexOf("文字");
      const e = makeEditor(text, pos(text, a), pos(text, a + 2));
      toggleInlineFormat(e, "==", "高亮");
      return {
        got: e.text,
        want: '<span style="color: #ff0000"><mark>文字</mark></span>',
      };
    },
  },
  {
    name: "跨行改色后清除格式可去掉首尾行 span",
    run() {
      const text = "第一行文字\n第二行文字\n第三行文字";
      const [from, to] = selectionFor(text, "行文字", "第三行文");
      const e = makeEditor(text, from, to);
      applyHtmlTextStyle(e, { color: "#ff0000" });
      clearFormatting(e);
      return { got: e.text, want: "第一行文字\n第二行文字\n第三行文字" };
    },
  },
  {
    name: "跨行改色后恢复默认颜色可清除所有行",
    run() {
      const text = "第一行文字\n第二行文字\n第三行文字";
      const [from, to] = selectionFor(text, "行文字", "第三行文");
      const e = makeEditor(text, from, to);
      applyHtmlTextStyle(e, { color: "#ff0000" });
      clearHtmlTextStyleProperty(e, "color");
      return { got: e.text, want: "第一行文字\n第二行文字\n第三行文字" };
    },
  },
  {
    name: "跨行改色保留标题与列表前缀",
    run() {
      const text = "# 标题文字\n- 列表文字";
      const e = makeEditor(text, pos(text, 0), pos(text, text.length));
      applyHtmlTextStyle(e, { color: "#ff0000" });
      return {
        got: e.text,
        want: `# ${red}标题文字</span>\n- ${red}列表文字</span>`,
      };
    },
  },
  {
    name: "跨行斜体使用 em 标签",
    run() {
      const text = "第一行文字\n第二行文字";
      const [from, to] = selectionFor(text, "行文字", "第二行文字");
      const e = makeEditor(text, from, to);
      toggleInlineFormat(e, "_", "斜体");
      return {
        got: e.text,
        want: "第一<em>行文字</em>\n<em>第二行文字</em>",
      };
    },
  },
  {
    name: "清除格式：逐行去前缀且不误删下划线单词",
    run() {
      const text = "# 标题\n- 列表项\nfoo_bar_baz";
      const e = makeEditor(text, pos(text, 0), pos(text, text.length));
      clearFormatting(e);
      return { got: e.text, want: "标题\n列表项\nfoo_bar_baz" };
    },
  },
  {
    name: "设置标题跳过空行",
    run() {
      const text = "第一段\n\n第三段";
      const e = makeEditor(text, pos(text, 0), pos(text, text.length));
      setHeading(e, 2);
      return { got: e.text, want: "## 第一段\n\n## 第三段" };
    },
  },
  {
    name: "格式刷跨行按行套用 HTML 样式",
    run() {
      const text = "第一行文字\n第二行文字";
      const e = makeEditor(text, pos(text, 0), pos(text, text.length));
      applyTextFormat(e, {
        inline: [{ kind: "html", open: '<span style="color: #ff0000">', close: "</span>" }],
        block: null,
      });
      return {
        got: e.text,
        want: `${red}第一行文字</span>\n${red}第二行文字</span>`,
      };
    },
  },
  {
    name: "清除格式可去掉带属性的 HTML 标签",
    run() {
      const text = '<span style="color: #ff0000"><strong style="x">文字</strong></span>';
      const e = makeEditor(text, pos(text, 0), pos(text, text.length));
      clearFormatting(e);
      return { got: e.text, want: "文字" };
    },
  },
  {
    name: "列表转换跳过空行",
    run() {
      const text = "第一段\n\n第三段";
      const e = makeEditor(text, pos(text, 0), pos(text, text.length));
      toggleLinePrefix(e, PREFIX_RULES.bullet);
      return { got: e.text, want: "- 第一段\n\n- 第三段" };
    },
  },
  {
    name: "有序列表跳过空行且编号连续",
    run() {
      const text = "第一段\n\n第三段";
      const e = makeEditor(text, pos(text, 0), pos(text, text.length));
      toggleLinePrefix(e, PREFIX_RULES.numbered);
      return { got: e.text, want: "1. 第一段\n\n2. 第三段" };
    },
  },
  {
    name: "光标在 mark 内也能清除高亮",
    run() {
      const text = "普通<mark>高亮</mark>文字";
      const cursor = pos(text, text.indexOf("高亮") + 1);
      const e = makeEditor(text, cursor);
      clearHighlightFormatting(e);
      return { got: e.text, want: "普通高亮文字" };
    },
  },
];

let failed = 0;
for (const c of cases) {
  const { got, want } = c.run();
  const ok = got === want;
  console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}`);
  if (!ok) {
    console.log(`    got : ${JSON.stringify(got)}`);
    console.log(`    want: ${JSON.stringify(want)}`);
    failed += 1;
  }
}
if (failed) {
  console.log(`\n${failed} case(s) failed`);
  process.exit(1);
}
console.log(`\n全部 ${cases.length} 组通过`);
