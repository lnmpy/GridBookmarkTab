import {
  isSafeMarkdownUrl,
  parseInlineMarkdown,
  parseMarkdown,
  replaceMarkdownLineRange,
  splitMarkdownSourceBlocks,
  toggleMarkdownTaskLine,
} from "./note-markdown";

describe("note-markdown", () => {
  it("validates safe URLs and rejects javascript/data schemes", () => {
    expect(isSafeMarkdownUrl("https://example.com")).toBe(true);
    expect(isSafeMarkdownUrl("http://example.com/a")).toBe(true);
    expect(isSafeMarkdownUrl("mailto:test@example.com")).toBe(true);
    expect(isSafeMarkdownUrl("#section")).toBe(true);
    expect(isSafeMarkdownUrl("/relative/path")).toBe(true);
    expect(isSafeMarkdownUrl("//evil.com")).toBe(false);
    expect(isSafeMarkdownUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeMarkdownUrl("data:text/html,<script>alert(1)</script>")).toBe(
      false,
    );
  });

  it("parses inline formatting tokens", () => {
    const tokens = parseInlineMarkdown(
      "Hello **bold** *italic* ~~old~~ `code` [link](https://example.com)",
    );

    expect(tokens.some((t) => t.type === "strong")).toBe(true);
    expect(tokens.some((t) => t.type === "em")).toBe(true);
    expect(tokens.some((t) => t.type === "del")).toBe(true);
    expect(tokens.some((t) => t.type === "code" && t.value === "code")).toBe(
      true,
    );
    expect(
      tokens.some((t) => t.type === "link" && t.href === "https://example.com"),
    ).toBe(true);
  });

  it("parses headings, lists, task lists, code blocks, blockquotes, and tables", () => {
    const md = [
      "# Title",
      "",
      "> Quote line",
      "",
      "- [ ] Todo",
      "- [x] Done",
      "",
      "```ts",
      "const x = 1;",
      "```",
      "",
      "| A | B |",
      "| :--- | ---: |",
      "| 1 | 2 |",
    ].join("\n");

    const blocks = parseMarkdown(md);
    expect(blocks.map((b) => b.type)).toEqual([
      "heading",
      "blockquote",
      "list",
      "codeBlock",
      "table",
    ]);

    const list = blocks[2];
    if (list.type === "list") {
      expect(list.items[0].checked).toBe(false);
      expect(list.items[0].lineIndex).toBe(4);
      expect(list.items[1].checked).toBe(true);
      expect(list.items[1].lineIndex).toBe(5);
    }

    const code = blocks[3];
    if (code.type === "codeBlock") {
      expect(code.lang).toBe("ts");
      expect(code.code).toBe("const x = 1;");
    }

    const table = blocks[4];
    if (table.type === "table") {
      expect(table.aligns).toEqual(["left", "right"]);
      expect(table.rows.length).toBe(1);
    }
  });

  it("toggles task list checkboxes by line index", () => {
    const source = "- [ ] First\n- [x] Second";
    expect(toggleMarkdownTaskLine(source, 0)).toBe("- [x] First\n- [x] Second");
    expect(toggleMarkdownTaskLine(source, 1)).toBe("- [ ] First\n- [ ] Second");
    expect(toggleMarkdownTaskLine(source, 99)).toBe(source);
  });

  it("splits markdown into contiguous source blocks and splices edits cleanly", () => {
    const source = [
      "# Title",
      "",
      "First paragraph",
      "second line",
      "",
      "- [ ] One",
      "- [x] Two",
      "",
      "```ts",
      "const a = 1;",
      "```",
    ].join("\n");

    const blocks = splitMarkdownSourceBlocks(source);
    expect(blocks.length).toBe(4);
    expect(blocks[0]).toEqual({ startLine: 0, endLine: 1, raw: "# Title" });
    expect(blocks[1]).toEqual({
      startLine: 2,
      endLine: 4,
      raw: "First paragraph\nsecond line",
    });
    expect(blocks[2]).toEqual({
      startLine: 5,
      endLine: 7,
      raw: "- [ ] One\n- [x] Two",
    });
    expect(blocks[3]).toEqual({
      startLine: 8,
      endLine: 11,
      raw: "```ts\nconst a = 1;\n```",
    });

    const replaced = replaceMarkdownLineRange(
      source,
      blocks[1].startLine,
      blocks[1].endLine,
      "Updated paragraph",
    );
    expect(replaced).toBe(
      "# Title\n\nUpdated paragraph\n\n- [ ] One\n- [x] Two\n\n```ts\nconst a = 1;\n```",
    );
  });
});
