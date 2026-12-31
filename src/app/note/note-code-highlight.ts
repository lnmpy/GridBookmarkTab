export type CodeTokenKind =
  | "plain"
  | "comment"
  | "string"
  | "keyword"
  | "literal"
  | "number"
  | "function"
  | "type"
  | "tag"
  | "attr"
  | "punctuation";

export interface CodeToken {
  kind: CodeTokenKind;
  value: string;
}

const JS_KEYWORDS = new Set([
  "as",
  "async",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "export",
  "extends",
  "finally",
  "for",
  "from",
  "function",
  "get",
  "if",
  "implements",
  "import",
  "in",
  "instanceof",
  "interface",
  "let",
  "new",
  "of",
  "private",
  "protected",
  "public",
  "readonly",
  "return",
  "set",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "try",
  "type",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
]);

const PY_KEYWORDS = new Set([
  "and",
  "as",
  "assert",
  "async",
  "await",
  "break",
  "class",
  "continue",
  "def",
  "del",
  "elif",
  "else",
  "except",
  "finally",
  "for",
  "from",
  "global",
  "if",
  "import",
  "in",
  "is",
  "lambda",
  "nonlocal",
  "not",
  "or",
  "pass",
  "raise",
  "return",
  "try",
  "while",
  "with",
  "yield",
]);

const SHELL_KEYWORDS = new Set([
  "case",
  "do",
  "done",
  "echo",
  "elif",
  "else",
  "esac",
  "export",
  "fi",
  "for",
  "function",
  "if",
  "in",
  "local",
  "return",
  "set",
  "source",
  "then",
  "unset",
  "while",
]);

const SQL_KEYWORDS = new Set([
  "all",
  "alter",
  "and",
  "as",
  "asc",
  "between",
  "by",
  "create",
  "delete",
  "desc",
  "distinct",
  "drop",
  "exists",
  "from",
  "group",
  "having",
  "in",
  "inner",
  "insert",
  "into",
  "is",
  "join",
  "left",
  "like",
  "limit",
  "not",
  "null",
  "offset",
  "on",
  "or",
  "order",
  "outer",
  "right",
  "select",
  "set",
  "table",
  "union",
  "update",
  "values",
  "where",
]);

const SYSTEMS_KEYWORDS = new Set([
  "async",
  "await",
  "break",
  "case",
  "chan",
  "class",
  "const",
  "continue",
  "default",
  "defer",
  "else",
  "enum",
  "extern",
  "final",
  "fn",
  "for",
  "func",
  "go",
  "if",
  "impl",
  "import",
  "in",
  "interface",
  "let",
  "loop",
  "map",
  "match",
  "mod",
  "mut",
  "new",
  "package",
  "private",
  "protected",
  "pub",
  "public",
  "range",
  "return",
  "select",
  "self",
  "static",
  "struct",
  "switch",
  "template",
  "this",
  "throw",
  "trait",
  "try",
  "type",
  "typedef",
  "use",
  "using",
  "var",
  "virtual",
  "void",
  "where",
  "while",
]);

const LITERALS = new Set([
  "true",
  "false",
  "null",
  "undefined",
  "nil",
  "none",
  "True",
  "False",
  "None",
  "NaN",
  "Infinity",
]);

type HighlightFamily =
  | "js"
  | "json"
  | "markup"
  | "css"
  | "python"
  | "shell"
  | "sql"
  | "yaml"
  | "systems"
  | "generic";

function resolveFamily(rawLang: string): HighlightFamily {
  const lang = rawLang.trim().toLowerCase();
  if (
    lang === "js" ||
    lang === "javascript" ||
    lang === "ts" ||
    lang === "typescript" ||
    lang === "jsx" ||
    lang === "tsx" ||
    lang === "mjs" ||
    lang === "cjs"
  ) {
    return "js";
  }
  if (lang === "json" || lang === "jsonc") return "json";
  if (lang === "html" || lang === "xml" || lang === "svg" || lang === "vue") {
    return "markup";
  }
  if (lang === "css" || lang === "scss" || lang === "sass" || lang === "less") {
    return "css";
  }
  if (lang === "py" || lang === "python") return "python";
  if (
    lang === "sh" ||
    lang === "bash" ||
    lang === "zsh" ||
    lang === "shell" ||
    lang === "console"
  ) {
    return "shell";
  }
  if (lang === "sql") return "sql";
  if (lang === "yaml" || lang === "yml") return "yaml";
  if (
    lang === "go" ||
    lang === "golang" ||
    lang === "rs" ||
    lang === "rust" ||
    lang === "java" ||
    lang === "c" ||
    lang === "cpp" ||
    lang === "cc" ||
    lang === "cs" ||
    lang === "csharp" ||
    lang === "kt" ||
    lang === "swift"
  ) {
    return "systems";
  }
  return "generic";
}

function getKeywords(family: HighlightFamily): Set<string> {
  switch (family) {
    case "js":
      return JS_KEYWORDS;
    case "python":
      return PY_KEYWORDS;
    case "shell":
      return SHELL_KEYWORDS;
    case "sql":
      return SQL_KEYWORDS;
    case "systems":
      return SYSTEMS_KEYWORDS;
    default:
      return JS_KEYWORDS;
  }
}

function pushToken(tokens: CodeToken[], kind: CodeTokenKind, value: string) {
  if (!value) return;
  const last = tokens[tokens.length - 1];
  if (last && last.kind === kind) {
    last.value += value;
  } else {
    tokens.push({ kind, value });
  }
}

function highlightMarkup(code: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  let i = 0;

  while (i < code.length) {
    // HTML comment
    if (code.startsWith("<!--", i)) {
      const end = code.indexOf("-->", i + 4);
      const stop = end === -1 ? code.length : end + 3;
      pushToken(tokens, "comment", code.slice(i, stop));
      i = stop;
      continue;
    }

    // Tag
    if (code[i] === "<") {
      const tagEnd = code.indexOf(">", i + 1);
      if (tagEnd === -1) {
        pushToken(tokens, "plain", code.slice(i));
        break;
      }
      const rawTag = code.slice(i, tagEnd + 1);
      const match = /^(<\/?)([A-Za-z][\w:-]*)([\s\S]*?)(\/?>)$/.exec(rawTag);
      if (!match) {
        pushToken(tokens, "tag", rawTag);
        i = tagEnd + 1;
        continue;
      }
      pushToken(tokens, "punctuation", match[1]);
      pushToken(tokens, "tag", match[2]);

      const attrs = match[3];
      let j = 0;
      while (j < attrs.length) {
        if (/\s/.test(attrs[j])) {
          const start = j;
          while (j < attrs.length && /\s/.test(attrs[j])) j += 1;
          pushToken(tokens, "plain", attrs.slice(start, j));
        } else if (attrs[j] === '"' || attrs[j] === "'") {
          const quote = attrs[j];
          const start = j;
          j += 1;
          while (j < attrs.length && attrs[j] !== quote) {
            if (attrs[j] === "\\" && j + 1 < attrs.length) j += 1;
            j += 1;
          }
          if (j < attrs.length) j += 1;
          pushToken(tokens, "string", attrs.slice(start, j));
        } else if (attrs[j] === "=") {
          pushToken(tokens, "punctuation", "=");
          j += 1;
        } else if (/[\w:@.\-[\]]/.test(attrs[j])) {
          const start = j;
          while (j < attrs.length && /[\w:@.\-[\]]/.test(attrs[j])) j += 1;
          pushToken(tokens, "attr", attrs.slice(start, j));
        } else {
          pushToken(tokens, "plain", attrs[j]);
          j += 1;
        }
      }

      pushToken(tokens, "punctuation", match[4]);
      i = tagEnd + 1;
      continue;
    }

    const nextTag = code.indexOf("<", i);
    const stop = nextTag === -1 ? code.length : nextTag;
    pushToken(tokens, "plain", code.slice(i, stop));
    i = stop;
  }

  return tokens;
}

function highlightCss(code: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  let i = 0;

  while (i < code.length) {
    if (code.startsWith("/*", i)) {
      const end = code.indexOf("*/", i + 2);
      const stop = end === -1 ? code.length : end + 2;
      pushToken(tokens, "comment", code.slice(i, stop));
      i = stop;
      continue;
    }
    if (code.startsWith("//", i)) {
      const end = code.indexOf("\n", i + 2);
      const stop = end === -1 ? code.length : end;
      pushToken(tokens, "comment", code.slice(i, stop));
      i = stop;
      continue;
    }
    if (code[i] === '"' || code[i] === "'") {
      const quote = code[i];
      const start = i;
      i += 1;
      while (i < code.length && code[i] !== quote) {
        if (code[i] === "\\" && i + 1 < code.length) i += 1;
        i += 1;
      }
      if (i < code.length) i += 1;
      pushToken(tokens, "string", code.slice(start, i));
      continue;
    }
    if (code[i] === "@" || code[i] === "$") {
      const start = i;
      i += 1;
      while (i < code.length && /[\w-]/.test(code[i])) i += 1;
      pushToken(tokens, "keyword", code.slice(start, i));
      continue;
    }
    if (code[i] === "#" && /[0-9a-fA-F]/.test(code[i + 1] ?? "")) {
      const start = i;
      i += 1;
      while (i < code.length && /[0-9a-fA-F]/.test(code[i])) i += 1;
      pushToken(tokens, "literal", code.slice(start, i));
      continue;
    }
    if (/[0-9]/.test(code[i])) {
      const start = i;
      i += 1;
      while (i < code.length && /[0-9.a-zA-Z%]/.test(code[i])) i += 1;
      pushToken(tokens, "number", code.slice(start, i));
      continue;
    }
    if (/[A-Za-z-]/.test(code[i])) {
      const start = i;
      while (i < code.length && /[\w-]/.test(code[i])) i += 1;
      const word = code.slice(start, i);
      let peek = i;
      while (
        peek < code.length &&
        (code[peek] === " " || code[peek] === "\t")
      ) {
        peek += 1;
      }
      if (code[peek] === ":") {
        pushToken(tokens, "attr", word);
      } else if (code[peek] === "(") {
        pushToken(tokens, "function", word);
      } else {
        pushToken(tokens, "plain", word);
      }
      continue;
    }
    if (/[{}();:,]/.test(code[i])) {
      pushToken(tokens, "punctuation", code[i]);
      i += 1;
      continue;
    }
    pushToken(tokens, "plain", code[i]);
    i += 1;
  }

  return tokens;
}

function highlightYaml(code: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const lines = code.split("\n");

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
    if (lineIdx > 0) pushToken(tokens, "plain", "\n");
    const line = lines[lineIdx];

    const commentIdx = line.match(/^\s*#/) ? 0 : line.indexOf(" #");
    const body = commentIdx === -1 ? line : line.slice(0, commentIdx);
    const comment = commentIdx === -1 ? "" : line.slice(commentIdx);

    const keyMatch = /^(\s*(?:-\s+)?)([\w.-]+)(\s*:)(.*)$/.exec(body);
    if (keyMatch) {
      pushToken(tokens, "plain", keyMatch[1]);
      pushToken(tokens, "attr", keyMatch[2]);
      pushToken(tokens, "punctuation", keyMatch[3]);
      const rest = keyMatch[4];
      const trimmed = rest.trim();
      if (LITERALS.has(trimmed)) {
        const leading = rest.slice(0, rest.indexOf(trimmed));
        pushToken(tokens, "plain", leading);
        pushToken(tokens, "literal", trimmed);
      } else if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
        const leading = rest.slice(0, rest.indexOf(trimmed));
        pushToken(tokens, "plain", leading);
        pushToken(tokens, "number", trimmed);
      } else if (
        (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
        (trimmed.startsWith("'") && trimmed.endsWith("'"))
      ) {
        const leading = rest.slice(0, rest.indexOf(trimmed));
        pushToken(tokens, "plain", leading);
        pushToken(tokens, "string", trimmed);
      } else {
        pushToken(tokens, "plain", rest);
      }
    } else {
      pushToken(tokens, "plain", body);
    }

    if (comment) {
      pushToken(tokens, "comment", comment);
    }
  }

  return tokens;
}

export function highlightCode(code: string, rawLang = ""): CodeToken[] {
  const family = resolveFamily(rawLang);
  if (family === "markup") return highlightMarkup(code);
  if (family === "css") return highlightCss(code);
  if (family === "yaml") return highlightYaml(code);

  const keywords = getKeywords(family);
  const tokens: CodeToken[] = [];
  let i = 0;

  while (i < code.length) {
    const ch = code[i];

    // Comments
    if ((family === "python" || family === "shell") && ch === "#") {
      const end = code.indexOf("\n", i);
      const stop = end === -1 ? code.length : end;
      pushToken(tokens, "comment", code.slice(i, stop));
      i = stop;
      continue;
    }
    if (family === "sql" && code.startsWith("--", i)) {
      const end = code.indexOf("\n", i);
      const stop = end === -1 ? code.length : end;
      pushToken(tokens, "comment", code.slice(i, stop));
      i = stop;
      continue;
    }
    if (
      (family === "js" ||
        family === "systems" ||
        family === "json" ||
        family === "generic") &&
      code.startsWith("//", i)
    ) {
      const end = code.indexOf("\n", i);
      const stop = end === -1 ? code.length : end;
      pushToken(tokens, "comment", code.slice(i, stop));
      i = stop;
      continue;
    }
    if (code.startsWith("/*", i) && family !== "python" && family !== "shell") {
      const end = code.indexOf("*/", i + 2);
      const stop = end === -1 ? code.length : end + 2;
      pushToken(tokens, "comment", code.slice(i, stop));
      i = stop;
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      const start = i;
      i += 1;
      while (i < code.length) {
        if (code[i] === "\\" && i + 1 < code.length) {
          i += 2;
          continue;
        }
        if (code[i] === quote) {
          i += 1;
          break;
        }
        if (quote !== "`" && code[i] === "\n") {
          break;
        }
        i += 1;
      }
      const str = code.slice(start, i);
      if (family === "json") {
        let peek = i;
        while (
          peek < code.length &&
          (code[peek] === " " || code[peek] === "\t")
        ) {
          peek += 1;
        }
        pushToken(tokens, code[peek] === ":" ? "attr" : "string", str);
      } else {
        pushToken(tokens, "string", str);
      }
      continue;
    }

    // Shell variables & flags
    if (family === "shell" && ch === "$") {
      const start = i;
      i += 1;
      if (code[i] === "{") {
        const close = code.indexOf("}", i + 1);
        i = close === -1 ? code.length : close + 1;
      } else {
        while (i < code.length && /[\w]/.test(code[i])) i += 1;
      }
      pushToken(tokens, "attr", code.slice(start, i));
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z_$]/.test(code[i - 1]))) {
      const start = i;
      i += 1;
      while (i < code.length && /[0-9a-fA-FxXoObB._n]/.test(code[i])) i += 1;
      pushToken(tokens, "number", code.slice(start, i));
      continue;
    }

    // Identifiers & keywords
    if (/[A-Za-z_$]/.test(ch)) {
      const start = i;
      i += 1;
      while (i < code.length && /[\w$]/.test(code[i])) i += 1;
      const word = code.slice(start, i);
      const lookup = family === "sql" ? word.toLowerCase() : word;

      if (LITERALS.has(word) || LITERALS.has(lookup)) {
        pushToken(tokens, "literal", word);
      } else if (family !== "json" && keywords.has(lookup)) {
        pushToken(tokens, "keyword", word);
      } else {
        let peek = i;
        while (peek < code.length && code[peek] === " ") peek += 1;
        if (code[peek] === "(" && family !== "json") {
          pushToken(tokens, "function", word);
        } else if (
          family !== "shell" &&
          family !== "sql" &&
          family !== "json" &&
          /^[A-Z][A-Za-z0-9_]*$/.test(word)
        ) {
          pushToken(tokens, "type", word);
        } else {
          pushToken(tokens, "plain", word);
        }
      }
      continue;
    }

    // Punctuation
    if (/[{}()[\].,;:+-/*%=<>!&|^~?]/.test(ch)) {
      pushToken(tokens, "punctuation", ch);
      i += 1;
      continue;
    }

    pushToken(tokens, "plain", ch);
    i += 1;
  }

  return tokens;
}
