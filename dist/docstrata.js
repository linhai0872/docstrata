#!/usr/bin/env node

// src/cli.ts
import { readFileSync as readFileSync9 } from "node:fs";

// src/commands.ts
import { chmodSync, existsSync as existsSync8, lstatSync as lstatSync3, mkdirSync as mkdirSync3, readFileSync as readFileSync7, realpathSync as realpathSync2, renameSync, unlinkSync, writeFileSync as writeFileSync4 } from "node:fs";
import { basename as basename4, dirname as dirname2, join as join8, sep as sep2 } from "node:path";

// src/check.ts
import { existsSync as existsSync6, lstatSync as lstatSync2, readdirSync as readdirSync3, readFileSync as readFileSync5 } from "node:fs";
import { basename as basename2, join as join6 } from "node:path";

// src/config.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
var LOCALES = ["zh", "en"];
var DOC_NAMINGS = ["zh", "ascii", "any"];
function defaultDocNaming(locale) {
  return locale === "zh" ? "zh" : "any";
}
function isLocale(val) {
  return typeof val === "string" && LOCALES.includes(val);
}
function isDocNaming(val) {
  return typeof val === "string" && DOC_NAMINGS.includes(val);
}
var DEFAULT_CONFIG = {
  locale: "zh",
  docNaming: "zh",
  stopHook: "off",
  autoMigrateMaxFiles: 5,
  autoMigrateMaxLines: 300,
  agentsInlineMax: 30,
  docGovernance: true,
  docDirs: ["adr", "specs", "guides", "architecture", "knowledge", "archive"],
  keepOriginalNames: [
    "README.md",
    "INDEX.md",
    "prd.md",
    "GLOSSARY.md",
    "GLOSSARY-MAP.md",
    "CONTEXT.md",
    "*.openapi.*",
    "apifox-*"
  ]
};
var CONFIG_FILE = ".docstrata/config.json";
var ConfigError = class extends Error {
};
function isInitialized(root) {
  return existsSync(join(root, CONFIG_FILE));
}
function validateDocDirs(val, file) {
  if (!Array.isArray(val) || !val.every((v) => typeof v === "string")) {
    throw new ConfigError(`${file} \u7684 docDirs \u5FC5\u987B\u662F\u5B57\u7B26\u4E32\u6570\u7EC4`);
  }
  for (const dir of val) {
    if (!dir || dir === "." || dir === ".." || /[/\\]/.test(dir) || dir.startsWith(".")) {
      throw new ConfigError(`${file} \u7684 docDirs \u5305\u542B\u975E\u6CD5\u4E00\u7EA7\u76EE\u5F55\u540D\uFF1A"${dir}"`);
    }
  }
  return val;
}
function validateStringList(val, key, file) {
  if (!Array.isArray(val) || !val.every((v) => typeof v === "string" && v.length > 0)) {
    throw new ConfigError(`${file} \u7684 ${key} \u5FC5\u987B\u662F\u975E\u7A7A\u5B57\u7B26\u4E32\u6570\u7EC4`);
  }
  return val;
}
function loadConfig(root) {
  const file = join(root, CONFIG_FILE);
  if (!existsSync(file)) return { ...DEFAULT_CONFIG };
  let raw;
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new ConfigError(`${CONFIG_FILE} \u5FC5\u987B\u662F JSON \u5BF9\u8C61`);
    }
    raw = parsed;
  } catch (e) {
    if (e instanceof ConfigError) throw e;
    throw new ConfigError(`${CONFIG_FILE} JSON \u89E3\u6790\u5931\u8D25\uFF1A${e.message}`);
  }
  let locale = DEFAULT_CONFIG.locale;
  if ("locale" in raw) {
    if (!isLocale(raw.locale)) {
      throw new ConfigError(`${CONFIG_FILE} \u7684 locale \u5FC5\u987B\u662F ${LOCALES.join(" \u6216 ")}\uFF0C\u6536\u5230\uFF1A"${String(raw.locale)}"`);
    }
    locale = raw.locale;
  }
  let docNaming = defaultDocNaming(locale);
  if ("docNaming" in raw) {
    if (!isDocNaming(raw.docNaming)) {
      throw new ConfigError(`${CONFIG_FILE} \u7684 docNaming \u5FC5\u987B\u662F ${DOC_NAMINGS.join("\u3001")} \u4E4B\u4E00\uFF0C\u6536\u5230\uFF1A"${String(raw.docNaming)}"`);
    }
    docNaming = raw.docNaming;
  }
  const merged = {
    ...DEFAULT_CONFIG,
    locale,
    docNaming,
    ...raw.stopHook === "block" || raw.stopHook === "report" || raw.stopHook === "off" ? { stopHook: raw.stopHook } : {},
    ...typeof raw.autoMigrateMaxFiles === "number" && Number.isFinite(raw.autoMigrateMaxFiles) ? { autoMigrateMaxFiles: raw.autoMigrateMaxFiles } : {},
    ...typeof raw.autoMigrateMaxLines === "number" && Number.isFinite(raw.autoMigrateMaxLines) ? { autoMigrateMaxLines: raw.autoMigrateMaxLines } : {},
    ...typeof raw.agentsInlineMax === "number" && Number.isFinite(raw.agentsInlineMax) ? { agentsInlineMax: raw.agentsInlineMax } : {},
    ...typeof raw.docGovernance === "boolean" ? { docGovernance: raw.docGovernance } : {},
    docDirs: "docDirs" in raw ? validateDocDirs(raw.docDirs, CONFIG_FILE) : [...DEFAULT_CONFIG.docDirs],
    keepOriginalNames: "keepOriginalNames" in raw ? validateStringList(raw.keepOriginalNames, "keepOriginalNames", CONFIG_FILE) : [...DEFAULT_CONFIG.keepOriginalNames]
  };
  return merged;
}
function writeDefaultConfig(root, locale = DEFAULT_CONFIG.locale) {
  const file = join(root, CONFIG_FILE);
  if (existsSync(file)) return false;
  mkdirSync(join(root, ".docstrata"), { recursive: true });
  const initial = { ...DEFAULT_CONFIG, locale, docNaming: defaultDocNaming(locale) };
  writeFileSync(file, JSON.stringify(initial, null, 2) + "\n");
  return true;
}
function stateDir(root) {
  const dir = join(root, ".docstrata", "state");
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, ".gitignore"), "*\n");
  }
  return dir;
}

// src/entries.ts
import { existsSync as existsSync2, readdirSync, readFileSync as readFileSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join2 } from "node:path";

// src/frontmatter.ts
var FENCE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
function parseDoc(text) {
  const m = FENCE.exec(text);
  if (!m) return { data: {}, hasFrontmatter: false, body: text };
  return { data: parseYaml(m[1]), hasFrontmatter: true, body: text.slice(m[0].length) };
}
function parseYaml(src) {
  const data = {};
  let listKey = null;
  for (const line of src.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const item = /^\s+-\s*(.*)$/.exec(line);
    if (item && listKey) {
      data[listKey].push(unquote(item[1]));
      continue;
    }
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const [, key, raw] = kv;
    const value = stripComment(raw).trim();
    if (value === "") {
      data[key] = [];
      listKey = key;
    } else if (value.startsWith("[") && value.endsWith("]")) {
      data[key] = splitInline(value.slice(1, -1));
      listKey = null;
    } else {
      data[key] = unquote(value);
      listKey = null;
    }
  }
  return data;
}
function stripComment(raw) {
  let quote = "";
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === "#" && (i === 0 || /\s/.test(raw[i - 1]))) {
      return raw.slice(0, i);
    }
  }
  return raw;
}
function splitInline(s) {
  const out = [];
  let cur = "";
  let quote = "";
  let depth = 0;
  for (const c of s) {
    if (quote) {
      cur += c;
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") {
      quote = c;
      cur += c;
    } else if (c === "{") {
      depth++;
      cur += c;
    } else if (c === "}") {
      depth--;
      cur += c;
    } else if (c === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out.map((x) => unquote(x.trim())).filter((x) => x !== "");
}
function unquote(s) {
  const t = s.trim();
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) {
    try {
      return JSON.parse(t);
    } catch {
      return t.slice(1, -1);
    }
  }
  if (t.length >= 2 && t.startsWith("'") && t.endsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
  return t;
}
function quoteIfNeeded(s) {
  return /[,[\]{}#"'&*!|>%@`]|^\s|\s$|: |^-/.test(s) || s === "" ? JSON.stringify(s) : s;
}
function serializeFrontmatter(data) {
  const lines = ["---"];
  for (const [key, value] of Object.entries(data)) {
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      lines.push(`${key}: [${value.map(quoteIfNeeded).join(", ")}]`);
    } else if (value !== "") {
      lines.push(`${key}: ${quoteIfNeeded(value)}`);
    }
  }
  lines.push("---");
  return lines.join("\n") + "\n";
}
function asList(v) {
  if (v === void 0) return [];
  return Array.isArray(v) ? v : v.split(",").map((x) => x.trim()).filter(Boolean);
}
function asString(v) {
  if (v === void 0) return "";
  return Array.isArray(v) ? v.join(", ") : v;
}

// src/entries.ts
var ADR_DIR = "docs/adr";
var LEGACY_GOTCHA_DIR = "docs/gotchas";
function isActive(e) {
  return e.status === "" || e.status === "accepted";
}
var FILE_RE = /^(\d{4,})-(.+)\.md$/;
var FIELD_ORDER = ["supersedes", "aliases", "sources", "recheck-when", "created"];
function formatId(num) {
  return `ADR-${String(num).padStart(4, "0")}`;
}
function normalizeRef(ref) {
  const m = /^(ADR|GOTCHA)-?(\d+)$/i.exec(ref.trim());
  if (!m) return ref.trim();
  return `${m[1].toUpperCase()}-${String(Number(m[2])).padStart(4, "0")}`;
}
function loadEntries(root) {
  const entries = [];
  const dir = join2(root, ADR_DIR);
  if (!existsSync2(dir)) return entries;
  for (const name of readdirSync(dir).sort()) {
    const m = FILE_RE.exec(name);
    if (!m) continue;
    const file = `${ADR_DIR}/${name}`;
    entries.push(parseEntry(Number(m[1]), file, readFileSync2(join2(root, file), "utf8")));
  }
  return entries;
}
function legacyGotchaFiles(root) {
  const dir = join2(root, LEGACY_GOTCHA_DIR);
  if (!existsSync2(dir)) return [];
  return readdirSync(dir).filter((name) => FILE_RE.test(name)).sort().map((name) => `${LEGACY_GOTCHA_DIR}/${name}`);
}
function parseEntry(num, file, text) {
  const { data, hasFrontmatter, body } = parseDoc(text);
  const title = /^#\s+(.+?)\s*$/m.exec(body)?.[1] ?? "";
  let status = asString(data.status).toLowerCase();
  let supersededBy = asString(data["superseded-by"]);
  if (!status) {
    const line = /^\**Status\**:\s*(.+)$/im.exec(body)?.[1] ?? "";
    status = /^\w+/.exec(line.toLowerCase())?.[0] ?? "";
    supersededBy ||= /superseded by\s+(ADR-?\d+)/i.exec(line)?.[1] ?? "";
  }
  return {
    id: formatId(num),
    num,
    file,
    title,
    status,
    data,
    hasFrontmatter,
    body,
    sources: asList(data.sources),
    aliases: asList(data.aliases),
    supersedes: asList(data.supersedes).map(normalizeRef),
    supersededBy: supersededBy ? normalizeRef(supersededBy) : "",
    recheckWhen: asString(data["recheck-when"]),
    created: asString(data.created)
  };
}
function resolveEntry(entries, ref) {
  const norm = normalizeRef(ref);
  const byId = entries.find((e) => e.id === norm);
  if (byId) return { entry: byId };
  const normLower = norm.toLowerCase();
  const byAlias = entries.filter((e) => e.aliases.some((a) => normalizeRef(a).toLowerCase() === normLower));
  if (byAlias.length === 1) return { entry: byAlias[0] };
  if (byAlias.length > 1) return { error: `\u522B\u540D ${ref} \u5BF9\u5E94\u591A\u6761 ADR\uFF1A${byAlias.map((e) => e.id).join("\u3001")}` };
  if (/^\d+$/.test(ref.trim())) {
    const byNum = entries.filter((e) => e.num === Number(ref));
    if (byNum.length === 1) return { entry: byNum[0] };
  }
  return { error: `\u627E\u4E0D\u5230 ADR\uFF1A${ref}` };
}
function nextNumber(entries) {
  let max = 0;
  for (const e of entries) {
    if (e.num > max) max = e.num;
    for (const ref of [...e.supersedes, ...e.aliases]) {
      const m = /^ADR-?(\d+)$/i.exec(ref);
      if (m) {
        const n = Number(m[1]);
        if (n > max) max = n;
      }
    }
  }
  return max + 1;
}
function slugify(title) {
  const slug = title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").replace(/-(?![A-Za-z0-9])|(?<![A-Za-z0-9])-/g, "");
  return [...slug].slice(0, 48).join("").replace(/-+$/, "") || "entry";
}
function orderData(data) {
  const out = {};
  for (const key of FIELD_ORDER) if (key in data) out[key] = data[key];
  for (const [key, value] of Object.entries(data)) if (!(key in out)) out[key] = value;
  return out;
}
function renderNewEntry(data, title, body) {
  return `${serializeFrontmatter(orderData(data))}
# ${title}

${body.trim()}
`;
}

// src/git.ts
import { execFileSync } from "node:child_process";
import { existsSync as existsSync3 } from "node:fs";
import { join as join3, resolve } from "node:path";
function git(root, args, input) {
  return execFileSync("git", args, {
    cwd: root,
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024
  });
}
function stripEol(s) {
  return s.replace(/\r?\n$/, "");
}
function repoRoot(cwd) {
  try {
    return stripEol(git(cwd, ["rev-parse", "--show-toplevel"]));
  } catch {
    return null;
  }
}
function isGitRepo(root) {
  return repoRoot(root) !== null;
}
function gitCommonDir(root) {
  try {
    const p = stripEol(git(root, ["rev-parse", "--git-common-dir"]));
    return p ? resolve(root, p) : null;
  } catch {
    return null;
  }
}
function gitPath(root, subPath) {
  try {
    const p = stripEol(git(root, ["rev-parse", "--git-path", subPath]));
    return p ? resolve(root, p) : null;
  } catch {
    return null;
  }
}
function gitHooksPathConfig(root) {
  try {
    const p = stripEol(git(root, ["config", "--get", "core.hooksPath"]));
    return p || null;
  } catch {
    return null;
  }
}
function isTracked(root, file) {
  try {
    git(root, ["ls-files", "--error-unmatch", "--", `:(literal)${file}`]);
    return true;
  } catch {
    return false;
  }
}
function isFileDirty(root, file) {
  try {
    const out = git(root, ["status", "--porcelain", "--", `:(literal)${file}`]);
    return out.trim().length > 0;
  } catch {
    return false;
  }
}
function gitMove(root, from, to) {
  git(root, ["mv", "--", from, to]);
}
function gitRemove(root, file) {
  git(root, ["rm", "--", `:(literal)${file}`]);
}
function matchFiles(root, globs) {
  if (globs.length === 0) return [];
  const out = git(root, ["ls-files", "-z", "-co", "--exclude-standard", "--", ...globs.map((g) => `:(glob)${g}`)]);
  const files = new Set(out.split("\0").filter((f) => f && existsSync3(join3(root, f))));
  return [...files].sort();
}

// src/index-gen.ts
import { existsSync as existsSync4, lstatSync, mkdirSync as mkdirSync2, readdirSync as readdirSync2, readFileSync as readFileSync3, writeFileSync as writeFileSync3 } from "node:fs";
import { join as join4 } from "node:path";
var BEGIN = {
  zh: "<!-- docstrata:begin \u4EE5\u4E0B\u7531 docstrata \u751F\u6210\uFF0C\u624B\u6539\u4F1A\u88AB\u8986\u76D6 -->",
  en: "<!-- docstrata:begin Generated by docstrata; manual edits will be overwritten -->"
};
var END = "<!-- docstrata:end -->";
var BEGIN_LINE_RE = /^[ \t]*<!-- docstrata:begin[^\n]*-->[ \t]*$/m;
var END_LINE_RE = /^[ \t]*<!-- docstrata:end -->[ \t]*$/m;
var INDEX_FILE = "docs/INDEX.md";
var AGENTS_FILE = "AGENTS.md";
var ADR_README_HEAD = {
  zh: "# \u9879\u76EE\u51B3\u7B56\u4E0E\u7ECF\u9A8C\u8BB0\u5F55\uFF08`docs/adr/`\uFF09\n\n\u8FD9\u91CC\u8BB0\u5F55\u4EE3\u7801\u91CC\u770B\u4E0D\u51FA\u6765\u7684\u51B3\u7B56\u3001\u88AB\u5426\u51B3\u7684\u65B9\u6848\u3001\u5B9E\u9A8C\u6570\u636E\u548C\u5916\u90E8\u9650\u5236\u3002\u6BCF\u4E2A\u6587\u4EF6\u662F\u4E00\u6761\u73B0\u5728\u4ECD\u7136\u6709\u6548\u7684\u7ED3\u8BBA\u3002\n",
  en: "# Architecture Decision Records (`docs/adr/`)\n\nRecords decisions, rejected options, measured data, and external constraints that cannot be expressed in code. Every file is a currently active conclusion.\n"
};
var INDEX_HEAD = {
  zh: "# INDEX\n\n\u672C\u9879\u76EE\u6587\u6863\u7684\u7D22\u5F15\u3002\u4EE3\u7801\u91CC\u770B\u4E0D\u51FA\u6765\u7684\u51B3\u7B56\u3001\u5B9E\u9A8C\u6570\u636E\u548C\u5916\u90E8\u9650\u5236\u8BB0\u5728 `docs/adr/`\uFF0C\u4E00\u6761\u7ED3\u8BBA\u4E00\u4E2A\u6587\u4EF6\u3002\u4FEE\u6539\u4E0B\u9762\u201C\u6309\u4EE3\u7801\u4F4D\u7F6E\u201D\u5217\u51FA\u7684\u6587\u4EF6\u4E4B\u524D\uFF0C\u5148\u6253\u5F00\u5BF9\u5E94\u7684 ADR\uFF0C\u6838\u5BF9\u5B83\u8BB0\u5F55\u7684\u6761\u4EF6\u3002\n",
  en: '# INDEX\n\nIndex of project documentation. Decisions, measured data, and external constraints that cannot be expressed in code live under `docs/adr/`, one conclusion per file. Before changing files listed under "By code location", open the linked ADRs and verify their conditions.\n'
};
var AGENTS_HEAD = {
  zh: "# \u9879\u76EE\u534F\u4F5C\u8BF4\u660E\n",
  en: "# Project Collaboration Guide\n"
};
function findGeneratedRegion(text) {
  const b = BEGIN_LINE_RE.exec(text);
  const e = END_LINE_RE.exec(text);
  if (!b && !e) return { kind: "none" };
  if (b && !e) return { kind: "malformed", reason: "\u627E\u5230 docstrata:begin \u6807\u8BB0\uFF0C\u4F46\u7F3A\u5C11\u914D\u5BF9\u7684 <!-- docstrata:end --> \u7ED3\u675F\u884C" };
  if (!b && e) return { kind: "malformed", reason: "\u627E\u5230 <!-- docstrata:end --> \u7ED3\u675F\u884C\uFF0C\u4F46\u7F3A\u5C11\u914D\u5BF9\u7684 docstrata:begin \u5F00\u59CB\u884C" };
  const start = b.index;
  const endStart = e.index;
  if (endStart < start) return { kind: "malformed", reason: "<!-- docstrata:end --> \u51FA\u73B0\u5728 docstrata:begin \u4E4B\u524D" };
  return { kind: "valid", start, end: endStart + e[0].length };
}
function hasValidGeneratedRegion(text) {
  return findGeneratedRegion(text).kind === "valid";
}
function replaceGenerated(existing, head, generated, locale = "zh") {
  const region = `${BEGIN[locale]}

${generated.trim()}

${END}
`;
  if (existing === null) return `${head}
${region}`;
  const state = findGeneratedRegion(existing);
  if (state.kind === "malformed") throw new Error(`docstrata \u533A\u6BB5\u7684\u6807\u8BB0\u4E0D\u5B8C\u6574\uFF1A${state.reason}`);
  if (state.kind === "none") return `${existing.trimEnd()}

${region}`;
  return existing.slice(0, state.start) + region + existing.slice(state.end).replace(/^\n+/, "");
}
function encodeLinkTarget(relPath) {
  return relPath.replace(/[% #()<>]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);
}
function sanitizeInline(s) {
  return s.replace(/[\r\n]+/g, " ").replace(/<!--|-->/g, "").trim();
}
function writeIfChanged(root, file, content) {
  const abs = join4(root, file);
  if (existsSync4(abs) || lstatSafe(abs)) {
    const st = lstatSafe(abs);
    if (st?.isSymbolicLink()) throw new Error(`\u62D2\u7EDD\u8986\u76D6\u7B26\u53F7\u94FE\u63A5\u6587\u4EF6\uFF1A${file}`);
  }
  const old = existsSync4(abs) ? readFileSync3(abs, "utf8") : null;
  if (old === content) return false;
  writeFileSync3(abs, content);
  return true;
}
function lstatSafe(abs) {
  try {
    return lstatSync(abs);
  } catch {
    return null;
  }
}
function sourceHint(e) {
  if (e.sources.length === 0) return "";
  const more = e.sources.length > 1 ? ` +${e.sources.length - 1}` : "";
  return ` \xB7 \`${sanitizeInline(e.sources[0])}\`${more}`;
}
function recheckHint(e, locale) {
  if (!e.recheckWhen) return "";
  return locale === "en" ? ` \xB7 recheck: ${sanitizeInline(e.recheckWhen)}` : ` \xB7 \u91CD\u67E5\uFF1A${sanitizeInline(e.recheckWhen)}`;
}
function readmeLine(e, locale) {
  const name = e.file.split("/").pop();
  const missingTitle = locale === "en" ? "(untitled)" : "\uFF08\u7F3A\u6807\u9898\uFF09";
  const parts = [`[${e.id}](${encodeLinkTarget(name)}) ${sanitizeInline(e.title) || missingTitle}`];
  if (e.aliases.length) {
    parts.push(locale === "en" ? `aliases ${e.aliases.join(", ")}` : `\u522B\u540D ${e.aliases.join("\u3001")}`);
  }
  return `- ${parts.join(" \xB7 ")}${sourceHint(e)}${recheckHint(e, locale)}`;
}
function renderReadme(entries, locale = "zh") {
  const active = entries.filter(isActive).length;
  if (entries.length === 0) return locale === "en" ? "No ADRs yet." : "\u8FD8\u6CA1\u6709 ADR\u3002";
  const summary = locale === "en" ? `${active} active, ${entries.length} total.` : `\u6709\u6548 ${active} \u6761\uFF0C\u5171 ${entries.length} \u6761\u3002`;
  return [summary, "", ...entries.map((e) => readmeLine(e, locale))].join("\n");
}
function otherDocs(root, config) {
  const docs2 = [];
  const docsDir = join4(root, "docs");
  const docsStat = lstatSafe(docsDir);
  if (docsStat?.isDirectory() && !docsStat.isSymbolicLink()) {
    for (const name of readdirSync2(docsDir).sort()) {
      const st = lstatSafe(join4(docsDir, name));
      if (st?.isFile() && !st.isSymbolicLink() && name.endsWith(".md") && name !== "INDEX.md") {
        docs2.push(`- [${name}](${encodeLinkTarget(name)})`);
      }
    }
    for (const sub of config.docDirs) {
      if (sub === "adr" || sub === "archive") continue;
      const subDir = join4(docsDir, sub);
      const subStat = lstatSafe(subDir);
      if (!subStat?.isDirectory() || subStat.isSymbolicLink()) continue;
      for (const name of readdirSync2(subDir).sort()) {
        const st = lstatSafe(join4(subDir, name));
        if (st?.isFile() && !st.isSymbolicLink() && name.endsWith(".md") && !name.startsWith(".")) {
          docs2.push(`- [${sub}/${name}](${encodeLinkTarget(`${sub}/${name}`)})`);
        }
      }
    }
  }
  for (const name of ["GLOSSARY.md", "GLOSSARY-MAP.md", "CONTEXT.md"]) {
    const st = lstatSafe(join4(root, name));
    if (st?.isFile() && !st.isSymbolicLink()) docs2.push(`- [${name}](../${encodeLinkTarget(name)})`);
  }
  return docs2;
}
function locationLines(active, locale = "zh") {
  const byPath = /* @__PURE__ */ new Map();
  for (const e of active) for (const s of e.sources) byPath.set(s, [...byPath.get(s) ?? [], e.id]);
  const byDir = /* @__PURE__ */ new Map();
  for (const [path, ids] of [...byPath].sort(([a], [b]) => a.localeCompare(b))) {
    const cut = path.lastIndexOf("/") + 1;
    const dir = path.slice(0, cut);
    byDir.set(dir, [...byDir.get(dir) ?? [], [path.slice(cut), ids]]);
  }
  const colon = locale === "en" ? ": " : "\uFF1A";
  const sep3 = locale === "en" ? ", " : "\u3001";
  const out = [];
  for (const [dir, items] of byDir) {
    if (items.length === 1) out.push(`- \`${dir}${items[0][0]}\`${colon}${items[0][1].join(sep3)}`);
    else out.push(`- \`${dir}\``, ...items.map(([name, ids]) => `  - \`${name}\`${colon}${ids.join(sep3)}`));
  }
  return out;
}
function renderIndex(root, entries, config = loadConfig(root)) {
  const locale = config.locale;
  const out = [];
  const active = entries.filter(isActive);
  out.push(locale === "en" ? `## ADRs (${active.length})` : `## ADR\uFF08${active.length} \u6761\uFF09`, "");
  if (active.length === 0) out.push(locale === "en" ? "No ADRs yet." : "\u8FD8\u6CA1\u6709 ADR\u3002");
  for (const e of active) {
    const rel = `adr/${e.file.split("/").pop()}`;
    out.push(`- [${e.id}](${encodeLinkTarget(rel)}) ${sanitizeInline(e.title)}${recheckHint(e, locale)}`);
  }
  out.push("");
  const located = locationLines(active, locale);
  if (located.length) {
    if (locale === "en") {
      out.push("## By code location", "", "Before editing these files, open the corresponding ADRs.", "", ...located, "");
    } else {
      out.push("## \u6309\u4EE3\u7801\u4F4D\u7F6E", "", "\u4FEE\u6539\u8FD9\u4E9B\u6587\u4EF6\u4E4B\u524D\uFF0C\u5148\u6253\u5F00\u5BF9\u5E94\u7684 ADR\u3002", "", ...located, "");
    }
  }
  const docs2 = otherDocs(root, config);
  if (docs2.length) out.push(locale === "en" ? "## Other docs" : "## \u5176\u4ED6\u6587\u6863", "", ...docs2);
  return out.join("\n");
}
function docLayoutLine(docDirs, locale, docNaming) {
  const dirs = docDirs.map((d) => `\`${d}/\``).join(locale === "en" ? ", " : "\u3001");
  if (locale === "en") {
    if (docNaming === "zh") {
      return `Place documents under \`docs/\` into these subdirectories: ${dirs}. Use Chinese file names for human-facing docs; keep original names for files referenced by programs or other teams. Run \`docstrata check\` before committing.`;
    }
    if (docNaming === "ascii") {
      return `Place documents under \`docs/\` into these subdirectories: ${dirs}. Use ASCII file names; exceptions can be listed in \`keepOriginalNames\` in \`.docstrata/config.json\`. Run \`docstrata check\` before committing.`;
    }
    return `Place documents under \`docs/\` into these subdirectories: ${dirs}. Run \`docstrata check\` before committing.`;
  }
  if (docNaming === "zh") {
    return `\`docs/\` \u4E0B\u7684\u6587\u6863\u653E\u8FDB\u8FD9\u4E9B\u5B50\u76EE\u5F55\uFF1A${dirs}\u3002\u7ED9\u4EBA\u9605\u8BFB\u7684\u6587\u6863\u7528\u4E2D\u6587\u6587\u4EF6\u540D\uFF0C\u88AB\u7A0B\u5E8F\u6216\u5176\u4ED6\u56E2\u961F\u6309\u539F\u540D\u5F15\u7528\u7684\u6587\u4EF6\u4FDD\u6301\u539F\u540D\u3002\u63D0\u4EA4\u524D\u8FD0\u884C \`docstrata check\`\u3002`;
  }
  if (docNaming === "ascii") {
    return `\`docs/\` \u4E0B\u7684\u6587\u6863\u653E\u8FDB\u8FD9\u4E9B\u5B50\u76EE\u5F55\uFF1A${dirs}\u3002\u6587\u6863\u4F7F\u7528\u82F1\u6587/ASCII \u6587\u4EF6\u540D\uFF0C\u4F8B\u5916\u6587\u4EF6\u53EF\u5728 \`.docstrata/config.json\` \u7684 \`keepOriginalNames\` \u4E2D\u914D\u7F6E\u3002\u63D0\u4EA4\u524D\u8FD0\u884C \`docstrata check\`\u3002`;
  }
  return `\`docs/\` \u4E0B\u7684\u6587\u6863\u653E\u8FDB\u8FD9\u4E9B\u5B50\u76EE\u5F55\uFF1A${dirs}\u3002\u63D0\u4EA4\u524D\u8FD0\u884C \`docstrata check\`\u3002`;
}
function renderAgentsBlock(entries, config) {
  const active = entries.filter(isActive);
  const locale = config.locale;
  const out = locale === "en" ? [
    "## Project Context (docstrata)",
    "",
    "### Recording",
    "",
    "When you make a trade-off, measure key data, or hit an external constraint, express it as tests, types, or code comments first. If it cannot live in code, verify that all four conditions hold and record an ADR with `docstrata record`:",
    "",
    "1. **Hard to reverse.** Changing it later is costly, such as a database, authentication scheme, or module boundary.",
    "2. **A reader would ask why.** Future readers will wonder why it is built this way, or re-propose a rejected option.",
    "3. **A real trade-off existed.** Another viable option existed at the time. Measured data and external constraints also count as the basis for the trade-off.",
    "4. **Still active.**",
    "",
    "Only record what you can confirm meets all four conditions. After recording, tell the user in one sentence at the end of your reply what you recorded. See the `docstrata` skill for writing guidance.",
    "",
    "### Reading",
    "",
    "Before proposing a design or changing code, check the list below. If an ADR is relevant, or its code path covers a file you are editing, open it and verify its date and test conditions:",
    "",
    "- **Conditions unchanged:** Cite the conclusion and why other options were rejected.",
    "- **Conditions changed:** Note that the conclusion only held under the old conditions, and suggest a small re-test first.",
    "- **Conclusion overturned:** Record a replacement with `docstrata record --supersedes <old-id>`, which deletes the old file.",
    "",
    "### Documentation layout",
    "",
    docLayoutLine(config.docDirs, locale, config.docNaming),
    ""
  ] : [
    "## \u9879\u76EE\u4E0A\u4E0B\u6587\uFF08docstrata\uFF09",
    "",
    "### \u8BB0\u5F55",
    "",
    "\u5B9A\u4E0B\u65B9\u6848\u53D6\u820D\u3001\u6D4B\u51FA\u5173\u952E\u6570\u636E\u6216\u53D1\u73B0\u5916\u90E8\u9650\u5236\u65F6\uFF0C\u5148\u628A\u5B83\u5199\u6210\u6D4B\u8BD5\u3001\u7C7B\u578B\u6216\u4EE3\u7801\u65C1\u7684\u6CE8\u91CA\u3002\u5199\u4E0D\u8FDB\u4EE3\u7801\u65F6\uFF0C\u786E\u8BA4\u5B83\u540C\u65F6\u6EE1\u8DB3\u4E0B\u9762\u56DB\u4E2A\u6761\u4EF6\uFF0C\u518D\u7528 `docstrata record` \u8BB0\u6210\u4E00\u6761 ADR\uFF1A",
    "",
    "1. **\u6539\u56DE\u53BB\u7684\u4EE3\u4EF7\u9AD8\u3002** \u6362\u6389\u8981\u82B1\u5F88\u591A\u65F6\u95F4\uFF0C\u4F8B\u5982\u6570\u636E\u5E93\u3001\u9274\u6743\u65B9\u5F0F\u548C\u6A21\u5757\u8FB9\u754C\u3002",
    "2. **\u8BFB\u4EE3\u7801\u7684\u4EBA\u4F1A\u60F3\u77E5\u9053\u539F\u56E0\u3002** \u540E\u6765\u7684\u4EBA\u4F1A\u7591\u60D1\u4E3A\u4EC0\u4E48\u8FD9\u6837\u505A\uFF0C\u6216\u8005\u4F1A\u91CD\u65B0\u63D0\u51FA\u88AB\u5426\u51B3\u7684\u65B9\u6848\u3002",
    "3. **\u6709\u8FC7\u771F\u5B9E\u7684\u53D6\u820D\u3002** \u5F53\u65F6\u6709\u522B\u7684\u53EF\u884C\u65B9\u6848\u3002\u5B9E\u6D4B\u6570\u636E\u548C\u5916\u90E8\u9650\u5236\u4E5F\u7B97\uFF0C\u5B83\u4EEC\u662F\u53D6\u820D\u7684\u4F9D\u636E\u3002",
    "4. **\u73B0\u5728\u4ECD\u7136\u6709\u6548\u3002**",
    "",
    "\u53EA\u8BB0\u5F55\u4F60\u80FD\u786E\u8BA4\u56DB\u4E2A\u6761\u4EF6\u90FD\u6210\u7ACB\u7684\u5185\u5BB9\u3002\u8BB0\u5F55\u4E4B\u540E\uFF0C\u5728\u56DE\u590D\u672B\u5C3E\u7528\u4E00\u53E5\u8BDD\u544A\u8BC9\u7528\u6237\u8BB0\u4E86\u4EC0\u4E48\u3002\u5199\u6CD5\u89C1 `docstrata` skill\u3002",
    "",
    "### \u8BFB\u53D6",
    "",
    "\u63D0\u51FA\u65B9\u6848\u6216\u4FEE\u6539\u4EE3\u7801\u4E4B\u524D\uFF0C\u5148\u770B\u4E0B\u9762\u7684\u6E05\u5355\u3002\u6E05\u5355\u4E2D\u6709\u76F8\u5173\u7684 ADR\uFF0C\u6216\u8005\u67D0\u6761 ADR \u7684\u4EE3\u7801\u8DEF\u5F84\u5305\u542B\u4F60\u8981\u4FEE\u6539\u7684\u6587\u4EF6\u65F6\uFF0C\u6253\u5F00\u5168\u6587\uFF0C\u6838\u5BF9\u5B83\u8BB0\u5F55\u7684\u65E5\u671F\u548C\u6D4B\u8BD5\u6761\u4EF6\uFF1A",
    "",
    "- **\u6761\u4EF6\u6CA1\u6709\u53D8\u5316\uFF1A** \u5F15\u7528\u539F\u7ED3\u8BBA\uFF0C\u5E76\u8BF4\u660E\u5F53\u65F6\u5426\u51B3\u5176\u4ED6\u65B9\u6848\u7684\u539F\u56E0\u3002",
    "- **\u6761\u4EF6\u5DF2\u7ECF\u53D8\u5316\uFF1A** \u8BF4\u660E\u539F\u7ED3\u8BBA\u53EA\u9002\u7528\u4E8E\u65E7\u6761\u4EF6\uFF0C\u5EFA\u8BAE\u5148\u505A\u4E00\u6B21\u5C0F\u6837\u672C\u91CD\u6D4B\u3002",
    "- **\u7ED3\u8BBA\u5DF2\u7ECF\u88AB\u63A8\u7FFB\uFF1A** \u7528 `docstrata record --supersedes <\u65E7\u7F16\u53F7>` \u8BB0\u4E00\u6761\u65B0 ADR\uFF0C\u547D\u4EE4\u4F1A\u5220\u9664\u65E7\u6587\u4EF6\u3002",
    "",
    "### \u6587\u6863\u76EE\u5F55",
    "",
    docLayoutLine(config.docDirs, locale, config.docNaming),
    ""
  ];
  if (active.length === 0) {
    if (locale === "en") out.push("### ADR list", "", "No ADRs yet.");
    else out.push("### ADR \u6E05\u5355", "", "\u8FD8\u6CA1\u6709 ADR\u3002");
    return out.join("\n");
  }
  if (active.length <= config.agentsInlineMax) {
    if (locale === "en") {
      out.push(`### ADR list (${active.length})`, "", "Full files live under `docs/adr/`, named with their ID prefix.", "");
    } else {
      out.push(`### ADR \u6E05\u5355\uFF08${active.length} \u6761\uFF09`, "", "\u5168\u6587\u5728 `docs/adr/` \u4E0B\uFF0C\u6587\u4EF6\u540D\u4EE5\u7F16\u53F7\u5F00\u5934\u3002", "");
    }
    for (const e of active) {
      out.push(`- ${e.id} ${sanitizeInline(e.title)}${sourceHint(e)}`);
    }
  } else {
    if (locale === "en") {
      out.push(`### ADR list (${active.length} total, by code location)`, "", "See [docs/INDEX.md](docs/INDEX.md) for the full list with titles.", "");
    } else {
      out.push(`### ADR \u6E05\u5355\uFF08\u5171 ${active.length} \u6761\uFF0C\u6309\u4EE3\u7801\u4F4D\u7F6E\uFF09`, "", "\u5E26\u6807\u9898\u7684\u5B8C\u6574\u6E05\u5355\u89C1 [docs/INDEX.md](docs/INDEX.md)\u3002", "");
    }
    const located = locationLines(active, locale);
    if (located.length) out.push(...located);
    else out.push(locale === "en" ? "See [docs/INDEX.md](docs/INDEX.md)." : "\u89C1 [docs/INDEX.md](docs/INDEX.md)\u3002");
  }
  return out.join("\n");
}
function planManagedFiles(root, entries, opts = {}) {
  const config = loadConfig(root);
  const plans = [];
  const readmeFile = `${ADR_DIR}/README.md`;
  const oldReadme = existsSync4(join4(root, readmeFile)) ? readFileSync3(join4(root, readmeFile), "utf8") : null;
  const nextReadme = replaceGenerated(oldReadme, ADR_README_HEAD[config.locale], renderReadme(entries, config.locale), config.locale);
  plans.push({ file: readmeFile, content: nextReadme, changed: oldReadme !== nextReadme });
  const oldIndex = existsSync4(join4(root, INDEX_FILE)) ? readFileSync3(join4(root, INDEX_FILE), "utf8") : null;
  const isLegacyIndex = oldIndex !== null && !hasValidGeneratedRegion(oldIndex);
  if (!(opts.skipLegacyIndex && isLegacyIndex)) {
    const nextIndex = replaceGenerated(oldIndex, INDEX_HEAD[config.locale], renderIndex(root, entries, config), config.locale);
    plans.push({ file: INDEX_FILE, content: nextIndex, changed: oldIndex !== nextIndex });
  }
  const agentsAbs = join4(root, AGENTS_FILE);
  if (opts.ensureAgents || existsSync4(agentsAbs)) {
    const oldAgents = existsSync4(agentsAbs) ? readFileSync3(agentsAbs, "utf8") : null;
    const nextAgents = replaceGenerated(oldAgents, AGENTS_HEAD[config.locale], renderAgentsBlock(entries, config), config.locale);
    plans.push({ file: AGENTS_FILE, content: nextAgents, changed: oldAgents !== nextAgents });
  }
  return plans;
}
function rebuildIndexes(root, entries, opts = {}) {
  const plans = planManagedFiles(root, entries, opts);
  mkdirSync2(join4(root, ADR_DIR), { recursive: true });
  const changed = [];
  for (const p of plans) {
    if (p.changed && writeIfChanged(root, p.file, p.content)) changed.push(p.file);
  }
  return changed;
}

// src/lint.ts
var LABELS = /* @__PURE__ */ new Set(["\u63A8\u65AD", "\u672A\u786E\u8BA4", "\u8FC7\u671F"]);
var LEGACY_LABELS = { \u5F85\u786E\u8BA4: "\u672A\u786E\u8BA4" };
var LABEL_RE = /\[([\u4e00-\u9fff]{2,5})(?:[:：][^\]]*)?\](?![([])/g;
var OPEN_LIST_RE = /、[^。；;\n]{0,40}?(等等|之类|(?<![幂平相对同均高初中上])等)(?=[。；;，,）)]|$)/;
var HEDGE_RE = /可能|大概|也许|似乎|或许|应该是|估计/;
var VAGUE_VERB_RE = /(进行|加以|予以)(?=[\u4e00-\u9fff])/;
var SENTENCE_MAX_CJK = 90;
var SENTENCE_MAX_NON_CJK = 200;
var CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;
var SENTENCE_SPLIT_RE = /(?:\.(?=\s|$)|[。！？；!?;])/;
var GENERATED_BEGIN = "<!-- docstrata:begin";
var GENERATED_END = "<!-- docstrata:end";
var APPENDIX_RE = /^#{2,}\s*(?:附录|Appendix\b)/i;
function cleanLine(line) {
  return line.replace(/`[^`]*`/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/g, "");
}
function lintProse(file, text, opts = {}) {
  const issues = [];
  const offset = opts.lineOffset ?? 0;
  const lines = text.split("\n");
  let inFence = false;
  let inGenerated = false;
  let contentLines = 0;
  let inAppendix = false;
  const warn = (i, rule, message) => issues.push({ level: "warning", file, line: i + 1 + offset, rule, message });
  lines.forEach((raw, i) => {
    if (/^\s*(```|~~~)/.test(raw)) {
      inFence = !inFence;
      return;
    }
    if (raw.startsWith(GENERATED_BEGIN)) inGenerated = true;
    if (raw.startsWith(GENERATED_END)) {
      inGenerated = false;
      return;
    }
    if (inFence || inGenerated || !raw.trim()) return;
    if (APPENDIX_RE.test(raw)) inAppendix = true;
    if (!inAppendix) contentLines++;
    const line = cleanLine(raw);
    for (const m of line.matchAll(LABEL_RE)) {
      const name = m[1];
      if (LABELS.has(name)) continue;
      if (LEGACY_LABELS[name]) warn(i, "label", `\u65E7\u6807\u6CE8 [${name}]\uFF0C\u6539\u4E3A [${LEGACY_LABELS[name]}]`);
      else warn(i, "label", `\u975E\u6807\u51C6\u6807\u6CE8 [${name}]\uFF0C\u8BA4\u77E5\u6807\u6CE8\u53EA\u7528 [\u63A8\u65AD] [\u672A\u786E\u8BA4] [\u8FC7\u671F]`);
    }
    const open = OPEN_LIST_RE.exec(line);
    if (open) warn(i, "open-list", `\u5217\u4E3E\u4EE5"${open[1]}"\u7ED3\u5C3E\uFF1A\u5217\u5168\uFF0C\u6216\u8BF4\u660E\u53D6\u820D\u6807\u51C6`);
    const hedge = HEDGE_RE.exec(line);
    if (hedge && !/\[(推断|未确认)/.test(line)) warn(i, "hedge", `"${hedge[0]}"\uFF1A\u786E\u5B9A\u7684\u76F4\u63A5\u9648\u8FF0\uFF0C\u4E0D\u786E\u5B9A\u7684\u6807 [\u63A8\u65AD] \u6216 [\u672A\u786E\u8BA4]`);
    const vague = VAGUE_VERB_RE.exec(line);
    if (vague) warn(i, "vague-verb", `"${vague[1]}"\u540E\u63A5\u52A8\u8BCD\uFF1A\u76F4\u63A5\u7528\u540E\u9762\u7684\u52A8\u8BCD`);
    if (!/^\s*(#|\|)/.test(raw)) {
      for (const s of line.replace(/^\s*([-*]|\d+\.)\s+/, "").split(SENTENCE_SPLIT_RE)) {
        const trimmed = s.trim();
        const chars = [...trimmed];
        const limit = CJK_RE.test(trimmed) ? SENTENCE_MAX_CJK : SENTENCE_MAX_NON_CJK;
        if (chars.length > limit) {
          warn(i, "long-sentence", `\u53E5\u5B50 ${chars.length} \u5B57\uFF08"${chars.slice(0, 20).join("")}\u2026"\uFF09\uFF0C\u8D85\u8FC7 ${limit} \u5B57\uFF1A\u62C6\u6210\u4E00\u53E5\u4E00\u4E8B`);
          break;
        }
      }
    }
  });
  if (opts.maxLines && contentLines > opts.maxLines) {
    issues.push({
      level: "warning",
      file,
      rule: "length",
      message: `\u6B63\u6587 ${contentLines} \u884C\uFF0C\u8D85\u8FC7 ${opts.maxLines} \u884C\u4E0A\u9650\uFF1A\u53EA\u7559\u7ED3\u8BBA\u548C\u7406\u7531\uFF0C\u539F\u59CB\u6570\u636E\u548C\u5BF9\u7167\u8868\u79FB\u5230\u6587\u672B\u7684\u201C## \u9644\u5F55\u201D\u4E00\u8282`
    });
  }
  return issues;
}

// src/refs.ts
import { execFileSync as execFileSync2 } from "node:child_process";
import { existsSync as existsSync5, readFileSync as readFileSync4 } from "node:fs";
import { basename, dirname, join as join5, posix } from "node:path";
var ARCHIVE_DIR = "docs/archive/";
var PATH_CHAR = String.raw`[^\s"'()<>\[\]{}\x60,;|*，。、；：（）「」]`;
function resolveFrom(fromFile, p) {
  return posix.normalize(p.startsWith("/") ? p.replace(/^\/+/, "") : posix.join(dirname(fromFile), p));
}
function linkTargets(line) {
  const text = line.replace(/`[^`]*`/g, "");
  const targets = [...text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^)]*)?\)/g)].map((m) => m[1]);
  const def = text.match(/^\s*\[[^\]]+\]:\s*<?([^\s>]+)>?/);
  if (def) targets.push(def[1]);
  return targets;
}
function localTarget(t) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) || t.startsWith("#") || t.startsWith("//")) return null;
  const p = t.split("#")[0].split("?")[0];
  if (!p) return null;
  try {
    return decodeURIComponent(p);
  } catch {
    return p;
  }
}
function ignoredPaths(root, paths) {
  if (paths.length === 0) return /* @__PURE__ */ new Set();
  const input = paths.flatMap((p) => [p, `${p}/`]).join("\n") + "\n";
  try {
    const out = execFileSync2("git", ["check-ignore", "--no-index", "--stdin"], { cwd: root, input, encoding: "utf8" });
    return new Set(out.split("\n").filter(Boolean).map((p) => p.replace(/\/$/, "")));
  } catch {
    return /* @__PURE__ */ new Set();
  }
}
function brokenLinks(root) {
  const missing = [];
  for (const file of matchFiles(root, ["**/*.md"])) {
    if (file.startsWith(ARCHIVE_DIR)) continue;
    let fence = false;
    readFileSync4(join5(root, file), "utf8").split("\n").forEach((line, i) => {
      if (/^\s*(```|~~~)/.test(line)) fence = !fence;
      if (fence || /^\s*(```|~~~)/.test(line)) return;
      for (const t of linkTargets(line)) {
        const p = localTarget(t);
        const path = p && resolveFrom(file, p);
        if (path && !existsSync5(join5(root, path))) missing.push({ file, line: i + 1, text: t, path });
      }
    });
  }
  const ignored = ignoredPaths(root, [...new Set(missing.map((m) => m.path.replace(/\/$/, "")))].filter((p) => !p.startsWith("..")));
  return missing.filter((m) => !ignored.has(m.path.replace(/\/$/, ""))).map(({ file, line, text }) => ({ file, line, text }));
}
function inGeneratedRegion(root, file, line) {
  if (!file.endsWith(".md")) return false;
  const lines = readFileSync4(join5(root, file), "utf8").split("\n");
  let inside = false;
  for (let i = 0; i < line; i++) {
    if (lines[i].startsWith("<!-- docstrata:begin")) inside = true;
    else if (lines[i].startsWith("<!-- docstrata:end")) inside = false;
  }
  return inside;
}
function referencesTo(root, target, exclude = []) {
  const base = basename(target);
  let raw;
  try {
    raw = execFileSync2(
      "git",
      ["-c", "core.quotePath=false", "grep", "-n", "-I", "--untracked", "--exclude-standard", "-F", "-e", base],
      { cwd: root, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 }
    );
  } catch {
    return [];
  }
  const sameName = matchFiles(root, [`**/${base}`]).some((f) => f !== target && !f.startsWith(ARCHIVE_DIR));
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?<!${PATH_CHAR})((?:${PATH_CHAR}*/)?)${escaped}(?![\\w-])`, "g");
  const refersTo = (file, content, idx, prefix) => {
    if (prefix.endsWith("archive/")) return false;
    const p = prefix + base;
    const inLink = content.slice(0, idx).endsWith("](");
    if (inLink || prefix.startsWith("./") || prefix.startsWith("../")) return resolveFrom(file, p) === target;
    if (prefix === "") return resolveFrom(file, p) === target || !sameName;
    const q = p.replace(/^\/+/, "");
    return q === target || target.endsWith(`/${q}`) || q.endsWith(`/${target}`);
  };
  const out = [];
  for (const row of raw.split("\n")) {
    const m = row.match(/^(.+?):(\d+):(.*)$/);
    if (!m) continue;
    const [, file, line, content] = m;
    if (file === target || exclude.includes(file) || file.startsWith(ARCHIVE_DIR)) continue;
    if (inGeneratedRegion(root, file, Number(line))) continue;
    for (const hit of content.matchAll(re)) {
      if (refersTo(file, content, hit.index, hit[1])) {
        out.push({ file, line: Number(line), text: content.trim() });
        break;
      }
    }
  }
  return out;
}

// src/check.ts
var MAX_LINES = 20;
var EMPIRICAL_CLAIM_RE = /实测|压测|基准测试|基准对比|命中率|准确率|召回率/;
var CONDITION_ANCHOR_RE = /(?<![0-9])20\d{2}\s*[-年/.]|(?<![A-Za-z0-9_])\d+(?:\.\d+)?\s*(?:家|条|个|次|篇|份|样本|并发|QPS|ms\b)|(?<![A-Za-z0-9_./-])\d+\s*\/\s*\d+(?![A-Za-z0-9_./-])/i;
function stripFences(text) {
  let fence = false;
  const kept = [];
  for (const line of text.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    if (!fence) kept.push(line);
  }
  return kept.join("\n");
}
function matchesPattern(name, patterns) {
  return patterns.some((pat) => {
    const escaped = pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    return new RegExp(`^${escaped}$`, "i").test(name);
  });
}
function lstatSafe2(abs) {
  try {
    return lstatSync2(abs);
  } catch {
    return null;
  }
}
function walkDocs(absDir, relDir, out) {
  const dirStat = lstatSafe2(absDir);
  if (!dirStat?.isDirectory() || dirStat.isSymbolicLink()) return;
  for (const name of readdirSync3(absDir).sort()) {
    if (name.startsWith(".")) continue;
    const rel = relDir ? `${relDir}/${name}` : name;
    if (rel === "adr" || rel === "archive" || rel === "gotchas" || rel === "knowledge/raw") continue;
    const abs = join6(absDir, name);
    const st = lstatSafe2(abs);
    if (!st || st.isSymbolicLink()) continue;
    if (st.isDirectory()) walkDocs(abs, rel, out);
    else if (st.isFile() && name.endsWith(".md")) out.push(rel);
  }
}
function scanDocsGovernance(root, config = loadConfig(root)) {
  const docsRoot = join6(root, "docs");
  const relFiles = [];
  walkDocs(docsRoot, "", relFiles);
  return relFiles.map((rel) => {
    const file = `docs/${rel}`;
    const text = readFileSync5(join6(root, file), "utf8");
    const lines = text.split("\n").length;
    const title = /^#\s+(.+?)\s*$/m.exec(text)?.[1] ?? "";
    const parts = rel.split("/");
    const base = basename2(rel);
    const stem = base.replace(/\.md$/i, "");
    if (file === INDEX_FILE) return { file, status: "ok", lines, title };
    if (parts.length === 1) {
      if (matchesPattern(base, config.keepOriginalNames)) return { file, status: "ok", lines, title };
      return {
        file,
        status: "wrong-dir",
        lines,
        title,
        reason: `\u4E0D\u5E94\u6563\u653E\u5728 docs/ \u6839\u76EE\u5F55\uFF0C\u8BF7\u5F52\u5165\u89C4\u8303\u5B50\u76EE\u5F55\uFF08${config.docDirs.map((d) => `${d}/`).join("\u3001")}\uFF09\u6216\u6309\u65E7\u6587\u6863\u8FC1\u79FB`
      };
    }
    const subdir = parts[0];
    if (!config.docDirs.includes(subdir)) {
      return {
        file,
        status: "wrong-dir",
        lines,
        title,
        reason: `\u5B50\u76EE\u5F55 docs/${subdir}/ \u4E0D\u5728\u89C4\u8303\u76EE\u5F55\u5185\uFF08\u5141\u8BB8\uFF1A${config.docDirs.join("\u3001")}\uFF09`
      };
    }
    if (!matchesPattern(base, config.keepOriginalNames)) {
      if (config.docNaming === "zh" && !/[\u4e00-\u9fff]/.test(stem)) {
        return {
          file,
          status: "invalid-name",
          lines,
          title,
          reason: "\u7ED9\u4EBA\u8BFB\u7684\u6587\u6863\u6587\u4EF6\u540D\u8981\u5305\u542B\u4E2D\u6587\uFF08\u7A0B\u5E8F\u6216\u8DE8\u56E2\u961F\u6309\u539F\u540D\u5F15\u7528\u7684\u6587\u4EF6\u53EF\u52A0\u5165 .docstrata/config.json \u7684 keepOriginalNames\uFF0C\u6216\u8C03\u6574 docNaming\uFF09"
        };
      }
      if (config.docNaming === "ascii" && !/^[\x20-\x7e]+$/.test(stem)) {
        return {
          file,
          status: "invalid-name",
          lines,
          title,
          reason: "\u6587\u6863\u6587\u4EF6\u540D\u4EC5\u5141\u8BB8 ASCII \u5B57\u7B26\uFF08\u9700\u8C41\u514D\u7684\u6587\u4EF6\u53EF\u52A0\u5165 .docstrata/config.json \u7684 keepOriginalNames\uFF0C\u6216\u8C03\u6574 docNaming\uFF09"
        };
      }
    }
    return { file, status: "ok", lines, title };
  });
}
function runCheck(root, entries, inGit, opts = {}) {
  const config = loadConfig(root);
  const errors = [];
  const warnings = [];
  const err = (file, rule, message, line) => errors.push({ level: "error", file, rule, message, line });
  const warn = (file, rule, message, line) => warnings.push({ level: "warning", file, rule, message, line });
  const byId = /* @__PURE__ */ new Map();
  for (const e of entries) {
    const dup = byId.get(e.id);
    if (dup) err(e.file, "duplicate-id", `\u7F16\u53F7\u4E0E ${dup.file} \u91CD\u590D\uFF08${e.id}\uFF09\uFF0C\u6539\u5176\u4E2D\u4E00\u4E2A\u6587\u4EF6\u7684\u7F16\u53F7`);
    else byId.set(e.id, e);
  }
  const aliasOwner = /* @__PURE__ */ new Map();
  for (const e of entries) {
    if (!e.title) err(e.file, "title", "\u7F3A\u5C11\u201C# \u6807\u9898\u201D\u884C");
    const bodyWithoutTitle = e.body.replace(/^#\s+.*$/m, "").trim();
    if (!bodyWithoutTitle) err(e.file, "empty-body", "\u6B63\u6587\u4E3A\u7A7A\uFF1A\u5199\u6E05\u7ED3\u8BBA\u4E0E\u7406\u7531");
    if (!isActive(e)) {
      err(e.file, "inactive-entry", `\u8FD9\u6761 ADR \u6807\u6CE8\u4E86\u72B6\u6001 "${e.status}"\u3002docs/adr/ \u4E2D\u7684\u6587\u4EF6\u90FD\u88AB\u5F53\u4F5C\u73B0\u5728\u6709\u6548\u7684\u7ED3\u8BBA\u3002\u7ED3\u8BBA\u4ECD\u7136\u6709\u6548\u65F6\uFF0C\u53BB\u6389\u8FD9\u4E00\u884C\u72B6\u6001\u3002\u7ED3\u8BBA\u5DF2\u7ECF\u5931\u6548\u6216\u8FD8\u6CA1\u6709\u5B9A\u4E0B\u6765\u65F6\uFF0C\u5220\u9664\u8FD9\u4E2A\u6587\u4EF6\uFF0C\u5220\u9664\u524D\u628A\u4ECD\u6709\u4EF7\u503C\u7684\u88AB\u5426\u51B3\u65B9\u6848\u548C\u6570\u636E\u5E76\u5165\u53D6\u4EE3\u5B83\u7684 ADR`);
    } else if (e.supersededBy) {
      err(e.file, "inactive-entry", `\u8FD9\u6761 ADR \u5E26\u6709 superseded-by\uFF08${e.supersededBy}\uFF09\uFF0C\u8BF4\u660E\u5B83\u5DF2\u7ECF\u88AB\u53D6\u4EE3\u3002\u628A\u4ECD\u6709\u4EF7\u503C\u7684\u5185\u5BB9\u5E76\u5165 ${e.supersededBy} \u540E\u5220\u9664\u8FD9\u4E2A\u6587\u4EF6\uFF1B\u5B83\u4ECD\u7136\u6709\u6548\u65F6\uFF0C\u53BB\u6389\u8FD9\u4E2A\u5B57\u6BB5`);
    }
    for (const a of e.aliases) {
      const key = normalizeRef(a).toLowerCase();
      const owner = aliasOwner.get(key);
      if (owner && owner !== e.id) err(e.file, "alias", `\u522B\u540D ${a} \u5DF2\u88AB ${owner} \u4F7F\u7528`);
      if (byId.has(normalizeRef(a)) && byId.get(normalizeRef(a))?.id !== e.id) {
        err(e.file, "alias", `\u522B\u540D ${a} \u4E0E\u53E6\u4E00\u6761 ADR \u7684\u7F16\u53F7\u76F8\u540C`);
      }
      aliasOwner.set(key, e.id);
    }
    if (inGit && e.sources.length && isActive(e) && matchFiles(root, e.sources).length === 0) {
      warn(e.file, "sources", `sources \u6CA1\u6709\u5339\u914D\u5230\u4EFB\u4F55\u6587\u4EF6\uFF08\u4EE3\u7801\u53EF\u80FD\u5DF2\u79FB\u52A8\u6216\u5220\u9664\uFF0C\u8BF7\u590D\u6838\u8BE5 ADR\uFF09\uFF1A${e.sources.join(", ")}`);
    }
    const text = readFileSync5(join6(root, e.file), "utf8");
    const offset = text.split("\n").length - e.body.split("\n").length;
    warnings.push(...lintProse(e.file, e.body.replace(/^#\s+.*$/m, ""), { maxLines: MAX_LINES, lineOffset: offset }));
    if (isActive(e)) {
      const noFence = stripFences(bodyWithoutTitle);
      if (!e.recheckWhen) {
        for (const para of noFence.split(/\n\s*\n/)) {
          const claimText = para.replace(/`[^`]*`/g, "");
          if (EMPIRICAL_CLAIM_RE.test(claimText) && !CONDITION_ANCHOR_RE.test(para) && !/\[(推断|未确认)\]/.test(claimText)) {
            err(
              e.file,
              "empirical-condition",
              "\u5B9E\u6D4B\u7ED3\u8BBA\u7F3A\u5C11\u5F53\u65F6\u7684\u6D4B\u8BD5\u6761\u4EF6\uFF1A\u5728\u540C\u6BB5\u8865\u5145\u6D4B\u8BD5\u65E5\u671F/\u6837\u672C\u91CF\uFF0C\u6216\u7528 frontmatter \u5B57\u6BB5 recheck-when \u5199\u660E\u91CD\u67E5\u6761\u4EF6"
            );
            break;
          }
        }
      }
      e.body.split("\n").forEach((line, i) => {
        if (!line.replace(/`[^`]*`/g, "").includes("[\u8FC7\u671F]")) return;
        warn(
          e.file,
          "stale-note",
          "\u6B63\u6587\u91CC\u6709 [\u8FC7\u671F] \u6807\u6CE8\uFF0C\u8BFB\u8005\u5206\u4E0D\u6E05\u54EA\u53E5\u662F\u73B0\u5728\u7684\u7ED3\u8BBA\u3002\u628A\u6B63\u6587\u6539\u5199\u6210\u73B0\u5728\u7684\u7ED3\u8BBA\uFF0C\u6216\u8005\u7528 --supersedes \u8BB0\u4E00\u6761\u65B0 ADR \u53D6\u4EE3\u5B83",
          offset + i + 1
        );
      });
    }
  }
  for (const e of entries) {
    const seen = /* @__PURE__ */ new Set([e.id]);
    let cur = e.supersededBy;
    while (cur) {
      if (seen.has(cur)) {
        err(e.file, "supersede-cycle", `\u53D6\u4EE3\u94FE\u6210\u73AF\uFF1A${[...seen, cur].join(" \u2192 ")}`);
        break;
      }
      seen.add(cur);
      cur = byId.get(cur)?.supersededBy ?? "";
    }
  }
  const agentsPath = join6(root, AGENTS_FILE);
  if (!existsSync6(agentsPath)) {
    err(AGENTS_FILE, "entrypoint", "\u7F3A\u5C11 AGENTS.md\uFF1A\u8FD0\u884C docstrata init \u521B\u5EFA\u5B83\u5E76\u5199\u5165 ADR \u6E05\u5355");
  } else {
    const marker = findGeneratedRegion(readFileSync5(agentsPath, "utf8"));
    if (marker.kind === "none") err(AGENTS_FILE, "entrypoint", "AGENTS.md \u4E2D\u6CA1\u6709 docstrata \u533A\u6BB5\uFF1A\u8FD0\u884C docstrata init \u5199\u5165 ADR \u6E05\u5355");
    else if (marker.kind === "malformed") err(AGENTS_FILE, "entrypoint", `AGENTS.md \u4E2D docstrata \u533A\u6BB5\u7684\u6807\u8BB0\u4E0D\u5B8C\u6574\uFF08${marker.reason}\uFF09\uFF1A\u4FEE\u590D\u6807\u8BB0\u540E\u8FD0\u884C docstrata index`);
  }
  if (opts.verifyIndexSync && !errors.some((i) => i.rule === "entrypoint")) {
    try {
      const plans = planManagedFiles(root, entries, { skipLegacyIndex: true });
      for (const p of plans) {
        if (p.changed) {
          err(p.file, "index-out-of-sync", "\u8FD9\u4E2A\u6587\u4EF6\u4E2D\u7531 docstrata \u751F\u6210\u7684\u5185\u5BB9\u4E0D\u662F\u6700\u65B0\u7684\uFF1A\u8FD0\u884C docstrata index\uFF0C\u628A\u66F4\u65B0\u540E\u7684\u6587\u4EF6\u52A0\u5165\u6682\u5B58\u533A\uFF0C\u518D\u63D0\u4EA4");
        }
      }
    } catch (e) {
      err(INDEX_FILE, "index-out-of-sync", e.message);
    }
  }
  const legacyGotchas = legacyGotchaFiles(root);
  if (legacyGotchas.length > 0) {
    err("docs/gotchas", "legacy-gotchas", `\u65E7\u76EE\u5F55 docs/gotchas/ \u4ECD\u6709 ${legacyGotchas.length} \u6761\u672A\u8FC1\u5165 docs/adr/\uFF0C\u8BF7\u8FC1\u79FB\u540E\u5220\u9664\u8BE5\u76EE\u5F55`);
  }
  for (const file of proseDocs(root)) {
    const text = readFileSync5(join6(root, file), "utf8");
    warnings.push(...lintProse(file, text));
  }
  const docs2 = config.docGovernance ? scanDocsGovernance(root, config) : [];
  if (config.docGovernance) {
    for (const d of docs2) {
      if (d.status === "wrong-dir") err(d.file, "doc-dir", d.reason ?? "\u6587\u6863\u76EE\u5F55\u4E0D\u5408\u89C4");
      else if (d.status === "invalid-name") err(d.file, "doc-name", d.reason ?? "\u6587\u6863\u6587\u4EF6\u540D\u4E0D\u5408\u89C4");
    }
  }
  if (inGit) {
    for (const r of brokenLinks(root)) err(r.file, "broken-link", `\u94FE\u63A5\u6307\u5411\u4E0D\u5B58\u5728\u7684\u6587\u4EF6\uFF1A${r.text}`, r.line);
  }
  return { entries, docs: docs2, errors, warnings };
}
function proseDocs(root) {
  const dir = join6(root, "docs");
  const st = lstatSafe2(dir);
  if (!st?.isDirectory() || st.isSymbolicLink()) return [];
  return readdirSync3(dir).filter((n) => {
    if (!n.endsWith(".md")) return false;
    const fs = lstatSafe2(join6(dir, n));
    return Boolean(fs?.isFile() && !fs.isSymbolicLink());
  }).sort().map((n) => `docs/${n}`);
}
function formatReport(r, inGit) {
  const lines = [];
  const activeCount = r.entries.filter(isActive).length;
  lines.push(`docstrata check\uFF1A${activeCount} \u6761 ADR`);
  if (!inGit) lines.push("\u4E0D\u662F git \u4ED3\u5E93\uFF1A\u8DF3\u8FC7\u65AD\u94FE\u4E0E\u4EE3\u7801\u8DEF\u5F84\u5339\u914D\u68C0\u67E5\u3002");
  const section = (title, items) => {
    if (items.length === 0) return;
    lines.push("", `${title}\uFF08${items.length}\uFF09`, ...items.map((s) => `  ${s}`));
  };
  const loc = (i) => i.line ? `${i.file}:${i.line}` : i.file;
  section("\u9519\u8BEF\uFF08\u963B\u65AD\u63D0\u4EA4\uFF09", r.errors.map((i) => `${loc(i)}  [${i.rule}] ${i.message}`));
  section("\u63D0\u793A", r.warnings.map((i) => `${loc(i)}  [${i.rule}] ${i.message}`));
  if (r.errors.length === 0 && r.warnings.length === 0) lines.push("", "\u6CA1\u6709\u95EE\u9898\u3002");
  return lines.join("\n");
}
function reportJson(r) {
  return {
    entries: r.entries.map((e) => ({
      id: e.id,
      title: e.title,
      file: e.file,
      recheckWhen: e.recheckWhen || void 0
    })),
    docs: r.docs,
    errors: r.errors,
    warnings: r.warnings
  };
}

// src/ledger.ts
import { existsSync as existsSync7, readFileSync as readFileSync6, realpathSync, statSync } from "node:fs";
import { basename as basename3, join as join7, posix as posix2, sep } from "node:path";
var NO_LEDGER = /* @__PURE__ */ new Set(["wiki.md", "repo-wiki.md", "INDEX.md"]);
function needsLedger(file) {
  return !NO_LEDGER.has(basename3(file));
}
function ledgerPath(file) {
  return `docs/archive/${basename3(file).replace(/\.md$/, "")}.map.md`;
}
function units(text) {
  const lines = text.split("\n");
  const starts = [];
  let fence = false;
  lines.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    if (fence) return;
    const heading = /^#{1,6}\s/.test(l);
    const item = /^([-*+]|\d+[.)])\s/.test(l) && !/^[-*+]\s+\*\*[^*]+\*\*\s*[：:]/.test(l);
    if (heading || item) starts.push({ line: i + 1, idx: i, text: l.trim() });
  });
  if (starts.length === 0 && text.trim()) {
    return [{ line: 1, text: text.trim().split("\n")[0], span: text }];
  }
  if (starts.length > 0 && starts[0].idx > 0) {
    const preLines = lines.slice(0, starts[0].idx);
    const firstNonEmpty = preLines.findIndex((l) => l.trim().length > 0);
    if (firstNonEmpty !== -1) {
      starts.unshift({ line: firstNonEmpty + 1, idx: firstNonEmpty, text: lines[firstNonEmpty].trim() });
    }
  }
  return starts.map((s, k) => {
    const endIdx = k + 1 < starts.length ? starts[k + 1].idx : lines.length;
    return { line: s.line, text: s.text, span: lines.slice(s.idx, endIdx).join("\n") };
  });
}
function stripFences2(text) {
  let fence = false;
  const out = [];
  for (const l of text.split("\n")) {
    if (/^\s*(```|~~~)/.test(l)) {
      fence = !fence;
      continue;
    }
    if (!fence) out.push(l);
  }
  return out.join("\n");
}
function normSpace(s) {
  return s.replace(/\s+/g, "");
}
function extractHardTokens(span, selfFile) {
  const clean = stripFences2(span);
  const selfBase = basename3(selfFile);
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  const push = (kind, raw, norm) => {
    const key = `${kind}:${norm}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ kind, raw, norm });
  };
  for (const m of clean.matchAll(/(?<![0-9])20\d{2}[-/.]\d{1,2}(?:[-/.]\d{1,2})?(?![0-9])/g)) {
    push("date", m[0], m[0]);
  }
  for (const m of clean.matchAll(/(?<![0-9])20\d{2}\s*年\s*\d{1,2}\s*月(?:\s*\d{1,2}\s*日)?/g)) {
    push("date", m[0].trim(), normSpace(m[0]));
  }
  for (const m of clean.matchAll(
    /(?<![A-Za-z0-9_])-?\d+(?:\.\d+)?\s*(?:%|ms|s|MB|GB|KB|次|条|家|个|行|篇|份|元|万)(?![A-Za-z0-9_])|(?<![A-Za-z0-9_./-])\d+\s*\/\s*\d+(?![A-Za-z0-9_./-])/g
  )) {
    const raw = m[0].trim();
    push("metric", raw, normSpace(raw));
  }
  for (const m of clean.matchAll(/`([^`\n]{2,60})`/g)) {
    const t = m[1].trim();
    if (!t || /^https?:\/\//i.test(t) || /^<[^>]+>$/.test(t)) continue;
    if (t === selfFile || t === selfBase) continue;
    if (!/[A-Za-z0-9_./-]/.test(t)) continue;
    push("code", t, t);
  }
  return out;
}
function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function targetContainsToken(targetText, token) {
  const clean = stripFences2(targetText);
  if (token.kind === "date") {
    const pattern = token.norm.replace(/[-/.]/g, "[-/.]").replace(/年/g, "\\s*\u5E74\\s*").replace(/月/g, "\\s*\u6708\\s*").replace(/日/g, "\\s*\u65E5");
    return new RegExp(`(?<![0-9])${pattern}(?![0-9])`).test(clean);
  }
  if (token.kind === "metric") {
    if (token.norm.includes("/")) {
      const [a, b] = token.norm.split("/");
      return new RegExp(`(?<![A-Za-z0-9_./-])${escapeRe(a)}\\s*\\/\\s*${escapeRe(b)}(?![A-Za-z0-9_./-])`).test(clean);
    }
    const m = /^(-?\d+(?:\.\d+)?)(.+)$/.exec(token.norm);
    if (!m) return clean.includes(token.raw);
    return new RegExp(`(?<![A-Za-z0-9_0-9])${escapeRe(m[1])}\\s*${escapeRe(m[2])}(?![A-Za-z0-9_])`).test(clean);
  }
  return new RegExp(`(?<![A-Za-z0-9_])${escapeRe(token.norm)}(?![A-Za-z0-9_])`).test(targetText);
}
function renderLedger(file, text) {
  const rows = units(text).map((u) => {
    const s = u.text.replace(/→/g, "->");
    return `- L${u.line} ${s.length > 60 ? `${s.slice(0, 60)}\u2026` : s} \u2192 `;
  });
  return [
    `# \u8FC1\u79FB\u53F0\u8D26\uFF1A${file}`,
    "",
    `\u8FC1\u79FB\u65F6\u5728\u6BCF\u884C \u2192 \u4E4B\u540E\u586B\u8FD9\u4E2A\u5355\u5143\u7684\u53BB\u5411\u3002\`docstrata migrate --archive ${file}\` \u5F52\u6863\u524D\u4F1A\u9010\u884C\u6838\u5BF9\u3002\u6709\u53BB\u5411\u6CA1\u586B\u3001\u53BB\u5411\u65E0\u6548\uFF0C\u6216\u8005\u539F\u6587\u7684\u65E5\u671F\u3001\u6570\u503C\u3001\u4EE3\u7801\u6807\u8BC6\u7B26\u6CA1\u6709\u51FA\u73B0\u5728\u53BB\u5411\u6307\u5411\u7684\u6587\u6863\u91CC\u65F6\uFF0C\u62D2\u7EDD\u5F52\u6863\u3002\u53BB\u5411\u7684\u5199\u6CD5\uFF1A`,
    "",
    "- ADR \u7684\u7F16\u53F7\u6216\u522B\u540D\uFF1A`ADR-0012`\u3001`D12`\uFF0C\u591A\u4E2A\u7528\u9017\u53F7\u5206\u9694",
    "- \u6587\u4EF6\u8DEF\u5F84\uFF1A`docs/prd.md`\uFF0C\u53EF\u5E26\u7AE0\u8282\uFF0C\u4F8B\u5982 `docs/prd.md#\u9700\u6C42`",
    "- \u6709\u610F\u4E0D\u4FDD\u7559\u5176\u4E2D\u90E8\u5206\u6570\u503C\u6216\u6807\u8BC6\u7B26\u65F6\u52A0\u6CE8\uFF1A`ADR-0012\uFF08\u5220\u7EC6\u8282\uFF1A<\u7406\u7531>\uFF09`",
    "- `\u5220\u9664\uFF1A<\u7406\u7531>`\uFF0C\u4F8B\u5982 `\u5220\u9664\uFF1A\u4EE3\u7801\u80FD\u63A8\u51FA`\u3001`\u5220\u9664\uFF1Agit \u53EF\u590D\u539F`",
    "- `\u540C\u4E0A`\uFF1A\u4E0E\u4E0A\u4E00\u884C\u76F8\u540C",
    "",
    "\u5355\u5143\u662F\u6807\u9898\u548C\u9876\u5C42\u5217\u8868\u9879\u3002\u4EE5\u52A0\u7C97\u6807\u7B7E\u5F00\u5934\u7684\u5217\u8868\u9879\uFF08\u4F8B\u5982 `- **\u7406\u7531**\uFF1A`\uFF09\u7B97\u4F5C\u6240\u5728\u6807\u9898\u7684\u4E00\u90E8\u5206\u3002",
    "",
    "## \u5355\u5143",
    "",
    ...rows,
    ""
  ].join("\n");
}
function normalizeRelPath(p) {
  return posix2.normalize(p.replace(/\\/g, "/")).replace(/^\.\//, "");
}
function resolveSafeRepoFile(rootReal, root, relPath) {
  const norm = normalizeRelPath(relPath);
  if (!norm || norm.startsWith("/") || norm === ".." || norm.startsWith("../")) {
    return { error: `\u8DEF\u5F84\u8D8A\u754C\uFF08${relPath}\uFF09` };
  }
  const abs = join7(root, norm);
  if (!existsSync7(abs)) return { error: "\u4E0D\u662F\u73B0\u6709\u7684 ADR\uFF0C\u4E5F\u4E0D\u662F\u73B0\u6709\u7684\u6587\u4EF6" };
  try {
    const real = realpathSync(abs);
    if (real !== rootReal && !real.startsWith(rootReal + sep)) {
      return { error: `\u8DEF\u5F84\u6307\u5411\u4ED3\u5E93\u4E4B\u5916\uFF08${relPath}\uFF09` };
    }
    const st = statSync(real);
    if (!st.isFile()) return { error: `\u76EE\u6807\u4E0D\u662F\u666E\u901A\u6587\u4EF6\uFF08${relPath}\uFF09` };
    return { abs: real, rel: norm };
  } catch (e) {
    return { error: `\u65E0\u6CD5\u8BFB\u53D6\u76EE\u6807\u6587\u4EF6\uFF08${e.message}\uFF09` };
  }
}
function checkLedger(root, file, ledger, entries, archivingBatch = []) {
  const rootReal = realpathSync(root);
  const normFile = normalizeRelPath(file);
  const activeEntries = entries.filter(isActive);
  const sourceText = existsSync7(join7(root, normFile)) ? readFileSync6(join7(root, normFile), "utf8") : "";
  const sourceUnits = units(sourceText);
  const unitMap = new Map(sourceUnits.map((u) => [u.line, u]));
  const forbiddenTargets = /* @__PURE__ */ new Set([
    normFile,
    `docs/archive/${basename3(normFile)}`,
    ...archivingBatch.map(normalizeRelPath)
  ]);
  const result = { total: 0, unfilled: [], invalid: [] };
  const fileCache = /* @__PURE__ */ new Map();
  const readCached = (abs) => {
    if (!fileCache.has(abs)) fileCache.set(abs, readFileSync6(abs, "utf8"));
    return fileCache.get(abs);
  };
  const seenLines = /* @__PURE__ */ new Set();
  let prev = "";
  for (const row of ledger.split("\n")) {
    const m = row.match(/^\s*- L(\d+) [^→]*→(.*)$/);
    if (!m) continue;
    result.total++;
    const lineNum = Number(m[1]);
    const at = `L${lineNum}`;
    if (seenLines.has(lineNum)) {
      result.invalid.push(`${at} \u53F0\u8D26\u884C\u53F7\u91CD\u590D`);
      continue;
    }
    seenLines.add(lineNum);
    const unit = unitMap.get(lineNum);
    if (!unit) {
      result.invalid.push(`${at} \u6E90\u6587\u4EF6\u4E2D\u4E0D\u5B58\u5728\u8BE5\u5355\u5143\u884C\u53F7\uFF08\u6E90\u6587\u4EF6\u53EF\u80FD\u5DF2\u6539\u52A8\uFF0C\u8BF7\u91CD\u65B0\u6838\u5BF9\u53F0\u8D26\uFF09`);
      continue;
    }
    const raw = m[2].trim();
    const dest = raw === "\u540C\u4E0A" ? prev : raw;
    prev = dest;
    if (!dest) {
      result.unfilled.push(at);
      continue;
    }
    if (dest.startsWith("\u5220\u9664")) {
      if (!/^删除[：:]\s*\S/.test(dest)) result.invalid.push(`${at} \u5220\u9664\u6CA1\u5199\u7406\u7531`);
      continue;
    }
    let skipHardCheck = false;
    let cleanDest = dest;
    const dropMatch = /[（(]删细节(?:[：:]\s*([^）)]*))?[）)]/.exec(dest);
    if (dropMatch) {
      if (!dropMatch[1]?.trim()) {
        result.invalid.push(`${at} \u5220\u7EC6\u8282\u6CA1\u5199\u7406\u7531`);
        continue;
      }
      skipHardCheck = true;
      cleanDest = dest.replace(dropMatch[0], "").trim();
    }
    const tokens = cleanDest.split(/[,，、]/).map((t) => t.replace(/`/g, "").trim()).filter(Boolean);
    if (tokens.length === 0) {
      result.invalid.push(`${at} \u7F3A\u5C11\u6709\u6548\u53BB\u5411\u76EE\u6807`);
      continue;
    }
    const targetFiles = [];
    let rowBad = false;
    for (const token of tokens) {
      const pathPart = token.split("#")[0];
      const resolved = resolveEntry(activeEntries, token);
      if ("entry" in resolved) {
        const checked2 = resolveSafeRepoFile(rootReal, root, resolved.entry.file);
        if ("error" in checked2) {
          result.invalid.push(`${at} ${token}\uFF08${checked2.error}\uFF09`);
          rowBad = true;
        } else {
          targetFiles.push(checked2.abs);
        }
        continue;
      }
      const normPath = normalizeRelPath(pathPart);
      if (forbiddenTargets.has(normPath)) {
        result.invalid.push(`${at} ${token}\uFF08\u53BB\u5411\u4E0D\u80FD\u662F\u88AB\u5F52\u6863\u7684\u6587\u4EF6\u672C\u8EAB\u6216\u540C\u6279\u5F52\u6863\u6587\u4EF6\uFF09`);
        rowBad = true;
        continue;
      }
      const checked = resolveSafeRepoFile(rootReal, root, normPath);
      if ("error" in checked) {
        result.invalid.push(`${at} ${token}\uFF08${checked.error}\uFF09`);
        rowBad = true;
      } else {
        targetFiles.push(checked.abs);
      }
    }
    if (!rowBad && !skipHardCheck && targetFiles.length > 0) {
      const hardTokens = extractHardTokens(unit.span, normFile);
      if (hardTokens.length > 0) {
        const combined = targetFiles.map(readCached).join("\n");
        const missing = hardTokens.filter((tok) => !targetContainsToken(combined, tok));
        if (missing.length > 0) {
          const shown = missing.slice(0, 5).map((t) => `\`${t.raw}\``).join("\u3001");
          const extra = missing.length > 5 ? ` \u7B49 ${missing.length} \u9879` : "";
          result.invalid.push(`${at} \u9057\u6F0F\u6570\u636E\uFF1A${shown}${extra} \u672A\u51FA\u73B0\u5728\u76EE\u6807 ${cleanDest}\uFF08\u8865\u5165\u76EE\u6807\uFF0C\u6216\u5728\u53BB\u5411\u540E\u6CE8"\uFF08\u5220\u7EC6\u8282\uFF1A<\u7406\u7531>\uFF09"\uFF09`);
        }
      }
    }
  }
  for (const u of sourceUnits) {
    if (!seenLines.has(u.line)) {
      result.invalid.push(`L${u.line} \u6E90\u5355\u5143\u7F3A\u5C11\u5BF9\u5E94\u7684\u53F0\u8D26\u884C\uFF08\u8BF7\u8865\u9F50\u6216\u91CD\u65B0\u751F\u6210\u53F0\u8D26\uFF09`);
    }
  }
  return result;
}

// src/commands.ts
var UserError = class extends Error {
};
var TITLE_MAX_CJK = 30;
var TITLE_MAX_NON_CJK = 72;
var CJK_RE2 = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;
var REF_LIST_MAX = 30;
var HOOK_BEGIN = "# docstrata:begin";
var HOOK_END = "# docstrata:end";
function hookSnippet() {
  const node = shellQuote(process.execPath);
  const cli = shellQuote(realpathSync2(process.argv[1] ?? ""));
  return [
    HOOK_BEGIN,
    `if [ -f ${CONFIG_FILE} ]; then`,
    "  if command -v docstrata >/dev/null 2>&1; then",
    "    set -- docstrata",
    `  elif [ -x ${node} ] && [ -f ${cli} ]; then`,
    `    set -- ${node} ${cli}`,
    "  else",
    '    echo "docstrata: \u627E\u4E0D\u5230 docstrata \u547D\u4EE4\u3002\u5B89\u88C5\u540E\u5728\u9879\u76EE\u6839\u76EE\u5F55\u91CD\u65B0\u8FD0\u884C docstrata init\uFF08\u6216\u4E34\u65F6\u7528 git commit --no-verify\uFF09" >&2',
    "    exit 1",
    "  fi",
    `  DOCSTRATA_OUT=$("$@" check --no-write 2>&1) || { printf '%s\\n' "$DOCSTRATA_OUT" >&2; exit 1; }`,
    "fi",
    HOOK_END
  ].join("\n");
}
function shellQuote(value) {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}
var SHELL_SHEBANG_RE = /^#!\s*(?:\/usr\/bin\/env\s+(?:-S\s+)?(?:sh|bash|zsh|dash)|(?:\/[\w.-]+)*\/(?:sh|bash|zsh|dash))(?:\s|$)/;
function today() {
  const d = /* @__PURE__ */ new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function changedLine(changed) {
  return changed.length ? [`\u5DF2\u66F4\u65B0\uFF1A${changed.join("\u3001")}`] : [];
}
function dedupeAliases(list2) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const raw of list2) {
    const item = normalizeRef(raw);
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}
var ACCEPTED_LEGACY_KINDS = /* @__PURE__ */ new Set(["", "adr", "decision", "gotcha"]);
function record(root, a) {
  const rawKind = (a.kind ?? "").trim().toLowerCase();
  if (!ACCEPTED_LEGACY_KINDS.has(rawKind)) {
    throw new UserError(`\u672A\u77E5\u53C2\u6570 "${a.kind}"\u3002\u7528\u6CD5\uFF1Adocstrata record --title "<\u7ED3\u8BBA\u6807\u9898>" [--sources "<glob>"] [--recheck-when "<\u6761\u4EF6>"] [--supersedes <id>]`);
  }
  let body = a.body.trim();
  let title = a.title?.trim() ?? "";
  const h1 = /^#\s+(.+?)\s*(\n|$)/.exec(body);
  if (h1) {
    title ||= h1[1];
    body = body.slice(h1[0].length).trim();
  }
  if (!title) throw new UserError('\u7F3A\u5C11\u6807\u9898\uFF1A\u7528 --title\uFF0C\u6216\u8BA9\u6B63\u6587\u7B2C\u4E00\u884C\u662F "# \u6807\u9898"');
  if (!body) throw new UserError(`\u6B63\u6587\u4E3A\u7A7A\uFF1A\u6B63\u6587\u4ECE stdin \u4F20\u5165\uFF0C\u4F8B\u5982 docstrata record --title "\u2026" <<'EOF' \u2026 EOF`);
  if (a.recheckWhen && /[\r\n]/.test(a.recheckWhen)) {
    throw new UserError("--recheck-when \u4E0D\u80FD\u5305\u542B\u6362\u884C\uFF0C\u8BF7\u5199\u6210\u5355\u884C\u6761\u4EF6");
  }
  const entries = loadEntries(root);
  const legacyGotchas = legacyGotchaFiles(root);
  const replaced = [];
  const replacedIds = /* @__PURE__ */ new Set();
  for (const ref of a.supersedes) {
    if (rawKind === "gotcha" && legacyGotchas.length > 0 && /^\d+$/.test(ref.trim())) {
      throw new UserError(`\u5B58\u5728\u672A\u8FC1\u79FB\u7684 docs/gotchas/\uFF0C\u88F8\u6570\u5B57 "${ref}" \u6709\u6B67\u4E49\uFF1A\u8BF7\u4F7F\u7528\u5B8C\u6574\u7F16\u53F7\u5982 ADR-0001 \u6216\u8FC1\u5165\u540E\u7684 GOTCHA-0001 \u522B\u540D`);
    }
    const r = resolveEntry(entries, ref);
    if ("error" in r) throw new UserError(r.error);
    if (replacedIds.has(r.entry.id)) continue;
    replacedIds.add(r.entry.id);
    replaced.push(r.entry);
  }
  const inGit = isGitRepo(root);
  if (inGit) {
    for (const e of replaced) {
      if (isTracked(root, e.file) && isFileDirty(root, e.file)) {
        throw new UserError(`\u88AB\u53D6\u4EE3\u7684 ${e.id}\uFF08${e.file}\uFF09\u6709\u672A\u63D0\u4EA4\u6539\u52A8\uFF0C\u62D2\u7EDD\u76F4\u63A5\u5220\u9664\uFF1A\u8BF7\u5148\u63D0\u4EA4\u6216\u6E05\u7406\u8BE5\u6587\u4EF6\u6539\u52A8\u540E\u518D --supersedes`);
      }
    }
  }
  const remainingEntries = entries.filter((e) => !replacedIds.has(e.id));
  for (const alias of a.aliases) {
    const r = resolveEntry(remainingEntries, alias);
    if ("entry" in r) throw new UserError(`\u522B\u540D ${alias} \u5DF2\u88AB ${r.entry.id} \u4F7F\u7528`);
  }
  const inheritedAliases = dedupeAliases([
    ...a.aliases,
    ...replaced.flatMap((e) => [e.id, ...e.aliases])
  ]);
  const num = nextNumber(entries);
  const id = formatId(num);
  const file = `${ADR_DIR}/${String(num).padStart(4, "0")}-${a.slug ? slugify(a.slug) : slugify(title)}.md`;
  const data = {
    supersedes: replaced.map((e) => e.id),
    aliases: inheritedAliases,
    sources: a.sources,
    ...a.recheckWhen?.trim() ? { "recheck-when": a.recheckWhen.trim() } : {},
    created: today()
  };
  mkdirSync3(join8(root, ADR_DIR), { recursive: true });
  writeFileSync4(join8(root, file), renderNewEntry(data, title, body));
  const danglingRefs = [];
  for (const e of replaced) {
    const refs = referencesTo(root, e.file, replaced.map((x) => x.file));
    for (const r of refs.slice(0, 10)) danglingRefs.push(`  ${r.file}:${r.line}  ${r.text.slice(0, 80)}`);
    if (inGit && isTracked(root, e.file)) gitRemove(root, e.file);
    else if (existsSync8(join8(root, e.file))) unlinkSync(join8(root, e.file));
  }
  const lines = [`\u5DF2\u8BB0\u5F55 ${id}\uFF1A${file}`];
  if (replaced.length) {
    lines.push(`\u5DF2\u53D6\u4EE3\u5E76\u5220\u9664\uFF1A${replaced.map((e) => e.id).join("\u3001")}\uFF08\u5B83\u4EEC\u7684\u7F16\u53F7\u548C\u522B\u540D\u73B0\u5728\u6307\u5411 ${id}\uFF09`);
  }
  if (danglingRefs.length) {
    lines.push(`\u6CE8\u610F\uFF1A\u4EE5\u4E0B\u4F4D\u7F6E\u4ECD\u76F4\u63A5\u5F15\u7528\u4E86\u5DF2\u5220\u9664\u7684\u65E7\u6587\u4EF6\u540D\uFF0C\u8BF7\u6539\u4E3A\u6307\u5411 ${file}\uFF1A`, ...danglingRefs);
  }
  if (a.sources.length && inGit && matchFiles(root, a.sources).length === 0) {
    lines.push(`\u63D0\u793A\uFF1Asources \u6CA1\u6709\u5339\u914D\u5230\u4EFB\u4F55\u6587\u4EF6\uFF1A${a.sources.join(", ")}`);
  }
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root), { skipLegacyIndex: true })));
  const tips = lintProse(file, body).map((i) => `  [${i.rule}] ${i.message}`);
  const titleLength = [...title].length;
  const titleLimit = CJK_RE2.test(title) ? TITLE_MAX_CJK : TITLE_MAX_NON_CJK;
  if (titleLength > titleLimit) {
    const unit = titleLimit === TITLE_MAX_CJK ? "\u5B57" : "\u5B57\u7B26";
    tips.unshift(
      `  [title-length] \u6807\u9898 ${titleLength} ${unit}\uFF0C\u8D85\u8FC7 ${titleLimit} ${unit}\uFF1A\u6807\u9898\u4F1A\u8FDB\u5165 AGENTS.md \u6E05\u5355\u548C\u6587\u4EF6\u540D\uFF0C\u8BF7\u5199\u6210\u4E00\u53E5\u77ED\u7ED3\u8BBA`
    );
  }
  if (tips.length) lines.push("\u5199\u4F5C\u63D0\u793A\uFF1A", ...tips);
  return { out: lines.join("\n"), code: 0 };
}
function check(root, json, noWrite = false) {
  const inGit = isGitRepo(root);
  let changed = [];
  if (!noWrite) {
    const agentsAbs = join8(root, AGENTS_FILE);
    const hasAgents = existsSync8(agentsAbs) && hasValidGeneratedRegion(readFileSync7(agentsAbs, "utf8"));
    if (hasAgents) {
      changed = rebuildIndexes(root, loadEntries(root), { skipLegacyIndex: true });
    }
  }
  const report = runCheck(root, loadEntries(root), inGit, { verifyIndexSync: noWrite });
  const code = report.errors.length ? 1 : 0;
  if (json) return { out: JSON.stringify(reportJson(report), null, 2), code };
  return { out: [formatReport(report, inGit), ...changed.length ? ["", ...changedLine(changed)] : []].join("\n"), code };
}
function index(root) {
  const changed = rebuildIndexes(root, loadEntries(root), { ensureAgents: true });
  return { out: changed.length ? changedLine(changed).join("") : "\u7D22\u5F15\u5DF2\u662F\u6700\u65B0\u3002", code: 0 };
}
function docs(root, json) {
  const config = loadConfig(root);
  const items = scanDocsGovernance(root, config);
  if (json) return { out: JSON.stringify(items, null, 2), code: 0 };
  if (items.length === 0) return { out: "docs/ \u4E0B\u6682\u65E0\u5F85\u76D8\u70B9\u7684\u975E ADR \u6587\u6863\u3002", code: 0 };
  const bad = items.filter((i) => i.status !== "ok");
  const lines = [`docs/ \u6587\u6863\u76D8\u70B9\uFF1A\u5171 ${items.length} \u4EFD\uFF08\u5408\u89C4 ${items.length - bad.length}\uFF0C\u5F85\u6574\u7406 ${bad.length}\uFF09`, ""];
  const nameTag = config.docNaming === "zh" ? "\u9700\u4E2D\u6587\u547D\u540D" : config.docNaming === "ascii" ? "\u9700\u82F1\u6587\u547D\u540D" : "\u6587\u4EF6\u540D\u4E0D\u5408\u89C4";
  for (const item of items) {
    const tag = item.status === "ok" ? "OK" : item.status === "wrong-dir" ? "\u76EE\u5F55\u4E0D\u5408\u89C4" : nameTag;
    const titlePart = item.title ? ` \u2014 ${item.title}` : "";
    lines.push(`- [${tag}] ${item.file}\uFF08${item.lines} \u884C\uFF09${titlePart}`);
    if (item.reason) lines.push(`    ${item.reason}`);
  }
  return { out: lines.join("\n"), code: 0 };
}
var LEGACY = [
  {
    file: "docs/requirements.md",
    plan: '\u4ECD\u7136\u6709\u6548\u7684 "### D<n>" \u51B3\u7B56\u7528 record --alias D<n> \u8BB0\u6210 ADR\u3002\u5DF2\u7ECF\u88AB\u63A8\u7FFB\u7684\u51B3\u7B56\u5199\u8FDB\u53D6\u4EE3\u5B83\u7684 ADR\uFF0C\u65E7\u7684 D<n> \u4E5F\u4F20\u7ED9 --alias\u3002\u80CC\u666F\u3001\u76EE\u6807\u548C R<n> \u9700\u6C42\u5E76\u5165 docs/prd.md'
  },
  { file: "docs/dev.md", plan: "\u80FD\u5199\u8FDB\u4EE3\u7801\u7684\u5185\u5BB9\u5199\u6210\u6CE8\u91CA\u6216\u6D4B\u8BD5\u3002\u6EE1\u8DB3\u8BB0\u5F55\u6761\u4EF6\u7684\u51B3\u7B56\u3001\u88AB\u5426\u51B3\u7684\u65B9\u6848\u548C\u5B9E\u6D4B\u6570\u636E\u7528 record \u8BB0\u6210 ADR\uFF0C\u6570\u636E\u5E26\u4E0A\u65E5\u671F\u548C\u6837\u672C\u91CF\u3002\u5176\u4F59\u5185\u5BB9\u4E0D\u4FDD\u7559" },
  { file: "docs/wiki.md", plan: "\u5185\u5BB9\u53EF\u4EE5\u4ECE\u4EE3\u7801\u770B\u51FA\u6765\uFF0C\u4E0D\u8FC1\u79FB\uFF0C\u76F4\u63A5\u5F52\u6863" },
  { file: "docs/repo-wiki.md", plan: "\u5185\u5BB9\u53EF\u4EE5\u4ECE\u4EE3\u7801\u770B\u51FA\u6765\uFF0C\u4E0D\u8FC1\u79FB\uFF0C\u76F4\u63A5\u5F52\u6863" }
];
function legacyFiles(root) {
  const items = [...LEGACY];
  if (existsSync8(join8(root, INDEX_FILE)) && !hasValidGeneratedRegion(readFileSync7(join8(root, INDEX_FILE), "utf8"))) {
    items.push({ file: INDEX_FILE, plan: "\u624B\u5199\u7684\u7D22\u5F15\uFF0C\u76F4\u63A5\u5F52\u6863\u3002\u5F52\u6863\u540E\u7531 docstrata index \u91CD\u65B0\u751F\u6210" });
  }
  return items.filter((i) => existsSync8(join8(root, i.file))).map((i) => ({ ...i, lines: readFileSync7(join8(root, i.file), "utf8").split("\n").length }));
}
function hasClaudeImportLine(text) {
  let fence = false;
  for (const line of text.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    if (!fence && new RegExp(`^\\s*@${AGENTS_FILE.replace(".", "\\.")}\\s*$`).test(line)) return true;
  }
  return false;
}
function ensureClaudeBridge(root) {
  const claudePath = join8(root, "CLAUDE.md");
  try {
    const st = lstatSync3(claudePath);
    if (st.isSymbolicLink()) return "\u8DF3\u8FC7 CLAUDE.md\uFF1A\u68C0\u6D4B\u5230\u7B26\u53F7\u94FE\u63A5\uFF0C\u8BF7\u624B\u52A8\u786E\u8BA4\u5176\u6307\u5411 AGENTS.md";
  } catch {
  }
  if (!existsSync8(claudePath)) {
    writeFileSync4(claudePath, `@${AGENTS_FILE}
`);
    return "\u5DF2\u521B\u5EFA CLAUDE.md\uFF08\u6307\u5411 @AGENTS.md\uFF09";
  }
  const existing = readFileSync7(claudePath, "utf8");
  if (hasClaudeImportLine(existing)) return null;
  writeFileSync4(claudePath, `${existing.trimEnd()}

@${AGENTS_FILE}
`);
  return "\u5DF2\u66F4\u65B0 CLAUDE.md\uFF08\u8FFD\u52A0 @AGENTS.md \u5F15\u7528\uFF09";
}
function installPreCommitHook(root) {
  const HOOK_SNIPPET = hookSnippet();
  if (!isGitRepo(root)) return null;
  const hooksCfg = gitHooksPathConfig(root);
  if (hooksCfg === "/dev/null") {
    return "\u8DF3\u8FC7 pre-commit \u5B89\u88C5\uFF1A\u5F53\u524D\u4ED3\u5E93 core.hooksPath \u6307\u5411 /dev/null\uFF08\u5DF2\u7981\u7528\u94A9\u5B50\uFF09";
  }
  const hookFile = gitPath(root, "hooks/pre-commit");
  const commonDir = gitCommonDir(root);
  if (!hookFile || !commonDir) return null;
  const commonReal = realpathSync2(commonDir);
  const rootReal = realpathSync2(root);
  const hookDir = dirname2(hookFile);
  const hookDirReal = existsSync8(hookDir) ? realpathSync2(hookDir) : hookDir;
  const hookInRepo = hookDirReal === commonReal || hookDirReal.startsWith(commonReal + sep2) || hookDirReal === rootReal || hookDirReal.startsWith(rootReal + sep2);
  if (!hookInRepo) {
    return `\u8DF3\u8FC7 pre-commit \u5B89\u88C5\uFF1Acore.hooksPath \u6307\u5411\u4ED3\u5E93\u5916\u8DEF\u5F84\uFF08${hookFile}\uFF09\uFF0C\u8BF7\u624B\u52A8\u96C6\u6210 \`docstrata check --no-write\``;
  }
  mkdirSync3(dirname2(hookFile), { recursive: true });
  if (!existsSync8(hookFile)) {
    writeFileSync4(hookFile, `#!/bin/sh
${HOOK_SNIPPET}
`);
    chmodSync(hookFile, 493);
    return "\u5DF2\u5B89\u88C5 git pre-commit \u94A9\u5B50\uFF08\u63D0\u4EA4\u524D\u81EA\u52A8\u8FD0\u884C docstrata check --no-write\uFF09";
  }
  const st = lstatSync3(hookFile);
  if (st.isSymbolicLink()) return `\u8DF3\u8FC7 pre-commit \u5B89\u88C5\uFF1A${hookFile} \u662F\u7B26\u53F7\u94FE\u63A5\uFF0C\u8BF7\u624B\u52A8\u96C6\u6210 \`docstrata check --no-write\``;
  const existing = readFileSync7(hookFile, "utf8");
  if (existing.startsWith("#!") && !SHELL_SHEBANG_RE.test(existing)) {
    return `\u8DF3\u8FC7 pre-commit \u5B89\u88C5\uFF1A\u73B0\u6709\u94A9\u5B50\u4E0D\u662F POSIX shell \u811A\u672C\uFF08${existing.split("\n")[0]}\uFF09\uFF0C\u8BF7\u624B\u52A8\u8C03\u7528 \`docstrata check --no-write\``;
  }
  if ((st.mode & 73) === 0) {
    return "\u8DF3\u8FC7 pre-commit \u5B89\u88C5\uFF1A\u73B0\u6709\u94A9\u5B50\u6587\u4EF6\u672A\u542F\u7528\u53EF\u6267\u884C\u6743\u9650\uFF0C\u8BF7\u624B\u52A8\u542F\u7528\u5E76\u96C6\u6210 `docstrata check --no-write`";
  }
  const start = existing.indexOf(HOOK_BEGIN);
  const end = existing.indexOf(HOOK_END);
  let next;
  if (start !== -1 && end !== -1 && end >= start) {
    next = existing.slice(0, start) + HOOK_SNIPPET + existing.slice(end + HOOK_END.length);
  } else if (existing.startsWith("#!")) {
    const nl = existing.indexOf("\n");
    const shebang = nl === -1 ? existing : existing.slice(0, nl);
    const rest = nl === -1 ? "" : existing.slice(nl + 1);
    next = `${shebang}
${HOOK_SNIPPET}
${rest}`;
  } else {
    next = `#!/bin/sh
${HOOK_SNIPPET}
${existing}`;
  }
  if (next === existing) return null;
  writeFileSync4(hookFile, next);
  return "\u5DF2\u66F4\u65B0 git pre-commit \u94A9\u5B50\uFF08\u4FDD\u7559\u539F\u6709\u94A9\u5B50\u903B\u8F91\u4E0E\u6743\u9650\uFF09";
}
function init(root, opts = {}) {
  const lines = [];
  const created = writeDefaultConfig(root, opts.locale);
  const config = loadConfig(root);
  if (created) {
    lines.push("\u5DF2\u521B\u5EFA .docstrata/config.json");
  } else if (opts.locale && config.locale !== opts.locale) {
    lines.push(`.docstrata/config.json \u5DF2\u5B58\u5728\uFF0C\u672A\u8986\u76D6 locale\uFF08\u5F53\u524D\u4E3A ${config.locale}\uFF1B\u5982\u9700\u5207\u6362\u8BF7\u76F4\u63A5\u4FEE\u6539 .docstrata/config.json\uFF09`);
  } else {
    lines.push(".docstrata/config.json \u5DF2\u5B58\u5728");
  }
  const legacy = legacyFiles(root);
  const gotchas = legacyGotchaFiles(root);
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root), { ensureAgents: true, skipLegacyIndex: true })));
  const claudeMsg = ensureClaudeBridge(root);
  if (claudeMsg) lines.push(claudeMsg);
  const hookMsg = installPreCommitHook(root);
  if (hookMsg) lines.push(hookMsg);
  const unsorted = scanDocsGovernance(root, config).filter((d) => d.status !== "ok" && !legacy.some((l) => l.file === d.file));
  if (legacy.length === 0 && gotchas.length === 0 && unsorted.length === 0) {
    lines.push("\u521D\u59CB\u5316\u5B8C\u6210\u3002\u8BB0\u5F55\u6761\u4EF6\u548C\u5199\u6CD5\u89C1 AGENTS.md \u4E2D\u7684 docstrata \u533A\u6BB5\u3002");
    return { out: lines.join("\n"), code: 0 };
  }
  if (legacy.length > 0) {
    const total = legacy.reduce((n, i) => n + i.lines, 0);
    const summary = legacy.map((i) => `${i.file}\uFF08${i.lines} \u884C\uFF09`).join("\u3001");
    if (legacy.length <= config.autoMigrateMaxFiles && total <= config.autoMigrateMaxLines) {
      lines.push(`\u68C0\u6D4B\u5230\u65E7\u7248\u6587\u6863\uFF1A${summary}\u3002\u53EF\u4EE5\u6309\u4E0B\u9762\u7684\u8BA1\u5212\u8FC1\u79FB\uFF1A`, migratePlan(legacy));
    } else {
      lines.push(
        `\u68C0\u6D4B\u5230\u65E7\u7248\u6587\u6863\uFF1A${summary}\uFF0C\u5171 ${total} \u884C\uFF0C\u8D85\u8FC7\u4E86\u4E0D\u5FC5\u5148\u786E\u8BA4\u7684\u89C4\u6A21\uFF08${config.autoMigrateMaxFiles} \u4E2A\u6587\u4EF6 / ${config.autoMigrateMaxLines} \u884C\uFF09\u3002`,
        "\u5148\u5411\u7528\u6237\u8BF4\u660E\u89C4\u6A21\uFF0C\u5F97\u5230\u786E\u8BA4\u540E\u8FD0\u884C docstrata migrate \u67E5\u770B\u6BCF\u4E2A\u6587\u4EF6\u7684\u8BA1\u5212\u3002"
      );
    }
  }
  if (gotchas.length > 0) {
    lines.push(`\u68C0\u6D4B\u5230\u65E7\u76EE\u5F55 docs/gotchas/\uFF08${gotchas.length} \u6761\uFF09\uFF1A\u8BF7\u5E76\u5165 docs/adr/ \u540E\u5220\u9664 docs/gotchas/\u3002`);
  }
  if (unsorted.length > 0) {
    const label = config.docNaming === "zh" ? "\u5F85\u5F52\u7C7B\u6216\u9700\u4E2D\u6587\u547D\u540D\u7684\u6587\u6863" : config.docNaming === "ascii" ? "\u5F85\u5F52\u7C7B\u6216\u9700\u82F1\u6587\u547D\u540D\u7684\u6587\u6863" : "\u5F85\u5F52\u7C7B\u7684\u6587\u6863";
    lines.push(`\u68C0\u6D4B\u5230 ${unsorted.length} \u4EFD${label}\uFF1A\u8FD0\u884C docstrata docs \u67E5\u770B\u76D8\u70B9\u6E05\u5355\u3002`);
  }
  return { out: lines.join("\n"), code: 0 };
}
function migratePlan(legacy) {
  return [
    ...legacy.map((i, n) => `${n + 1}. ${i.file}\uFF08${i.lines} \u884C\uFF09\uFF1A${i.plan}`),
    "\u9010\u8282\u62C6\u5206\u65B9\u6CD5\u89C1 docstrata skill \u7684 references/migrate.md\u3002\u5148\u8FD0\u884C docstrata migrate --ledger <\u6587\u4EF6> \u751F\u6210\u53F0\u8D26\uFF0C\u9010\u8282\u62C6\u5206\u5E76\u586B\u53BB\u5411\uFF0C\u5B8C\u6210\u540E\u8FD0\u884C docstrata migrate --archive <\u6587\u4EF6> \u6838\u5BF9\u5E76\u5F52\u6863\uFF0C\u6700\u540E\u8FD0\u884C docstrata check\u3002"
  ].join("\n");
}
function migrate(root, archive, force) {
  if (!isInitialized(root)) throw new UserError("\u5148\u8FD0\u884C docstrata init");
  if (archive.length === 0) {
    const legacy = legacyFiles(root);
    if (legacy.length === 0) return { out: "\u6CA1\u6709\u9700\u8981\u8FC1\u79FB\u7684\u65E7\u7248\u6587\u6863\u3002", code: 0 };
    return { out: `\u8FC1\u79FB\u8BA1\u5212\uFF08\u9010\u6587\u4EF6\u3001\u9010\u8282\u6267\u884C\uFF09\uFF1A
${migratePlan(legacy)}`, code: 0 };
  }
  const entries = loadEntries(root);
  const activeEntries = entries.filter(isActive);
  const aliases = new Set(activeEntries.flatMap((e) => [e.id.toUpperCase(), ...e.aliases.map((a) => normalizeRef(a).toUpperCase())]));
  const checks = archive.map((file) => {
    if (!existsSync8(join8(root, file))) throw new UserError(`\u6587\u4EF6\u4E0D\u5B58\u5728\uFF1A${file}`);
    const ids = [...readFileSync7(join8(root, file), "utf8").matchAll(/^#{2,4}\s+(D\d+)\b/gm)].map((m) => m[1].toUpperCase());
    const missing = [...new Set(ids)].filter((id) => !aliases.has(id));
    const refs = file === INDEX_FILE ? [] : referencesTo(root, file, archive);
    const refList = refs.slice(0, REF_LIST_MAX).map((r) => `  ${r.file}:${r.line}  ${r.text.slice(0, 80)}`);
    if (refs.length > REF_LIST_MAX) refList.push(`  \u53E6\u6709 ${refs.length - REF_LIST_MAX} \u5904`);
    return { file, ids, missing, refs, refList, ledger: ledgerProblems(root, file, entries, archive) };
  });
  const problems = [];
  for (const { file, missing, refs, refList, ledger } of checks) {
    problems.push(...ledger);
    if (missing.length) problems.push(`${file} \u4E2D\u7684\u8FD9\u4E9B\u51B3\u7B56\u8FD8\u6CA1\u6709\u5BF9\u5E94\u7684 ADR\uFF08\u6309\u522B\u540D\u67E5\u627E\uFF09\uFF1A${missing.join("\u3001")}\u3002\u7528 --alias \u8BB0\u5F55\u5B83\u4EEC\u4E4B\u540E\u518D\u5F52\u6863\u3002`);
    if (refs.length) {
      problems.push(
        `${file} \u5F52\u6863\u540E\uFF0C\u8FD9\u4E9B\u4F4D\u7F6E\u7684\u5F15\u7528\u4F1A\u5931\u6548\uFF1A`,
        ...refList,
        `\u9010\u5904\u6539\u4E3A\u6307\u5411\u5BF9\u5E94\u7684 ADR\uFF0C\u6216\u8005\u6307\u5411\u5F52\u6863\u540E\u7684\u8DEF\u5F84 docs/archive/${basename4(file)}\uFF0C\u518D\u5F52\u6863\u3002`
      );
    }
  }
  if (problems.length && !force) throw new UserError([...problems, "\u786E\u8BA4\u4E0D\u5904\u7406\u65F6\u52A0 --force\u3002"].join("\n"));
  const lines = [];
  for (const { file, ids, missing, refs, refList, ledger } of checks) {
    mkdirSync3(join8(root, "docs/archive"), { recursive: true });
    let target = `docs/archive/${basename4(file)}`;
    if (existsSync8(join8(root, target))) target = target.replace(/\.md$/, `-${today()}.md`);
    if (isGitRepo(root) && isTracked(root, file)) gitMove(root, file, target);
    else renameSync(join8(root, file), join8(root, target));
    const uniq = new Set(ids).size;
    const coverage = uniq ? `\uFF1BD \u7F16\u53F7\u5DF2\u8FC1\u79FB ${uniq - missing.length}/${uniq}` : "";
    lines.push(`\u5DF2\u5F52\u6863 ${file} \u2192 ${target}${coverage}${missing.length ? `\uFF08--force \u8DF3\u8FC7\uFF1A${missing.join("\u3001")}\uFF09` : ""}`);
    if (ledger.length) lines.push("--force \u8DF3\u8FC7\u53F0\u8D26\u68C0\u67E5\uFF1A", ...ledger.map((s) => `  ${s}`));
    else if (needsLedger(file)) lines.push(`\u53F0\u8D26 ${ledgerPath(file)} \u4FDD\u7559\uFF0C\u8BB0\u5F55\u6BCF\u4E2A\u5355\u5143\u7684\u53BB\u5411`);
    if (refs.length) lines.push(`--force \u8DF3\u8FC7 ${refs.length} \u5904\u5931\u6548\u5F15\u7528\uFF1A`, ...refList);
  }
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root), { skipLegacyIndex: true })));
  return { out: lines.join("\n"), code: 0 };
}
function ledgerProblems(root, file, entries, batch) {
  if (!needsLedger(file)) return [];
  const path = ledgerPath(file);
  if (!existsSync8(join8(root, path))) return [`${file} \u6CA1\u6709\u8FC1\u79FB\u53F0\u8D26\uFF1A\u8FD0\u884C docstrata migrate --ledger ${file}\uFF0C\u62C6\u5206\u65F6\u9010\u884C\u586B\u53BB\u5411\u3002`];
  const r = checkLedger(root, file, readFileSync7(join8(root, path), "utf8"), entries, batch);
  const out = [];
  if (r.unfilled.length) {
    const shown = r.unfilled.slice(0, REF_LIST_MAX).join("\u3001");
    out.push(`${path} \u6709 ${r.unfilled.length}/${r.total} \u4E2A\u5355\u5143\u672A\u586B\u53BB\u5411\uFF1A${shown}${r.unfilled.length > REF_LIST_MAX ? "\u2026" : ""}`);
  }
  if (r.invalid.length) {
    out.push(`${path} \u6709 ${r.invalid.length} \u4E2A\u95EE\u9898\uFF1A`, ...r.invalid.slice(0, REF_LIST_MAX).map((s) => `  ${s}`));
  }
  return out;
}
function migrateLedger(root, files) {
  if (!isInitialized(root)) throw new UserError("\u5148\u8FD0\u884C docstrata init");
  if (files.length === 0) throw new UserError("\u7528\u6CD5\uFF1Adocstrata migrate --ledger <\u6587\u4EF6>...");
  for (const file of files) if (!existsSync8(join8(root, file))) throw new UserError(`\u6587\u4EF6\u4E0D\u5B58\u5728\uFF1A${file}`);
  const lines = [];
  for (const file of files) {
    const path = ledgerPath(file);
    if (!needsLedger(file)) lines.push(`${file} \u4E0D\u8FC1\u79FB\u5185\u5BB9\uFF0C\u76F4\u63A5 --archive\uFF0C\u4E0D\u9700\u8981\u53F0\u8D26\u3002`);
    else if (existsSync8(join8(root, path))) lines.push(`\u53F0\u8D26\u5DF2\u5B58\u5728\uFF0C\u672A\u8986\u76D6\uFF1A${path}`);
    else {
      const text = readFileSync7(join8(root, file), "utf8");
      mkdirSync3(join8(root, "docs/archive"), { recursive: true });
      writeFileSync4(join8(root, path), renderLedger(file, text));
      lines.push(`\u5DF2\u751F\u6210\u53F0\u8D26 ${path}\uFF08${units(text).length} \u4E2A\u5355\u5143\uFF09\u3002\u9010\u8282\u62C6\u5206\u5E76\u586B\u53BB\u5411\uFF0C\u586B\u5B8C\u518D --archive\u3002`);
    }
  }
  return { out: lines.join("\n"), code: 0 };
}

// src/hooks.ts
import { createHash } from "node:crypto";
import { existsSync as existsSync9, readFileSync as readFileSync8, writeFileSync as writeFileSync5 } from "node:fs";
import { join as join9 } from "node:path";
function projectRoot(input) {
  const cwd = input.cwd || process.cwd();
  const root = repoRoot(cwd) ?? cwd;
  return isInitialized(root) ? root : null;
}
function statePath(root, sessionId) {
  return join9(stateDir(root), `${sessionId.replace(/[^A-Za-z0-9_-]/g, "_") || "unknown"}.json`);
}
function loadState(file) {
  if (!existsSync9(file)) return null;
  try {
    const raw = JSON.parse(readFileSync8(file, "utf8"));
    if (!raw || typeof raw !== "object" || !raw.entryBodies || typeof raw.entryBodies !== "object" || Array.isArray(raw.entryBodies) || typeof raw.checkedHuman !== "number" || !Number.isFinite(raw.checkedHuman)) {
      return null;
    }
    return { entryBodies: raw.entryBodies, checkedHuman: raw.checkedHuman };
  } catch {
    return null;
  }
}
function saveState(file, state) {
  writeFileSync5(file, JSON.stringify(state, null, 2) + "\n");
}
function isHumanTurn(o) {
  if (o.type !== "user" || o.isMeta || o.isCompactSummary || o.isSidechain) return false;
  if (o.origin) return o.origin.kind === "human";
  const c = o.message?.content;
  let text = "";
  if (typeof c === "string") text = c;
  else if (Array.isArray(c) && !c.some((b) => b.type === "tool_result")) {
    text = c.filter((b) => b.type === "text").map((b) => b.text).join("");
  }
  const t = text.trimStart();
  return Boolean(t) && !t.startsWith("<") && !t.startsWith("[Request interrupted");
}
function asksForDecision(text) {
  if (/❓|\bQ\d+\b/.test(text)) return true;
  const options = new Set([...text.matchAll(/(?:^|\n)[\s>*_-]*(?:选项|方案)?\s*([A-E])[.、:：)）]/g)].map((m) => m[1]));
  if (options.size >= 2) return true;
  if (/[？?]/.test(text) && /推荐|建议|recommend/i.test(text)) return true;
  return text.split("\n").some((l) => /还是|\bor\b/.test(l) && /[？?][\s*]*$/.test(l));
}
function readTranscript(transcriptPath) {
  const summary = { humans: 0, decisionMoment: false };
  if (!transcriptPath || !existsSync9(transcriptPath)) return summary;
  let reply = "";
  let prevReply = "";
  let askedTool = false;
  for (const line of readFileSync8(transcriptPath, "utf8").split("\n")) {
    if (!line.includes('"user"') && !line.includes('"assistant"')) continue;
    let o;
    try {
      o = JSON.parse(line);
    } catch {
      continue;
    }
    if (o.type === "assistant" && !o.isSidechain && Array.isArray(o.message?.content)) {
      for (const b of o.message.content) {
        if (b.type === "text") reply += `${b.text}
`;
        if (b.type === "tool_use") {
          reply = "";
          if (b.name === "AskUserQuestion") askedTool = true;
        }
      }
    } else if (isHumanTurn(o)) {
      summary.humans++;
      prevReply = reply;
      reply = "";
      askedTool = false;
    }
  }
  summary.decisionMoment = askedTool || summary.humans > 0 && asksForDecision(prevReply);
  return summary;
}
function entryBodies(entries) {
  return Object.fromEntries(entries.map((e) => [e.id, createHash("sha1").update(e.body).digest("hex").slice(0, 12)]));
}
function stop(input) {
  if (input.agent_id) return null;
  const root = projectRoot(input);
  if (!root) return null;
  const config = loadConfig(root);
  if (config.stopHook === "off") return null;
  const entries = loadEntries(root);
  const file = statePath(root, input.session_id ?? "unknown");
  const bodies = entryBodies(entries);
  const { humans, decisionMoment } = readTranscript(input.transcript_path);
  const state = loadState(file);
  if (!state) {
    saveState(file, { entryBodies: bodies, checkedHuman: humans });
    return null;
  }
  const recorded = Object.entries(bodies).some(([id, hash]) => state.entryBodies[id] !== hash);
  const askRecord = decisionMoment && humans !== state.checkedHuman && !recorded;
  state.entryBodies = bodies;
  state.checkedHuman = humans;
  saveState(file, state);
  if (input.stop_hook_active || !askRecord) return null;
  const reason = "[docstrata] \u4E0A\u4E00\u8F6E\u8BF7\u7528\u6237\u505A\u4E86\u9009\u62E9\uFF0C\u7528\u6237\u5DF2\u7ECF\u56DE\u7B54\uFF0C\u672C\u8F6E\u8FD8\u6CA1\u6709\u65B0\u589E\u6216\u6539\u5199 ADR\u3002\u5982\u679C\u5B9A\u4E0B\u4E86\u5173\u952E\u4E14\u4EE3\u7801\u91CC\u770B\u4E0D\u51FA\u6765\u7684\u53D6\u820D\uFF0C\u8FD0\u884C `docstrata record` \u8BB0\u8FDB `docs/adr/`\uFF1B\u5982\u679C\u53EA\u662F\u5C40\u90E8\u8C03\u6574\u5DF2\u6709\u7ED3\u8BBA\uFF0C\u76F4\u63A5\u6539\u5199\u539F ADR \u6B63\u6587\uFF1B\u5982\u679C\u8FD8\u6CA1\u5B9A\u4E0B\u6765\uFF0C\u76F4\u63A5\u7ED3\u675F\u5373\u53EF\u3002";
  if (config.stopHook === "report") return { systemMessage: reason };
  return { decision: "block", reason };
}

// src/cli.ts
var HELP = `docstrata\uFF1A\u628A\u4EE3\u7801\u91CC\u770B\u4E0D\u51FA\u6765\u7684\u51B3\u7B56\u8BB0\u6210 docs/adr/ \u4E0B\u7684 ADR\uFF0C\u628A ADR \u6E05\u5355\u5199\u8FDB AGENTS.md\uFF0C\u5E76\u68C0\u67E5 docs/ \u7684\u76EE\u5F55\u548C\u6587\u4EF6\u540D\u3002

\u65E5\u5E38\u8BB0\u5F55\uFF1A
  record --title "<\u7ED3\u8BBA\u6807\u9898>" [--sources "<glob>"] [--recheck-when "<\u91CD\u67E5\u6761\u4EF6>"] [--supersedes <id>] [--alias <\u65E7\u7F16\u53F7>]
                         \u6B63\u6587\u4ECE stdin \u4F20\u5165\u3002--supersedes \u8BB0\u4E00\u6761\u65B0 ADR \u53D6\u4EE3\u65E7\u7684\uFF0C\u5E76\u5220\u9664\u65E7\u6587\u4EF6

\u521D\u59CB\u5316\u4E0E\u68C0\u67E5\uFF1A
  init [--locale <zh|en>]
                         \u521B\u5EFA\u914D\u7F6E\uFF0C\u628A ADR \u6E05\u5355\u5199\u8FDB AGENTS.md\uFF0C\u8BA9 CLAUDE.md \u5F15\u7528\u5B83\uFF0C\u5E76\u5B89\u88C5 git pre-commit \u94A9\u5B50
  check [--json] [--no-write]
                         \u68C0\u67E5 ADR \u7684\u683C\u5F0F\u3001\u5B9E\u9A8C\u6570\u636E\u662F\u5426\u5E26\u6761\u4EF6\u3001\u5931\u6548\u94FE\u63A5\u3001AGENTS.md \u6E05\u5355\uFF0C\u4EE5\u53CA docs/ \u7684\u76EE\u5F55\u548C\u6587\u4EF6\u540D\u3002
                         --no-write \u53EA\u68C0\u67E5\u4E0D\u5199\u6587\u4EF6\uFF0C\u4F9B pre-commit \u4F7F\u7528
  docs [--json]          \u5217\u51FA docs/ \u4E0B\u76EE\u5F55\u6216\u6587\u4EF6\u540D\u4E0D\u7B26\u5408\u89C4\u5219\u7684\u6587\u6863\uFF0C\u4E0D\u4FEE\u6539\u6587\u4EF6
  index                  \u91CD\u65B0\u751F\u6210 docs/INDEX.md\u3001docs/adr/README.md \u548C AGENTS.md \u4E2D\u7684 docstrata \u533A\u6BB5
  migrate [--ledger <\u6587\u4EF6>...] [--archive <\u6587\u4EF6>...] [--force]
                         \u8FC1\u79FB\u65E7\u7248\u6587\u6863\uFF1A\u4E0D\u5E26\u53C2\u6570\u65F6\u5217\u51FA\u8BA1\u5212\uFF0C--ledger \u751F\u6210\u53F0\u8D26\uFF0C--archive \u6838\u5BF9\u540E\u5F52\u6863

\u53EF\u9009 hook\uFF08\u9ED8\u8BA4\u5173\u95ED\uFF0C\u89C1 .docstrata/config.json \u7684 stopHook\uFF09\uFF1A
  hook stop              \u8BFB\u53D6 Claude Code Stop hook \u7684 stdin JSON

\u901A\u7528\u53C2\u6570\uFF1A
  --cwd <\u76EE\u5F55>           \u5728\u6307\u5B9A\u76EE\u5F55\u6240\u5728\u7684\u9879\u76EE\u4E0A\u8FD0\u884C\uFF08\u9ED8\u8BA4\u5F53\u524D\u76EE\u5F55\uFF09`;
var BOOLEAN_FLAGS = /* @__PURE__ */ new Set(["json", "force", "help", "no-write"]);
function parseArgs(argv) {
  const positional = [];
  const flags = /* @__PURE__ */ new Map();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      positional.push(a);
      continue;
    }
    const eq = a.indexOf("=");
    const name = eq === -1 ? a.slice(2) : a.slice(2, eq);
    let value = eq === -1 ? void 0 : a.slice(eq + 1);
    if (value === void 0 && !BOOLEAN_FLAGS.has(name)) {
      const next = argv[i + 1];
      if (next === void 0 || next.startsWith("--")) {
        throw new UserError(`\u9009\u9879 --${name} \u7F3A\u5C11\u53C2\u6570\u503C\uFF08\u5982\u9700\u4F20\u4EE5 -- \u5F00\u5934\u7684\u503C\u8BF7\u7528 --${name}=<\u503C>\uFF09`);
      }
      value = argv[++i];
    }
    flags.set(name, [...flags.get(name) ?? [], value ?? "true"]);
  }
  return { positional, flags };
}
function list(args, name) {
  return (args.flags.get(name) ?? []).flatMap((v) => v.split(",")).map((s) => s.trim()).filter(Boolean);
}
function one(args, name) {
  return args.flags.get(name)?.at(-1);
}
function readStdin() {
  if (process.stdin.isTTY) return "";
  try {
    return readFileSync9(0, "utf8");
  } catch {
    return "";
  }
}
function runHook(event) {
  try {
    const raw = readStdin();
    const input = raw.trim() ? JSON.parse(raw) : {};
    if (event === "stop") {
      const result = stop(input);
      if (result) process.stdout.write(JSON.stringify(result) + "\n");
    } else {
      process.stderr.write(`docstrata: \u672A\u77E5\u6216\u5DF2\u505C\u7528\u7684 hook \u4E8B\u4EF6 ${event}
`);
    }
  } catch (e) {
    process.stderr.write(`docstrata hook ${event} \u51FA\u9519\uFF08\u5DF2\u653E\u884C\uFF09\uFF1A${e.message}
`);
  }
}
function main(argv) {
  const args = parseArgs(argv);
  const [cmd, ...rest] = args.positional;
  if (!cmd || cmd === "help" || args.flags.has("help")) return { out: HELP, code: 0 };
  if (cmd === "hook") {
    runHook(rest[0]);
    return null;
  }
  const cwd = one(args, "cwd") ?? process.cwd();
  const root = repoRoot(cwd) ?? cwd;
  switch (cmd) {
    case "record":
      if (args.flags.has("status")) {
        throw new UserError("--status \u5DF2\u53D6\u6D88\uFF1Adocs/adr/ \u4E2D\u7684\u6587\u4EF6\u90FD\u662F\u73B0\u5728\u6709\u6548\u7684\u7ED3\u8BBA\u3002\u8FD8\u6CA1\u6709\u5B9A\u4E0B\u6765\u7684\u60F3\u6CD5\u4E0D\u8BB0\u5F55\uFF0C\u5B9A\u4E0B\u6765\u4E4B\u540E\u518D\u8FD0\u884C docstrata record");
      }
      return record(root, {
        kind: rest[0] ?? "",
        title: one(args, "title"),
        body: readStdin(),
        sources: list(args, "sources"),
        recheckWhen: one(args, "recheck-when"),
        supersedes: list(args, "supersedes"),
        aliases: list(args, "alias"),
        slug: one(args, "slug")
      });
    case "check":
      return check(root, args.flags.has("json"), args.flags.has("no-write"));
    case "docs":
      return docs(root, args.flags.has("json"));
    case "index":
      return index(root);
    case "init": {
      const locale = one(args, "locale");
      if (locale !== void 0 && !isLocale(locale)) {
        throw new UserError(`--locale \u5FC5\u987B\u662F zh \u6216 en\uFF0C\u6536\u5230\uFF1A"${locale}"`);
      }
      return init(root, { locale });
    }
    case "migrate":
      if (args.flags.has("ledger")) return migrateLedger(root, list(args, "ledger").concat(rest));
      return migrate(root, list(args, "archive").concat(args.flags.has("archive") ? rest : []), args.flags.has("force"));
    default:
      throw new UserError(`\u672A\u77E5\u547D\u4EE4\uFF1A${cmd}

${HELP}`);
  }
}
try {
  const result = main(process.argv.slice(2));
  if (result) {
    process.stdout.write(result.out + "\n");
    process.exitCode = result.code;
  }
} catch (e) {
  if (e instanceof UserError || e instanceof ConfigError) {
    process.stderr.write(`docstrata: ${e.message}
`);
    process.exitCode = 2;
  } else {
    throw e;
  }
}
