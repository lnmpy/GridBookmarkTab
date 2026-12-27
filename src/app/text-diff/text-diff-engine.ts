export type DiffCompareMode = "word" | "char" | "line";
export type DiffShowLinesMode = "all" | "changed";
export type DiffSegmentType = "equal" | "added" | "removed";

export interface DiffSegment {
  type: DiffSegmentType;
  value: string;
}

export interface DiffLine {
  segments: DiffSegment[];
  hasChanges: boolean;
}

export interface DiffResult {
  lines: DiffLine[];
  visibleLines: DiffLine[];
  hasDifferences: boolean;
}

const MAX_MYERS_EDIT_DISTANCE = 4096;

function normalizeNewlines(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

function tokenizeWords(text: string): string[] {
  if (!text) return [];
  return text.match(/\n|[ \t]+|[A-Za-z0-9_\u00C0-\u024F]+|[^\s]/g) ?? [];
}

function tokenizeChars(text: string): string[] {
  if (!text) return [];
  return Array.from(text);
}

interface RawOp {
  type: DiffSegmentType;
  token: string;
}

/**
 * Computes a minimal edit script between two token arrays using Myers' O(ND) algorithm
 * with common prefix/suffix trimming and a safe edit-distance cap.
 */
function diffTokenArrays(a: string[], b: string[]): RawOp[] {
  let prefixLen = 0;
  const minLen = Math.min(a.length, b.length);
  while (prefixLen < minLen && a[prefixLen] === b[prefixLen]) {
    prefixLen++;
  }

  let suffixLen = 0;
  while (
    suffixLen < minLen - prefixLen &&
    a[a.length - 1 - suffixLen] === b[b.length - 1 - suffixLen]
  ) {
    suffixLen++;
  }

  const midA = a.slice(prefixLen, a.length - suffixLen);
  const midB = b.slice(prefixLen, b.length - suffixLen);

  const ops: RawOp[] = [];
  for (let i = 0; i < prefixLen; i++) {
    ops.push({ type: "equal", token: a[i] });
  }

  if (midA.length === 0) {
    for (const token of midB) {
      ops.push({ type: "added", token });
    }
  } else if (midB.length === 0) {
    for (const token of midA) {
      ops.push({ type: "removed", token });
    }
  } else {
    ops.push(...myersDiff(midA, midB));
  }

  for (let i = a.length - suffixLen; i < a.length; i++) {
    ops.push({ type: "equal", token: a[i] });
  }

  return ops;
}

function myersDiff(a: string[], b: string[]): RawOp[] {
  const n = a.length;
  const m = b.length;
  const maxD = Math.min(n + m, MAX_MYERS_EDIT_DISTANCE);
  const offset = maxD;
  const v = new Int32Array(2 * maxD + 1);
  const trace: Int32Array[] = [];

  for (let d = 0; d <= maxD; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      const kIdx = k + offset;
      let x: number;
      if (k === -d || (k !== d && v[kIdx - 1] < v[kIdx + 1])) {
        x = v[kIdx + 1];
      } else {
        x = v[kIdx - 1] + 1;
      }
      let y = x - k;

      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }

      v[kIdx] = x;

      if (x >= n && y >= m) {
        return backtrackMyers(a, b, trace, offset);
      }
    }
  }

  // Fallback when edit distance exceeds cap
  const fallback: RawOp[] = [];
  for (const token of a) {
    fallback.push({ type: "removed", token });
  }
  for (const token of b) {
    fallback.push({ type: "added", token });
  }
  return fallback;
}

function backtrackMyers(
  a: string[],
  b: string[],
  trace: Int32Array[],
  offset: number,
): RawOp[] {
  const reversed: RawOp[] = [];
  let x = a.length;
  let y = b.length;

  for (let d = trace.length - 1; d >= 0; d--) {
    const v = trace[d];
    const k = x - y;
    const kIdx = k + offset;

    let prevK: number;
    if (k === -d || (k !== d && v[kIdx - 1] < v[kIdx + 1])) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }

    const prevX = v[prevK + offset];
    const prevY = prevX - prevK;

    while (x > prevX && y > prevY) {
      reversed.push({ type: "equal", token: a[x - 1] });
      x--;
      y--;
    }

    if (d > 0) {
      if (x === prevX) {
        reversed.push({ type: "added", token: b[y - 1] });
        y--;
      } else {
        reversed.push({ type: "removed", token: a[x - 1] });
        x--;
      }
    }
  }

  reversed.reverse();
  return normalizeOpOrder(reversed);
}

/**
 * Ensures adjacent removed/added blocks always place removals before additions
 * so inline diff output is consistent and readable.
 */
function normalizeOpOrder(ops: RawOp[]): RawOp[] {
  const result: RawOp[] = [];
  let i = 0;
  while (i < ops.length) {
    if (ops[i].type === "equal") {
      result.push(ops[i]);
      i++;
      continue;
    }
    const removed: RawOp[] = [];
    const added: RawOp[] = [];
    while (i < ops.length && ops[i].type !== "equal") {
      if (ops[i].type === "removed") {
        removed.push(ops[i]);
      } else {
        added.push(ops[i]);
      }
      i++;
    }
    result.push(...removed, ...added);
  }
  return result;
}

function mergeSegments(ops: RawOp[]): DiffSegment[] {
  const segments: DiffSegment[] = [];
  for (const op of ops) {
    const last = segments[segments.length - 1];
    if (last && last.type === op.type) {
      last.value += op.token;
    } else {
      segments.push({ type: op.type, value: op.token });
    }
  }
  return segments;
}

function splitSegmentsIntoLines(segments: DiffSegment[]): DiffLine[] {
  if (segments.length === 0) return [];

  const lines: DiffLine[] = [];
  let currentSegments: DiffSegment[] = [];
  let currentHasChanges = false;

  for (const segment of segments) {
    const parts = segment.value.split("\n");
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part.length > 0) {
        currentSegments.push({ type: segment.type, value: part });
        if (segment.type !== "equal") {
          currentHasChanges = true;
        }
      }
      if (i < parts.length - 1) {
        if (segment.type !== "equal") {
          currentHasChanges = true;
        }
        lines.push({
          segments: currentSegments,
          hasChanges: currentHasChanges,
        });
        currentSegments = [];
        currentHasChanges = false;
      }
    }
  }

  if (currentSegments.length > 0 || lines.length === 0) {
    lines.push({
      segments: currentSegments,
      hasChanges: currentHasChanges,
    });
  }

  return lines;
}

export function computeTextDiff(
  textA: string,
  textB: string,
  compareMode: DiffCompareMode,
  showLinesMode: DiffShowLinesMode = "all",
): DiffResult {
  const normalizedA = normalizeNewlines(textA);
  const normalizedB = normalizeNewlines(textB);

  if (!normalizedA && !normalizedB) {
    return {
      lines: [],
      visibleLines: [],
      hasDifferences: false,
    };
  }

  let lines: DiffLine[];

  if (compareMode === "line") {
    const aLines = normalizedA === "" ? [] : normalizedA.split("\n");
    const bLines = normalizedB === "" ? [] : normalizedB.split("\n");
    const ops = diffTokenArrays(aLines, bLines);
    lines = ops.map((op) => ({
      segments: [{ type: op.type, value: op.token }],
      hasChanges: op.type !== "equal",
    }));
  } else {
    const tokensA =
      compareMode === "char"
        ? tokenizeChars(normalizedA)
        : tokenizeWords(normalizedA);
    const tokensB =
      compareMode === "char"
        ? tokenizeChars(normalizedB)
        : tokenizeWords(normalizedB);
    const ops = diffTokenArrays(tokensA, tokensB);
    const merged = mergeSegments(ops);
    lines = splitSegmentsIntoLines(merged);
  }

  const hasDifferences = lines.some((line) => line.hasChanges);
  const visibleLines =
    showLinesMode === "changed"
      ? lines.filter((line) => line.hasChanges)
      : lines;

  return {
    lines,
    visibleLines,
    hasDifferences,
  };
}
