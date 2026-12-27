import { computeTextDiff } from "./text-diff-engine";

describe("computeTextDiff", () => {
  it("should return empty result when both inputs are empty", () => {
    const result = computeTextDiff("", "", "word", "all");
    expect(result.lines).toEqual([]);
    expect(result.visibleLines).toEqual([]);
    expect(result.hasDifferences).toBe(false);
  });

  it("should match word-level diff example accurately", () => {
    const result = computeTextDiff(
      "hello world, game over",
      "hello, gg over",
      "word",
      "all",
    );

    expect(result.hasDifferences).toBe(true);
    expect(result.lines.length).toBe(1);
    expect(result.lines[0].segments).toEqual([
      { type: "equal", value: "hello" },
      { type: "removed", value: " world" },
      { type: "equal", value: ", " },
      { type: "removed", value: "game" },
      { type: "added", value: "gg" },
      { type: "equal", value: " over" },
    ]);
  });

  it("should compute character-level diff accurately", () => {
    const result = computeTextDiff("cat", "cut", "char", "all");

    expect(result.hasDifferences).toBe(true);
    expect(result.lines).toEqual([
      {
        hasChanges: true,
        segments: [
          { type: "equal", value: "c" },
          { type: "removed", value: "a" },
          { type: "added", value: "u" },
          { type: "equal", value: "t" },
        ],
      },
    ]);
  });

  it("should compute line-level diff and filter unchanged lines when showLinesMode is changed", () => {
    const a = "line 1\nline 2\nline 3";
    const b = "line 1\nline 2 updated\nline 3";

    const allResult = computeTextDiff(a, b, "line", "all");
    expect(allResult.lines.length).toBe(4);
    expect(allResult.visibleLines.length).toBe(4);

    const changedResult = computeTextDiff(a, b, "line", "changed");
    expect(changedResult.visibleLines).toEqual([
      {
        hasChanges: true,
        segments: [{ type: "removed", value: "line 2" }],
      },
      {
        hasChanges: true,
        segments: [{ type: "added", value: "line 2 updated" }],
      },
    ]);
  });

  it("should filter unchanged lines in word mode when showLinesMode is changed", () => {
    const a = "alpha beta\ngamma delta\nepsilon zeta";
    const b = "alpha beta\ngamma changed\nepsilon zeta";

    const result = computeTextDiff(a, b, "word", "changed");
    expect(result.lines.length).toBe(3);
    expect(result.visibleLines.length).toBe(1);
    expect(result.visibleLines[0].segments).toEqual([
      { type: "equal", value: "gamma " },
      { type: "removed", value: "delta" },
      { type: "added", value: "changed" },
    ]);
  });

  it("should normalize CRLF line endings so identical content has no differences", () => {
    const result = computeTextDiff("a\r\nb\r\nc", "a\nb\nc", "word", "all");
    expect(result.hasDifferences).toBe(false);
    expect(result.lines.every((l) => !l.hasChanges)).toBe(true);
  });

  it("should handle CJK text cleanly in word mode", () => {
    const result = computeTextDiff("你好世界", "你好地球", "word", "all");
    expect(result.lines[0].segments).toEqual([
      { type: "equal", value: "你好" },
      { type: "removed", value: "世界" },
      { type: "added", value: "地球" },
    ]);
  });
});
