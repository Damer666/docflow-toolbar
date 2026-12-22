// 测试：段落对齐（HTML 块）应用、切换、清除、跳过与状态读取
const fs = require("fs");
const path = require("path");
const esbuild = require("./node_modules/esbuild");
const Module = require("module");

let currentLanguage = "zh";
const originalLoad = Module._load;
Module._load = function (request) {
  if (request === "obsidian") return { getLanguage: () => currentLanguage };
  return originalLoad.apply(this, arguments);
};

function loadTs(rel) {
  const file = path.resolve(__dirname, rel);
  const src = fs.readFileSync(file, "utf8");
  const out = esbuild.transformSync(src, { loader: "ts", format: "cjs", target: "es2020" }).code;
  const m = new Module(file, module);
  m.filename = file;
  m.paths = module.paths;
  m._compile(out, file);
  return m.exports;
}

const F = loadTs("src/formatting.ts");
const I = loadTs("src/i18n.ts");
const {
  applyAlignment,
  clearFormatting,
  clearHtmlTextStyle,
  getAlignmentState,
  isAlignmentAppliedToSelection,
} = F;

let pass = 0;
let fail = 0;
function check(name, run) {
  try {
    const problem = run();
    if (problem) {
      fail += 1;
      console.error("FAIL:", name, "\n ", problem);
    } else {
      pass += 1;
    }
  } catch (error) {
    fail += 1;
    console.error("FAIL:", name, "\n ", error && error.stack ? error.stack : error);
  }
}
function expected(name, actual, want) {
  if (JSON.stringify(actual) === JSON.stringify(want)) return "";
  return `${name}\n  actual:   ${JSON.stringify(actual)}\n  expected: ${JSON.stringify(want)}`;
}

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

/** 在 text 中光标落在某个子串内（默认子串末尾）创建编辑器。 */
function cursorIn(text, word, delta = 0) {
  const index = text.indexOf(word);
  if (index < 0) throw new Error(`word not found: ${word}`);
  return makeEditor(text, pos(text, index + delta));
}

function selectFromTo(text, startWord, endWord) {
  const a = text.indexOf(startWord);
  const b = text.indexOf(endWord, a) + endWord.length;
  return makeEditor(text, pos(text, a), pos(text, b));
}

// 1. 普通段落 → div 居中
check("普通段落居中写成 div", () => {
  const e = cursorIn("你好世界", "好", 1);
  const outcome = applyAlignment(e, "center");
  return (
    expected("text", e.text, '<div style="text-align: center">你好世界</div>') ||
    expected("applied", outcome.applied, 1) ||
    expected("skipped", outcome.skipped, []) ||
    expected("cursor", e.from, { line: 0, ch: '<div style="text-align: center">'.length + 2 })
  );
});

// 2. 标题 → hN 带样式
check("H2 标题右对齐写成 h2", () => {
  const e = cursorIn("## 标题文字", "题", 1);
  const outcome = applyAlignment(e, "right");
  return (
    expected("text", e.text, '<h2 style="text-align: right">标题文字</h2>') ||
    expected("applied", outcome.applied, 1) ||
    expected("cursor", e.from, { line: 0, ch: '<h2 style="text-align: right">标题'.length })
  );
});

// 3. 再次切换对齐只更新 style
check("切换对齐只改 text-align", () => {
  const e = cursorIn("你好世界", "好", 1);
  applyAlignment(e, "center");
  const second = applyAlignment(e, "justify");
  return (
    expected("text", e.text, '<div style="text-align: justify">你好世界</div>') ||
    expected("applied", second.applied, 1)
  );
});

// 4. 相同对齐重复应用是幂等的
check("重复应用同向对齐无改动", () => {
  const e = cursorIn("你好世界", "好", 1);
  applyAlignment(e, "center");
  const before = e.text;
  const again = applyAlignment(e, "center");
  return expected("unchanged", e.text, before) || expected("applied", again.applied, 0);
});

// 5. 左对齐清除：普通段落还原 Markdown
check("左对齐清除还原普通段落", () => {
  const e = cursorIn("你好世界", "好", 1);
  applyAlignment(e, "center");
  const outcome = applyAlignment(e, "left");
  return (
    expected("text", e.text, "你好世界") ||
    expected("applied", outcome.applied, 1) ||
    expected("cursor", e.from, { line: 0, ch: 2 })
  );
});

// 6. 左对齐清除：标题还原 Markdown 标题
check("左对齐清除还原标题", () => {
  const e = cursorIn("## 标题文字", "题", 1);
  applyAlignment(e, "center");
  applyAlignment(e, "left");
  return expected("text", e.text, "## 标题文字");
});

// 7. 普通段落左对齐无事发生
check("普通段落左对齐不写入任何内容", () => {
  const e = cursorIn("你好世界", "好", 1);
  const outcome = applyAlignment(e, "left");
  return expected("text", e.text, "你好世界") || expected("applied", outcome.applied, 0);
});

// 8. 行内 Markdown 转成 HTML
check("行内 Markdown 渲染为 HTML", () => {
  const source = "**粗体** 和 *斜体* 以及 ~~删除~~、==高亮==、`code` 与 [链接](https://example.com)";
  const e = cursorIn(source, "粗体", 0);
  applyAlignment(e, "center");
  return expected(
    "text",
    e.text,
    '<div style="text-align: center">' +
      '<strong>粗体</strong> 和 <em>斜体</em> 以及 <del>删除</del>、<mark>高亮</mark>、<code>code</code> 与 ' +
      '<a href="https://example.com">链接</a></div>',
  );
});

// 9. 已有行内 HTML（颜色 span）保留在 div 内
check("行内 span 样式保留", () => {
  const source = '前<span style="color: #ff0000">红字</span>后';
  const e = cursorIn(source, "前", 0);
  applyAlignment(e, "right");
  return expected(
    "text",
    e.text,
    '<div style="text-align: right">前<span style="color: #ff0000">红字</span>后</div>',
  );
});

// 10. 双链转内部链接，清除时还原
check("双链往返", () => {
  const source = "[[目标笔记|别名]]与[[另一篇]]";
  const e = cursorIn(source, "目标笔记", 0);
  applyAlignment(e, "center");
  const aligned = e.text;
  const okAligned = expected(
    "aligned",
    aligned,
    '<div style="text-align: center"><a class="internal-link" data-href="目标笔记">别名</a>与' +
      '<a class="internal-link" data-href="另一篇">另一篇</a></div>',
  );
  if (okAligned) return okAligned;
  applyAlignment(e, "left");
  return expected("roundtrip", e.text, "[[目标笔记|别名]]与[[另一篇]]");
});

// 11. 多段选区：各自成块，保留空行，不吞并相邻段落
check("多段选区逐段对齐", () => {
  const text = "第一段\n\n第二段\n\n第三段";
  const e = selectFromTo(text, "第一段", "第三段");
  const outcome = applyAlignment(e, "center");
  const want =
    '<div style="text-align: center">第一段</div>\n\n' +
    '<div style="text-align: center">第二段</div>\n\n' +
    '<div style="text-align: center">第三段</div>';
  return (
    expected("text", e.text, want) ||
    expected("applied", outcome.applied, 3) ||
    expected("selection", e.getSelection(), want)
  );
});

// 12. 紧邻非空块的段落：前后补空行避免 HTML 块与相邻块粘连
check("紧邻块补空行隔离", () => {
  const text = "## 上方标题\n目标段\n- 下方列表";
  const e = makeEditor(text, { line: 1, ch: 1 });
  applyAlignment(e, "right");
  return (
    expected("text", e.text, '## 上方标题\n\n<div style="text-align: right">目标段</div>\n\n- 下方列表') ||
    expected("cursor", e.from, { line: 2, ch: '<div style="text-align: right">'.length + 1 })
  );
});

// 13. 硬换行 <br> 保留，软换行合并为空格
check("硬换行转 br、软换行合并", () => {
  const text = "第一行  \n第二行\n第三行";
  const e = makeEditor(text, { line: 0, ch: 0 });
  applyAlignment(e, "center");
  return expected(
    "text",
    e.text,
    '<div style="text-align: center">第一行<br>第二行 第三行</div>',
  );
});

// 14. 跳过列表、引用、表格、代码块、公式、标签、嵌入、脚注、分割线、frontmatter
check("各类不支持结构被跳过", () => {
  const source = [
    "---",
    "title: 测试",
    "---",
    "",
    "- 列表项",
    "",
    "> 引用一段",
    "",
    "| 列 | 值 |",
    "| --- | --- |",
    "| a | b |",
    "",
    "```",
    "code();",
    "```",
    "",
    "$$",
    "x = 1",
    "$$",
    "",
    "带 #标签 的段落",
    "",
    "嵌入 ![[图片.png]] 段落",
    "",
    "脚注引用[^1]段落",
    "",
    "---",
    "",
    "[^1]: 脚注内容",
  ].join("\n");
  const e = selectFromTo(source, "title", "脚注内容");
  const before = e.text;
  const outcome = applyAlignment(e, "center");
  return (
    expected("unchanged", e.text, before) ||
    expected("applied", outcome.applied, 0) ||
    expected("skipped", [...outcome.skipped].sort(), [
      "code",
      "divider",
      "embed",
      "footnote",
      "frontmatter",
      "list",
      "math",
      "quote",
      "table",
      "tag",
    ].sort())
  );
});

// 15. 混合选区：支持段照常对齐，跳过段保持原样并报告原因
check("混合选区：段落生效、列表跳过", () => {
  const source = "可以对齐的段落\n\n- 不能动的列表项";
  const e = selectFromTo(source, "可以", "列表项");
  const outcome = applyAlignment(e, "center");
  return (
    expected("text", e.text, '<div style="text-align: center">可以对齐的段落</div>\n\n- 不能动的列表项') ||
    expected("applied", outcome.applied, 1) ||
    expected("skipped", outcome.skipped, ["list"])
  );
});

// 16. 跳过原因去重且提示文案按语言拼接
check("提示文案拼接与去重", () => {
  currentLanguage = "zh";
  const zh = I.getStrings();
  currentLanguage = "en";
  const en = I.getStrings();
  currentLanguage = "zh";
  const noticeZh = I.alignmentNotice(zh, { applied: 1, skipped: ["list", "list", "table"] });
  const noticeEn = I.alignmentNotice(en, { applied: 1, skipped: ["list", "table"] });
  const none = I.alignmentNotice(zh, { applied: 1, skipped: [] });
  return (
    expected("zh", noticeZh, "以下内容暂不支持对齐，未修改：列表、表格") ||
    expected("en", noticeEn, "Alignment is not supported and was left unchanged: lists, tables") ||
    expected("none", none, null)
  );
});

// 17. 读取对齐状态
check("getAlignmentState 读取显式对齐", () => {
  const e = cursorIn("你好世界", "好", 1);
  const before = getAlignmentState(e);
  if (expected("before", before, { alignment: "left", explicit: false })) return "before mismatch";
  applyAlignment(e, "center");
  const after = getAlignmentState(e);
  return expected("after", after, { alignment: "center", explicit: true });
});

// 18. 选区是否全部已是目标对齐
check("isAlignmentAppliedToSelection", () => {
  const text = "第一段\n\n第二段";
  const e = selectFromTo(text, "第一段", "第二段");
  const before = isAlignmentAppliedToSelection(e, "center");
  applyAlignment(e, "center");
  const afterCenter = isAlignmentAppliedToSelection(e, "center");
  const afterRight = isAlignmentAppliedToSelection(e, "right");
  return (
    expected("before", before, false) ||
    expected("afterCenter", afterCenter, true) ||
    expected("afterRight", afterRight, false)
  );
});

// 19. setext 标题转 h2
check("setext 标题转 h2", () => {
  const text = "标题文字\n---";
  const e = cursorIn(text, "标题文字", 0);
  applyAlignment(e, "center");
  return expected("text", e.text, '<h2 style="text-align: center">标题文字</h2>');
});

// 20. 清除 HTML 样式：对齐块解包回 Markdown（保留行内加粗）
check("clearHtmlTextStyle 解包对齐块", () => {
  const e = cursorIn("**加粗**文字", "加粗", 0);
  applyAlignment(e, "center");
  clearHtmlTextStyle(e);
  return expected("text", e.text, "**加粗**文字");
});

// 21. 清除格式：对齐块完全去格式
check("clearFormatting 清空对齐块格式", () => {
  const e = cursorIn("**加粗**文字", "加粗", 0);
  applyAlignment(e, "center");
  clearFormatting(e);
  return expected("text", e.text, "加粗文字");
});

// 22. 多段选区清除对齐
check("多段选区左对齐还原", () => {
  const text = "第一段\n\n第二段";
  const e = selectFromTo(text, "第一段", "第二段");
  applyAlignment(e, "center");
  const outcome = applyAlignment(e, "left");
  return expected("text", e.text, text) || expected("applied", outcome.applied, 2);
});

// 23. 对齐同时保留其他样式（手写的 div 带额外样式时只去掉 text-align）
check("仅去掉 text-align 保留其他样式", () => {
  const text = '<div style="color: red; text-align: center">文字</div>';
  const e = makeEditor(text, { line: 0, ch: 0 });
  applyAlignment(e, "left");
  return expected("text", e.text, '<div style="color: red">文字</div>');
});

// 24. HTML 块（非对齐 div）跳过
check("普通 HTML 块跳过", () => {
  const text = '<div class="box">\n内部内容\n</div>';
  const e = makeEditor(text, { line: 1, ch: 0 });
  const outcome = applyAlignment(e, "center");
  return expected("text", e.text, text) || expected("skipped", outcome.skipped, ["html"]);
});

// 25. 多段改动合并为一次 transaction（真实 Obsidian 里一步撤销全部还原）
check("多段改动合并为单次 transaction", () => {
  const text = "第一段\n\n第二段";
  const e = selectFromTo(text, "第一段", "第二段");
  e.txCount = 0;
  e.transaction = function (tx) {
    this.txCount += 1;
    const sorted = [...tx.changes].sort((a, b) => this.offset(b.from) - this.offset(a.from));
    for (const change of sorted) this.replaceRange(change.text, change.from, change.to);
  };
  applyAlignment(e, "center");
  return (
    expected("txCount", e.txCount, 1) ||
    expected(
      "text",
      e.text,
      '<div style="text-align: center">第一段</div>\n\n<div style="text-align: center">第二段</div>',
    ) ||
    expected("selection", e.getSelection(), e.text)
  );
});

console.log(`test-align: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
