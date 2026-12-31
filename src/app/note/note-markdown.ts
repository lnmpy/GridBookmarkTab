export type MarkdownInlineToken =
  | { type: "text"; value: string }
  | { type: "code"; value: string }
  | { type: "strong"; children: MarkdownInlineToken[] }
  | { type: "em"; children: MarkdownInlineToken[] }
  | { type: "del"; children: MarkdownInlineToken[] }
  | { type: "link"; href: string; children: MarkdownInlineToken[] }
  | { type: "image"; src: string; alt: string }
  | { type: "br" };

export interface MarkdownListItem {
  tokens: MarkdownInlineToken[];
  checked?: boolean;
  lineIndex?: number;
  children?: MarkdownBlock[];
}

export type MarkdownTableAlign = "left" | "center" | "right" | null;

export type MarkdownBlock =
  | {
      type: "heading";
      level: 1 | 2 | 3 | 4 | 5 | 6;
      tokens: MarkdownInlineToken[];
    }
  | { type: "paragraph"; tokens: MarkdownInlineToken[] }
  | { type: "codeBlock"; lang: string; code: string }
  | { type: "blockquote"; blocks: MarkdownBlock[] }
  | { type: "hr" }
  | { type: "list"; ordered: boolean; start: number; items: MarkdownListItem[] }
  | {
      type: "table";
      aligns: MarkdownTableAlign[];
      header: MarkdownInlineToken[][];
      rows: MarkdownInlineToken[][][];
    };

export function isSafeMarkdownUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("#") || trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
    );
  } catch {
    return false;
  }
}

export function toggleMarkdownTaskLine(
  content: string,
  lineIndex: number,
): string {
  const lines = content.split("\n");
  if (lineIndex < 0 || lineIndex >= lines.length) {
    return content;
  }
  const line = lines[lineIndex];
  const toggled = line.replace(
    /^(\s*(?:[-*+]|\d+\.)\s+\[)([ xX])(\])/,
    (_, prefix: string, state: string, suffix: string) =>
      `${prefix}${state === " " ? "x" : " "}${suffix}`,
  );
  if (toggled === line) {
    return content;
  }
  lines[lineIndex] = toggled;
  return lines.join("\n");
}

export function parseInlineMarkdown(input: string): MarkdownInlineToken[] {
  const tokens: MarkdownInlineToken[] = [];
  let i = 0;
  let textBuffer = "";

  const flushText = () => {
    if (textBuffer) {
      tokens.push({ type: "text", value: textBuffer });
      textBuffer = "";
    }
  };

  while (i < input.length) {
    const ch = input[i];

    // Hard line break represented by newline inside a paragraph
    if (ch === "\n") {
      flushText();
      tokens.push({ type: "br" });
      i += 1;
      continue;
    }

    // Backslash escape for common Markdown punctuation
    if (
      ch === "\\" &&
      i + 1 < input.length &&
      /[\\`*_{}[\]()#+\-.!~|]/.test(input[i + 1])
    ) {
      textBuffer += input[i + 1];
      i += 2;
      continue;
    }

    // Inline code span
    if (ch === "`") {
      let tickLen = 1;
      while (input[i + tickLen] === "`") {
        tickLen += 1;
      }
      const fence = "`".repeat(tickLen);
      const end = input.indexOf(fence, i + tickLen);
      if (end !== -1) {
        flushText();
        tokens.push({
          type: "code",
          value: input.slice(i + tickLen, end).trim(),
        });
        i = end + tickLen;
        continue;
      }
      textBuffer += fence;
      i += tickLen;
      continue;
    }

    // Image ![alt](src)
    if (ch === "!" && input[i + 1] === "[") {
      const closeBracket = findClosingBracket(input, i + 1);
      if (closeBracket !== -1 && input[closeBracket + 1] === "(") {
        const closeParen = findClosingParen(input, closeBracket + 1);
        if (closeParen !== -1) {
          const alt = input.slice(i + 2, closeBracket);
          const rawSrc = input.slice(closeBracket + 2, closeParen).trim();
          const src = rawSrc.split(/\s+/)[0] ?? "";
          if (isSafeMarkdownUrl(src)) {
            flushText();
            tokens.push({ type: "image", src, alt });
            i = closeParen + 1;
            continue;
          }
        }
      }
    }

    // Link [label](href)
    if (ch === "[") {
      const closeBracket = findClosingBracket(input, i);
      if (closeBracket !== -1 && input[closeBracket + 1] === "(") {
        const closeParen = findClosingParen(input, closeBracket + 1);
        if (closeParen !== -1) {
          const label = input.slice(i + 1, closeBracket);
          const rawHref = input.slice(closeBracket + 2, closeParen).trim();
          const href = rawHref.split(/\s+/)[0] ?? "";
          if (isSafeMarkdownUrl(href)) {
            flushText();
            tokens.push({
              type: "link",
              href,
              children: parseInlineMarkdown(label),
            });
            i = closeParen + 1;
            continue;
          }
        }
      }
    }

    // Strikethrough ~~text~~
    if (ch === "~" && input[i + 1] === "~") {
      const end = input.indexOf("~~", i + 2);
      if (end !== -1 && end > i + 2) {
        flushText();
        tokens.push({
          type: "del",
          children: parseInlineMarkdown(input.slice(i + 2, end)),
        });
        i = end + 2;
        continue;
      }
    }

    // Bold **text** or __text__
    if (
      (ch === "*" && input[i + 1] === "*") ||
      (ch === "_" && input[i + 1] === "_")
    ) {
      const delim = ch + ch;
      const end = input.indexOf(delim, i + 2);
      if (end !== -1 && end > i + 2) {
        flushText();
        tokens.push({
          type: "strong",
          children: parseInlineMarkdown(input.slice(i + 2, end)),
        });
        i = end + 2;
        continue;
      }
    }

    // Italic *text* or _text_
    if (ch === "*" || ch === "_") {
      const next = input[i + 1];
      if (next && next !== " " && next !== ch) {
        const end = findSingleEmphasisEnd(input, ch, i + 1);
        if (end !== -1) {
          flushText();
          tokens.push({
            type: "em",
            children: parseInlineMarkdown(input.slice(i + 1, end)),
          });
          i = end + 1;
          continue;
        }
      }
    }

    textBuffer += ch;
    i += 1;
  }

  flushText();
  return tokens;
}

function findClosingBracket(input: string, start: number): number {
  let depth = 0;
  for (let i = start; i < input.length; i += 1) {
    if (input[i] === "\\" && i + 1 < input.length) {
      i += 1;
      continue;
    }
    if (input[i] === "[") depth += 1;
    else if (input[i] === "]") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findClosingParen(input: string, start: number): number {
  let depth = 0;
  for (let i = start; i < input.length; i += 1) {
    if (input[i] === "\\" && i + 1 < input.length) {
      i += 1;
      continue;
    }
    if (input[i] === "(") depth += 1;
    else if (input[i] === ")") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findSingleEmphasisEnd(
  input: string,
  marker: string,
  from: number,
): number {
  for (let i = from; i < input.length; i += 1) {
    if (input[i] === "\\" && i + 1 < input.length) {
      i += 1;
      continue;
    }
    if (input[i] === "`") {
      const end = input.indexOf("`", i + 1);
      if (end !== -1) {
        i = end;
        continue;
      }
    }
    if (
      input[i] === marker &&
      input[i - 1] !== " " &&
      input[i + 1] !== marker
    ) {
      return i;
    }
  }
  return -1;
}

function isHorizontalRule(line: string): boolean {
  return /^\s{0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(line);
}

function parseTableCells(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((cell) => cell.trim());
}

function parseTableSeparator(line: string): MarkdownTableAlign[] | null {
  if (!line.includes("|") && !/^[\s:-]+$/.test(line)) return null;
  const cells = parseTableCells(line);
  if (cells.length === 0) return null;
  const aligns: MarkdownTableAlign[] = [];
  for (const cell of cells) {
    if (!/^:?-{2,}:?$/.test(cell)) {
      return null;
    }
    const left = cell.startsWith(":");
    const right = cell.endsWith(":");
    if (left && right) aligns.push("center");
    else if (right) aligns.push("right");
    else if (left) aligns.push("left");
    else aligns.push(null);
  }
  return aligns;
}

function matchListLine(line: string): {
  indent: number;
  ordered: boolean;
  start: number;
  text: string;
  checked?: boolean;
} | null {
  const unordered = /^(\s*)([-*+])\s+(.*)$/.exec(line);
  if (unordered) {
    const indent = unordered[1].length;
    const rawText = unordered[3];
    const task = /^\[([ xX])\]\s+(.*)$/.exec(rawText);
    if (task) {
      return {
        indent,
        ordered: false,
        start: 1,
        text: task[2],
        checked: task[1].toLowerCase() === "x",
      };
    }
    return { indent, ordered: false, start: 1, text: rawText };
  }

  const ordered = /^(\s*)(\d+)\.\s+(.*)$/.exec(line);
  if (ordered) {
    const indent = ordered[1].length;
    const rawText = ordered[3];
    const task = /^\[([ xX])\]\s+(.*)$/.exec(rawText);
    if (task) {
      return {
        indent,
        ordered: true,
        start: Number(ordered[2]),
        text: task[2],
        checked: task[1].toLowerCase() === "x",
      };
    }
    return {
      indent,
      ordered: true,
      start: Number(ordered[2]),
      text: rawText,
    };
  }

  return null;
}

export function parseMarkdown(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  return parseBlocks(lines, 0);
}

function parseBlocks(lines: string[], baseLineOffset: number): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip empty lines
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = /^(\s{0,3})(`{3,}|~{3,})(.*)$/.exec(line);
    if (fenceMatch) {
      const fence = fenceMatch[2];
      const fenceChar = fence[0];
      const fenceLen = fence.length;
      const lang = fenceMatch[3].trim().split(/\s+/)[0] ?? "";
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        const closeMatch = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(lines[i]);
        if (
          closeMatch &&
          closeMatch[1][0] === fenceChar &&
          closeMatch[1].length >= fenceLen
        ) {
          i += 1;
          break;
        }
        codeLines.push(lines[i]);
        i += 1;
      }
      blocks.push({ type: "codeBlock", lang, code: codeLines.join("\n") });
      continue;
    }

    // ATX Heading
    const headingMatch = /^(\s{0,3})(#{1,6})(?:\s+(.*?))?\s*#*\s*$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[2].length as 1 | 2 | 3 | 4 | 5 | 6;
      blocks.push({
        type: "heading",
        level,
        tokens: parseInlineMarkdown((headingMatch[3] ?? "").trim()),
      });
      i += 1;
      continue;
    }

    // Horizontal rule
    if (isHorizontalRule(line)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Blockquote
    if (/^\s{0,3}>/.test(line)) {
      const quoteStart = i;
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s{0,3}>\s?/, ""));
        i += 1;
      }
      blocks.push({
        type: "blockquote",
        blocks: parseBlocks(quoteLines, baseLineOffset + quoteStart),
      });
      continue;
    }

    // GFM Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      parseTableSeparator(lines[i + 1])
    ) {
      const aligns = parseTableSeparator(lines[i + 1])!;
      const headerCells = parseTableCells(line);
      const colCount = Math.max(aligns.length, headerCells.length);
      const header = Array.from({ length: colCount }, (_, c) =>
        parseInlineMarkdown(headerCells[c] ?? ""),
      );
      i += 2;
      const rows: MarkdownInlineToken[][][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        const rowCells = parseTableCells(lines[i]);
        rows.push(
          Array.from({ length: colCount }, (_, c) =>
            parseInlineMarkdown(rowCells[c] ?? ""),
          ),
        );
        i += 1;
      }
      blocks.push({
        type: "table",
        aligns: Array.from({ length: colCount }, (_, c) => aligns[c] ?? null),
        header,
        rows,
      });
      continue;
    }

    // Ordered / unordered / task list
    const listStart = matchListLine(line);
    if (listStart) {
      const baseIndent = listStart.indent;
      const ordered = listStart.ordered;
      const start = listStart.start;
      const items: MarkdownListItem[] = [];

      while (i < lines.length) {
        const m = matchListLine(lines[i]);
        if (!m || m.indent !== baseIndent || m.ordered !== ordered) {
          break;
        }
        const itemLineIndex = baseLineOffset + i;
        const item: MarkdownListItem = {
          tokens: parseInlineMarkdown(m.text),
          ...(m.checked !== undefined
            ? { checked: m.checked, lineIndex: itemLineIndex }
            : {}),
        };
        i += 1;

        // Collect nested indented lines (sub-lists, continuation)
        const childLines: string[] = [];
        const childStart = i;
        while (i < lines.length) {
          const nextLine = lines[i];
          if (!nextLine.trim()) {
            break;
          }
          const nextIndent = nextLine.match(/^\s*/)?.[0].length ?? 0;
          if (nextIndent > baseIndent) {
            childLines.push(
              nextLine.slice(Math.min(nextIndent, baseIndent + 2)),
            );
            i += 1;
          } else {
            break;
          }
        }
        if (childLines.length > 0) {
          item.children = parseBlocks(childLines, baseLineOffset + childStart);
        }
        items.push(item);
      }

      blocks.push({ type: "list", ordered, start, items });
      continue;
    }

    // Paragraph (consecutive non-blank lines that don't start another block)
    const paraLines: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const next = lines[i];
      if (
        !next.trim() ||
        /^\s{0,3}(`{3,}|~{3,})/.test(next) ||
        /^\s{0,3}#{1,6}(?:\s|$)/.test(next) ||
        isHorizontalRule(next) ||
        /^\s{0,3}>/.test(next) ||
        matchListLine(next)
      ) {
        break;
      }
      if (
        next.includes("|") &&
        i + 1 < lines.length &&
        parseTableSeparator(lines[i + 1])
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }

    blocks.push({
      type: "paragraph",
      tokens: parseInlineMarkdown(paraLines.join("\n")),
    });
  }

  return blocks;
}

export interface MarkdownSourceBlock {
  startLine: number;
  endLine: number;
  raw: string;
}

/**
 * Splits a raw Markdown string into contiguous top-level source blocks with
 * exact 0-indexed line spans so editing one block can be spliced back without
 * altering surrounding blank lines or unrelated blocks.
 */
export function splitMarkdownSourceBlocks(
  source: string,
): MarkdownSourceBlock[] {
  const normalized = source.replace(/\r\n/g, "\n");
  if (!normalized.trim()) {
    return [];
  }
  const lines = normalized.split("\n");
  const blocks: MarkdownSourceBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip empty lines between blocks
    if (!line.trim()) {
      i += 1;
      continue;
    }

    const startLine = i;

    // Fenced code block
    const fenceMatch = /^(\s{0,3})(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      const fence = fenceMatch[2];
      const fenceChar = fence[0];
      const fenceLen = fence.length;
      i += 1;
      while (i < lines.length) {
        const closeMatch = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(lines[i]);
        if (
          closeMatch &&
          closeMatch[1][0] === fenceChar &&
          closeMatch[1].length >= fenceLen
        ) {
          i += 1;
          break;
        }
        i += 1;
      }
      blocks.push({
        startLine,
        endLine: i,
        raw: lines.slice(startLine, i).join("\n"),
      });
      continue;
    }

    // ATX Heading (single line)
    if (/^\s{0,3}#{1,6}(?:\s|$)/.test(line)) {
      i += 1;
      blocks.push({
        startLine,
        endLine: i,
        raw: lines.slice(startLine, i).join("\n"),
      });
      continue;
    }

    // Horizontal rule (single line)
    if (isHorizontalRule(line)) {
      i += 1;
      blocks.push({
        startLine,
        endLine: i,
        raw: lines.slice(startLine, i).join("\n"),
      });
      continue;
    }

    // Blockquote
    if (/^\s{0,3}>/.test(line)) {
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) {
        i += 1;
      }
      blocks.push({
        startLine,
        endLine: i,
        raw: lines.slice(startLine, i).join("\n"),
      });
      continue;
    }

    // GFM Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      parseTableSeparator(lines[i + 1])
    ) {
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        i += 1;
      }
      blocks.push({
        startLine,
        endLine: i,
        raw: lines.slice(startLine, i).join("\n"),
      });
      continue;
    }

    // List (including indented nested items)
    if (matchListLine(line)) {
      while (i < lines.length) {
        const current = lines[i];
        if (!current.trim()) {
          break;
        }
        if (matchListLine(current)) {
          i += 1;
          continue;
        }
        if (/^\s+/.test(current)) {
          i += 1;
          continue;
        }
        break;
      }
      blocks.push({
        startLine,
        endLine: i,
        raw: lines.slice(startLine, i).join("\n"),
      });
      continue;
    }

    // Paragraph
    i += 1;
    while (i < lines.length) {
      const next = lines[i];
      if (
        !next.trim() ||
        /^\s{0,3}(`{3,}|~{3,})/.test(next) ||
        /^\s{0,3}#{1,6}(?:\s|$)/.test(next) ||
        isHorizontalRule(next) ||
        /^\s{0,3}>/.test(next) ||
        matchListLine(next)
      ) {
        break;
      }
      if (
        next.includes("|") &&
        i + 1 < lines.length &&
        parseTableSeparator(lines[i + 1])
      ) {
        break;
      }
      i += 1;
    }
    blocks.push({
      startLine,
      endLine: i,
      raw: lines.slice(startLine, i).join("\n"),
    });
  }

  return blocks;
}

/**
 * Replaces a line span in a Markdown document while preserving surrounding
 * blank lines and unrelated blocks untouched.
 */
export function replaceMarkdownLineRange(
  source: string,
  startLine: number,
  endLine: number,
  replacement: string,
): string {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const nextLines = [
    ...lines.slice(0, startLine),
    ...replacement.replace(/\r\n/g, "\n").split("\n"),
    ...lines.slice(endLine),
  ];
  return nextLines.join("\n");
}
