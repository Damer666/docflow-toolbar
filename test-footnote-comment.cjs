// 回归测试：脚注与注释插入
const fs = require("fs");
const esbuild = require("./node_modules/esbuild");
const Module = require("module");
const path = require("path");

const file = path.resolve(__dirname, "src/formatting.ts");
const out = esbuild.transformSync(fs.readFileSync(file, "utf8"), {
  loader: "ts", format: "cjs", target: "es2020",
}).code;
const m = new Module(file, module);
m.filename = file;
m.paths = module.paths;
m._compile(out, file);
const { insertFootnote, toggleComment } = m.exports;

function pos(text, offset) {
  const before = text.slice(0, offset).split("\n");
  return { line: before.length - 1, ch: before.at(-1).length };
}

function makeEditor(text, from, to) {
  return {
    text, from, to,
    offset(p) { return this.text.split("\n").slice(0, p.line).reduce((n, l) => n + l.length + 1, 0) + p.ch; },
    offsets() { return [this.offset(this.from), this.offset(this.to)]; },
    getSelection() { const [a, b] = this.offsets(); return this.text.slice(a, b); },
    getCursor(w) { return w === "from" ? this.from : this.to; },
    getLine(l) { return this.text.split("\n")[l]; },
    lastLine() { return this.text.split("\n").length - 1; },
    getValue() { return this.text; },
    replaceRange(value, a, b) {
      const x = this.offset(a), y = this.offset(b);
      this.text = this.text.slice(0, x) + value + this.text.slice(y);
    },
    replaceSelection(value) {
      const [a, b] = this.offsets();
      this.text = this.text.slice(0, a) + value + this.text.slice(b);
      this.to = { line: this.from.line, ch: this.from.ch + value.length };
    },
    setSelection(a, b) { this.from = a; this.to = b; },
  };
}
function sel(text, word) { const a = text.indexOf(word); return [pos(text, a), pos(text, a + word.length)]; }

function assert(name, cond, detail) {
  if (cond) console.log(`PASS  ${name}`);
  else { console.log(`FAIL  ${name}\n      ${detail}`); process.exitCode = 1; }
}

// 1. 首次插入（选中）
{
  const t = "结论很重要";
  const [a, b] = sel(t, "重要");
  const e = makeEditor(t, a, b);
  insertFootnote(e, "来源");
  assert("脚注首次插入：标记包裹选区 + 文末定义",
    e.text === "结论很[^1] 重要\n[^1]: 来源", `got: ${JSON.stringify(e.text)}`);
}

// 2. 编号递增，不覆盖已有
{
  const t = "甲[^1]乙[^2]\n[^1]: A\n[^2]: B";
  const [a, b] = sel(t, "丙");
  const t2 = "甲[^1]乙[^2]丙\n[^1]: A\n[^2]: B";
  const e = makeEditor(t2, ...sel(t2, "丙"));
  insertFootnote(e, "C");
  assert("脚注编号递增到 3",
    e.text.includes("[^3] 丙") && e.text.includes("[^3]: C") && (e.text.match(/\[\^3\]/g) || []).length === 2,
    `got: ${JSON.stringify(e.text)}`);
}

// 3. 填补中间空号
{
  const t = "甲[^1]乙[^3]\n[^1]: A\n[^3]: C";
  const e = makeEditor(t, ...sel(t, "乙"));
  insertFootnote(e, "B");
  assert("脚注填补空号 2",
    e.text.includes("[^2]") && e.text.includes("[^2]: B"),
    `got: ${JSON.stringify(e.text)}`);
}

// 4. 无选区插入标记占位
{
  const t = "一句话";
  const e = makeEditor(t, pos(t, 3), pos(t, 3));
  insertFootnote(e, "说明");
  assert("脚注无选区也插入标记与定义",
    e.text.includes("[^1] ") && e.text.includes("[^1]: 说明"),
    `got: ${JSON.stringify(e.text)}`);
}

// 5. 注释包裹选中
{
  const t = "这是草稿内容";
  const e = makeEditor(t, ...sel(t, "草稿"));
  toggleComment(e);
  assert("注释包裹选中文字", e.text === "这是%%草稿%%内容", `got: ${JSON.stringify(e.text)}`);
}

// 6. 注释取消（选区含 %%）
{
  const t = "这是%%草稿%%内容";
  const e = makeEditor(t, ...sel(t, "%%草稿%%"));
  toggleComment(e);
  assert("注释取消", e.text === "这是草稿内容", `got: ${JSON.stringify(e.text)}`);
}

// 7. 注释取消（选区在内部）
{
  const t = "这是%%草稿%%内容";
  const e = makeEditor(t, ...sel(t, "草稿"));
  toggleComment(e);
  assert("注释取消（内部选区）", e.text === "这是草稿内容", `got: ${JSON.stringify(e.text)}`);
}

// 8. 无选区插入注释占位并选中
{
  const t = "开头";
  const e = makeEditor(t, pos(t, 2), pos(t, 2));
  toggleComment(e);
  assert("注释无选区插入占位", e.text === "开头%%注释%%", `got: ${JSON.stringify(e.text)}`);
}

console.log(process.exitCode ? "\n有用例失败" : "\n全部通过");
