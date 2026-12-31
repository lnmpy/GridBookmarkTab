import { highlightCode } from "./note-code-highlight";

describe("highlightCode", () => {
  it("highlights TypeScript/JavaScript keywords, strings, comments, numbers, and functions", () => {
    const tokens = highlightCode(
      `// greet user\nconst msg = "hi";\nfoo(42, true);`,
      "ts",
    );

    expect(tokens.some((t) => t.kind === "comment")).toBe(true);
    expect(
      tokens.some((t) => t.kind === "keyword" && t.value === "const"),
    ).toBe(true);
    expect(tokens.some((t) => t.kind === "string" && t.value === '"hi"')).toBe(
      true,
    );
    expect(tokens.some((t) => t.kind === "function" && t.value === "foo")).toBe(
      true,
    );
    expect(tokens.some((t) => t.kind === "number" && t.value === "42")).toBe(
      true,
    );
    expect(tokens.some((t) => t.kind === "literal" && t.value === "true")).toBe(
      true,
    );
  });

  it("highlights JSON keys, strings, numbers, and literals", () => {
    const tokens = highlightCode(
      `{"name": "app", "count": 3, "ok": true}`,
      "json",
    );

    expect(tokens.some((t) => t.kind === "attr" && t.value === '"name"')).toBe(
      true,
    );
    expect(tokens.some((t) => t.kind === "string" && t.value === '"app"')).toBe(
      true,
    );
    expect(tokens.some((t) => t.kind === "number" && t.value === "3")).toBe(
      true,
    );
    expect(tokens.some((t) => t.kind === "literal" && t.value === "true")).toBe(
      true,
    );
  });

  it("highlights HTML tags, attributes, strings, and comments", () => {
    const tokens = highlightCode(
      `<!-- note --><div class="box">hi</div>`,
      "html",
    );

    expect(tokens.some((t) => t.kind === "comment")).toBe(true);
    expect(tokens.some((t) => t.kind === "tag" && t.value === "div")).toBe(
      true,
    );
    expect(tokens.some((t) => t.kind === "attr" && t.value === "class")).toBe(
      true,
    );
    expect(tokens.some((t) => t.kind === "string" && t.value === '"box"')).toBe(
      true,
    );
  });

  it("highlights Python comments and keywords", () => {
    const tokens = highlightCode(
      `# hello\ndef add(a, b):\n  return a + b`,
      "python",
    );

    expect(tokens.some((t) => t.kind === "comment")).toBe(true);
    expect(tokens.some((t) => t.kind === "keyword" && t.value === "def")).toBe(
      true,
    );
    expect(
      tokens.some((t) => t.kind === "keyword" && t.value === "return"),
    ).toBe(true);
  });
});
