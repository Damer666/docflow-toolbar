// 测试：getHistoryAvailability（撤销 / 重做按钮的可用状态）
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
const { getHistoryAvailability } = m.exports;

let pass = 0, fail = 0;
function eq(name, actual, expected) {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a === b) pass++; else { fail++; console.error("FAIL:", name, "\n  actual:  ", a, "\n  expected:", b); }
}

const editorWith = (values) => ({ cm: { state: { values } } });

// 正常读取历史状态：done / undone 长度决定可撤销 / 可重做
eq("empty history", getHistoryAvailability(editorWith([{}, { done: [], undone: [] }])), { canUndo: false, canRedo: false });
eq("can undo only", getHistoryAvailability(editorWith([{ done: [1], undone: [] }])), { canUndo: true, canRedo: false });
eq("can redo only", getHistoryAvailability(editorWith([{ done: [], undone: [1] }])), { canUndo: false, canRedo: true });
eq("both available", getHistoryAvailability(editorWith([null, { done: [1, 2], undone: [3] }])), { canUndo: true, canRedo: true });

// 其他状态槽不是历史状态时跳过，继续找后面的历史槽
eq(
  "skip unrelated slots",
  getHistoryAvailability(editorWith([{ decorations: [] }, { done: [], undone: [1] }, { done: [1], undone: [] }])),
  { canUndo: false, canRedo: true },
);

// 读不到时保守返回都可用（避免误置灰）
eq("no cm", getHistoryAvailability({}), { canUndo: true, canRedo: true });
eq("cm without state", getHistoryAvailability({ cm: {} }), { canUndo: true, canRedo: true });
eq("values not array", getHistoryAvailability(editorWith({ done: [1], undone: [] })), { canUndo: true, canRedo: true });
eq("malformed history", getHistoryAvailability(editorWith([{ done: "x", undone: [] }])), { canUndo: true, canRedo: true });
eq("null editor", getHistoryAvailability(null), { canUndo: true, canRedo: true });

// 读取抛错时兜底
const throwing = {};
Object.defineProperty(throwing, "cm", {
  get() {
    throw new Error("boom");
  },
});
eq("throws", getHistoryAvailability(throwing), { canUndo: true, canRedo: true });

console.log(`test-history: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
