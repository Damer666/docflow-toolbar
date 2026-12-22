import type { Editor, MarkdownView } from "obsidian";

export interface EditorLike {
  view: MarkdownView;
  editor: Editor;
}

export interface PrefixRule {
  pattern: RegExp;
  prefix: (indent: string, index: number) => string;
}

export const PREFIX_RULES = {
  bullet: {
    pattern: /^(\s*)(?:[-+*]\s+(?!\[[ xX]\]\s))/,
    prefix: (indent: string) => `${indent}- `,
  } satisfies PrefixRule,
  numbered: {
    pattern: /^(\s*)(?:\d+[.)]\s+)/,
    prefix: (_indent: string, index: number) => `${index + 1}. `,
  } satisfies PrefixRule,
  task: {
    pattern: /^(\s*)(?:[-+*]\s+\[[ xX]\]\s+)/,
    prefix: (indent: string) => `${indent}- [ ] `,
  } satisfies PrefixRule,
  quote: {
    pattern: /^(\s*)>\s?/,
    prefix: (indent: string) => `${indent}> `,
  } satisfies PrefixRule,
} satisfies Record<string, PrefixRule>;

function offsetFromPosition(editor: Editor, position: { line: number; ch: number }): number {
  let offset = 0;
  for (let line = 0; line < position.line; line += 1) {
    offset += editor.getLine(line).length + 1;
  }
  return offset + position.ch;
}

function positionFromOffset(
  editor: Editor,
  origin: { line: number; ch: number },
  offset: number,
): { line: number; ch: number } {
  const editorOffset = offsetFromPosition(editor, origin);
  const targetOffset = Math.max(0, editorOffset + offset);
  let remaining = targetOffset;
  let line = 0;
  while (line < editor.lastLine() && remaining > editor.getLine(line).length) {
    remaining -= editor.getLine(line).length + 1;
    line += 1;
  }
  return { line, ch: Math.min(remaining, editor.getLine(line).length) };
}

function selectedRange(editor: Editor): { from: { line: number; ch: number }; to: { line: number; ch: number } } {
  return {
    from: editor.getCursor("from"),
    to: editor.getCursor("to"),
  };
}

function replaceAndSelect(
  editor: Editor,
  replacement: string,
  selectionStart: number,
  selectionEnd: number,
): void {
  const origin = editor.getCursor("from");
  editor.replaceSelection(replacement);
  editor.setSelection(
    positionFromOffset(editor, origin, selectionStart),
    positionFromOffset(editor, origin, selectionEnd),
  );
}

function hasWrappedSelection(editor: Editor, marker: string): boolean {
  const selection = editor.getSelection();
  return (
    selection.length >= marker.length * 2 &&
    selection.startsWith(marker) &&
    selection.endsWith(marker)
  );
}

function hasSurroundingMarkers(editor: Editor, marker: string): boolean {
  const { from, to } = selectedRange(editor);
  if (from.line !== to.line) return false;
  const line = editor.getLine(from.line);
  return (
    from.ch >= marker.length &&
    line.slice(from.ch - marker.length, from.ch) === marker &&
    line.slice(to.ch, to.ch + marker.length) === marker
  );
}

const HTML_INLINE_FORMATS: Record<
  string,
  { tag: string; open: string; close: string; markdown: RegExp }
> = {
  "**": {
    tag: "strong",
    open: "<strong>",
    close: "</strong>",
    // 只有整段都包在 **…** / __…__ 里才算“整段已加粗”，局部加粗不能被当成整段已加粗去取消
    markdown: /^(?:\*\*(?:(?!\*\*)[\s\S])*\*\*|__(?:(?!__)[\s\S])*__)$/,
  },
  "_": {
    tag: "em",
    open: "<em>",
    close: "</em>",
    markdown: /^(?:\*(?!\*)[^*\n]+\*|_(?![_\w])[^_\n]+_(?!\w))$/,
  },
  "~~": { tag: "del", open: "<del>", close: "</del>", markdown: /^~~(?:(?!~~)[\s\S])*~~$/ },
  "==": { tag: "mark", open: "<mark>", close: "</mark>", markdown: /^==(?:(?!==)[\s\S])*==$/ },
  "<u>": { tag: "u", open: "<u>", close: "</u>", markdown: /^<u>[\s\S]*<\/u>$/i },
  "`": { tag: "code", open: "<code>", close: "</code>", markdown: /^`[^`\n]*`$/ },
};

export function toggleInlineFormat(
  editor: Editor,
  marker: string,
  placeholder = "文本",
): void {
  const selection = editor.getSelection();

  if (selection && hasWrappedSelection(editor, marker)) {
    const inner = selection.slice(marker.length, -marker.length);
    replaceAndSelect(editor, inner, 0, inner.length);
    return;
  }

  if (selection && hasSurroundingMarkers(editor, marker)) {
    const { from, to } = selectedRange(editor);
    editor.replaceRange("", { line: to.line, ch: to.ch }, { line: to.line, ch: to.ch + marker.length });
    editor.replaceRange("", { line: from.line, ch: from.ch - marker.length }, from);
    editor.setSelection(
      { line: from.line, ch: from.ch - marker.length },
      { line: to.line, ch: to.ch - marker.length },
    );
    return;
  }

  if (!selection) {
    const replacement = `${marker}${placeholder}${marker}`;
    replaceAndSelect(editor, replacement, marker.length, marker.length + placeholder.length);
    return;
  }

  const htmlFormat = HTML_INLINE_FORMATS[marker];
  const range = selectedRange(editor);

  // 选区连带整个 `<span ...>...</span>`（实时预览里选中带颜色/字号文字时常见）：
  // 不能把 Markdown 标记包在 HTML 外面（不渲染），改用逐行 HTML 标签并放进 span 内层。
  if (htmlFormat && selectionContainsCompleteSpan(selection)) {
    toggleInlineTagAcrossLines(
      editor,
      range.from,
      range.to,
      htmlFormat.tag,
      htmlFormat.open,
      htmlFormat.close,
      (segment) => htmlFormat.markdown.test(segment),
    );
    return;
  }

  if (htmlFormat && range.from.line === range.to.line) {
    if (toggleHtmlInlineTag(editor, htmlFormat.tag, htmlFormat.open, htmlFormat.close)) return;
  }

  // 跨行选区用逐行 HTML 标签，避免 Markdown 标记跨段落失效。
  if (selection.includes("\n") && htmlFormat) {
    toggleInlineTagAcrossLines(
      editor,
      range.from,
      range.to,
      htmlFormat.tag,
      htmlFormat.open,
      htmlFormat.close,
      (segment) => htmlFormat.markdown.test(segment),
    );
    return;
  }

  const replacement = `${marker}${selection}${marker}`;
  replaceAndSelect(editor, replacement, marker.length, marker.length + selection.length);
}

function isHtmlTagActive(editor: Editor, tags: string[]): boolean {
  const selection = editor.getSelection();
  if (selection && tags.some((tag) => new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*</${tag}\\s*>`, "i").test(selection))) {
    return true;
  }
  const { from, to } = selectedRange(editor);
  if (from.line !== to.line) return false;
  const line = editor.getLine(from.line);
  const openPattern = new RegExp(`<(?:${tags.join("|")})\\b[^>]*>`, "gi");
  const closePattern = new RegExp(`</(?:${tags.join("|")})\\s*>`, "gi");
  const opens: number[] = [];
  const closes: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = openPattern.exec(line))) opens.push(match.index);
  while ((match = closePattern.exec(line))) closes.push(match.index);
  const open = opens.filter((index) => index < from.ch).pop();
  const close = closes.find((index) => index >= to.ch);
  if (open === undefined || close === undefined) return false;
  return !closes.some((index) => index > open && index < from.ch)
    && !opens.some((index) => index > to.ch && index < close);
}

export function isInlineFormatActive(editor: Editor, marker: string): boolean {
  const htmlTags: Record<string, string[]> = {
    "**": ["strong", "b"],
    "_": ["em", "i"],
    "~~": ["del", "s"],
    "==": ["mark"],
    "<u>": ["u"],
    "`": ["code"],
  };
  const selection = editor.getSelection();
  if (selection) {
    if (hasWrappedSelection(editor, marker) || hasSurroundingMarkers(editor, marker)) return true;
    return htmlTags[marker] ? isHtmlTagActive(editor, htmlTags[marker]) : false;
  }

  const cursor = editor.getCursor();
  const line = editor.getLine(cursor.line);
  if (
    cursor.ch >= marker.length &&
    line.slice(cursor.ch - marker.length, cursor.ch) === marker &&
    line.slice(cursor.ch, cursor.ch + marker.length) === marker
  ) return true;
  return htmlTags[marker] ? isHtmlTagActive(editor, htmlTags[marker]) : false;
}

export function setHeading(editor: Editor, level: number): void {
  const { from, to } = selectedRange(editor);
  const safeLevel = Math.max(0, Math.min(6, level));

  for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
    const line = editor.getLine(lineNumber);
    if (!line.trim()) continue;
    const withoutHeading = line.replace(/^#{1,6}\s+/, "");
    const nextLine = safeLevel === 0 ? withoutHeading : `${"#".repeat(safeLevel)} ${withoutHeading}`;
    editor.replaceRange(nextLine, { line: lineNumber, ch: 0 }, { line: lineNumber, ch: line.length });
  }
}

export function getHeadingLevel(editor: Editor): number {
  const cursor = editor.getCursor();
  const match = editor.getLine(cursor.line).match(/^(#{1,6})\s+/);
  return match ? match[1].length : 0;
}

/** 读取光标所在位置 HTML span 上的 font-size（px），用于工具栏字号框实时同步。 */
export function getHtmlFontSize(editor: Editor): number | null {
  const cursor = editor.getCursor("from");
  const line = editor.getLine(cursor.line);
  const span = findEnclosingHtmlSpan(line, cursor.ch, cursor.ch);
  if (!span) return null;
  const openingTag = line.slice(span.openStart, span.openEnd);
  const styleMatch = openingTag.match(/\sstyle\s*=\s*(["'])(.*?)\1/i);
  if (!styleMatch) return null;
  const declaration = styleMatch[2]
    .split(";")
    .map((item) => item.trim())
    .find((item) => /^font-size\s*:/i.test(item));
  if (!declaration) return null;
  const value = declaration.slice(declaration.indexOf(":") + 1).trim();
  const match = value.match(/^(\d+(?:\.\d+)?)px$/i);
  return match ? Math.round(Number(match[1])) : null;
}

/** 把 #rgb / #rrggbb / rgb() / rgba() 统一成小写 #rrggbb；无法识别返回 null。 */
export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim().toLowerCase();
  const hexMatch = trimmed.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hexMatch) {
    const hex = hexMatch[1];
    return hex.length === 3 ? `#${hex.split("").map((char) => char + char).join("")}` : `#${hex}`;
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (rgbMatch) {
    const channel = (raw: string) => Math.min(255, Math.max(0, Number(raw))).toString(16).padStart(2, "0");
    return `#${channel(rgbMatch[1])}${channel(rgbMatch[2])}${channel(rgbMatch[3])}`;
  }
  return null;
}

/** 返回包含指定位置的全部 `<span>`（最内层在前），用于逐层向上找颜色。 */
function findEnclosingHtmlSpans(line: string, from: number, to: number): HtmlSpanRange[] {
  const tokens = /<span\b[^>]*>|<\/span>/gi;
  const stack: Array<{ openStart: number; openEnd: number }> = [];
  const found: HtmlSpanRange[] = [];
  let match: RegExpExecArray | null;
  while ((match = tokens.exec(line))) {
    if (/^<\/span/i.test(match[0])) {
      const open = stack.pop();
      if (!open) continue;
      const closeStart = match.index;
      const closeEnd = closeStart + match[0].length;
      if (open.openEnd <= from && to <= closeStart) {
        found.push({ openStart: open.openStart, openEnd: open.openEnd, closeStart, closeEnd });
      }
    } else {
      stack.push({ openStart: match.index, openEnd: match.index + match[0].length });
    }
  }
  return found.sort((a, b) => b.openStart - a.openStart);
}

function isInsideMarkToken(line: string, position: number): boolean {
  const tokens = /<mark\b[^>]*>|<\/mark\s*>/gi;
  let depth = 0;
  let match: RegExpExecArray | null;
  while ((match = tokens.exec(line))) {
    if (match.index >= position) break;
    depth = /^<\/mark/i.test(match[0]) ? Math.max(0, depth - 1) : depth + 1;
  }
  return depth > 0;
}

function isInsideMarkdownRange(line: string, position: number, marker: string): boolean {
  const pattern = new RegExp(`${escapeRegExp(marker)}([\\s\\S]*?)${escapeRegExp(marker)}`, "g");
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line))) {
    const start = match.index + marker.length;
    const end = match.index + match[0].length - marker.length;
    if (position >= start && position <= end) return true;
  }
  return false;
}

/**
 * 读取光标所在位置实际生效的字体颜色或背景色（小写 #rrggbb），用于色条跟随光标。
 * 由内向外检查 `<span style="...">`，背景色再回退到 `<mark>` 与 `==高亮==`（默认亮黄）。
 */
export function getHtmlColorAtCursor(editor: Editor, property: "color" | "backgroundColor"): string | null {
  const cursor = editor.getCursor("from");
  const line = editor.getLine(cursor.line);
  const cssProperty = property === "backgroundColor" ? "background-color" : property;
  for (const span of findEnclosingHtmlSpans(line, cursor.ch, cursor.ch)) {
    const openingTag = line.slice(span.openStart, span.openEnd);
    const styleMatch = openingTag.match(/\sstyle\s*=\s*(["'])(.*?)\1/i);
    if (!styleMatch) continue;
    const declaration = styleMatch[2]
      .split(";")
      .map((item) => item.trim())
      .find((item) => new RegExp(`^${cssProperty}\\s*:`, "i").test(item));
    if (!declaration) continue;
    const color = normalizeHexColor(declaration.slice(declaration.indexOf(":") + 1));
    if (color) return color;
  }
  if (property === "backgroundColor") {
    if (isInsideMarkToken(line, cursor.ch) || isInsideMarkdownRange(line, cursor.ch, "==")) return "#ffff00";
  }
  return null;
}

export function toggleLinePrefix(editor: Editor, rule: PrefixRule): void {
  const { from, to } = selectedRange(editor);
  const lines: Array<{ lineNumber: number; line: string }> = [];
  for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
    const line = editor.getLine(lineNumber);
    // 空行不生成空列表项，也不参与“是否已全部加前缀”的判断。
    if (!line.trim()) continue;
    lines.push({ lineNumber, line });
  }
  if (!lines.length) return;

  const matches = lines.map((entry) => entry.line.match(rule.pattern));
  const shouldRemove = matches.every(Boolean);

  for (let index = 0; index < lines.length; index += 1) {
    const { lineNumber, line } = lines[index];
    const match = matches[index];
    const indent = match?.[1] ?? line.match(/^\s*/)?.[0] ?? "";
    let nextLine: string;

    if (shouldRemove && match) {
      const prefixLength = match[0].length - indent.length;
      nextLine = indent + line.slice(indent.length + prefixLength);
    } else if (!match) {
      let content = line.slice(indent.length);
      if (rule === PREFIX_RULES.task) {
        content = content.replace(/^\d+[.)]\s+/, "");
      } else if (rule === PREFIX_RULES.bullet || rule === PREFIX_RULES.numbered) {
        content = content.replace(/^(?:[-+*]\s+\[[ xX]\]\s+|\d+[.)]\s+)/, "");
      }
      nextLine = rule.prefix(indent, index) + content;
    } else {
      nextLine = line;
    }

    editor.replaceRange(nextLine, { line: lineNumber, ch: 0 }, { line: lineNumber, ch: line.length });
  }
}

export function isLinePrefixActive(editor: Editor, rule: PrefixRule): boolean {
  const { from, to } = selectedRange(editor);
  for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
    if (!rule.pattern.test(editor.getLine(lineNumber))) return false;
  }
  return true;
}

export function toggleCodeBlock(editor: Editor, placeholder = "代码"): void {
  const selection = editor.getSelection() || placeholder;
  const trimmed = selection.trim();

  if (trimmed.startsWith("```") && trimmed.endsWith("```") && trimmed.length >= 6) {
    const inner = trimmed.slice(3, -3).replace(/^\n/, "").replace(/\n$/, "");
    replaceAndSelect(editor, inner, 0, inner.length);
    return;
  }

  const { from, to } = selectedRange(editor);
  const fenceBefore = from.line > 0 && /^```/.test(editor.getLine(from.line - 1));
  const fenceAfter = to.line < editor.lastLine() && /^```/.test(editor.getLine(to.line + 1));
  if (fenceBefore && fenceAfter) {
    const endFenceLine = to.line + 1;
    if (endFenceLine < editor.lastLine()) {
      editor.replaceRange("", { line: endFenceLine, ch: 0 }, { line: endFenceLine + 1, ch: 0 });
    } else {
      editor.replaceRange(
        "",
        { line: endFenceLine - 1, ch: editor.getLine(endFenceLine - 1).length },
        { line: endFenceLine, ch: editor.getLine(endFenceLine).length },
      );
    }

    const startFenceLine = from.line - 1;
    if (startFenceLine < editor.lastLine()) {
      editor.replaceRange("", { line: startFenceLine, ch: 0 }, { line: startFenceLine + 1, ch: 0 });
    } else {
      editor.replaceRange(
        "",
        { line: startFenceLine, ch: 0 },
        { line: startFenceLine, ch: editor.getLine(startFenceLine).length },
      );
    }

    const innerEndLine = Math.max(startFenceLine, to.line - 1);
    editor.setSelection(
      { line: startFenceLine, ch: 0 },
      { line: innerEndLine, ch: editor.getLine(innerEndLine).length },
    );
    return;
  }

  const replacement = `\`\`\`\n${selection}\n\`\`\``;
  replaceAndSelect(editor, replacement, 4, 4 + selection.length);
}

export function insertCallout(
  editor: Editor,
  placeholder = "在这里输入内容",
  title = "提示",
): void {
  const selection = editor.getSelection() || placeholder;
  const content = selection
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
  const replacement = `> [!note] ${title}\n${content}`;
  replaceAndSelect(editor, replacement, replacement.indexOf("\n") + 2, replacement.length);
}

export function insertDivider(editor: Editor): void {
  const cursor = editor.getCursor();
  const line = editor.getLine(cursor.line);
  const prefix = line.length === 0 ? "" : "\n";
  const suffix = cursor.line === editor.lastLine() ? "\n" : "\n\n";
  editor.replaceSelection(`${prefix}---${suffix}`);
}

/**
 * Insert an Obsidian footnote. Wraps the selection with `[^n]` and appends the
 * matching definition `[^n]: ` at the end of the note. The number is the next
 * free integer, so repeated use never collides with existing footnotes.
 */
export function insertFootnote(editor: Editor, placeholder = "脚注说明"): void {
  const value = editor.getValue();
  const numbers = new Set<number>();
  const markerPattern = /\[\^(\d+)\]/g;
  let match: RegExpExecArray | null;
  while ((match = markerPattern.exec(value))) {
    numbers.add(Number(match[1]));
  }
  let next = 1;
  while (numbers.has(next)) next += 1;

  const selection = editor.getSelection();
  const markerOpen = `[^${next}]`;

  // Insert the marker first (wrapping the selection if any).
  if (selection) {
    replaceAndSelect(editor, `${markerOpen} ${selection}`, 0, markerOpen.length);
  } else {
    replaceAndSelect(editor, `${markerOpen} `, 0, markerOpen.length);
  }

  // Append the definition at the end of the note, keeping it on its own line.
  const last = editor.lastLine();
  const lastLineText = editor.getLine(last);
  const definition = `[^${next}]: ${placeholder}`;
  const needsLeadingBreak = lastLineText.length > 0;
  editor.replaceRange(
    `${needsLeadingBreak ? "\n" : ""}${definition}`,
    { line: last, ch: lastLineText.length },
    { line: last, ch: lastLineText.length },
  );
}

/** Toggle an Obsidian inline comment `%%...%%` around the selection. */
export function toggleComment(editor: Editor, placeholder = "注释"): void {
  const selection = editor.getSelection();

  if (selection && hasWrappedSelection(editor, "%%")) {
    const inner = selection.slice(2, -2);
    replaceAndSelect(editor, inner, 0, inner.length);
    return;
  }

  if (selection && hasSurroundingMarkers(editor, "%%")) {
    const { from, to } = selectedRange(editor);
    editor.replaceRange("", { line: to.line, ch: to.ch }, { line: to.line, ch: to.ch + 2 });
    editor.replaceRange("", { line: from.line, ch: from.ch - 2 }, from);
    editor.setSelection(
      { line: from.line, ch: from.ch - 2 },
      { line: to.line, ch: to.ch - 2 },
    );
    return;
  }

  const inner = selection || placeholder;
  replaceAndSelect(editor, `%%${inner}%%`, 2, 2 + inner.length);
}

export function indentListLines(editor: Editor): void {
  const { from, to } = selectedRange(editor);
  for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
    const line = editor.getLine(lineNumber);
    if (/^\s*(?:[-+*]\s|\d+[.)]\s|>\s?)/.test(line)) {
      editor.replaceRange(`  ${line}`, { line: lineNumber, ch: 0 }, { line: lineNumber, ch: line.length });
    }
  }
}

export function outdentListLines(editor: Editor): void {
  const { from, to } = selectedRange(editor);
  for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
    const line = editor.getLine(lineNumber);
    const match = line.match(/^(?: {1,2}|\t)/);
    if (!match) continue;
    const nextLine = line.slice(match[0].length);
    editor.replaceRange(nextLine, { line: lineNumber, ch: 0 }, { line: lineNumber, ch: line.length });
  }
}

export function toggleHtmlTag(editor: Editor, tag: "sup" | "sub", placeholder: string): void {
  const open = `<${tag}>`;
  const close = `</${tag}>`;
  const selection = editor.getSelection();
  const { from, to } = selectedRange(editor);
  if (selection.toLowerCase().startsWith(open) && selection.toLowerCase().endsWith(close)) {
    const inner = selection.slice(open.length, -close.length);
    replaceAndSelect(editor, inner, 0, inner.length);
    return;
  }
  if (selection && from.line === to.line) {
    const line = editor.getLine(from.line);
    if (
      line.slice(from.ch - open.length, from.ch).toLowerCase() === open &&
      line.slice(to.ch, to.ch + close.length).toLowerCase() === close
    ) {
      editor.replaceRange("", { line: to.line, ch: to.ch }, { line: to.line, ch: to.ch + close.length });
      editor.replaceRange("", { line: from.line, ch: from.ch - open.length }, from);
      editor.setSelection(
        { line: from.line, ch: from.ch - open.length },
        { line: to.line, ch: to.ch - open.length },
      );
      return;
    }
  }
  if (selection && from.line === to.line && selectionContainsCompleteSpan(selection)) {
    toggleInlineTagAcrossLines(editor, from, to, tag, open, close);
    return;
  }
  const inner = selection || placeholder;
  const replacement = `${open}${inner}${close}`;
  replaceAndSelect(editor, replacement, open.length, open.length + inner.length);
}

export function insertDateTime(editor: Editor, kind: "date" | "time"): void {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  const value = kind === "date"
    ? `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    : `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  editor.replaceSelection(value);
}

export function removeLink(editor: Editor): void {
  const selection = editor.getSelection();
  const markdownLink = selection.match(/^!?\[([^\]]*)\]\([^)]*\)$/);
  const wikiLink = selection.match(/^\[\[[^\]|]*(?:\|([^\]]*))?\]\]$/);
  if (markdownLink || wikiLink) {
    const label = markdownLink?.[1] ?? wikiLink?.[1] ?? "";
    replaceAndSelect(editor, label, 0, label.length);
    return;
  }

  const { from, to } = selectedRange(editor);
  if (from.line !== to.line) return;
  const line = editor.getLine(from.line);
  const pattern = /!?\[([^\]]*)\]\([^)]*\)|\[\[[^\]|]*(?:\|([^\]]*))?\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line))) {
    const start = match.index;
    const end = start + match[0].length;
    if (from.ch < start || to.ch > end) continue;
    const label = match[1] ?? match[2] ?? "";
    editor.replaceRange(label, { line: from.line, ch: start }, { line: from.line, ch: end });
    editor.setSelection({ line: from.line, ch: start }, { line: from.line, ch: start + label.length });
    return;
  }
}

export interface HtmlTextStyle {
  fontSize?: number;
  color?: string;
  backgroundColor?: string;
}

function normalizeHtmlTextStyle(style: HtmlTextStyle): HtmlTextStyle {
  const normalized: HtmlTextStyle = {};
  if (typeof style.fontSize === "number" && Number.isFinite(style.fontSize)) {
    normalized.fontSize = Math.max(8, Math.min(96, Math.round(style.fontSize)));
  }
  if (style.color && /^#[0-9a-f]{6}$/i.test(style.color)) normalized.color = style.color.toLowerCase();
  if (style.backgroundColor && /^#[0-9a-f]{6}$/i.test(style.backgroundColor)) {
    normalized.backgroundColor = style.backgroundColor.toLowerCase();
  }
  return normalized;
}

function htmlStyleString(style: HtmlTextStyle): string {
  const normalized = normalizeHtmlTextStyle(style);
  const declarations: string[] = [];
  if (normalized.fontSize !== undefined) declarations.push(`font-size: ${normalized.fontSize}px`);
  if (normalized.color) declarations.push(`color: ${normalized.color}`);
  if (normalized.backgroundColor) declarations.push(`background-color: ${normalized.backgroundColor}`);
  return declarations.join("; ");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function convertMarkdownFormattingToHtml(selection: string): string {
  const wrappers: Array<{
    pattern: RegExp;
    innerGroup: number;
    prefix: string;
    suffix: string;
  }> = [
    { pattern: /^(\*\*|__)([\s\S]*)\1$/, innerGroup: 2, prefix: "<strong>", suffix: "</strong>" },
    { pattern: /^~~([\s\S]*)~~$/, innerGroup: 1, prefix: "<del>", suffix: "</del>" },
    { pattern: /^==([\s\S]*)==$/, innerGroup: 1, prefix: "<mark>", suffix: "</mark>" },
    { pattern: /^<u>([\s\S]*)<\/u>$/i, innerGroup: 1, prefix: "<u>", suffix: "</u>" },
    { pattern: /^(\*|_)([\s\S]*)\1$/, innerGroup: 2, prefix: "<em>", suffix: "</em>" },
  ];

  for (const wrapper of wrappers) {
    const match = selection.match(wrapper.pattern);
    if (!match) continue;
    const inner = convertMarkdownFormattingToHtml(match[wrapper.innerGroup]);
    return `${wrapper.prefix}${inner}${wrapper.suffix}`;
  }

  return selection
    .replace(/(\*\*|__)([\s\S]*?)\1/g, "<strong>$2</strong>")
    .replace(/~~([\s\S]*?)~~/g, "<del>$1</del>")
    .replace(/==([\s\S]*?)==/g, "<mark>$1</mark>")
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, "$1<em>$2</em>");
}

interface MarkdownRange {
  start: number;
  end: number;
}

interface HtmlSpanRange {
  openStart: number;
  openEnd: number;
  closeStart: number;
  closeEnd: number;
}

function findEnclosingMarkdownRange(line: string, from: number, to: number): MarkdownRange | null {
  const patterns: Array<{ pattern: RegExp; prefixGroup: boolean }> = [
    { pattern: /(\*\*|__)([\s\S]*?)\1/g, prefixGroup: false },
    { pattern: /~~([\s\S]*?)~~/g, prefixGroup: false },
    { pattern: /==([\s\S]*?)==/g, prefixGroup: false },
    { pattern: /`([^`\n]*)`/g, prefixGroup: false },
    { pattern: /(^|[^*])\*([^*\n]+)\*(?!\*)/g, prefixGroup: true },
    { pattern: /(^|[^_\w])_([^_\n]+)_(?!\w)/g, prefixGroup: true },
  ];
  let best: MarkdownRange | null = null;
  for (const { pattern, prefixGroup } of patterns) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(line))) {
      const prefixLength = prefixGroup ? match[1]?.length ?? 0 : 0;
      const start = match.index + prefixLength;
      const end = match.index + match[0].length;
      if (start < from && to < end && (!best || end - start < best.end - best.start)) {
        best = { start, end };
      }
    }
  }
  return best;
}

function expandMarkdownFormattingSelection(line: string, from: number, to: number): MarkdownRange {
  let start = from;
  let end = to;
  let enclosing = findEnclosingMarkdownRange(line, start, end);
  while (enclosing) {
    start = enclosing.start;
    end = enclosing.end;
    enclosing = findEnclosingMarkdownRange(line, start, end);
  }
  return { start, end };
}

function findEnclosingHtmlSpan(line: string, from: number, to: number): HtmlSpanRange | null {
  const tokens = /<span\b[^>]*>|<\/span>/gi;
  const stack: Array<{ openStart: number; openEnd: number }> = [];
  let best: HtmlSpanRange | null = null;
  let match: RegExpExecArray | null;
  while ((match = tokens.exec(line))) {
    if (/^<\/span/i.test(match[0])) {
      const open = stack.pop();
      if (!open) continue;
      const closeStart = match.index;
      const closeEnd = closeStart + match[0].length;
      if (open.openEnd <= from && to <= closeStart && (!best || open.openStart > best.openStart)) {
        best = { openStart: open.openStart, openEnd: open.openEnd, closeStart, closeEnd };
      }
    } else {
      stack.push({ openStart: match.index, openEnd: match.index + match[0].length });
    }
  }
  return best;
}

/** 扫描文本里最外层的完整 `<span ...>...</span>`（嵌套的只保留外层）。 */
function findTopLevelSpans(text: string): HtmlSpanRange[] {
  const tokens = /<span\b[^>]*>|<\/span\s*>/gi;
  const stack: Array<{ openStart: number; openEnd: number }> = [];
  const all: HtmlSpanRange[] = [];
  let match: RegExpExecArray | null;
  while ((match = tokens.exec(text))) {
    if (/^<\/span/i.test(match[0])) {
      const open = stack.pop();
      if (!open) continue;
      all.push({
        openStart: open.openStart,
        openEnd: open.openEnd,
        closeStart: match.index,
        closeEnd: match.index + match[0].length,
      });
    } else {
      stack.push({ openStart: match.index, openEnd: match.index + match[0].length });
    }
  }
  return all.filter(
    (span) => !all.some((other) => other !== span && other.openStart < span.openStart && other.closeEnd > span.closeEnd),
  );
}

/** 整个选区恰好就是一个完整的 `<span ...>...</span>` 时返回它。 */
function getWholeSpanSelection(selection: string): HtmlSpanRange | null {
  const spans = findTopLevelSpans(selection);
  if (spans.length === 1 && spans[0].openStart === 0 && spans[0].closeEnd === selection.length) {
    return spans[0];
  }
  return null;
}

/** 选区里是否包含完整的 span 标签（实时预览里选中带色文字时通常如此）。 */
function selectionContainsCompleteSpan(selection: string): boolean {
  return findTopLevelSpans(selection).length > 0;
}

function cssPropertyName(declaration: string): string {
  const separator = declaration.indexOf(":");
  return separator < 0 ? "" : declaration.slice(0, separator).trim().toLowerCase();
}

function applyDeclarationsToOpeningTag(openingTag: string, declarations: string[]): string {
  const stylePattern = /\sstyle\s*=\s*(["'])(.*?)\1/i;
  const styleMatch = openingTag.match(stylePattern);
  const existing = styleMatch
    ? styleMatch[2].split(";").map((item) => item.trim()).filter(Boolean)
    : [];
  const replacedProperties = new Set(declarations.map(cssPropertyName));
  const nextDeclarations = [
    ...existing.filter((declaration) => !replacedProperties.has(cssPropertyName(declaration))),
    ...declarations,
  ];
  const nextStyle = nextDeclarations.join("; ");
  if (!styleMatch) return `${openingTag.slice(0, -1)} style="${nextStyle}">`;
  const quote = styleMatch[1];
  return nextStyle
    ? openingTag.replace(stylePattern, ` style=${quote}${nextStyle}${quote}`)
    : openingTag.replace(stylePattern, "");
}

function updateHtmlSpanStyle(
  line: string,
  from: number,
  to: number,
  declarations: string[],
): { line: string; from: number; to: number } | null {
  const span = findEnclosingHtmlSpan(line, from, to);
  if (!span) return null;
  const openingTag = line.slice(span.openStart, span.openEnd);
  const nextOpeningTag = applyDeclarationsToOpeningTag(openingTag, declarations);
  const nextLine = line.slice(0, span.openStart) + nextOpeningTag + line.slice(span.openEnd);
  const delta = nextOpeningTag.length - openingTag.length;
  return { line: nextLine, from: from + delta, to: to + delta };
}

/** 行首的块级标记（标题、引用、列表、待办）不参与行内样式包裹。 */
function leadingBlockPrefixLength(line: string): number {
  const match = line.match(
    /^(\s*(?:#{1,6}\s+|>\s?|(?:[-+*]|\d+[.)])\s+\[[ xX]\]\s+|(?:[-+*]|\d+[.)])\s+))/,
  );
  return match ? match[1].length : 0;
}

function isCodeFenceLine(line: string): boolean {
  return /^\s*(```|~~~)/.test(line);
}

/**
 * 选区首尾落在已有 span 内部时，把跨出边界的闭合/开始标签排除在外，
 * 避免出现 `<strong>文字</span></strong>` 这类交错标签。
 */
function resolveLineSelection(
  line: string,
  start: number,
  end: number,
): { start: number; end: number; span: HtmlSpanRange | null } {
  let span = findEnclosingHtmlSpan(line, start, end);
  if (!span) {
    const startSpan = findEnclosingHtmlSpan(line, start, start);
    if (startSpan && end > startSpan.closeStart) end = startSpan.closeStart;
    const endSpan = findEnclosingHtmlSpan(line, end, end);
    if (endSpan && start < endSpan.openEnd) start = endSpan.openEnd;
    span = findEnclosingHtmlSpan(line, start, end);
  }
  return { start, end, span };
}

/** 给单行内的一个片段套上样式；已有完整 span 时只更新其 style，避免套娃。 */
function wrappingSpanBounds(segment: string): { openEnd: number; closeStart: number } | null {
  if (!/^<span\b/i.test(segment) || !/<\/span>\s*$/i.test(segment)) return null;
  const openEnd = segment.indexOf(">") + 1;
  const closeStart = segment.toLowerCase().lastIndexOf("</span>");
  return openEnd > 0 && closeStart >= openEnd ? { openEnd, closeStart } : null;
}

function styleInlineSegment(
  segment: string,
  declarations: string[],
  openTag: string,
): { text: string; contentStart: number; contentEnd: number } {
  const span = wrappingSpanBounds(segment);
  if (span) {
    const openingTag = segment.slice(0, span.openEnd);
    const nextOpeningTag = applyDeclarationsToOpeningTag(openingTag, declarations);
    const inner = segment.slice(span.openEnd, span.closeStart);
    return {
      text: `${nextOpeningTag}${inner}</span>`,
      contentStart: nextOpeningTag.length,
      contentEnd: nextOpeningTag.length + inner.length,
    };
  }
  const html = convertMarkdownFormattingToHtml(segment);
  return {
    text: `${openTag}${html}</span>`,
    contentStart: openTag.length,
    contentEnd: openTag.length + html.length,
  };
}

/**
 * 跨行选区按行拆分样式，每行一个独立的 span。
 * 行内 HTML 不能可靠跨越块级段落，整段包一个 span 会导致 Obsidian 不渲染颜色。
 */
function applyHtmlTextStyleAcrossLines(
  editor: Editor,
  from: { line: number; ch: number },
  to: { line: number; ch: number },
  declarations: string[],
  openTag: string,
): void {
  const changes: Array<{ line: number; originalLength: number; text: string }> = [];
  let first: { line: number; ch: number } | null = null;
  let last: { line: number; ch: number } | null = null;

  for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
    const line = editor.getLine(lineNumber);
    if (isCodeFenceLine(line)) continue;

    let start = lineNumber === from.line ? from.ch : 0;
    let end = lineNumber === to.line ? to.ch : line.length;
    if (start >= end) continue;

    const expanded = expandMarkdownFormattingSelection(line, start, end);
    start = expanded.start;
    end = expanded.end;

    const prefixLength = leadingBlockPrefixLength(line);
    if (start < prefixLength) start = prefixLength;
    if (start >= end) continue;

    const resolved = resolveLineSelection(line, start, end);
    start = resolved.start;
    end = resolved.end;
    if (start >= end) continue;

    const segment = line.slice(start, end);
    if (!segment.trim()) continue;

    let nextLine: string;
    let contentStart: number;
    let contentEnd: number;
    if (resolved.span) {
      const openingTag = line.slice(resolved.span.openStart, resolved.span.openEnd);
      const nextOpeningTag = applyDeclarationsToOpeningTag(openingTag, declarations);
      nextLine =
        line.slice(0, resolved.span.openStart) +
        nextOpeningTag +
        line.slice(resolved.span.openEnd);
      contentStart = resolved.span.openStart + nextOpeningTag.length;
      contentEnd = contentStart + (resolved.span.closeStart - resolved.span.openEnd);
    } else {
      const styled = styleInlineSegment(segment, declarations, openTag);
      nextLine = line.slice(0, start) + styled.text + line.slice(end);
      contentStart = start + styled.contentStart;
      contentEnd = start + styled.contentEnd;
    }

    changes.push({ line: lineNumber, originalLength: line.length, text: nextLine });
    if (!first) first = { line: lineNumber, ch: contentStart };
    last = { line: lineNumber, ch: contentEnd };
  }

  for (let index = changes.length - 1; index >= 0; index -= 1) {
    const change = changes[index];
    editor.replaceRange(
      change.text,
      { line: change.line, ch: 0 },
      { line: change.line, ch: change.originalLength },
    );
  }
  if (first && last) editor.setSelection(first, last);
}

/** 整段文字是否都被 `<tag>…</tag>` 覆盖（允许几个相邻标签拼满整段，如 <strong>a</strong><strong>b</strong>）。 */
function isCoveredByInlineTag(text: string, tag: string): boolean {
  const tokens = new RegExp(`<${tag}\\b[^>]*>|</${tag}\\s*>`, "gi");
  let depth = 0;
  let hasTag = false;
  let outsideText = false;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = tokens.exec(text))) {
    if (depth === 0 && text.slice(last, match.index).trim()) {
      outsideText = true;
      break;
    }
    if (/^<\//.test(match[0])) depth = Math.max(0, depth - 1);
    else {
      depth += 1;
      hasTag = true;
    }
    last = match.index + match[0].length;
  }
  return !outsideText && hasTag && depth === 0 && !text.slice(last).trim();
}

/** 选中的片段是否整体已处于该 HTML 标签内（整段被 <tag> 包裹，或选区外紧邻一对开闭标签）。 */
function segmentHasInlineTag(line: string, start: number, end: number, segment: string, tag: string): boolean {
  // 1) 整段被 <tag>…</tag> 覆盖；或者整段是一个外层 span，span 内容被 <tag> 整体包裹
  if (isCoveredByInlineTag(segment, tag)) return true;
  const span = wrappingSpanBounds(segment);
  if (span && isCoveredByInlineTag(segment.slice(span.openEnd, span.closeStart), tag)) return true;

  // 2) 选区本身不含标签，但左右紧邻一对 <tag>…</tag>
  const { opens, closes } = collectHtmlTagTokens(line, tag);
  const open = opens.filter((token) => token.end <= start).pop();
  const close = closes.find((token) => token.start >= end);
  if (!open || !close) return false;
  return (
    !closes.some((token) => token.start > open.end && token.start < start) &&
    !opens.some((token) => token.start > end && token.start < close.start)
  );
}

function addInlineTagToSegment(segment: string, tag: string, openTag: string, closeTag: string): string {
  // HTML 标签内不会解析 Markdown，先把片段里的 **加粗** / *斜体* 等转成 HTML 再套标签
  const html = convertMarkdownFormattingToHtml(segment);
  const span = wrappingSpanBounds(html);
  if (span) {
    const inner = html.slice(span.openEnd, span.closeStart);
    return `${html.slice(0, span.openEnd)}${openTag}${inner}${closeTag}${html.slice(span.closeStart)}`;
  }
  return `${openTag}${html}${closeTag}`;
}

/**
 * 跨行切换 HTML 行内标签（加粗/斜体/下划线/高亮/行内代码）。
 * 同样按行拆开，避免把整段包进一个跨块级元素的标签。
 */
function toggleInlineTagAcrossLines(
  editor: Editor,
  from: { line: number; ch: number },
  to: { line: number; ch: number },
  tag: string,
  openTag: string,
  closeTag: string,
  isMarkdownActive?: (segment: string) => boolean,
): void {
  const entries: Array<{
    line: number;
    start: number;
    end: number;
    originalLength: number;
    segment: string;
    active: boolean;
  }> = [];

  for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
    const line = editor.getLine(lineNumber);
    if (isCodeFenceLine(line)) continue;
    let start = lineNumber === from.line ? from.ch : 0;
    let end = lineNumber === to.line ? to.ch : line.length;
    if (start >= end) continue;
    const expanded = expandMarkdownFormattingSelection(line, start, end);
    start = expanded.start;
    end = expanded.end;
    const prefixLength = leadingBlockPrefixLength(line);
    if (start < prefixLength) start = prefixLength;
    if (start >= end) continue;
    const resolved = resolveLineSelection(line, start, end);
    start = resolved.start;
    end = resolved.end;
    if (start >= end) continue;
    const segment = line.slice(start, end);
    if (!segment.trim()) continue;
    entries.push({
      line: lineNumber,
      start,
      end,
      originalLength: line.length,
      segment,
      active: segmentHasInlineTag(line, start, end, segment, tag) || Boolean(isMarkdownActive?.(segment)),
    });
  }

  if (!entries.length) return;
  const remove = entries.every((entry) => entry.active);
  const changes: Array<{ line: number; originalLength: number; text: string }> = [];
  let first: { line: number; ch: number } | null = null;
  let last: { line: number; ch: number } | null = null;

  for (const entry of entries) {
    let next: string;
    let contentStart: number;
    let contentEnd: number;

    if (remove) {
      next = entry.segment
        .replace(new RegExp(`<${tag}\\b[^>]*>`, "gi"), "")
        .replace(new RegExp(`</${tag}\\s*>`, "gi"), "");
      if (tag === "strong") next = next.replace(/(\*\*|__)([\s\S]*?)\1/g, "$2");
    } else if (entry.active) {
      next = entry.segment;
    } else {
      next = addInlineTagToSegment(entry.segment, tag, openTag, closeTag);
    }
    // 选区覆盖完整标签，后续改色/再次加粗才能正确识别为同一格式层。
    contentStart = 0;
    contentEnd = next.length;

    changes.push({
      line: entry.line,
      originalLength: entry.originalLength,
      text: lineWithSegment(editor.getLine(entry.line), entry.start, entry.end, next),
    });
    if (!first) first = { line: entry.line, ch: entry.start + contentStart };
    last = { line: entry.line, ch: entry.start + contentEnd };
  }

  for (let index = changes.length - 1; index >= 0; index -= 1) {
    const change = changes[index];
    editor.replaceRange(
      change.text,
      { line: change.line, ch: 0 },
      { line: change.line, ch: change.originalLength },
    );
  }
  if (first && last) editor.setSelection(first, last);
}

function lineWithSegment(line: string, start: number, end: number, segment: string): string {
  return line.slice(0, start) + segment + line.slice(end);
}

export function applyHtmlTextStyle(editor: Editor, style: HtmlTextStyle): void {
  const styleText = htmlStyleString(style);
  if (!styleText) return;
  const declarations = styleText.split(";").map((item) => item.trim()).filter(Boolean);

  const selection = editor.getSelection() || "文本";
  const exactWrapper = new RegExp(`^<span style="${escapeRegExp(styleText)}">([\\s\\S]*)<\\/span>$`, "i");
  const openTag = `<span style="${styleText}">`;
  const wrappedMatch = selection.match(exactWrapper);
  if (wrappedMatch) {
    replaceAndSelect(editor, wrappedMatch[1], 0, wrappedMatch[1].length);
    return;
  }

  const { from, to } = selectedRange(editor);
  if (editor.getSelection() && from.line === to.line) {
    // 选区恰好覆盖整个 `<span ...>...</span>`（实时预览里选中带色/字号文字）：更新这个 span 的样式，避免套娃
    const wholeSpan = getWholeSpanSelection(editor.getSelection());
    if (wholeSpan) {
      const openingTag = editor.getLine(from.line).slice(from.ch, from.ch + wholeSpan.openEnd);
      const inner = editor.getLine(from.line).slice(from.ch + wholeSpan.openEnd, from.ch + wholeSpan.closeStart);
      const nextOpeningTag = applyDeclarationsToOpeningTag(openingTag, declarations);
      editor.replaceRange(`${nextOpeningTag}${inner}</span>`, from, to);
      editor.setSelection(
        positionFromOffset(editor, from, nextOpeningTag.length),
        positionFromOffset(editor, from, nextOpeningTag.length + inner.length),
      );
      return;
    }
  }

  if (editor.getSelection() && from.line !== to.line) {
    applyHtmlTextStyleAcrossLines(editor, from, to, declarations, openTag);
    return;
  }
  if (selection && from.line === to.line) {
    const line = editor.getLine(from.line);
    if (
      from.ch >= openTag.length &&
      line.slice(from.ch - openTag.length, from.ch) === openTag &&
      line.slice(to.ch, to.ch + "</span>".length) === "</span>"
    ) {
      editor.replaceRange("", { line: to.line, ch: to.ch }, { line: to.line, ch: to.ch + "</span>".length });
      editor.replaceRange("", { line: from.line, ch: from.ch - openTag.length }, from);
      editor.setSelection(
        { line: from.line, ch: from.ch - openTag.length },
        { line: to.line, ch: to.ch - openTag.length },
      );
      return;
    }
  }

  let source = selection;
  let replaceFrom = from;
  let replaceTo = to;
  let updatedExistingSpan = false;

  if (selection && from.line === to.line) {
    let line = editor.getLine(from.line);
    const originalLineLength = line.length;
    let currentFrom = from.ch;
    let currentTo = to.ch;
    const updated = updateHtmlSpanStyle(line, currentFrom, currentTo, declarations);
    if (updated) {
      line = updated.line;
      currentFrom = updated.from;
      currentTo = updated.to;
      updatedExistingSpan = true;
    }

    const expanded = expandMarkdownFormattingSelection(line, currentFrom, currentTo);
    if (expanded.start !== currentFrom || expanded.end !== currentTo) {
      source = line.slice(expanded.start, expanded.end);
      replaceFrom = { line: from.line, ch: expanded.start };
      replaceTo = { line: to.line, ch: expanded.end };
      const htmlSelection = convertMarkdownFormattingToHtml(source);
      const replacement = updatedExistingSpan ? htmlSelection : `${openTag}${htmlSelection}</span>`;
      const selectionOffset = updatedExistingSpan ? 0 : openTag.length;
      editor.replaceRange(replacement, replaceFrom, replaceTo);
      editor.setSelection(
        positionFromOffset(editor, replaceFrom, selectionOffset),
        positionFromOffset(editor, replaceFrom, selectionOffset + htmlSelection.length),
      );
      return;
    }

    if (updatedExistingSpan) {
      editor.replaceRange(
        line,
        { line: from.line, ch: 0 },
        { line: from.line, ch: originalLineLength },
      );
      editor.setSelection(
        { line: from.line, ch: currentFrom },
        { line: to.line, ch: currentTo },
      );
      return;
    }
  }

  const htmlSelection = convertMarkdownFormattingToHtml(source);
  const replacement = `${openTag}${htmlSelection}</span>`;
  editor.replaceRange(replacement, replaceFrom, replaceTo);
  editor.setSelection(
    positionFromOffset(editor, replaceFrom, openTag.length),
    positionFromOffset(editor, replaceFrom, openTag.length + htmlSelection.length),
  );
}

interface HtmlTagToken {
  start: number;
  end: number;
}

function collectHtmlTagTokens(line: string, tag: string): { opens: HtmlTagToken[]; closes: HtmlTagToken[] } {
  const openRe = new RegExp(`<${tag}\\b[^>]*>`, "gi");
  const closeRe = new RegExp(`</${tag}\\s*>`, "gi");
  const opens: HtmlTagToken[] = [];
  const closes: HtmlTagToken[] = [];
  let match: RegExpExecArray | null;
  while ((match = openRe.exec(line))) {
    opens.push({ start: match.index, end: match.index + match[0].length });
  }
  while ((match = closeRe.exec(line))) {
    closes.push({ start: match.index, end: match.index + match[0].length });
  }
  return { opens, closes };
}

/**
 * 单行内切换 HTML 行内标签：已存在则移除，在颜色 span 内则插入真实标签，
 * 普通 Markdown 文本交给调用方继续走原生标记。
 */
function toggleHtmlInlineTag(editor: Editor, tag: string, openTag: string, closeTag: string): boolean {
  const selection = editor.getSelection();
  const { from, to } = selectedRange(editor);
  if (from.line !== to.line) return false;

  if (selection) {
    const exact = selection.match(
      new RegExp(`^<${tag}\\b[^>]*>([\\s\\S]*)<\\/${tag}\\s*>$`, "i"),
    );
    const openCount = (selection.match(new RegExp(`<${tag}\\b`, "gi")) ?? []).length;
    if (exact && openCount === 1) {
      replaceAndSelect(editor, exact[1], 0, exact[1].length);
      return true;
    }
  }

  const line = editor.getLine(from.line);
  const { opens, closes } = collectHtmlTagTokens(line, tag);
  const open = opens.filter((token) => token.end <= from.ch).pop();
  const close = closes.find((token) => token.start >= to.ch);
  if (
    open &&
    close &&
    !closes.some((token) => token.start > open.end && token.start < from.ch) &&
    !opens.some((token) => token.start > to.ch && token.start < close.start)
  ) {
    const openLength = open.end - open.start;
    editor.replaceRange("", { line: to.line, ch: close.start }, { line: to.line, ch: close.end });
    editor.replaceRange("", { line: from.line, ch: open.start }, { line: from.line, ch: open.end });
    editor.setSelection(
      { line: from.line, ch: from.ch - openLength },
      { line: to.line, ch: to.ch - openLength },
    );
    return true;
  }

  // 颜色 span 内不能再写 Markdown，改用真实 HTML 标签。
  if (findEnclosingHtmlSpan(line, from.ch, to.ch)) {
    const inner = selection || "文本";
    replaceAndSelect(
      editor,
      `${openTag}${inner}${closeTag}`,
      openTag.length,
      openTag.length + inner.length,
    );
    return true;
  }
  return false;
}

/**
 * HTML-aware bold toggle.
 *
 * Obsidian does not parse Markdown inside an HTML element. When text already
 * carries a color/background <span>, wrapping it with `**` yields
 * `<span>**text**</span>`, which never renders bold. So when the selection sits
 * inside an HTML span we use a real <strong> element and keep the color layer
 * outside, producing `<span style="color:..."><strong>text</strong></span>`.
 * Plain Markdown selections keep the usual `**` behaviour.
 */
export function toggleBold(editor: Editor, placeholder = "加粗文本"): void {
  const selection = editor.getSelection();
  const { from, to } = selectedRange(editor);

  // The whole <strong> element is selected -> unwrap it.
  if (selection) {
    const exact = selection.match(/^<strong\b[^>]*>([\s\S]*)<\/strong\s*>$/i);
    const strongCount = (selection.match(/<strong\b/gi) ?? []).length;
    if (exact && strongCount === 1) {
      replaceAndSelect(editor, exact[1], 0, exact[1].length);
      return;
    }
  }

  if (selection && from.line !== to.line) {
    toggleInlineTagAcrossLines(
      editor,
      from,
      to,
      "strong",
      "<strong>",
      "</strong>",
      (segment) => /(\*\*|__)[\s\S]*?\1/.test(segment),
    );
    return;
  }

  if (from.line === to.line) {
    const line = editor.getLine(from.line);
    const { opens, closes } = collectHtmlTagTokens(line, "strong");

    // Selection is enclosed by a <strong> pair (markers just outside it) -> remove it.
    const open = opens.filter((token) => token.end <= from.ch).pop();
    const close = closes.find((token) => token.start >= to.ch);
    if (
      open &&
      close &&
      !closes.some((token) => token.start > open.end && token.start < from.ch) &&
      !opens.some((token) => token.start > to.ch && token.start < close.start)
    ) {
      const openLength = open.end - open.start;
      // Remove the closing tag first (after the selection), then the opening
      // tag (before it). Only the opening removal shifts the selection left.
      editor.replaceRange("", { line: from.line, ch: close.start }, { line: from.line, ch: close.end });
      editor.replaceRange("", { line: from.line, ch: open.start }, { line: from.line, ch: open.end });
      editor.setSelection(
        { line: from.line, ch: from.ch - openLength },
        { line: to.line, ch: to.ch - openLength },
      );
      return;
    }

    // 选区连带整个颜色/背景 span（选中带色文字时实时预览的常见选区）：
    // 不能把 `**` 包在 span 外面（Obsidian 不解析 HTML 内的 Markdown），改用内层 <strong>。
    if (selection && selectionContainsCompleteSpan(selection)) {
      toggleInlineTagAcrossLines(
        editor,
        from,
        to,
        "strong",
        "<strong>",
        "</strong>",
        (segment) => HTML_INLINE_FORMATS["**"].markdown.test(segment),
      );
      return;
    }

    // Selection lives inside a color/background span -> wrap with <strong> instead of `**`.
    if (findEnclosingHtmlSpan(line, from.ch, to.ch)) {
      const inner = selection || "文本";
      replaceAndSelect(editor, `<strong>${inner}</strong>`, "<strong>".length, "<strong>".length + inner.length);
      return;
    }
  }

  // Plain Markdown text -> keep the original behaviour.
  toggleInlineFormat(editor, "**", placeholder);
}

export function clearHtmlTextStyle(editor: Editor): void {
  const { lines, blocks, from, to, selection } = blocksForRange(editor);
  const aligned = blocks.filter((block) => block.kind === "aligned" && block.aligned);
  if (aligned.length) {
    const edits: LineRangeEdit[] = aligned.map((block) => {
      const parsed = block.aligned as ParsedAlignedBlock;
      const stripped = removeStylePropertyFromOpeningTag(parsed.rawOpen, "text-align");
      if (stripped.remainingStyle || stripped.hasOtherAttributes) {
        const openDelta = stripped.open.length - parsed.rawOpen.length;
        return {
          startLine: block.startLine,
          endLine: block.endLine,
          text: `${stripped.open}${cleanSpanTags(parsed.inner)}${parsed.closeTag}`,
          mapCursor: (ch: number) => (ch >= parsed.rawOpen.length ? ch + openDelta : ch),
        };
      }
      const prefix = alignedBlockPrefix(parsed);
      const content = cleanSpanTags(htmlToMarkdown(parsed.inner));
      return {
        startLine: block.startLine,
        endLine: block.endLine,
        text: `${prefix}${content}`,
        mapCursor: (ch: number) => {
          const offset = Math.max(0, ch - parsed.rawOpen.length);
          return prefix.length + Math.min(offset, content.length);
        },
      };
    });
    applyLineRangeEdits(
      editor,
      lines,
      edits,
      from,
      selection.length > 0 || from.line !== to.line || from.ch !== to.ch,
    );
    return;
  }

  const selectionText = editor.getSelection();
  const range = selectedRange(editor);
  const source = selectionText || editor.getLine(range.from.line);
  let cleaned = source;
  let previous: string;
  do {
    previous = cleaned;
    cleaned = cleaned.replace(/<span\b[^>]*>([\s\S]*?)<\/span>/gi, "$1");
  } while (cleaned !== previous);

  if (selectionText) {
    replaceAndSelect(editor, cleaned, 0, cleaned.length);
  } else {
    editor.replaceRange(cleaned, { line: range.from.line, ch: 0 }, { line: range.to.line, ch: editor.getLine(range.to.line).length });
    editor.setCursor({ line: range.from.line, ch: Math.min(range.from.ch, cleaned.length) });
  }
}

function removeStyleDeclaration(style: string, cssProperty: string): string {
  return style
    .split(";")
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .filter((declaration) => {
      const separator = declaration.indexOf(":");
      return separator < 0 || declaration.slice(0, separator).trim().toLowerCase() !== cssProperty;
    })
    .join("; ");
}

function removePropertyFromSpanOpening(openingTag: string, cssProperty: string): string {
  const stylePattern = /\sstyle\s*=\s*(["'])(.*?)\1/i;
  const styleMatch = openingTag.match(stylePattern);
  if (!styleMatch) return openingTag;
  const nextStyle = removeStyleDeclaration(styleMatch[2], cssProperty);
  const nextAttributes = nextStyle
    ? openingTag.replace(stylePattern, ` style=${styleMatch[1]}${nextStyle}${styleMatch[1]}`)
    : openingTag.replace(stylePattern, "");
  return nextAttributes.trim() === "<span>" ? "" : nextAttributes;
}

export function clearHtmlTextStyleProperty(
  editor: Editor,
  property: "color" | "backgroundColor" | "fontSize",
): void {
  const { from, to } = selectedRange(editor);
  const selection = editor.getSelection();
  const cssProperty = property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  const removeProperty = (style: string): string => removeStyleDeclaration(style, cssProperty);

  const cleanSpans = (source: string): string =>
    source.replace(/<span\b([^>]*)>([\s\S]*?)<\/span>/gi, (full, attributes: string, inner: string) => {
      let hadStyle = false;
      const nextAttributes = attributes.replace(
        /\sstyle\s*=\s*(["'])(.*?)\1/gi,
        (_match, quote: string, style: string) => {
          hadStyle = true;
          const nextStyle = removeProperty(style);
          return nextStyle ? ` style=${quote}${nextStyle}${quote}` : "";
        },
      );
      if (!hadStyle) return full;
      return nextAttributes.trim() ? `<span${nextAttributes}>${inner}</span>` : inner;
    });

  if (selection && from.line !== to.line) {
    const changes: Array<{ line: number; originalLength: number; text: string }> = [];
    let first: { line: number; ch: number } | null = null;
    let last: { line: number; ch: number } | null = null;

    for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
      const line = editor.getLine(lineNumber);
      let start = lineNumber === from.line ? from.ch : 0;
      let end = lineNumber === to.line ? to.ch : line.length;
      if (start >= end) continue;
      const resolved = resolveLineSelection(line, start, end);
      start = resolved.start;
      end = resolved.end;
      if (start >= end) continue;

      let nextLine: string;
      let contentStart: number;
      let contentEnd: number;
      if (resolved.span) {
        const openingTag = line.slice(resolved.span.openStart, resolved.span.openEnd);
        const nextOpeningTag = removePropertyFromSpanOpening(openingTag, cssProperty);
        const inner = line.slice(resolved.span.openEnd, resolved.span.closeStart);
        if (nextOpeningTag) {
          nextLine =
            line.slice(0, resolved.span.openStart) +
            nextOpeningTag +
            line.slice(resolved.span.openEnd);
          contentStart = resolved.span.openStart + nextOpeningTag.length;
          contentEnd = contentStart + inner.length;
        } else {
          nextLine =
            line.slice(0, resolved.span.openStart) +
            inner +
            line.slice(resolved.span.closeEnd);
          contentStart = resolved.span.openStart;
          contentEnd = contentStart + inner.length;
        }
      } else {
        const segment = line.slice(start, end);
        const cleaned = cleanSpans(segment);
        if (cleaned === segment) continue;
        nextLine = line.slice(0, start) + cleaned + line.slice(end);
        contentStart = start;
        contentEnd = start + cleaned.length;
      }

      changes.push({ line: lineNumber, originalLength: line.length, text: nextLine });
      if (!first) first = { line: lineNumber, ch: contentStart };
      last = { line: lineNumber, ch: contentEnd };
    }

    for (let index = changes.length - 1; index >= 0; index -= 1) {
      const change = changes[index];
      editor.replaceRange(
        change.text,
        { line: change.line, ch: 0 },
        { line: change.line, ch: change.originalLength },
      );
    }
    if (first && last) editor.setSelection(first, last);
    return;
  }

  if (selection) {
    const cleaned = cleanSpans(selection);
    if (cleaned !== selection) {
      replaceAndSelect(editor, cleaned, 0, cleaned.length);
      return;
    }

    if (from.line === to.line) {
      const line = editor.getLine(from.line);
      const openMatch = line.slice(0, from.ch).match(/<span\b([^>]*)>$/i);
      const after = line.slice(to.ch);
      if (openMatch && /^<\/span>/i.test(after)) {
        const openTag = openMatch[0];
        let hadStyle = false;
        const nextAttributes = openMatch[1].replace(
          /\sstyle\s*=\s*(["'])(.*?)\1/gi,
          (_match, quote: string, style: string) => {
            hadStyle = true;
            const nextStyle = removeProperty(style);
            return nextStyle ? ` style=${quote}${nextStyle}${quote}` : "";
          },
        );
        if (!hadStyle) return;
        const nextOpenTag = nextAttributes.trim() ? `<span${nextAttributes}>` : "";
        if (nextOpenTag === openTag) return;
        const openingStart = from.ch - openTag.length;
        const selectionShift = nextOpenTag.length - openTag.length;
        if (nextOpenTag) {
          editor.replaceRange(nextOpenTag, { line: from.line, ch: openingStart }, from);
        } else {
          editor.replaceRange("", { line: to.line, ch: to.ch }, { line: to.line, ch: to.ch + "</span>".length });
          editor.replaceRange("", { line: from.line, ch: openingStart }, from);
        }
        editor.setSelection(
          { line: from.line, ch: openingStart + nextOpenTag.length },
          { line: to.line, ch: to.ch + selectionShift },
        );
      }
    }
    return;
  }

  const line = editor.getLine(from.line);
  const cleaned = cleanSpans(line);
  if (cleaned === line) return;
  editor.replaceRange(cleaned, { line: from.line, ch: 0 }, { line: from.line, ch: line.length });
  editor.setCursor({ line: from.line, ch: Math.min(from.ch, cleaned.length) });
}

function removeHtmlTagFormatting(editor: Editor, tag: string): void {
  const selection = editor.getSelection();
  const openPattern = new RegExp(`<${tag}\\b[^>]*>`, "gi");
  const closePattern = new RegExp(`</${tag}\\s*>`, "gi");

  if (selection) {
    const cleaned = selection.replace(openPattern, "").replace(closePattern, "");
    if (cleaned !== selection) replaceAndSelect(editor, cleaned, 0, cleaned.length);
    return;
  }

  const cursor = editor.getCursor();
  const line = editor.getLine(cursor.line);
  const { opens, closes } = collectHtmlTagTokens(line, tag);
  const open = opens.filter((token) => token.end <= cursor.ch).pop();
  const close = closes.find((token) => token.start >= cursor.ch);
  if (!open || !close) return;
  editor.replaceRange("", { line: cursor.line, ch: close.start }, { line: cursor.line, ch: close.end });
  editor.replaceRange("", { line: cursor.line, ch: open.start }, { line: cursor.line, ch: open.end });
  editor.setCursor({ line: cursor.line, ch: cursor.ch - (open.end - open.start) });
}

export function clearHighlightFormatting(editor: Editor): void {
  const selection = editor.getSelection();
  const hasHtmlMark = /<mark\b[^>]*>/i.test(selection);
  const hasMarkdownMark = Boolean(
    selection && (hasWrappedSelection(editor, "==") || hasSurroundingMarkers(editor, "==")),
  );
  if (!hasHtmlMark && hasMarkdownMark) {
    toggleInlineFormat(editor, "==", "高亮文本");
    return;
  }
  removeHtmlTagFormatting(editor, "mark");
  clearHtmlTextStyleProperty(editor, "backgroundColor");
}

export interface InlineFormatCopy {
  kind: "markdown" | "html";
  open: string;
  close: string;
}

export interface CopiedTextFormat {
  inline: InlineFormatCopy[];
  block: string | null;
}

function parseInlineFormats(source: string): InlineFormatCopy[] {
  let inner = source;
  const formats: InlineFormatCopy[] = [];
  const htmlTags = ["span", "strong", "b", "em", "i", "del", "s", "mark", "u", "code", "sup", "sub"];
  const markdownMarkers: Array<[string, string]> = [
    ["**", "**"], ["__", "__"], ["~~", "~~"], ["==", "=="], ["`", "`"], ["*", "*"], ["_", "_"],
  ];

  let changed = true;
  while (changed) {
    changed = false;
    for (const tag of htmlTags) {
      const match = tag === "span"
        ? inner.match(/^<span\b([^>]*)>([\s\S]*)<\/span>$/i)
        : inner.match(new RegExp(`^<${tag}\\b[^>]*>([\\s\\S]*)<\\/${tag}>$`, "i"));
      if (!match) continue;
      const open = tag === "span" ? `<span${match[1]}>` : `<${tag}>`;
      formats.push({ kind: "html", open, close: `</${tag}>` });
      inner = tag === "span" ? match[2] : match[1];
      changed = true;
      break;
    }
    if (changed) continue;
    for (const [open, close] of markdownMarkers) {
      if (inner.length < open.length + close.length) continue;
      if (!inner.startsWith(open) || !inner.endsWith(close)) continue;
      formats.push({ kind: "markdown", open, close });
      inner = inner.slice(open.length, -close.length);
      changed = true;
      break;
    }
  }
  return formats;
}

export function captureTextFormat(editor: Editor): CopiedTextFormat | null {
  const selection = editor.getSelection();
  if (!selection) return null;
  const { from, to } = selectedRange(editor);
  const formats = parseInlineFormats(selection);

  if (from.line === to.line) {
    const line = editor.getLine(from.line);
    let start = from.ch;
    let end = to.ch;
    const surrounding: Array<[string, string]> = [
      ["<sup>", "</sup>"], ["<sub>", "</sub>"], ["<u>", "</u>"], ["<code>", "</code>"],
      ["<strong>", "</strong>"], ["<em>", "</em>"], ["<del>", "</del>"], ["<mark>", "</mark>"],
      ["**", "**"], ["__", "__"], ["~~", "~~"], ["==", "=="], ["`", "`"], ["*", "*"], ["_", "_"],
    ];
    let found = true;
    while (found) {
      found = false;
      for (const [open, close] of surrounding) {
        if (
          line.slice(start - open.length, start).toLowerCase() === open.toLowerCase() &&
          line.slice(end, end + close.length).toLowerCase() === close.toLowerCase()
        ) {
          formats.push({ kind: open.startsWith("<") ? "html" : "markdown", open, close });
          start -= open.length;
          end += close.length;
          found = true;
          break;
        }
      }
      if (!found) {
        const span = line.slice(0, start).match(/<span\b[^>]*>$/i);
        if (span && /^<\/span>/i.test(line.slice(end))) {
          formats.push({ kind: "html", open: span[0], close: "</span>" });
          start -= span[0].length;
          end += "</span>".length;
          found = true;
        }
      }
    }
  }

  const line = editor.getLine(from.line);
  let block: string | null = null;
  const heading = line.match(/^(#{1,6})\s+/);
  const task = line.match(/^\s*[-+*]\s+\[[ xX]\]\s+/);
  const numbered = line.match(/^\s*\d+[.)]\s+/);
  const bullet = line.match(/^\s*[-+*]\s+/);
  const quote = line.match(/^\s*>\s?/);
  if (heading) block = `${heading[1]} `;
  else if (task) block = "- [ ] ";
  else if (numbered) block = "1. ";
  else if (bullet) block = "- ";
  else if (quote) block = "> ";

  return { inline: formats, block };
}

export function applyTextFormat(editor: Editor, format: CopiedTextFormat): void {
  const selection = editor.getSelection();
  if (!selection) return;

  if (format.inline.length && selection.includes("\n")) {
    const { from, to } = selectedRange(editor);
    const changes: Array<{ line: number; originalLength: number; text: string }> = [];
    let firstLine = -1;
    let lastLine = -1;
    const hasHtml = format.inline.some((item) => item.kind === "html");
    for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
      const line = editor.getLine(lineNumber);
      if (!line.trim()) continue;
      const prefixLength = leadingBlockPrefixLength(line);
      let content = line.slice(prefixLength);
      if (hasHtml) content = convertMarkdownFormattingToHtml(content);
      for (const item of format.inline) content = `${item.open}${content}${item.close}`;
      changes.push({
        line: lineNumber,
        originalLength: line.length,
        text: line.slice(0, prefixLength) + content,
      });
      if (firstLine < 0) firstLine = lineNumber;
      lastLine = lineNumber;
    }
    for (let index = changes.length - 1; index >= 0; index -= 1) {
      const change = changes[index];
      editor.replaceRange(
        change.text,
        { line: change.line, ch: 0 },
        { line: change.line, ch: change.originalLength },
      );
    }
    if (firstLine >= 0 && lastLine >= 0) {
      editor.setSelection(
        { line: firstLine, ch: 0 },
        { line: lastLine, ch: editor.getLine(lastLine).length },
      );
    }
  } else if (format.inline.length) {
    let content = format.inline.some((item) => item.kind === "html")
      ? convertMarkdownFormattingToHtml(selection)
      : selection;
    for (const item of format.inline) content = `${item.open}${content}${item.close}`;
    replaceAndSelect(editor, content, 0, content.length);
  }

  if (format.block) {
    const { from, to } = selectedRange(editor);
    for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
      const line = editor.getLine(lineNumber);
      if (!line.trim()) continue;
      const content = line
        .replace(/^#{1,6}\s+/, "")
        .replace(/^[ \t]*[-+*][ \t]+\[[ xX]\][ \t]+/, "")
        .replace(/^[ \t]*[-+*][ \t]+/, "")
        .replace(/^[ \t]*\d+[.)][ \t]+/, "")
        .replace(/^[ \t]*>[ \t]?/, "");
      editor.replaceRange(`${format.block}${content}`, { line: lineNumber, ch: 0 }, { line: lineNumber, ch: line.length });
    }
  }
}

function stripFormattingText(source: string): string {
  let cleaned = source
    .replace(/(\*\*|__)([\s\S]*?)\1/g, "$2")
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1$2")
    .replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, "$1$2")
    .replace(/~~([\s\S]*?)~~/g, "$1")
    .replace(/==([\s\S]*?)==/g, "$1")
    .replace(/%%([\s\S]*?)%%/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/<u>([\s\S]*?)<\/u>/gi, "$1")
    .replace(/<(sup|sub)>([\s\S]*?)<\/\1>/gi, "$2")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[\[[^\]|]*(?:\|([^\]]*))?\]\]/g, "$1")
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]*[-+*][ \t]+\[[ xX]\][ \t]+/gm, "")
    .replace(/^[ \t]*[-+*][ \t]+/gm, "")
    .replace(/^[ \t]*\d+[.)][ \t]+/gm, "")
    .replace(/^[ \t]*>[ \t]?/gm, "");

  let previous: string;
  do {
    previous = cleaned;
    cleaned = cleaned
      .replace(/<span\b[^>]*>([\s\S]*?)<\/span>/gi, "$1")
      .replace(/<(strong|b|em|i|del|s|mark|u|code)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi, "$2");
  } while (cleaned !== previous);
  return cleaned;
}

export function clearFormatting(editor: Editor): void {
  const range = blocksForRange(editor);
  const alignedBlocks = range.blocks.filter((block) => block.kind === "aligned" && block.aligned);
  if (alignedBlocks.length) {
    const lastLine = selectionLastLine(range.from, range.to, range.selection);
    const hasSelection = range.selection.length > 0 || range.from.line !== range.to.line || range.from.ch !== range.to.ch;
    const alignedByLine = new Map<number, ScannedBlock>();
    for (const block of alignedBlocks) alignedByLine.set(block.startLine, block);
    const edits: LineRangeEdit[] = [];
    for (let lineNumber = range.from.line; lineNumber <= lastLine; lineNumber += 1) {
      const block = alignedByLine.get(lineNumber);
      if (block && block.aligned) {
        const parsed = block.aligned;
        const prefix = alignedBlockPrefix(parsed);
        const content = stripFormattingText(htmlToMarkdown(parsed.inner));
        edits.push({
          startLine: block.startLine,
          endLine: block.endLine,
          text: cleanAlignedBlock(block, "all") ?? `${prefix}${content}`,
          mapCursor: (ch: number) => {
            const offset = Math.max(0, ch - parsed.rawOpen.length);
            return prefix.length + Math.min(offset, content.length);
          },
        });
        continue;
      }
      if (!hasSelection) continue;
      const line = range.lines[lineNumber];
      let start = lineNumber === range.from.line ? range.from.ch : 0;
      let end = lineNumber === lastLine ? range.to.ch : line.length;
      if (start >= end) continue;
      const resolved = resolveLineSelection(line, start, end);
      if (resolved.span) {
        start = resolved.span.openStart;
        end = resolved.span.closeEnd;
      }
      if (start >= end) continue;
      const cleaned = stripFormattingText(line.slice(start, end));
      edits.push({
        startLine: lineNumber,
        endLine: lineNumber,
        text: line.slice(0, start) + cleaned + line.slice(end),
      });
    }
    applyLineRangeEdits(editor, range.lines, edits, range.from, hasSelection);
    return;
  }

  const selection = editor.getSelection();
  const { from, to } = selectedRange(editor);
  const source = selection || editor.getLine(from.line);

  if (selection && from.line !== to.line) {
    const changes: Array<{ line: number; originalLength: number; text: string }> = [];
    let firstLine = -1;
    let lastLine = -1;
    for (let lineNumber = from.line; lineNumber <= to.line; lineNumber += 1) {
      const line = editor.getLine(lineNumber);
      let start = lineNumber === from.line ? from.ch : 0;
      let end = lineNumber === to.line ? to.ch : line.length;
      if (start >= end) continue;
      const resolved = resolveLineSelection(line, start, end);
      if (resolved.span) {
        start = resolved.span.openStart;
        end = resolved.span.closeEnd;
      }
      if (start >= end) continue;
      const cleaned = stripFormattingText(line.slice(start, end));
      changes.push({
        line: lineNumber,
        originalLength: line.length,
        text: line.slice(0, start) + cleaned + line.slice(end),
      });
      if (firstLine < 0) firstLine = lineNumber;
      lastLine = lineNumber;
    }
    for (let index = changes.length - 1; index >= 0; index -= 1) {
      const change = changes[index];
      editor.replaceRange(
        change.text,
        { line: change.line, ch: 0 },
        { line: change.line, ch: change.originalLength },
      );
    }
    if (firstLine >= 0 && lastLine >= 0) {
      editor.setSelection(
        { line: firstLine, ch: 0 },
        { line: lastLine, ch: editor.getLine(lastLine).length },
      );
    }
    return;
  }

  const cleaned = stripFormattingText(source);
  if (selection) {
    replaceAndSelect(editor, cleaned, 0, cleaned.length);
  } else {
    editor.replaceRange(cleaned, { line: from.line, ch: 0 }, { line: to.line, ch: editor.getLine(to.line).length });
    editor.setCursor({ line: from.line, ch: Math.min(from.ch, cleaned.length) });
  }
}

// ── 段落对齐（HTML 块） ────────────────────────────────────────────────

export type TextAlignment = "left" | "center" | "right" | "justify";

export type AlignmentSkipReason =
  | "frontmatter"
  | "code"
  | "math"
  | "list"
  | "quote"
  | "table"
  | "divider"
  | "footnote"
  | "html"
  | "tag"
  | "embed"
  | "comment";

export interface AlignmentOutcome {
  applied: number;
  skipped: AlignmentSkipReason[];
}

export interface AlignmentState {
  alignment: TextAlignment;
  explicit: boolean;
}

export const ALIGNMENT_ICONS: Record<TextAlignment, string> = {
  left: "align-left",
  center: "align-center",
  right: "align-right",
  justify: "align-justify",
};

type BlockTag = "div" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

interface ParsedAlignedBlock {
  tag: BlockTag;
  rawOpen: string;
  inner: string;
  closeTag: string;
  style: string | null;
  alignment: TextAlignment | null;
}

type BlockKind =
  | "paragraph"
  | "heading"
  | "setext-heading"
  | "aligned"
  | "html"
  | "list"
  | "quote"
  | "table"
  | "code"
  | "math"
  | "frontmatter"
  | "divider"
  | "footnote";

interface ScannedBlock {
  kind: BlockKind;
  startLine: number;
  endLine: number;
  lines: string[];
  level?: number;
  aligned?: ParsedAlignedBlock;
  skip?: AlignmentSkipReason;
}

const BLOCK_LEVEL_TAG_RE =
  /<\/?(?:div|p|h[1-6]|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|blockquote|pre|section|article|aside|header|footer|nav|figure|figcaption|details|summary|hr|form|fieldset|dl|dt|dd|iframe|video|audio|canvas|svg|img|input|button|style|script|textarea|select)\b/i;

const HTML_BLOCK_TAGS = new Set([
  "address", "article", "aside", "base", "basefont", "blockquote", "body", "caption", "center", "col",
  "colgroup", "dd", "details", "dialog", "dir", "div", "dl", "dt", "fieldset", "figcaption", "figure",
  "footer", "form", "frame", "frameset", "h1", "h2", "h3", "h4", "h5", "h6", "head", "header", "hr",
  "html", "iframe", "legend", "li", "link", "main", "menu", "menuitem", "nav", "noframes", "ol",
  "optgroup", "option", "p", "param", "search", "section", "summary", "table", "tbody", "td", "tfoot",
  "th", "thead", "title", "tr", "track", "ul",
]);

const ALLOWED_INLINE_TAGS = new Set([
  "span", "strong", "b", "em", "i", "u", "del", "s", "mark", "code", "sup", "sub", "br", "a", "kbd", "small",
]);

const INLINE_HTML_TAG_RE =
  /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?\s*\/?>/g;

function splitStyleDeclarations(style: string): Array<{ property: string; declaration: string }> {
  return style
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((declaration) => {
      const separator = declaration.indexOf(":");
      return {
        property: separator >= 0 ? declaration.slice(0, separator).trim().toLowerCase() : "",
        declaration,
      };
    });
}

function parseTextAlignValue(style: string | null): TextAlignment | null {
  if (!style) return null;
  for (const { property, declaration } of splitStyleDeclarations(style)) {
    if (property !== "text-align") continue;
    const value = declaration.slice(declaration.indexOf(":") + 1).trim().toLowerCase();
    if (value === "left" || value === "center" || value === "right" || value === "justify") return value;
  }
  return null;
}

/** 从 `<` 开始找到标签结束的 `>`（跳过引号内的 `>`）。 */
function findHtmlTagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let index = start + 1; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === ">") return index + 1;
  }
  return -1;
}

/** 解析单行的对齐块：`<div style="text-align: …">…</div>` 或 `<h2 style="text-align: …">…</h2>`。 */
function parseAlignedBlockLine(line: string): ParsedAlignedBlock | null {
  const leadingMatch = line.match(/^\s{0,3}/);
  const leading = leadingMatch ? leadingMatch[0].length : 0;
  const trimmed = line.slice(leading);
  const tagMatch = trimmed.match(/^<(div|h[1-6])\b/i);
  if (!tagMatch) return null;
  const tag = tagMatch[1].toLowerCase() as BlockTag;
  const openEnd = findHtmlTagEnd(line, leading);
  if (openEnd < 0) return null;
  const rawOpen = line.slice(leading, openEnd);
  const rest = line.slice(openEnd);
  const closeMatch = rest.match(new RegExp(`</${tag}\\s*>\\s*$`, "i"));
  if (!closeMatch) return null;
  const closeStart = closeMatch.index ?? 0;
  const inner = rest.slice(0, closeStart);
  if (BLOCK_LEVEL_TAG_RE.test(inner)) return null;
  const closeTag = closeMatch[0].trim().replace(/\s+/g, "");
  const styleMatch = rawOpen.match(/\sstyle\s*=\s*(["'])(.*?)\1/i);
  const style = styleMatch ? styleMatch[2] : null;
  return { tag, rawOpen, inner, closeTag, style, alignment: parseTextAlignValue(style) };
}

/** 从开标签移除一个 style 属性，返回剩余 style 与是否还有其它属性。 */
function removeStylePropertyFromOpeningTag(
  openingTag: string,
  cssProperty: string,
): { open: string; remainingStyle: string; hasOtherAttributes: boolean } {
  const stylePattern = /\sstyle\s*=\s*(["'])(.*?)\1/i;
  const styleMatch = openingTag.match(stylePattern);
  if (!styleMatch) {
    const inner = openingTag.slice(1, -1).trim();
    const space = inner.search(/\s/);
    return {
      open: openingTag,
      remainingStyle: "",
      hasOtherAttributes: space >= 0 && inner.slice(space).trim().length > 0,
    };
  }
  const remainingStyle = removeStyleDeclaration(styleMatch[2], cssProperty);
  const nextOpen = remainingStyle
    ? openingTag.replace(stylePattern, ` style=${styleMatch[1]}${remainingStyle}${styleMatch[1]}`)
    : openingTag.replace(stylePattern, "");
  const inner = nextOpen.slice(1, -1).trim();
  const space = inner.search(/\s/);
  return {
    open: nextOpen.replace(/\s+>/, ">"),
    remainingStyle,
    hasOtherAttributes: space >= 0 && inner.slice(space).trim().length > 0,
  };
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]{1,31}|#\d{1,7}|#x[0-9a-fA-F]{1,6});)/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlAttr(value: string): string {
  return escapeHtmlText(value).replace(/"/g, "&quot;");
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

/** 把一段 Markdown 行内文本转成 HTML（已有 HTML 标签、颜色 span 原样保留）。 */
function renderInlineMarkdown(source: string): string {
  const slots: string[] = [];
  const put = (html: string): string => {
    const token = `\uE000${slots.length}\uE001`;
    slots.push(html);
    return token;
  };
  let text = source;

  // 行内代码先保护，里面不做 Markdown 解析也不转义两次
  text = text.replace(/`+([^`\n]*?)`+/g, (_match, code: string) => put(`<code>${escapeHtmlText(code)}</code>`));
  // 反斜杠转义的字面字符
  text = text.replace(/\\([\\`*_{}[\]()#+\-.!~=|<>$])/g, (_match, char: string) => put(escapeHtmlText(char)));
  // 自动链接
  text = text.replace(/<((?:https?:\/\/|mailto:)[^<>\s]+)>/gi, (_match, url: string) =>
    put(`<a href="${escapeHtmlAttr(url)}">${escapeHtmlText(url.replace(/^mailto:/i, ""))}</a>`),
  );
  // 已有 HTML 标签原样保留
  text = text.replace(INLINE_HTML_TAG_RE, (tag) => put(tag));
  // 双链 → Obsidian 内部链接结构
  text = text.replace(/\[\[([^[\]\n]+)\]\]/g, (_match, inner: string) => {
    const pipe = inner.indexOf("|");
    const target = (pipe >= 0 ? inner.slice(0, pipe) : inner).trim();
    const alias = (pipe >= 0 ? inner.slice(pipe + 1) : "").trim();
    const label = alias || target.replace(/^#/, "") || target;
    return put(`<a class="internal-link" data-href="${escapeHtmlAttr(target)}">${escapeHtmlText(label)}</a>`);
  });
  // 图片（检测阶段已跳过，这里是兜底）
  text = text.replace(/!\[([^\]\n]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g, (_match, alt: string, url: string) =>
    put(`<img src="${escapeHtmlAttr(url)}" alt="${escapeHtmlAttr(alt)}">`),
  );
  // 普通链接
  text = text.replace(
    /\[([^\]\n]+)\]\(([^)\s]+)(?:\s+["']([^"']*)["'])?\)/g,
    (_match, label: string, url: string, title?: string) => {
      const titleAttr = title ? ` title="${escapeHtmlAttr(title)}"` : "";
      return put(`<a href="${escapeHtmlAttr(url)}"${titleAttr}>${renderInlineMarkdown(label)}</a>`);
    },
  );

  text = escapeHtmlText(text);
  text = text
    .replace(/~~([\s\S]*?)~~/g, "<del>$1</del>")
    .replace(/==([\s\S]*?)==/g, "<mark>$1</mark>")
    .replace(/\*\*([\s\S]*?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^\w])__([\s\S]*?)__(?!\w)/g, "$1<strong>$2</strong>")
    .replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/(^|[^\w])_([^_\n]+?)_(?!\w)/g, "$1<em>$2</em>");

  let previous: string;
  do {
    previous = text;
    text = text.replace(/\uE000(\d+)\uE001/g, (_match, index: string) => slots[Number(index)] ?? "");
  } while (text !== previous);
  return text;
}

/** 把 Markdown 段落（可多行）转成单个 HTML 块的内层 HTML；软换行归一为空格，硬换行转 `<br>`。 */
function renderBlockContentToHtml(lines: string[]): string {
  const parts: string[] = [];
  lines.forEach((rawLine, index) => {
    let line = rawLine;
    const hardBreak = /(?: {2,}|\\)\s*$/.test(line);
    line = line.replace(/[ \t]+$/, "");
    if (hardBreak) line = line.replace(/\\$/, "");
    parts.push(renderInlineMarkdown(line.trim()));
    if (index < lines.length - 1) parts.push(hardBreak ? "<br>" : " ");
  });
  return parts.join("");
}

interface HtmlNode {
  type: "root" | "text" | "element";
  text?: string;
  tag?: string;
  rawOpen?: string;
  children?: HtmlNode[];
}

function parseInlineHtmlFragment(html: string): HtmlNode[] {
  const root: HtmlNode = { type: "root", children: [] };
  const stack: HtmlNode[] = [root];
  const tokenRe = /<!--[\s\S]*?-->|<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?\s*\/?>/g;
  const appendText = (value: string): void => {
    if (!value) return;
    stack[stack.length - 1].children?.push({ type: "text", text: value });
  };
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(html))) {
    if (match.index > last) appendText(html.slice(last, match.index));
    const raw = match[0];
    if (raw.startsWith("<!--")) {
      appendText(raw);
    } else if (/^<\//.test(raw)) {
      const tag = raw.slice(2, -1).trim().toLowerCase().split(/\s/)[0];
      let index = -1;
      for (let k = stack.length - 1; k > 0; k -= 1) {
        if (stack[k].tag === tag) {
          index = k;
          break;
        }
      }
      if (index > 0) stack.length = index;
      else appendText(raw);
    } else {
      const tag = raw.match(/^<([a-zA-Z][a-zA-Z0-9-]*)/)?.[1].toLowerCase() ?? "";
      const element: HtmlNode = { type: "element", tag, rawOpen: raw, children: [] };
      stack[stack.length - 1].children?.push(element);
      const selfClosing = /\/>$/.test(raw) || /^<(?:br|img|hr|input|meta|link|wbr)\b/i.test(raw);
      if (!selfClosing) stack.push(element);
    }
    last = tokenRe.lastIndex;
  }
  if (last < html.length) appendText(html.slice(last));
  return root.children ?? [];
}

function getHtmlAttribute(rawOpen: string, name: string): string | null {
  const match = rawOpen.match(new RegExp(`\\s${name}\\s*=\\s*(["'])(.*?)\\1`, "i"));
  return match ? decodeHtmlEntities(match[2]) : null;
}

function collectHtmlText(nodes: HtmlNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text") return decodeHtmlEntities(node.text ?? "");
      return collectHtmlText(node.children ?? []);
    })
    .join("");
}

function renderHtmlNodesToMarkdown(nodes: HtmlNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text") return decodeHtmlEntities(node.text ?? "");
      const tag = node.tag ?? "";
      const children = node.children ?? [];
      const inner = renderHtmlNodesToMarkdown(children);
      const rawOpen = node.rawOpen ?? `<${tag}>`;
      switch (tag) {
        case "strong":
        case "b":
          return `**${inner}**`;
        case "em":
        case "i":
          return `*${inner}*`;
        case "del":
        case "s":
          return `~~${inner}~~`;
        case "mark":
          return `==${inner}==`;
        case "code":
          return `\`${collectHtmlText(children)}\``;
        case "u":
          return `<u>${inner}</u>`;
        case "br":
          return "\n";
        case "img":
          return rawOpen;
        case "a": {
          const className = getHtmlAttribute(rawOpen, "class") ?? "";
          const dataHref = getHtmlAttribute(rawOpen, "data-href");
          const href = getHtmlAttribute(rawOpen, "href");
          if (dataHref && /\binternal-link\b/.test(className)) {
            const label = collectHtmlText(children).trim();
            return label && label !== dataHref ? `[[${dataHref}|${label}]]` : `[[${dataHref}]]`;
          }
          if (href) return `[${inner || href}](${href})`;
          return inner;
        }
        case "span":
        case "sup":
        case "sub":
        case "kbd":
        case "small":
          return `${rawOpen}${inner}</${tag}>`;
        default:
          return `${rawOpen}${inner}${tag ? `</${tag}>` : ""}`;
      }
    })
    .join("");
}

/** 把本插件生成的行内 HTML（strong/em/del/mark/code/a/br…）还原为 Markdown，已有 span 原样保留。 */
function htmlToMarkdown(html: string): string {
  return renderHtmlNodesToMarkdown(parseInlineHtmlFragment(html));
}

function containsInlineMath(text: string): boolean {
  if (text.includes("$$")) return true;
  const pattern = /(^|[^\\$])\$(?!\$)([^$\n]*?)\$/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const inner = match[2];
    if (inner.length > 0 && !/^\s/.test(inner) && !/\s$/.test(inner)) return true;
  }
  return false;
}

/** 检查段落内容里是否存在 HTML 块会破坏/降级的行内语法；返回首个不支持原因或 null。 */
function detectInlineUnsupported(lines: string[]): AlignmentSkipReason | null {
  const raw = lines.join("\n");
  const noCode = raw.replace(/(`+)([^`\n]*?)\1/g, " ");
  if (/!\[\[/.test(noCode) || /!\[[^\]]*\]\(/.test(noCode) || /<\s*img\b/i.test(noCode)) return "embed";
  if (/\[\^[^\]]+\]/.test(noCode)) return "footnote";
  if (/%%/.test(noCode)) return "comment";
  if (/<!--|<\?|<!\[CDATA\[/.test(noCode)) return "html";
  if (containsInlineMath(noCode.replace(/\\\$/g, " "))) return "math";

  const noAutolinks = noCode.replace(/<((?:https?:\/\/|mailto:)[^<>\s]+)>/gi, " ");
  const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*>/g;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(noAutolinks))) {
    if (!ALLOWED_INLINE_TAGS.has(match[1].toLowerCase())) return "html";
  }

  const prose = noAutolinks
    .replace(/\[\[[^\]\n]*\]\]/g, " ")
    .replace(/\]\([^)\n]*\)/g, "]")
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ");
  const tagCheckRe = /(^|\s)#([^\s#]+)/g;
  while ((match = tagCheckRe.exec(prose))) {
    const candidate = match[2].replace(/[，。、；：！？,.!?;:)\]}】》"']+$/u, "");
    if (!candidate) continue;
    if (!/[^\d]/.test(candidate)) continue;
    if (!/^[\p{L}\p{N}_/-]/u.test(candidate)) continue;
    return "tag";
  }
  return null;
}

function isTableDelimiter(line: string): boolean {
  if (!line.includes("|") || !line.includes("-")) return false;
  let cells = line.trim().split("|");
  if (cells.length > 1 && cells[0].trim() === "") cells = cells.slice(1);
  if (cells.length > 1 && cells[cells.length - 1].trim() === "") cells = cells.slice(0, -1);
  return cells.length >= 1 && cells.every((cell) => /^\s*:?-{3,}:?\s*$/.test(cell));
}

function isSetextUnderline(line: string): boolean {
  return /^\s{0,3}(?:=+|-+)\s*$/.test(line);
}

function isHtmlBlockStart(line: string): boolean {
  const trimmed = line.replace(/^ {0,3}/, "");
  if (!trimmed.startsWith("<")) return false;
  if (/^<!--/.test(trimmed) || /^<\?/.test(trimmed) || /^<![A-Z]/.test(trimmed) || /^<!\[CDATA\[/.test(trimmed)) {
    return true;
  }
  const match = trimmed.match(/^<([a-zA-Z][a-zA-Z0-9-]*)(?:\s|\/?>|$)/);
  return Boolean(match && HTML_BLOCK_TAGS.has(match[1].toLowerCase()));
}

function startsNewMarkdownBlock(line: string): boolean {
  return (
    /^\s{0,3}#{1,6}(?:\s+|$)/.test(line) ||
    /^\s{0,3}(?:`{3,}|~{3,})/.test(line) ||
    /^\s{0,3}>/.test(line) ||
    /^\s{0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/.test(line) ||
    /^\s*(?:[-+*]|\d+[.)])\s+/.test(line) ||
    /^\s{0,3}\[\^[^\]]+\]:/.test(line) ||
    /^\s{0,3}\$\$/.test(line) ||
    isHtmlBlockStart(line)
  );
}

/** 把整篇文档切成 Markdown 块（空行不产生块），用于确定对齐作用范围与跳过不支持的结构。 */
function scanDocumentBlocks(lines: string[]): ScannedBlock[] {
  const blocks: ScannedBlock[] = [];
  let frontmatterEnd = -1;
  if (lines.length > 0 && lines[0].trim() === "---") {
    for (let index = 1; index < lines.length; index += 1) {
      const trimmed = lines[index].trim();
      if (trimmed === "---" || trimmed === "...") {
        frontmatterEnd = index;
        break;
      }
    }
  }

  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (frontmatterEnd >= 0 && index <= frontmatterEnd) {
      blocks.push({
        kind: "frontmatter",
        startLine: 0,
        endLine: frontmatterEnd,
        lines: lines.slice(0, frontmatterEnd + 1),
        skip: "frontmatter",
      });
      index = frontmatterEnd + 1;
      continue;
    }
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fence) {
      const marker = fence[1][0];
      const length = fence[1].length;
      const closeRe = new RegExp(`^\\s{0,3}${marker === "`" ? "`" : "~"}{${length},}\\s*$`);
      let end = index + 1;
      while (end < lines.length && !closeRe.test(lines[end])) end += 1;
      if (end >= lines.length) end = lines.length - 1;
      blocks.push({ kind: "code", startLine: index, endLine: end, lines: lines.slice(index, end + 1), skip: "code" });
      index = end + 1;
      continue;
    }

    if (/^\s{0,3}\$\$/.test(line)) {
      const afterFirst = line.replace(/^\s*\$\$/, "");
      let end = index;
      if (!afterFirst.includes("$$")) {
        end = index + 1;
        while (end < lines.length && !lines[end].includes("$$")) end += 1;
        if (end >= lines.length) end = lines.length - 1;
      }
      blocks.push({ kind: "math", startLine: index, endLine: end, lines: lines.slice(index, end + 1), skip: "math" });
      index = end + 1;
      continue;
    }

    const heading = line.match(/^\s{0,3}(#{1,6})(?:\s+|$)/);
    if (heading) {
      blocks.push({ kind: "heading", startLine: index, endLine: index, lines: [line], level: heading[1].length });
      index += 1;
      continue;
    }

    if (/^\s{0,3}>/.test(line)) {
      let end = index;
      while (end + 1 < lines.length && lines[end + 1].trim() !== "") end += 1;
      blocks.push({ kind: "quote", startLine: index, endLine: end, lines: lines.slice(index, end + 1), skip: "quote" });
      index = end + 1;
      continue;
    }

    if (/^\s{0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/.test(line)) {
      blocks.push({ kind: "divider", startLine: index, endLine: index, lines: [line], skip: "divider" });
      index += 1;
      continue;
    }

    if (/^\s*(?:[-+*]|\d+[.)])\s+/.test(line)) {
      let end = index;
      while (end + 1 < lines.length && lines[end + 1].trim() !== "") end += 1;
      blocks.push({ kind: "list", startLine: index, endLine: end, lines: lines.slice(index, end + 1), skip: "list" });
      index = end + 1;
      continue;
    }

    if (/^\s{0,3}\[\^[^\]]+\]:/.test(line)) {
      let end = index;
      while (end + 1 < lines.length && lines[end + 1].trim() !== "") end += 1;
      blocks.push({ kind: "footnote", startLine: index, endLine: end, lines: lines.slice(index, end + 1), skip: "footnote" });
      index = end + 1;
      continue;
    }

    if (line.includes("|") && index + 1 < lines.length && isTableDelimiter(lines[index + 1])) {
      let end = index + 1;
      while (end + 1 < lines.length && lines[end + 1].trim() !== "" && lines[end + 1].includes("|")) end += 1;
      blocks.push({ kind: "table", startLine: index, endLine: end, lines: lines.slice(index, end + 1), skip: "table" });
      index = end + 1;
      continue;
    }

    if (isHtmlBlockStart(line)) {
      const aligned = parseAlignedBlockLine(line);
      if (aligned && aligned.alignment !== null) {
        blocks.push({ kind: "aligned", startLine: index, endLine: index, lines: [line], aligned });
        index += 1;
        continue;
      }
      let end = index;
      while (end + 1 < lines.length && lines[end + 1].trim() !== "") end += 1;
      const skip: AlignmentSkipReason = /<\s*(?:img|iframe|video|audio|embed|object)\b/i.test(line) ? "embed" : "html";
      blocks.push({ kind: "html", startLine: index, endLine: end, lines: lines.slice(index, end + 1), skip });
      index = end + 1;
      continue;
    }

    if (/^(?: {4}|\t)/.test(line)) {
      let end = index;
      while (end + 1 < lines.length && lines[end + 1].trim() !== "") end += 1;
      blocks.push({ kind: "code", startLine: index, endLine: end, lines: lines.slice(index, end + 1), skip: "code" });
      index = end + 1;
      continue;
    }

    let end = index;
    while (end + 1 < lines.length) {
      const next = lines[end + 1];
      if (!next.trim()) break;
      if (isSetextUnderline(next)) break;
      if (startsNewMarkdownBlock(next)) break;
      end += 1;
    }
    if (end + 1 < lines.length && isSetextUnderline(lines[end + 1])) {
      const marker = lines[end + 1].trim()[0] === "=" ? "=" : "-";
      blocks.push({
        kind: "setext-heading",
        startLine: index,
        endLine: end + 1,
        lines: lines.slice(index, end + 1),
        level: marker === "=" ? 1 : 2,
      });
      index = end + 2;
      continue;
    }
    blocks.push({ kind: "paragraph", startLine: index, endLine: end, lines: lines.slice(index, end + 1) });
    index = end + 1;
  }
  return blocks;
}

function readEditorLines(editor: Editor): string[] {
  const lines: string[] = [];
  const last = editor.lastLine();
  for (let line = 0; line <= last; line += 1) lines.push(editor.getLine(line));
  return lines;
}

function headingContentText(line: string): string {
  return line.replace(/^\s{0,3}#{1,6}(?:\s+|$)/, "");
}

function blockMarkdownContent(block: ScannedBlock): { lines: string[]; level: number; contentStart: number } | null {
  if (block.kind === "paragraph") return { lines: block.lines, level: 0, contentStart: 0 };
  if (block.kind === "heading") {
    const content = headingContentText(block.lines[0]);
    return {
      lines: [content],
      level: block.level ?? 0,
      contentStart: block.lines[0].length - content.length,
    };
  }
  if (block.kind === "setext-heading") return { lines: block.lines, level: block.level ?? 1, contentStart: 0 };
  return null;
}

function selectionLastLine(from: { line: number; ch: number }, to: { line: number; ch: number }, selection: string): number {
  const hasSelection = selection.length > 0 || from.line !== to.line || from.ch !== to.ch;
  return hasSelection && to.ch === 0 && to.line > from.line ? to.line - 1 : to.line;
}

function blocksForRange(editor: Editor): { lines: string[]; blocks: ScannedBlock[]; from: { line: number; ch: number }; to: { line: number; ch: number }; selection: string } {
  const from = editor.getCursor("from");
  const to = editor.getCursor("to");
  const selection = editor.getSelection();
  const lastLine = selectionLastLine(from, to, selection);
  const lines = readEditorLines(editor);
  const all = scanDocumentBlocks(lines);
  const blocks = all.filter((block) => block.endLine >= from.line && block.startLine <= lastLine);
  return { lines, blocks, from, to, selection };
}

function unwrapAlignedBlock(parsed: ParsedAlignedBlock, transform: (inner: string) => string): string {
  const content = transform(parsed.inner);
  if (parsed.tag.startsWith("h")) {
    return `${"#".repeat(Number(parsed.tag.slice(1)))} ${content}`;
  }
  return content;
}

function cleanSpanTags(text: string): string {
  let cleaned = text;
  let previous: string;
  do {
    previous = cleaned;
    cleaned = cleaned.replace(/<span\b[^>]*>([\s\S]*?)<\/span>/gi, "$1");
  } while (cleaned !== previous);
  return cleaned;
}

interface LineRangeEdit {
  startLine: number;
  endLine: number;
  text: string;
  mapCursor?: (ch: number) => number;
}

interface TextChange {
  from: { line: number; ch: number };
  to: { line: number; ch: number };
  text: string;
}

/** obsidian 的 Editor.transaction 能把多处改动合成一步（一次撤销全部还原）；没有时按逆序逐条替换。 */
function applyChanges(editor: Editor, changes: TextChange[]): void {
  const tx = (editor as unknown as { transaction?: (tx: { changes: TextChange[] }) => void }).transaction;
  if (typeof tx === "function") {
    tx.call(editor, { changes });
    return;
  }
  for (let i = changes.length - 1; i >= 0; i -= 1) {
    editor.replaceRange(changes[i].text, changes[i].from, changes[i].to);
  }
}

/** 逆序替换若干行区间；按选区或光标换算最终位置（与 applyAlignment 的行号换算一致）。 */
function applyLineRangeEdits(
  editor: Editor,
  lines: string[],
  edits: LineRangeEdit[],
  from: { line: number; ch: number },
  hasSelection: boolean,
): void {
  if (!edits.length) return;
  const sorted = [...edits].sort((a, b) => a.startLine - b.startLine);
  const deltas = sorted.map((edit) => edit.text.split("\n").length - (edit.endLine - edit.startLine + 1));
  applyChanges(
    editor,
    sorted.map((edit) => ({
      from: { line: edit.startLine, ch: 0 },
      to: { line: edit.endLine, ch: lines[edit.endLine].length },
      text: edit.text,
    })),
  );
  const finalStartLine = (edit: LineRangeEdit): number => {
    let shift = 0;
    for (let i = 0; i < sorted.length; i += 1) {
      if (sorted[i].startLine < edit.startLine) shift += deltas[i];
    }
    return edit.startLine + shift;
  };
  if (hasSelection) {
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const lastParts = last.text.split("\n");
    editor.setSelection(
      { line: finalStartLine(first), ch: 0 },
      { line: finalStartLine(last) + lastParts.length - 1, ch: lastParts[lastParts.length - 1].length },
    );
    return;
  }
  const edit = sorted.find((item) => item.startLine <= from.line && from.line <= item.endLine);
  if (!edit) {
    editor.setCursor(from);
    return;
  }
  const parts = edit.text.split("\n");
  const mapped = edit.mapCursor ? edit.mapCursor(from.ch) : from.ch;
  editor.setCursor({
    line: finalStartLine(edit),
    ch: Math.max(0, Math.min(mapped, parts[0].length)),
  });
}

function alignedBlockPrefix(parsed: ParsedAlignedBlock): string {
  return parsed.tag.startsWith("h") ? `${"#".repeat(Number(parsed.tag.slice(1)))} ` : "";
}

function cleanAlignedBlock(block: ScannedBlock, mode: "align" | "html" | "all"): string | null {
  const parsed = block.aligned;
  if (!parsed) return null;
  if (mode === "align") {
    const stripped = removeStylePropertyFromOpeningTag(parsed.rawOpen, "text-align");
    if (stripped.remainingStyle || stripped.hasOtherAttributes) {
      return `${stripped.open}${parsed.inner}${parsed.closeTag}`;
    }
    return unwrapAlignedBlock(parsed, (inner) => htmlToMarkdown(inner));
  }
  if (mode === "html") {
    return unwrapAlignedBlock(parsed, (inner) => cleanSpanTags(htmlToMarkdown(inner)));
  }
  return stripFormattingText(unwrapAlignedBlock(parsed, (inner) => htmlToMarkdown(inner)));
}

/** 光标所在段落的对齐状态；只读显式写在整段 HTML 块上的 text-align。 */
export function getAlignmentState(editor: Editor): AlignmentState {
  const cursor = editor.getCursor();
  const line = editor.getLine(cursor.line) ?? "";
  const parsed = parseAlignedBlockLine(line);
  if (parsed && parsed.alignment) return { alignment: parsed.alignment, explicit: true };
  return { alignment: "left", explicit: false };
}

function collectSupportedBlocks(blocks: ScannedBlock[]): {
  supported: ScannedBlock[];
  skipped: AlignmentSkipReason[];
} {
  const supported: ScannedBlock[] = [];
  const skipped: AlignmentSkipReason[] = [];
  const addSkip = (reason: AlignmentSkipReason): void => {
    if (!skipped.includes(reason)) skipped.push(reason);
  };
  for (const block of blocks) {
    if (block.kind === "aligned") {
      supported.push(block);
      continue;
    }
    const content = blockMarkdownContent(block);
    if (!content) {
      addSkip(block.skip ?? "html");
      continue;
    }
    const reason = detectInlineUnsupported(content.lines);
    if (reason) {
      addSkip(reason);
      continue;
    }
    supported.push(block);
  }
  return { supported, skipped };
}

/** 当前选区/光标涉及的段是否都已是目标对齐（用于再次点击当前项时切回默认）。 */
export function isAlignmentAppliedToSelection(editor: Editor, target: Exclude<TextAlignment, "left">): boolean {
  const { blocks } = blocksForRange(editor);
  const { supported } = collectSupportedBlocks(blocks);
  if (!supported.length) return false;
  return supported.every((block) => block.kind === "aligned" && block.aligned?.alignment === target);
}

interface AlignmentEdit {
  block: ScannedBlock;
  startLine: number;
  endLine: number;
  text: string;
  mode: "update" | "convert" | "clear";
  leadingLines: number;
  oldOpenLength?: number;
  newOpenLength?: number;
  openingLength?: number;
  innerLength?: number;
  oldContentStart?: number;
  unwrapPrefixLength?: number;
}

/**
 * 给光标所在段落或选区覆盖的段落设置对齐；target = "left" 表示清除对齐恢复默认。
 * 正常段落写成 `<div style="text-align: …">…</div>`，标题写成 `<h2 style="text-align: …">…</h2>`；
 * 列表、引用、表格、代码块、含标签/公式/嵌入/脚注等的段落跳过并在 skipped 中返回原因。
 */
export function applyAlignment(editor: Editor, target: TextAlignment): AlignmentOutcome {
  const { lines, blocks, from, to, selection } = blocksForRange(editor);
  if (!blocks.length) return { applied: 0, skipped: [] };
  const { supported, skipped } = collectSupportedBlocks(blocks);
  const edits: AlignmentEdit[] = [];

  for (const block of supported) {
    if (block.kind === "aligned" && block.aligned) {
      const parsed = block.aligned;
      if (target === "left") {
        const stripped = removeStylePropertyFromOpeningTag(parsed.rawOpen, "text-align");
        if (stripped.remainingStyle || stripped.hasOtherAttributes) {
          edits.push({
            block,
            startLine: block.startLine,
            endLine: block.endLine,
            text: `${stripped.open}${parsed.inner}${parsed.closeTag}`,
            mode: "update",
            leadingLines: 0,
            oldOpenLength: parsed.rawOpen.length,
            newOpenLength: stripped.open.length,
          });
        } else {
          const prefix = parsed.tag.startsWith("h") ? `${"#".repeat(Number(parsed.tag.slice(1)))} ` : "";
          const content = htmlToMarkdown(parsed.inner);
          edits.push({
            block,
            startLine: block.startLine,
            endLine: block.endLine,
            text: `${prefix}${content}`,
            mode: "clear",
            leadingLines: 0,
            oldOpenLength: parsed.rawOpen.length,
            unwrapPrefixLength: prefix.length,
          });
        }
      } else if (parsed.alignment !== target) {
        const nextOpen = applyDeclarationsToOpeningTag(parsed.rawOpen, [`text-align: ${target}`]);
        edits.push({
          block,
          startLine: block.startLine,
          endLine: block.endLine,
          text: `${nextOpen}${parsed.inner}${parsed.closeTag}`,
          mode: "update",
          leadingLines: 0,
          oldOpenLength: parsed.rawOpen.length,
          newOpenLength: nextOpen.length,
        });
      }
      continue;
    }

    const content = blockMarkdownContent(block);
    if (!content) continue;
    if (target === "left") continue;
    const innerHtml = renderBlockContentToHtml(content.lines);
    const htmlLine = content.level > 0
      ? `<h${content.level} style="text-align: ${target}">${innerHtml}</h${content.level}>`
      : `<div style="text-align: ${target}">${innerHtml}</div>`;
    const openEnd = findHtmlTagEnd(htmlLine, 0);
    const openingLength = openEnd > 0 ? openEnd : htmlLine.indexOf(">") + 1;
    const beforeBlank = block.startLine > 0 && lines[block.startLine - 1].trim() !== "";
    const afterBlank = block.endLine < lines.length - 1 && lines[block.endLine + 1].trim() !== "";
    edits.push({
      block,
      startLine: block.startLine,
      endLine: block.endLine,
      text: `${beforeBlank ? "\n" : ""}${htmlLine}${afterBlank ? "\n" : ""}`,
      mode: "convert",
      leadingLines: beforeBlank ? 1 : 0,
      openingLength,
      innerLength: innerHtml.length,
      oldContentStart: content.contentStart,
    });
  }

  if (!edits.length) return { applied: 0, skipped };

  const deltas = edits.map((edit) => edit.text.split("\n").length - (edit.endLine - edit.startLine + 1));
  applyChanges(
    editor,
    edits.map((edit) => ({
      from: { line: edit.startLine, ch: 0 },
      to: { line: edit.endLine, ch: lines[edit.endLine].length },
      text: edit.text,
    })),
  );

  const finalStartLine = (edit: AlignmentEdit): number => {
    let shift = 0;
    for (let i = 0; i < edits.length; i += 1) {
      if (edits[i].startLine < edit.startLine) shift += deltas[i];
    }
    return edit.startLine + shift + edit.leadingLines;
  };
  const contentLinesOf = (edit: AlignmentEdit): string[] => {
    let text = edit.text;
    for (let i = 0; i < edit.leadingLines; i += 1) {
      if (text.startsWith("\n")) text = text.slice(1);
    }
    const parts = text.split("\n");
    while (parts.length > 1 && parts[parts.length - 1] === "") parts.pop();
    return parts;
  };

  const hasSelection = selection.length > 0 || from.line !== to.line || from.ch !== to.ch;
  if (hasSelection) {
    const first = edits[0];
    const last = edits[edits.length - 1];
    const lastLines = contentLinesOf(last);
    editor.setSelection(
      { line: finalStartLine(first), ch: 0 },
      {
        line: finalStartLine(last) + lastLines.length - 1,
        ch: lastLines[lastLines.length - 1]?.length ?? 0,
      },
    );
  } else {
    const edit = edits.find((item) => item.block.startLine <= from.line && from.line <= item.block.endLine);
    if (edit) {
      const newStart = finalStartLine(edit);
      const lineText = contentLinesOf(edit)[0] ?? "";
      let ch: number;
      if (edit.mode === "convert") {
        const oldOffset = Math.max(0, from.ch - (edit.oldContentStart ?? 0));
        ch = (edit.openingLength ?? 0) + Math.min(oldOffset, edit.innerLength ?? 0);
      } else if (edit.mode === "update") {
        const delta = (edit.newOpenLength ?? 0) - (edit.oldOpenLength ?? 0);
        ch = from.ch >= (edit.oldOpenLength ?? 0) ? from.ch + delta : from.ch;
      } else {
        const oldOffset = Math.max(0, from.ch - (edit.oldOpenLength ?? 0));
        const prefix = edit.unwrapPrefixLength ?? 0;
        const innerLength = Math.max(0, lineText.length - prefix);
        ch = prefix + Math.min(oldOffset, innerLength);
      }
      editor.setCursor({ line: newStart, ch: Math.max(0, Math.min(ch, lineText.length)) });
    }
  }

  return { applied: edits.length, skipped };
}

export interface HistoryAvailability {
  canUndo: boolean;
  canRedo: boolean;
}

interface HistoryStateLike {
  done?: unknown;
  undone?: unknown;
}

/**
 * 读取编辑器撤销 / 重做栈是否非空，用于置灰顶栏的撤销、重做按钮。
 * 通过 CodeMirror 6 编辑器视图的状态槽读取历史状态（done / undone 数组）；
 * 读不到时（内部结构变化或非 CM 编辑器）返回都可用，避免误置灰。
 */
export function getHistoryAvailability(editor: Editor): HistoryAvailability {
  try {
    const values = (editor as unknown as { cm?: { state?: { values?: unknown } } })?.cm?.state?.values;
    if (Array.isArray(values)) {
      for (const entry of values) {
        if (!entry || typeof entry !== "object") continue;
        const history = entry as HistoryStateLike;
        if (Array.isArray(history.done) && Array.isArray(history.undone)) {
          return { canUndo: history.done.length > 0, canRedo: history.undone.length > 0 };
        }
      }
    }
  } catch {
    // 忽略：读不到历史状态时按都可用处理
  }
  return { canUndo: true, canRedo: true };
}
