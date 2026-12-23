// 测试：浮动工具栏归属编辑器所在文档 / 窗口，且不会浮在弹窗之上（1.0.33）
const fs = require("fs");
const path = require("path");

const toolbarSrc = fs.readFileSync(path.resolve(__dirname, "src/toolbar.ts"), "utf8");
const css = fs.readFileSync(path.resolve(__dirname, "styles.css"), "utf8");

let pass = 0, fail = 0;
function ok(name, cond) { if (cond) pass++; else { fail++; console.error("FAIL:", name); } }

// 文档与窗口必须取编辑器自己的 ownerDocument / defaultView，不能用全局 activeDocument（设置窗聚焦时会指向设置窗）。
ok("doc getter follows the editor document", /private get doc\(\): Document \{\s*return this\.view\.contentEl\.ownerDocument;/.test(toolbarSrc));
ok("win getter follows the editor window", /private get win\(\): Window \{\s*return this\.doc\.defaultView \?\? window;/.test(toolbarSrc));
ok("floating toolbar is appended to the editor document body", toolbarSrc.includes("this.doc.body.appendChild(root);"));
ok("floating toolbar is not appended to activeDocument", !/activeDocument\.body\.appendChild/.test(toolbarSrc));
ok("no activeDocument listeners left in toolbar", !/activeDocument\.addEventListener|activeDocument\.removeEventListener/.test(toolbarSrc));
ok("no activeDocument.activeElement left in toolbar", !/activeDocument\.activeElement/.test(toolbarSrc));
ok("floating geometry uses the editor window", toolbarSrc.includes("this.win.getSelection()") && toolbarSrc.includes("this.win.innerWidth") && toolbarSrc.includes("this.win.innerHeight") && !/window\.getSelection\(\)|window\.innerWidth|window\.innerHeight/.test(toolbarSrc));

// 弹窗打开时收起浮动工具栏，关闭后恢复。
ok("detects an open modal in the editor document", /private hasOpenModal\(\): boolean \{\s*return this\.doc\.querySelector\("\.modal-container"\) !== null;/.test(toolbarSrc));
ok("updateFloatingToolbar hides while a modal is open", /this\.visibleEntries\("float"\)\.length === 0 \|\|\s*this\.hasOpenModal\(\)/.test(toolbarSrc));
ok("positionFloatingToolbar bails out while a modal is open", /if \(this\.hasOpenModal\(\)\) \{\s*root\.hidden = true;\s*return;\s*\}/.test(toolbarSrc));
ok("observes modal open/close on the editor document body", /new MutationObserver\(\(\) => this\.updateFloatingToolbar\(\)\);\s*modalObserver\.observe\(this\.doc\.body, \{ childList: true \}\);/.test(toolbarSrc));
ok("disconnects the modal observer on destroy", toolbarSrc.includes("modalObserver.disconnect()"));

// 层级压在 Obsidian 弹窗层（--layer-modal，默认 50）之下。
const floatingRule = (css.match(/\.docflow-floating-toolbar \{[^}]*\}/) || [""])[0];
ok("floating toolbar sits below the modal layer", /z-index:\s*calc\(var\(--layer-modal, 50\) - 1\)/.test(floatingRule));
ok("floating toolbar no longer uses z-index 60", !/z-index:\s*60\b/.test(floatingRule));

console.log(`test-floating-layer: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
