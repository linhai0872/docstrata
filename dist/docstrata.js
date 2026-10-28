#!/usr/bin/env node

// src/cli.ts
import { readFileSync as readFileSync8 } from "node:fs";

// src/commands.ts
import { existsSync as existsSync8, mkdirSync as mkdirSync3, readFileSync as readFileSync6, renameSync, writeFileSync as writeFileSync4 } from "node:fs";
import { basename as basename3, join as join8 } from "node:path";

// src/check.ts
import { existsSync as existsSync5, readdirSync as readdirSync3, readFileSync as readFileSync4 } from "node:fs";
import { join as join5 } from "node:path";

// src/entries.ts
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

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
var KIND_INFO = {
  decision: { dir: "docs/adr", prefix: "ADR", label: "\u51B3\u7B56" },
  gotcha: { dir: "docs/gotchas", prefix: "GOTCHA", label: "\u8E29\u5751" }
};
var KINDS = Object.keys(KIND_INFO);
var STATUSES = ["proposed", "accepted", "deprecated", "superseded"];
var ACTIVE_STATUSES = /* @__PURE__ */ new Set(["proposed", "accepted"]);
var FILE_RE = /^(\d{4})-(.+)\.md$/;
var FIELD_ORDER = ["status", "superseded-by", "supersedes", "amended-by", "amends", "aliases", "sources", "sources-hash", "verified-at", "created"];
function formatId(kind, num) {
  return `${KIND_INFO[kind].prefix}-${String(num).padStart(4, "0")}`;
}
function normalizeRef(ref) {
  const m = /^(ADR|GOTCHA)-?(\d+)$/i.exec(ref.trim());
  if (!m) return ref.trim();
  const kind = m[1].toUpperCase() === "ADR" ? "decision" : "gotcha";
  return formatId(kind, Number(m[2]));
}
function loadEntries(root) {
  const entries = [];
  for (const kind of KINDS) {
    const dir = join(root, KIND_INFO[kind].dir);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) {
      const m = FILE_RE.exec(name);
      if (!m) continue;
      const file = `${KIND_INFO[kind].dir}/${name}`;
      entries.push(parseEntry(kind, Number(m[1]), file, readFileSync(join(root, file), "utf8")));
    }
  }
  return entries;
}
function parseEntry(kind, num, file, text) {
  const { data, hasFrontmatter, body } = parseDoc(text);
  const title = /^#\s+(.+?)\s*$/m.exec(body)?.[1] ?? "";
  let status = asString(data.status).toLowerCase();
  let supersededBy = asString(data["superseded-by"]);
  if (!status) {
    const line = /^\**Status\**:\s*(.+)$/im.exec(body)?.[1] ?? "";
    status = /^\w+/.exec(line.toLowerCase())?.[0] ?? "accepted";
    supersededBy ||= /superseded by\s+(ADR-?\d+)/i.exec(line)?.[1] ?? "";
  }
  return {
    kind,
    id: formatId(kind, num),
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
    amends: asList(data.amends).map(normalizeRef),
    amendedBy: asList(data["amended-by"]).map(normalizeRef),
    verifiedAt: asString(data["verified-at"]),
    sourcesHash: asString(data["sources-hash"])
  };
}
function resolveEntry(entries, ref) {
  const norm = normalizeRef(ref);
  const byId = entries.find((e) => e.id === norm);
  if (byId) return { entry: byId };
  const lower = ref.trim().toLowerCase();
  const byAlias = entries.filter((e) => e.aliases.some((a) => a.toLowerCase() === lower));
  if (byAlias.length === 1) return { entry: byAlias[0] };
  if (byAlias.length > 1) return { error: `\u522B\u540D ${ref} \u5BF9\u5E94\u591A\u4E2A\u6761\u76EE\uFF1A${byAlias.map((e) => e.id).join("\u3001")}` };
  if (/^\d+$/.test(ref.trim())) {
    const byNum = entries.filter((e) => e.num === Number(ref));
    if (byNum.length === 1) return { entry: byNum[0] };
    if (byNum.length > 1) return { error: `\u7F16\u53F7 ${ref} \u6709\u6B67\u4E49\uFF1A${byNum.map((e) => e.id).join("\u3001")}` };
  }
  return { error: `\u627E\u4E0D\u5230\u6761\u76EE\uFF1A${ref}` };
}
function amendersOf(entries, e) {
  const ids = /* @__PURE__ */ new Set([...e.amendedBy, ...entries.filter((x) => x.amends.includes(e.id)).map((x) => x.id)]);
  return [...ids].sort();
}
function nextNumber(entries, kind) {
  return Math.max(0, ...entries.filter((e) => e.kind === kind).map((e) => e.num)) + 1;
}
function slugify(title) {
  const slug = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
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
function updateFrontmatter(root, entry, patch) {
  const data = orderData({ ...entry.data, ...patch });
  const body = entry.hasFrontmatter ? entry.body : `
${entry.body}`;
  writeFileSync(join(root, entry.file), serializeFrontmatter(data) + body);
}

// src/git.ts
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync as existsSync2 } from "node:fs";
import { join as join2 } from "node:path";
function git(root, args, input) {
  return execFileSync("git", args, {
    cwd: root,
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024
  });
}
function repoRoot(cwd) {
  try {
    return git(cwd, ["rev-parse", "--show-toplevel"]).trim();
  } catch {
    return null;
  }
}
function isGitRepo(root) {
  return repoRoot(root) !== null;
}
function headCommit(root) {
  try {
    return git(root, ["rev-parse", "--short", "HEAD"]).trim();
  } catch {
    return null;
  }
}
function isTracked(root, file) {
  try {
    git(root, ["ls-files", "--error-unmatch", "--", file]);
    return true;
  } catch {
    return false;
  }
}
function gitMove(root, from, to) {
  git(root, ["mv", "--", from, to]);
}
function matchFiles(root, globs) {
  if (globs.length === 0) return [];
  const out = git(root, ["ls-files", "-z", "-co", "--exclude-standard", "--", ...globs.map((g) => `:(glob)${g}`)]);
  const files = new Set(out.split("\0").filter((f) => f && existsSync2(join2(root, f))));
  return [...files].sort();
}
function sourcesHash(root, globs) {
  const files = matchFiles(root, globs);
  if (files.length === 0) return "empty";
  const blobs = git(root, ["hash-object", "--stdin-paths"], files.join("\n") + "\n").trim().split("\n");
  const h = createHash("sha256");
  files.forEach((f, i) => h.update(`${f} ${blobs[i]}
`));
  return h.digest("hex").slice(0, 12);
}

// src/index-gen.ts
import { existsSync as existsSync3, mkdirSync, readdirSync as readdirSync2, readFileSync as readFileSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join3 } from "node:path";
var BEGIN = "<!-- docstrata:begin \u4EE5\u4E0B\u7531 docstrata index \u751F\u6210\uFF0C\u624B\u6539\u4F1A\u88AB\u8986\u76D6 -->";
var END = "<!-- docstrata:end -->";
var INDEX_FILE = "docs/INDEX.md";
var README_HEAD = {
  decision: "# \u51B3\u7B56\uFF08ADR\uFF09\n\n\u7528\u6237\u62CD\u677F\u7684\u53D6\u820D\u4E0E\u88AB\u5426\u65B9\u6848\u3002\u683C\u5F0F\u517C\u5BB9 Matt Pocock \u7684 ADR\u3002\n",
  gotcha: "# \u8E29\u5751\n\n\u5B9E\u73B0\u4E2D\u8E29\u8FC7\u7684\u5751\uFF1A\u73B0\u8C61\u3001\u539F\u56E0\u3001\u6B63\u786E\u505A\u6CD5\u3002\n"
};
var INDEX_HEAD = "# INDEX\n\n\u672C\u9879\u76EE\u7684 context \u5165\u53E3\u3002\u51B3\u7B56\u4E0E\u8E29\u5751\u4E00\u6761\u4E00\u4E2A\u6587\u4EF6\uFF1B\u6539\u52A8\u67D0\u6761\u76EE sources \u8986\u76D6\u7684\u4EE3\u7801\u524D\uFF0C\u5148\u6253\u5F00\u8BE5\u6761\u76EE\u3002\n";
function replaceGenerated(existing, head, generated) {
  const region = `${BEGIN}

${generated.trim()}

${END}
`;
  if (existing === null) return `${head}
${region}`;
  const start = existing.indexOf("<!-- docstrata:begin");
  const end = existing.indexOf(END);
  if (start === -1 || end === -1 || end < start) return `${existing.trimEnd()}

${region}`;
  return existing.slice(0, start) + region + existing.slice(end + END.length).replace(/^\n+/, "");
}
function writeIfChanged(root, file, content) {
  const abs = join3(root, file);
  const old = existsSync3(abs) ? readFileSync2(abs, "utf8") : null;
  if (old === content) return false;
  writeFileSync2(abs, content);
  return true;
}
function sourceHint(e) {
  if (e.sources.length === 0) return "";
  const more = e.sources.length > 1 ? ` +${e.sources.length - 1}` : "";
  return ` \xB7 \`${e.sources[0]}\`${more}`;
}
function amendHint(entries, e) {
  const by = amendersOf(entries, e);
  return by.length ? ` \xB7 \u90E8\u5206\u4FEE\u8BA2\uFF1A${by.join("\u3001")}` : "";
}
function readmeLine(entries, e) {
  const name = e.file.split("/").pop();
  const parts = [`[${e.id}](${name}) ${e.title || "\uFF08\u7F3A\u6807\u9898\uFF09"}${amendHint(entries, e)}`, e.status];
  if (e.supersededBy) parts.push(`\u2192 ${e.supersededBy}`);
  if (e.aliases.length) parts.push(`\u522B\u540D ${e.aliases.join("\u3001")}`);
  return `- ${parts.join(" \xB7 ")}${sourceHint(e)}`;
}
function renderReadme(kind, entries) {
  const list2 = entries.filter((e) => e.kind === kind);
  const active = list2.filter((e) => ACTIVE_STATUSES.has(e.status)).length;
  if (list2.length === 0) return "\u6682\u65E0\u6761\u76EE\u3002";
  return [`\u6709\u6548 ${active} \u6761\uFF0C\u5171 ${list2.length} \u6761\u3002`, "", ...list2.map((e) => readmeLine(entries, e))].join("\n");
}
function otherDocs(root) {
  const docs = [];
  const docsDir = join3(root, "docs");
  if (existsSync3(docsDir)) {
    for (const name of readdirSync2(docsDir).sort()) {
      if (name.endsWith(".md") && name !== "INDEX.md") docs.push(`- [${name}](${name})`);
    }
  }
  for (const name of ["GLOSSARY.md", "GLOSSARY-MAP.md", "CONTEXT.md"]) {
    if (existsSync3(join3(root, name))) docs.push(`- [${name}](../${name})`);
  }
  return docs;
}
function locationLines(active) {
  const byPath = /* @__PURE__ */ new Map();
  for (const e of active) for (const s of e.sources) byPath.set(s, [...byPath.get(s) ?? [], e.id]);
  const byDir = /* @__PURE__ */ new Map();
  for (const [path, ids] of [...byPath].sort(([a], [b]) => a.localeCompare(b))) {
    const cut = path.lastIndexOf("/") + 1;
    const dir = path.slice(0, cut);
    byDir.set(dir, [...byDir.get(dir) ?? [], [path.slice(cut), ids]]);
  }
  const out = [];
  for (const [dir, items] of byDir) {
    if (items.length === 1) out.push(`- \`${dir}${items[0][0]}\`\uFF1A${items[0][1].join("\u3001")}`);
    else out.push(`- \`${dir}\``, ...items.map(([name, ids]) => `  - \`${name}\`\uFF1A${ids.join("\u3001")}`));
  }
  return out;
}
function renderIndex(root, entries) {
  const out = [];
  const activeAll = entries.filter((e) => ACTIVE_STATUSES.has(e.status));
  for (const kind of KINDS) {
    const { dir, label } = KIND_INFO[kind];
    const rel = dir.replace(/^docs\//, "");
    const all = entries.filter((e) => e.kind === kind);
    const active = all.filter((e) => ACTIVE_STATUSES.has(e.status));
    out.push(`## ${label} \xB7 ${rel}/\uFF08\u6709\u6548 ${active.length}\uFF0C\u5171 ${all.length}\uFF09`, "");
    if (active.length === 0) out.push("\u6682\u65E0\u6709\u6548\u6761\u76EE\u3002");
    const located2 = kind === "gotcha" ? active.filter((e) => e.sources.length) : [];
    for (const e of active.filter((x) => !located2.includes(x))) {
      out.push(`- [${e.id}](${rel}/${e.file.split("/").pop()}) ${e.title}${amendHint(entries, e)}`);
    }
    if (located2.length) out.push(`- \u53E6\u6709 ${located2.length} \u6761\u6709 sources\uFF0C\u5217\u5728"\u6309\u4EE3\u7801\u4F4D\u7F6E"\uFF1B\u6309\u73B0\u8C61\u67E5\u627E\u65F6\u641C ${rel}/ \u4E0B\u7684\u6807\u9898`);
    if (all.length > active.length) {
      out.push(`- \u5DF2\u53D6\u4EE3\u6216\u5E9F\u5F03\u7684 ${all.length - active.length} \u6761\u89C1 [${rel}/README.md](${rel}/README.md)`);
    }
    out.push("");
  }
  const located = locationLines(activeAll);
  if (located.length) out.push("## \u6309\u4EE3\u7801\u4F4D\u7F6E \xB7 \u6539\u52A8\u8FD9\u4E9B\u6587\u4EF6\u524D\uFF0C\u5148\u6253\u5F00\u5BF9\u5E94\u6761\u76EE", "", ...located, "");
  const docs = otherDocs(root);
  if (docs.length) out.push("## \u5176\u4ED6\u6587\u6863", "", ...docs);
  return out.join("\n");
}
function rebuildIndexes(root, entries) {
  const changed = [];
  for (const kind of KINDS) {
    const file = `${KIND_INFO[kind].dir}/README.md`;
    mkdirSync(join3(root, KIND_INFO[kind].dir), { recursive: true });
    const abs2 = join3(root, file);
    const old2 = existsSync3(abs2) ? readFileSync2(abs2, "utf8") : null;
    if (writeIfChanged(root, file, replaceGenerated(old2, README_HEAD[kind], renderReadme(kind, entries)))) changed.push(file);
  }
  const abs = join3(root, INDEX_FILE);
  const old = existsSync3(abs) ? readFileSync2(abs, "utf8") : null;
  if (writeIfChanged(root, INDEX_FILE, replaceGenerated(old, INDEX_HEAD, renderIndex(root, entries)))) changed.push(INDEX_FILE);
  return changed;
}
function compactIndex(index2) {
  return [
    "\u6761\u76EE\u6587\u4EF6\uFF1Adocs/adr/<\u7F16\u53F7>-*.md\u3001docs/gotchas/<\u7F16\u53F7>-*.md\u3002",
    "",
    index2.replace(/<!-- docstrata:(begin|end)[^>]*-->\n?/g, "").replace(/\[((?:ADR|GOTCHA)-\d{4})\]\([^)]*\)/g, "$1").trim()
  ].join("\n");
}
function readIndex(root) {
  const abs = join3(root, INDEX_FILE);
  return existsSync3(abs) ? readFileSync2(abs, "utf8") : null;
}

// src/lint.ts
var LABELS = /* @__PURE__ */ new Set(["\u63A8\u65AD", "\u672A\u786E\u8BA4", "\u8FC7\u671F"]);
var LEGACY_LABELS = { \u5F85\u786E\u8BA4: "\u672A\u786E\u8BA4" };
var LABEL_RE = /\[([\u4e00-\u9fff]{2,5})(?:[:：][^\]]*)?\](?![([])/g;
var OPEN_LIST_RE = /、[^。；;\n]{0,40}?(等等|之类|(?<![幂平相对同均高初中上])等)(?=[。；;，,）)]|$)/;
var HEDGE_RE = /可能|大概|也许|似乎|或许|应该是|估计/;
var VAGUE_VERB_RE = /(进行|加以|予以)(?=[\u4e00-\u9fff])/;
var SENTENCE_MAX = 90;
var GENERATED_BEGIN = "<!-- docstrata:begin";
var GENERATED_END = "<!-- docstrata:end";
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
    contentLines++;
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
      for (const s of line.replace(/^\s*([-*]|\d+\.)\s+/, "").split(/[。！？；!?;]/)) {
        const chars = [...s.trim()];
        if (chars.length > SENTENCE_MAX) {
          warn(i, "long-sentence", `\u53E5\u5B50 ${chars.length} \u5B57\uFF08"${chars.slice(0, 20).join("")}\u2026"\uFF09\uFF0C\u8D85\u8FC7 ${SENTENCE_MAX} \u5B57\uFF1A\u62C6\u6210\u4E00\u53E5\u4E00\u4E8B`);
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
      message: `\u6B63\u6587 ${contentLines} \u884C\uFF0C\u8D85\u8FC7 ${opts.maxLines} \u884C\u4E0A\u9650\uFF1A\u62C6\u5206\uFF0C\u6216\u628A\u7EC6\u8282\u79FB\u5230\u4EE3\u7801\u6CE8\u91CA\u548C sources`
    });
  }
  return issues;
}

// src/refs.ts
import { execFileSync as execFileSync2 } from "node:child_process";
import { existsSync as existsSync4, readFileSync as readFileSync3 } from "node:fs";
import { basename, dirname, join as join4, posix } from "node:path";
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
    readFileSync3(join4(root, file), "utf8").split("\n").forEach((line, i) => {
      if (/^\s*(```|~~~)/.test(line)) fence = !fence;
      if (fence || /^\s*(```|~~~)/.test(line)) return;
      for (const t of linkTargets(line)) {
        const p = localTarget(t);
        const path = p && resolveFrom(file, p);
        if (path && !existsSync4(join4(root, path))) missing.push({ file, line: i + 1, text: t, path });
      }
    });
  }
  const ignored = ignoredPaths(root, [...new Set(missing.map((m) => m.path.replace(/\/$/, "")))].filter((p) => !p.startsWith("..")));
  return missing.filter((m) => !ignored.has(m.path.replace(/\/$/, ""))).map(({ file, line, text }) => ({ file, line, text }));
}
function inGeneratedRegion(root, file, line) {
  if (!file.endsWith(".md")) return false;
  const lines = readFileSync3(join4(root, file), "utf8").split("\n");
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

// src/stale.ts
function freshness(root, entry, inGit) {
  if (!ACTIVE_STATUSES.has(entry.status)) return "inactive";
  if (entry.sources.length === 0) return "no-sources";
  if (!inGit) return "no-git";
  if (!entry.sourcesHash) return "unverified";
  return sourcesHash(root, entry.sources) === entry.sourcesHash ? "fresh" : "stale";
}
function freshnessMap(root, entries, inGit) {
  return new Map(entries.map((e) => [e.id, freshness(root, e, inGit)]));
}
function idsWith(map, state) {
  return [...map].filter(([, f]) => f === state).map(([id]) => id);
}

// src/check.ts
var MAX_LINES = { decision: 40, gotcha: 30 };
var INDEX_MAX_CHARS = 8e3;
function runCheck(root, entries, inGit) {
  const errors = [];
  const warnings = [];
  const err = (file, rule, message) => errors.push({ level: "error", file, rule, message });
  const warn = (file, rule, message, line) => warnings.push({ level: "warning", file, rule, message, line });
  const byId = /* @__PURE__ */ new Map();
  for (const e of entries) {
    const dup = byId.get(e.id);
    if (dup) err(e.file, "duplicate-id", `\u7F16\u53F7\u4E0E ${dup.file} \u91CD\u590D\uFF08${e.id}\uFF09\uFF0C\u6539\u5176\u4E2D\u4E00\u4E2A\u6587\u4EF6\u7684\u7F16\u53F7`);
    else byId.set(e.id, e);
  }
  const allAliases = new Map(entries.flatMap((e) => e.aliases.map((a) => [a.toLowerCase(), e.id])));
  const aliasOwner = /* @__PURE__ */ new Map();
  for (const e of entries) {
    if (!e.title) err(e.file, "title", '\u7F3A\u5C11 "# \u6807\u9898" \u884C');
    if (!STATUSES.includes(e.status)) {
      err(e.file, "status", `status "${e.status}" \u4E0D\u5728\u8BCD\u8868\u5185\uFF08${STATUSES.join(" / ")}\uFF09`);
    }
    for (const a of e.aliases) {
      const key = a.toLowerCase();
      const owner = aliasOwner.get(key);
      if (owner && owner !== e.id) err(e.file, "alias", `\u522B\u540D ${a} \u5DF2\u88AB ${owner} \u4F7F\u7528`);
      if (byId.has(a.toUpperCase())) err(e.file, "alias", `\u522B\u540D ${a} \u4E0E\u6761\u76EE\u7F16\u53F7\u51B2\u7A81`);
      aliasOwner.set(key, e.id);
    }
    if (e.supersededBy) {
      const next = byId.get(e.supersededBy);
      if (!next) err(e.file, "supersede", `superseded-by \u6307\u5411\u4E0D\u5B58\u5728\u7684 ${e.supersededBy}`);
      else if (!next.supersedes.includes(e.id)) warn(e.file, "supersede", `${e.supersededBy} \u7684 supersedes \u672A\u5217\u51FA ${e.id}`);
      if (e.status !== "superseded") warn(e.file, "supersede", `\u6709 superseded-by \u4F46 status \u662F ${e.status}`);
    } else if (e.status === "superseded") {
      warn(e.file, "supersede", "status \u662F superseded\uFF0C\u4F46\u6CA1\u6709 superseded-by");
    }
    for (const prev of e.supersedes) {
      if (!byId.has(prev)) err(e.file, "supersede", `supersedes \u6307\u5411\u4E0D\u5B58\u5728\u7684 ${prev}`);
    }
    for (const prev of e.amends) {
      const old = byId.get(prev);
      if (!old) err(e.file, "amend", `amends \u6307\u5411\u4E0D\u5B58\u5728\u7684 ${prev}`);
      else if (!old.amendedBy.includes(e.id)) warn(old.file, "amend", `${e.id} \u7684 amends \u5217\u51FA\u4E86\u672C\u6761\uFF0C\u4F46\u672C\u6761 amended-by \u672A\u5217\u51FA ${e.id}`);
    }
    for (const next of e.amendedBy) {
      const by = byId.get(next);
      if (!by) err(e.file, "amend", `amended-by \u6307\u5411\u4E0D\u5B58\u5728\u7684 ${next}`);
      else if (!by.amends.includes(e.id)) warn(e.file, "amend", `amended-by \u5217\u51FA\u4E86 ${next}\uFF0C\u4F46 ${next} \u7684 amends \u672A\u5217\u51FA\u672C\u6761`);
    }
    if (inGit && e.sources.length && ACTIVE_STATUSES.has(e.status) && matchFiles(root, e.sources).length === 0) {
      warn(e.file, "sources", `sources \u6CA1\u6709\u5339\u914D\u5230\u4EFB\u4F55\u6587\u4EF6\uFF1A${e.sources.join(", ")}`);
    }
    const text = readFileSync4(join5(root, e.file), "utf8");
    const offset = text.split("\n").length - e.body.split("\n").length;
    warnings.push(...lintProse(e.file, e.body.replace(/^#\s+.*$/m, ""), { maxLines: MAX_LINES[e.kind], lineOffset: offset }));
    if (ACTIVE_STATUSES.has(e.status)) {
      const fix = "\u63A8\u7FFB\u5B83\u7684\u6761\u76EE\u4E0A\u7528 amends \u6307\u5411\u672C\u6761\uFF08record --amends\uFF09\uFF0C\u5E76\u5220\u6389\u8FD9\u53E5\u6CE8\u91CA";
      const later = /* @__PURE__ */ new Set();
      let firstLine = 0;
      e.body.split("\n").forEach((raw, i) => {
        const line = raw.replace(/`[^`]*`/g, "");
        if (line.includes("[\u8FC7\u671F]")) {
          warn(e.file, "stale-note", `\u6709\u6548\u6761\u76EE\u6B63\u6587\u91CC\u6709 [\u8FC7\u671F] \u6CE8\u91CA\uFF1A\u8BFB\u8005\u53EA\u770B\u6807\u9898\u4F1A\u8BEF\u4EE5\u4E3A\u6574\u6761\u4ECD\u6210\u7ACB\u3002${fix}`, offset + i + 1);
          return;
        }
        for (const ref of entryRefs(line, allAliases)) {
          const target = byId.get(ref);
          if (target && target.kind === e.kind && target.num > e.num && !later.has(ref)) {
            later.add(ref);
            firstLine ||= offset + i + 1;
          }
        }
      });
      if (later.size) {
        const ids = [...later].join("\u3001");
        warn(e.file, "stale-note", `\u6B63\u6587\u5F15\u7528\u4E86\u66F4\u665A\u7684\u6761\u76EE ${ids}\uFF1A\u6761\u76EE\u5199\u4E0B\u65F6\u4E0D\u77E5\u9053\u4E4B\u540E\u7684\u51B3\u7B56\uFF0C\u8FD9\u591A\u534A\u662F\u4E8B\u540E\u8865\u7684\u8BF4\u660E\u3002\u82E5\u5B83\u4EEC\u6539\u53D8\u4E86\u672C\u6761\u7ED3\u8BBA\uFF0C${fix}\uFF1B\u82E5\u53EA\u662F\u8865\u7684\u6307\u9488\uFF0C\u5220\u6389\u5B83\uFF0C\u7531\u65B0\u6761\u76EE\u5F15\u7528\u672C\u6761`, firstLine);
      }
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
  for (const file of proseDocs(root)) {
    const text = readFileSync4(join5(root, file), "utf8");
    warnings.push(...lintProse(file, text));
    const injected = file === INDEX_FILE ? compactIndex(text).length : 0;
    if (injected > INDEX_MAX_CHARS) {
      warn(file, "length", `INDEX \u6CE8\u5165\u7248 ${injected} \u5B57\u7B26\uFF0C\u8D85\u8FC7 ${INDEX_MAX_CHARS}\uFF1A\u4F1A\u8BDD\u5F00\u59CB\u6CE8\u5165\u65F6\u4F1A\u88AB\u622A\u65AD\uFF0C\u7CBE\u7B80\u624B\u5199\u90E8\u5206\u6216\u7F29\u77ED\u6761\u76EE\u6807\u9898`);
    }
  }
  if (inGit) {
    for (const r of brokenLinks(root)) warn(r.file, "broken-link", `\u94FE\u63A5\u6307\u5411\u4E0D\u5B58\u5728\u7684\u6587\u4EF6\uFF1A${r.text}`, r.line);
  }
  return { entries, freshness: freshnessMap(root, entries, inGit), errors, warnings };
}
function entryRefs(line, aliases) {
  const refs = [...line.matchAll(/\b(?:ADR|GOTCHA)-\d{4}\b/g)].map((m) => m[0]);
  for (const m of line.matchAll(/[A-Za-z][\w.-]*\d/g)) {
    const owner = aliases.get(m[0].toLowerCase());
    if (owner) refs.push(owner);
  }
  return refs;
}
function proseDocs(root) {
  const dir = join5(root, "docs");
  if (!existsSync5(dir)) return [];
  return readdirSync3(dir).filter((n) => n.endsWith(".md")).sort().map((n) => `docs/${n}`);
}
function formatReport(r, inGit) {
  const lines = [];
  const count = (k) => r.entries.filter((e) => e.kind === k).length;
  lines.push(`docstrata check\uFF1A${r.entries.length} \u6761\u6761\u76EE\uFF08\u51B3\u7B56 ${count("decision")}\uFF0C\u8E29\u5751 ${count("gotcha")}\uFF09`);
  if (!inGit) lines.push("\u4E0D\u662F git \u4ED3\u5E93\uFF1A\u8DF3\u8FC7\u8FC7\u671F\u68C0\u6D4B\u3002");
  const section = (title, items) => {
    if (items.length === 0) return;
    lines.push("", `${title}\uFF08${items.length}\uFF09`, ...items.map((s) => `  ${s}`));
  };
  const loc = (i) => i.line ? `${i.file}:${i.line}` : i.file;
  const pick = (f) => r.entries.filter((e) => r.freshness.get(e.id) === f);
  const entryLine = (e) => `${e.id} ${e.title} \xB7 ${e.file}`;
  section("\u9519\u8BEF", r.errors.map((i) => `${loc(i)}  ${i.message}`));
  section("\u8FC7\u671F \u2014 \u590D\u6838\u540E\u8FD0\u884C docstrata verify <id>\uFF1B\u6574\u6761\u4E0D\u6210\u7ACB\u7528 record --supersedes <id> \u53D6\u4EE3\uFF0C\u90E8\u5206\u4E0D\u6210\u7ACB\u7528 record --amends <id>", pick("stale").map(entryLine));
  section("\u672A\u6838\u5B9E \u2014 \u6709 sources \u4F46\u6CA1\u6709\u6838\u5B9E\u8BB0\u5F55\uFF0C\u590D\u6838\u540E\u8FD0\u884C docstrata verify <id>", pick("unverified").map(entryLine));
  const noSources = pick("no-sources");
  if (noSources.length) lines.push("", `\u65E0 sources\uFF0C\u4E0D\u53C2\u4E0E\u8FC7\u671F\u68C0\u6D4B\uFF08${noSources.length}\uFF09\uFF1A${noSources.map((e) => e.id).join("\u3001")}`);
  const broken = r.warnings.filter((i) => i.rule === "broken-link");
  section("\u65AD\u94FE \u2014 \u6539\u4E3A\u6307\u5411\u73B0\u6709\u6587\u4EF6\uFF1B\u65E7\u6587\u6863\u5DF2\u5F52\u6863\u7684\u6307\u5411 docs/archive/ \u4E0B\u7684\u540C\u540D\u6587\u4EF6", broken.map((i) => `${loc(i)}  ${i.message}`));
  section("\u5199\u4F5C\u63D0\u793A", r.warnings.filter((i) => i.rule !== "broken-link").map((i) => `${loc(i)}  [${i.rule}] ${i.message}`));
  if (r.errors.length === 0 && r.warnings.length === 0 && pick("stale").length === 0) lines.push("", "\u6CA1\u6709\u95EE\u9898\u3002");
  return lines.join("\n");
}
function reportJson(r) {
  const pick = (f) => r.entries.filter((e) => r.freshness.get(e.id) === f).map((e) => e.id);
  return {
    entries: r.entries.map((e) => ({ id: e.id, kind: e.kind, title: e.title, status: e.status, file: e.file, freshness: r.freshness.get(e.id) })),
    stale: pick("stale"),
    unverified: pick("unverified"),
    noSources: pick("no-sources"),
    errors: r.errors,
    warnings: r.warnings
  };
}

// src/config.ts
import { existsSync as existsSync6, mkdirSync as mkdirSync2, readFileSync as readFileSync5, writeFileSync as writeFileSync3 } from "node:fs";
import { join as join6 } from "node:path";
var DEFAULT_CONFIG = {
  stopHook: "block",
  autoMigrateMaxFiles: 5,
  autoMigrateMaxLines: 300
};
var CONFIG_FILE = ".docstrata/config.json";
function isInitialized(root) {
  return existsSync6(join6(root, CONFIG_FILE));
}
function loadConfig(root) {
  const file = join6(root, CONFIG_FILE);
  if (!existsSync6(file)) return { ...DEFAULT_CONFIG };
  try {
    return { ...DEFAULT_CONFIG, ...JSON.parse(readFileSync5(file, "utf8")) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}
function writeDefaultConfig(root) {
  const file = join6(root, CONFIG_FILE);
  if (existsSync6(file)) return false;
  mkdirSync2(join6(root, ".docstrata"), { recursive: true });
  writeFileSync3(file, JSON.stringify(DEFAULT_CONFIG, null, 2) + "\n");
  return true;
}
function stateDir(root) {
  const dir = join6(root, ".docstrata", "state");
  if (!existsSync6(dir)) {
    mkdirSync2(dir, { recursive: true });
    writeFileSync3(join6(dir, ".gitignore"), "*\n");
  }
  return dir;
}

// src/ledger.ts
import { existsSync as existsSync7 } from "node:fs";
import { basename as basename2, join as join7 } from "node:path";
var NO_LEDGER = /* @__PURE__ */ new Set(["wiki.md", "repo-wiki.md", "INDEX.md"]);
function needsLedger(file) {
  return !NO_LEDGER.has(basename2(file));
}
function ledgerPath(file) {
  return `docs/archive/${basename2(file).replace(/\.md$/, "")}.map.md`;
}
function units(text) {
  const out = [];
  let fence = false;
  text.split("\n").forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    if (fence) return;
    const heading = /^#{1,6}\s/.test(l);
    const item = /^([-*+]|\d+[.)])\s/.test(l) && !/^[-*+]\s+\*\*[^*]+\*\*\s*[：:]/.test(l);
    if (heading || item) out.push({ line: i + 1, text: l.trim() });
  });
  if (out.length === 0 && text.trim()) out.push({ line: 1, text: text.trim().split("\n")[0] });
  return out;
}
function renderLedger(file, text) {
  const rows = units(text).map((u) => {
    const s = u.text.replace(/→/g, "->");
    return `- L${u.line} ${s.length > 60 ? `${s.slice(0, 60)}\u2026` : s} \u2192 `;
  });
  return [
    `# \u8FC1\u79FB\u53F0\u8D26\uFF1A${file}`,
    "",
    `\u8FC1\u79FB\u65F6\u5728\u6BCF\u884C \u2192 \u4E4B\u540E\u586B\u8FD9\u4E2A\u5355\u5143\u7684\u53BB\u5411\u3002\`docstrata migrate --archive ${file}\` \u5F52\u6863\u524D\u9010\u884C\u6821\u9A8C\uFF0C\u6709\u672A\u586B\u6216\u65E0\u6548\u7684\u53BB\u5411\u5C31\u62D2\u7EDD\u5F52\u6863\u3002\u53BB\u5411\u5199\u6CD5\uFF1A`,
    "",
    "- \u6761\u76EE\u7F16\u53F7\u6216\u522B\u540D\uFF1A`ADR-0012`\u3001`GOTCHA-0003`\u3001`D12`\uFF0C\u591A\u4E2A\u7528\u9017\u53F7\u5206\u9694",
    "- \u6587\u4EF6\u8DEF\u5F84\uFF1A`docs/prd.md`\uFF0C\u53EF\u5E26\u7AE0\u8282\uFF0C\u4F8B\u5982 `docs/prd.md#\u9700\u6C42`",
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
function checkLedger(root, file, ledger, entries) {
  const known = new Set(entries.flatMap((e) => [e.id, ...e.aliases.map((a) => a.toUpperCase())]));
  const self = /* @__PURE__ */ new Set([file, `docs/archive/${basename2(file)}`]);
  const result = { total: 0, unfilled: [], invalid: [] };
  let prev = "";
  for (const row of ledger.split("\n")) {
    const m = row.match(/^\s*- L(\d+) [^→]*→(.*)$/);
    if (!m) continue;
    result.total++;
    const at = `L${m[1]}`;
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
    for (const token of dest.split(/[,，、]/).map((t) => t.replace(/`/g, "").trim()).filter(Boolean)) {
      const path = token.split("#")[0];
      if (known.has(token.toUpperCase())) continue;
      if (self.has(path)) result.invalid.push(`${at} ${token}\uFF08\u53BB\u5411\u4E0D\u80FD\u662F\u88AB\u5F52\u6863\u7684\u6587\u4EF6\u672C\u8EAB\uFF09`);
      else if (!path || !existsSync7(join7(root, path))) result.invalid.push(`${at} ${token}\uFF08\u4E0D\u662F\u73B0\u6709\u6761\u76EE\uFF0C\u4E5F\u4E0D\u662F\u73B0\u6709\u6587\u4EF6\uFF09`);
    }
  }
  return result;
}

// src/commands.ts
var UserError = class extends Error {
};
var REF_LIST_MAX = 30;
function today() {
  const d = /* @__PURE__ */ new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function verifiedFields(root, sources) {
  if (!isGitRepo(root)) return {};
  return {
    "verified-at": headCommit(root) ?? "",
    "sources-hash": sources.length ? sourcesHash(root, sources) : ""
  };
}
function changedLine(changed) {
  return changed.length ? [`\u5DF2\u66F4\u65B0\u7D22\u5F15\uFF1A${changed.join("\u3001")}`] : [];
}
function record(root, a) {
  if (a.kind !== "decision" && a.kind !== "gotcha") throw new UserError('\u7528\u6CD5\uFF1Adocstrata record decision|gotcha --title "<\u6807\u9898>"\uFF0C\u6B63\u6587\u4ECE stdin \u4F20\u5165');
  const kind = a.kind;
  let body = a.body.trim();
  let title = a.title?.trim() ?? "";
  const h1 = /^#\s+(.+?)\s*(\n|$)/.exec(body);
  if (h1) {
    title ||= h1[1];
    body = body.slice(h1[0].length).trim();
  }
  if (!title) throw new UserError('\u7F3A\u5C11\u6807\u9898\uFF1A\u7528 --title\uFF0C\u6216\u8BA9\u6B63\u6587\u7B2C\u4E00\u884C\u662F "# \u6807\u9898"');
  if (!body) throw new UserError(`\u6B63\u6587\u4E3A\u7A7A\uFF1A\u6B63\u6587\u4ECE stdin \u4F20\u5165\uFF0C\u4F8B\u5982 docstrata record decision --title "\u2026" <<'EOF' \u2026 EOF`);
  const status = a.status ?? "accepted";
  if (!ACTIVE_STATUSES.has(status)) throw new UserError("--status \u53EA\u80FD\u662F accepted \u6216 proposed");
  const entries = loadEntries(root);
  const replaced = [];
  for (const ref of a.supersedes) {
    const r = resolveEntry(entries, ref);
    if ("error" in r) throw new UserError(r.error);
    if (!ACTIVE_STATUSES.has(r.entry.status)) {
      throw new UserError(`${r.entry.id} \u72B6\u6001\u662F ${r.entry.status}\uFF0C\u4E0D\u80FD\u518D\u88AB\u53D6\u4EE3${r.entry.supersededBy ? `\uFF1B\u53D6\u4EE3\u5B83\u7684\u662F ${r.entry.supersededBy}` : ""}`);
    }
    replaced.push(r.entry);
  }
  const amended = [];
  for (const ref of a.amends) {
    const r = resolveEntry(entries, ref);
    if ("error" in r) throw new UserError(r.error);
    if (!ACTIVE_STATUSES.has(r.entry.status)) throw new UserError(`${r.entry.id} \u72B6\u6001\u662F ${r.entry.status}\uFF0C\u5DF2\u5931\u6548\uFF0C\u4E0D\u9700\u8981\u518D\u4FEE\u8BA2`);
    amended.push(r.entry);
  }
  for (const alias of a.aliases) {
    const r = resolveEntry(entries, alias);
    if ("entry" in r) throw new UserError(`\u522B\u540D ${alias} \u5DF2\u88AB ${r.entry.id} \u4F7F\u7528`);
  }
  const num = nextNumber(entries, kind);
  const id = formatId(kind, num);
  const file = `${KIND_INFO[kind].dir}/${String(num).padStart(4, "0")}-${a.slug ? slugify(a.slug) : slugify(title)}.md`;
  const data = {
    status,
    supersedes: replaced.map((e) => e.id),
    amends: amended.map((e) => e.id),
    aliases: a.aliases,
    sources: a.sources,
    ...verifiedFields(root, a.sources),
    created: today()
  };
  mkdirSync3(join8(root, KIND_INFO[kind].dir), { recursive: true });
  writeFileSync4(join8(root, file), renderNewEntry(data, title, body));
  for (const e of replaced) updateFrontmatter(root, e, { status: "superseded", "superseded-by": id });
  for (const e of amended) updateFrontmatter(root, e, { "amended-by": [...e.amendedBy, id] });
  const lines = [`\u5DF2\u8BB0\u5F55 ${id}\uFF1A${file}`];
  if (replaced.length) lines.push(`\u5DF2\u6807\u8BB0\u4E3A superseded\uFF1A${replaced.map((e) => e.id).join("\u3001")}`);
  if (amended.length) lines.push(`\u5DF2\u5728 ${amended.map((e) => e.id).join("\u3001")} \u8BB0\u4E0B\u88AB ${id} \u90E8\u5206\u4FEE\u8BA2\uFF08\u65E7\u6761\u76EE\u4ECD\u6709\u6548\uFF0C\u6B63\u6587\u4E0D\u6539\uFF09`);
  if (a.sources.length === 0) lines.push("\u63D0\u793A\uFF1A\u6CA1\u6709 --sources\uFF0C\u8FD9\u6761\u4E0D\u53C2\u4E0E\u8FC7\u671F\u68C0\u6D4B\u3002\u5BF9\u5E94\u4EE3\u7801\u660E\u786E\u65F6\u8865\u4E0A\uFF1Adocstrata verify " + id + ' --sources "<glob>"');
  else if (isGitRepo(root) && matchFiles(root, a.sources).length === 0) lines.push(`\u63D0\u793A\uFF1Asources \u6CA1\u6709\u5339\u914D\u5230\u4EFB\u4F55\u6587\u4EF6\uFF1A${a.sources.join(", ")}`);
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root))));
  const issues = lintProse(file, body);
  if (issues.length) lines.push("\u5199\u4F5C\u63D0\u793A\uFF1A", ...issues.map((i) => `  [${i.rule}] ${i.message}`));
  return { out: lines.join("\n"), code: 0 };
}
function verify(root, refs, sources) {
  if (refs.length === 0) throw new UserError('\u7528\u6CD5\uFF1Adocstrata verify <id>... [--sources "<glob>"]');
  if (sources.length && refs.length > 1) throw new UserError("--sources \u4E00\u6B21\u53EA\u80FD\u7528\u4E8E\u4E00\u4E2A\u6761\u76EE");
  if (!isGitRepo(root)) throw new UserError("\u4E0D\u662F git \u4ED3\u5E93\uFF1A\u8FC7\u671F\u68C0\u6D4B\u4E0D\u53EF\u7528\uFF0C\u65E0\u9700 verify");
  const entries = loadEntries(root);
  const lines = [];
  for (const ref of refs) {
    const r = resolveEntry(entries, ref);
    if ("error" in r) throw new UserError(r.error);
    const e = r.entry;
    const src = sources.length ? sources : e.sources;
    if (src.length === 0) throw new UserError(`${e.id} \u6CA1\u6709 sources\uFF1A\u7528 --sources "<glob>" \u8865\u4E0A\u5BF9\u5E94\u4EE3\u7801`);
    updateFrontmatter(root, e, { sources: src, ...verifiedFields(root, src) });
    lines.push(`\u5DF2\u6838\u5B9E ${e.id}\uFF08sources \u5339\u914D ${matchFiles(root, src).length} \u4E2A\u6587\u4EF6\uFF09`);
  }
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root))));
  return { out: lines.join("\n"), code: 0 };
}
function check(root, json) {
  const inGit = isGitRepo(root);
  const changed = rebuildIndexes(root, loadEntries(root));
  const report = runCheck(root, loadEntries(root), inGit);
  const code = report.errors.length ? 1 : 0;
  if (json) return { out: JSON.stringify(reportJson(report), null, 2), code };
  return { out: [formatReport(report, inGit), ...changed.length ? ["", ...changedLine(changed)] : []].join("\n"), code };
}
function index(root) {
  const changed = rebuildIndexes(root, loadEntries(root));
  return { out: changed.length ? changedLine(changed).join("") : "\u7D22\u5F15\u5DF2\u662F\u6700\u65B0\u3002", code: 0 };
}
var LEGACY = [
  {
    file: "docs/requirements.md",
    plan: '\u6BCF\u4E2A "### D<n>" \u51B3\u7B56 \u2192 record decision --alias D<n>\uFF08[\u8FC7\u671F] \u7684\u4E5F\u8FC1\u79FB\uFF0C\u518D\u7528 --supersedes \u63A5\u4E0A\u53D6\u4EE3\u5173\u7CFB\uFF09\uFF1BBackground / Goals / Non-goals \u2192 \u5E76\u5165 docs/prd.md\uFF1BR<n> \u9700\u6C42\u4E0E\u9A8C\u6536\u6807\u51C6 \u2192 docs/prd.md \u7684"\u9700\u6C42"\u8282\uFF0C\u4FDD\u7559\u7F16\u53F7\uFF1BConstraints \u6BCF\u6761 \u2192 record decision'
  },
  { file: "docs/dev.md", plan: '\u6BCF\u4E2A\u5751 \u2192 record gotcha\uFF08\u5E26 --sources\uFF09\uFF1B"\u5173\u952E\u5B9E\u73B0\u51B3\u7B56"\u7C7B \u2192 record decision\uFF1B\u4EE3\u7801\u80FD\u63A8\u51FA\u7684\u8BF4\u660E\u5220\u9664' },
  { file: "docs/wiki.md", plan: "\u4E0D\u8FC1\u79FB\uFF08\u4EE3\u7801\u80FD\u63A8\u51FA\uFF09\uFF0C\u76F4\u63A5\u5F52\u6863" },
  { file: "docs/repo-wiki.md", plan: "\u4E0D\u8FC1\u79FB\uFF08\u4EE3\u7801\u80FD\u63A8\u51FA\uFF09\uFF0C\u76F4\u63A5\u5F52\u6863" }
];
function hasGeneratedRegion(root, file) {
  return readFileSync6(join8(root, file), "utf8").includes("<!-- docstrata:begin");
}
function legacyFiles(root) {
  const items = [...LEGACY];
  if (existsSync8(join8(root, INDEX_FILE)) && !hasGeneratedRegion(root, INDEX_FILE)) {
    items.push({ file: INDEX_FILE, plan: "\u65E7\u683C\u5F0F INDEX\uFF1A\u5F52\u6863\uFF0C\u7531 docstrata index \u91CD\u65B0\u751F\u6210" });
  }
  return items.filter((i) => existsSync8(join8(root, i.file))).map((i) => ({ ...i, lines: readFileSync6(join8(root, i.file), "utf8").split("\n").length }));
}
function init(root) {
  const lines = [];
  lines.push(writeDefaultConfig(root) ? "\u5DF2\u521B\u5EFA .docstrata/config.json" : ".docstrata/config.json \u5DF2\u5B58\u5728");
  const legacy = legacyFiles(root);
  if (legacy.length === 0) {
    lines.push(...changedLine(rebuildIndexes(root, loadEntries(root))));
    lines.push("\u521D\u59CB\u5316\u5B8C\u6210\u3002\u4E4B\u540E\u7528\u6237\u62CD\u677F\u6216\u8E29\u5751\u65F6\u8FD0\u884C docstrata record\u3002");
    return { out: lines.join("\n"), code: 0 };
  }
  const config = loadConfig(root);
  const total = legacy.reduce((n, i) => n + i.lines, 0);
  const summary = legacy.map((i) => `${i.file}\uFF08${i.lines} \u884C\uFF09`).join("\u3001");
  if (legacy.length <= config.autoMigrateMaxFiles && total <= config.autoMigrateMaxLines) {
    lines.push(`\u68C0\u6D4B\u5230\u65E7 context\uFF1A${summary}\u3002\u89C4\u6A21\u5C0F\uFF0C\u73B0\u5728\u8F6C\u6362\uFF1A`, migratePlan(legacy));
  } else {
    lines.push(
      `\u68C0\u6D4B\u5230\u65E7 context\uFF1A${summary}\uFF0C\u5171 ${total} \u884C\uFF0C\u8D85\u8FC7\u81EA\u52A8\u8F6C\u6362\u4E0A\u9650\uFF08${config.autoMigrateMaxFiles} \u4E2A\u6587\u4EF6 / ${config.autoMigrateMaxLines} \u884C\uFF09\u3002`,
      "\u5148\u5411\u7528\u6237\u8BF4\u660E\u89C4\u6A21\u5E76\u786E\u8BA4\uFF0C\u518D\u8FD0\u884C docstrata migrate \u67E5\u770B\u9010\u6587\u4EF6\u8BA1\u5212\u3002"
    );
  }
  return { out: lines.join("\n"), code: 0 };
}
function migratePlan(legacy) {
  return [
    ...legacy.map((i, n) => `${n + 1}. ${i.file}\uFF08${i.lines} \u884C\uFF09\uFF1A${i.plan}`),
    "\u62C6\u5206\u65B9\u6CD5\u89C1 docstrata skill \u7684 references/migrate.md\u3002\u6BCF\u4E2A\u8981\u62C6\u5206\u7684\u6587\u4EF6\u5148\u8FD0\u884C docstrata migrate --ledger <\u6587\u4EF6> \u751F\u6210\u53F0\u8D26\uFF0C\u62C6\u5206\u65F6\u9010\u884C\u586B\u53BB\u5411\uFF0C\u5904\u7406\u5B8C\u8FD0\u884C docstrata migrate --archive <\u6587\u4EF6>\uFF0C\u5168\u90E8\u5B8C\u6210\u540E\u8FD0\u884C docstrata check\u3002"
  ].join("\n");
}
function migrate(root, archive, force) {
  if (!isInitialized(root)) throw new UserError("\u5148\u8FD0\u884C docstrata init");
  if (archive.length === 0) {
    const legacy = legacyFiles(root);
    if (legacy.length === 0) return { out: "\u6CA1\u6709\u9700\u8981\u8FC1\u79FB\u7684\u65E7 context\u3002", code: 0 };
    return { out: `\u8FC1\u79FB\u8BA1\u5212\uFF08\u9010\u6587\u4EF6\u6267\u884C\uFF09\uFF1A
${migratePlan(legacy)}`, code: 0 };
  }
  const entries = loadEntries(root);
  const aliases = new Set(entries.flatMap((e) => e.aliases.map((a) => a.toUpperCase())));
  const checks = archive.map((file) => {
    if (!existsSync8(join8(root, file))) throw new UserError(`\u6587\u4EF6\u4E0D\u5B58\u5728\uFF1A${file}`);
    const ids = [...readFileSync6(join8(root, file), "utf8").matchAll(/^#{2,4}\s+(D\d+)\b/gm)].map((m) => m[1].toUpperCase());
    const missing = [...new Set(ids)].filter((id) => !aliases.has(id));
    const refs = file === INDEX_FILE ? [] : referencesTo(root, file, archive);
    const refList = refs.slice(0, REF_LIST_MAX).map((r) => `  ${r.file}:${r.line}  ${r.text.slice(0, 80)}`);
    if (refs.length > REF_LIST_MAX) refList.push(`  \u53E6\u6709 ${refs.length - REF_LIST_MAX} \u5904`);
    return { file, ids, missing, refs, refList, ledger: ledgerProblems(root, file, entries) };
  });
  const problems = [];
  for (const { file, missing, refs, refList, ledger } of checks) {
    problems.push(...ledger);
    if (missing.length) problems.push(`${file} \u91CC\u8FD9\u4E9B\u51B3\u7B56\u8FD8\u6CA1\u6709\u5BF9\u5E94\u6761\u76EE\uFF08\u6309\u522B\u540D\u5339\u914D\uFF09\uFF1A${missing.join("\u3001")}\u3002\u8865\u5F55\u540E\u518D\u5F52\u6863\u3002`);
    if (refs.length) {
      problems.push(
        `${file} \u5F52\u6863\u540E\uFF0C\u8FD9\u4E9B\u4F4D\u7F6E\u7684\u5F15\u7528\u4F1A\u5931\u6548\uFF1A`,
        ...refList,
        `\u9010\u5904\u6539\u4E3A\u6307\u5411\u5BF9\u5E94\u6761\u76EE\uFF0C\u6216\u6307\u5411\u5F52\u6863\u8DEF\u5F84 docs/archive/${basename3(file)}\uFF0C\u518D\u5F52\u6863\u3002`
      );
    }
  }
  if (problems.length && !force) throw new UserError([...problems, "\u786E\u8BA4\u4E0D\u5904\u7406\u65F6\u52A0 --force\u3002"].join("\n"));
  const lines = [];
  for (const { file, ids, missing, refs, refList, ledger } of checks) {
    mkdirSync3(join8(root, "docs/archive"), { recursive: true });
    let target = `docs/archive/${basename3(file)}`;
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
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root))));
  return { out: lines.join("\n"), code: 0 };
}
function ledgerProblems(root, file, entries) {
  if (!needsLedger(file)) return [];
  const path = ledgerPath(file);
  if (!existsSync8(join8(root, path))) return [`${file} \u6CA1\u6709\u8FC1\u79FB\u53F0\u8D26\uFF1A\u8FD0\u884C docstrata migrate --ledger ${file}\uFF0C\u62C6\u5206\u65F6\u9010\u884C\u586B\u53BB\u5411\u3002`];
  const r = checkLedger(root, file, readFileSync6(join8(root, path), "utf8"), entries);
  const out = [];
  if (r.unfilled.length) {
    const shown = r.unfilled.slice(0, REF_LIST_MAX).join("\u3001");
    out.push(`${path} \u6709 ${r.unfilled.length}/${r.total} \u4E2A\u5355\u5143\u672A\u586B\u53BB\u5411\uFF1A${shown}${r.unfilled.length > REF_LIST_MAX ? "\u2026" : ""}`);
  }
  if (r.invalid.length) {
    out.push(`${path} \u6709 ${r.invalid.length} \u4E2A\u65E0\u6548\u53BB\u5411\uFF1A`, ...r.invalid.slice(0, REF_LIST_MAX).map((s) => `  ${s}`));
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
      const text = readFileSync6(join8(root, file), "utf8");
      mkdirSync3(join8(root, "docs/archive"), { recursive: true });
      writeFileSync4(join8(root, path), renderLedger(file, text));
      lines.push(`\u5DF2\u751F\u6210\u53F0\u8D26 ${path}\uFF08${units(text).length} \u4E2A\u5355\u5143\uFF09\u3002\u62C6\u5206\u65F6\u9010\u884C\u586B\u53BB\u5411\uFF0C\u586B\u5B8C\u518D --archive\u3002`);
    }
  }
  return { out: lines.join("\n"), code: 0 };
}

// src/hooks.ts
import { existsSync as existsSync9, readFileSync as readFileSync7, writeFileSync as writeFileSync5 } from "node:fs";
import { join as join9 } from "node:path";
var INJECT_MAX = 9e3;
var RULE = [
  "\u89C4\u5219\uFF1A\u7528\u6237\u62CD\u677F\u4E00\u4E2A\u53D6\u820D\u3001\u6216\u4F60\u8E29\u5230\u4E00\u4E2A\u4EE3\u7801\u91CC\u770B\u4E0D\u51FA\u6765\u7684\u5751\u65F6\uFF0C\u5F53\u573A\u8FD0\u884C",
  '`docstrata record decision|gotcha --title "<\u6807\u9898>" --sources "<glob>"`\uFF0C\u6B63\u6587\u4ECE stdin \u4F20\u5165\uFF08\u5199\u6CD5\u89C1 docstrata skill\uFF09\u3002',
  "\u6539\u52A8\u67D0\u6761\u76EE sources \u8986\u76D6\u7684\u4EE3\u7801\u540E\u590D\u6838\u8BE5\u6761\u76EE\uFF1A\u4ECD\u6210\u7ACB\u8FD0\u884C `docstrata verify <id>`\uFF1B\u4E0D\u6210\u7ACB\u7528 `record --supersedes <id>` \u5199\u65B0\u6761\u76EE\u53D6\u4EE3\uFF0C\u53EA\u6709\u90E8\u5206\u4E0D\u6210\u7ACB\u7528 `--amends <id>`\u3002"
].join("\n");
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
    return JSON.parse(readFileSync7(file, "utf8"));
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
  for (const line of readFileSync7(transcriptPath, "utf8").split("\n")) {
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
function initialState(root, entries, stale, input) {
  return {
    startHead: headCommit(root),
    startStale: stale,
    notified: [],
    entryIds: entries.map((e) => e.id),
    checkedHuman: readTranscript(input.transcript_path).humans
  };
}
function sessionStart(input) {
  const root = projectRoot(input);
  if (!root) return "";
  const entries = loadEntries(root);
  const inGit = isGitRepo(root);
  const stale = idsWith(freshnessMap(root, entries, inGit), "stale");
  const file = statePath(root, input.session_id ?? "unknown");
  if (!loadState(file)) saveState(file, initialState(root, entries, stale, input));
  const parts = ["[docstrata] \u672C\u9879\u76EE\u7528 docstrata \u7BA1\u7406\u51B3\u7B56\u4E0E\u8E29\u5751\u3002", RULE];
  if (stale.length) parts.push(`\u8FC7\u671F\u5F85\u590D\u6838\uFF1A${stale.join("\u3001")}\uFF08\u8FD0\u884C \`docstrata check\` \u67E5\u770B\u8BE6\u60C5\uFF09\u3002`);
  const index2 = readIndex(root);
  if (index2) parts.push("\u4EE5\u4E0B\u662F docs/INDEX.md\uFF1A", compactIndex(index2));
  const out = parts.join("\n\n");
  return out.length > INJECT_MAX ? `${out.slice(0, INJECT_MAX)}
\u2026\uFF08INDEX \u8FC7\u957F\u88AB\u622A\u65AD\uFF0C\u5B8C\u6574\u5185\u5BB9\u89C1 docs/INDEX.md\uFF09` : out;
}
function stop(input) {
  if (input.agent_id) return null;
  const root = projectRoot(input);
  if (!root) return null;
  const config = loadConfig(root);
  if (config.stopHook === "off") return null;
  const entries = loadEntries(root);
  const inGit = isGitRepo(root);
  const stale = idsWith(freshnessMap(root, entries, inGit), "stale");
  const file = statePath(root, input.session_id ?? "unknown");
  const state = loadState(file);
  if (!state) {
    saveState(file, initialState(root, entries, stale, input));
    return null;
  }
  const { humans, decisionMoment } = readTranscript(input.transcript_path);
  const ids = entries.map((e) => e.id);
  const recorded = ids.some((id) => !state.entryIds.includes(id));
  const askRecord = decisionMoment && humans !== state.checkedHuman && !recorded;
  state.entryIds = ids;
  state.checkedHuman = humans;
  if (input.stop_hook_active) {
    saveState(file, state);
    return null;
  }
  const newlyStale = stale.filter((id) => !state.startStale.includes(id) && !state.notified.includes(id));
  const items = [];
  if (newlyStale.length) {
    const list2 = entries.filter((e) => newlyStale.includes(e.id)).map((e) => `${e.id} ${e.title}\uFF08${e.file}\uFF09`);
    items.push(
      `\u672C\u4F1A\u8BDD\u7684\u6539\u52A8\u8BA9\u8FD9\u4E9B\u6761\u76EE\u8FC7\u671F\uFF1A${list2.join("\uFF1B")}\u3002\u9010\u6761\u6253\u5F00\u590D\u6838\uFF1A\u4ECD\u6210\u7ACB\u8FD0\u884C \`docstrata verify <id>\`\uFF1B\u4E0D\u6210\u7ACB\u7528 \`docstrata record ... --supersedes <id>\` \u5199\u65B0\u6761\u76EE\u53D6\u4EE3\uFF0C\u53EA\u6709\u90E8\u5206\u4E0D\u6210\u7ACB\u7528 \`--amends <id>\`\u3002`
    );
    state.notified.push(...newlyStale);
  }
  if (askRecord) {
    items.push(
      "\u4F60\u4E0A\u4E00\u8F6E\u8BF7\u7528\u6237\u505A\u4E86\u9009\u62E9\uFF0C\u7528\u6237\u5DF2\u56DE\u7B54\uFF0C\u672C\u8F6E\u6CA1\u6709\u65B0\u589E\u6761\u76EE\u3002\u7528\u6237\u7684\u56DE\u7B54\u82E5\u5B9A\u4E0B\u4E86\u4E00\u4E2A\u53D6\u820D\uFF0C\u7528 `docstrata record decision` \u8BB0\u4E0B\uFF08\u542B\u88AB\u5426\u65B9\u6848\uFF09\uFF1B\u82E5\u53EA\u662F\u540C\u610F\u6267\u884C\u3001\u6216\u8FD8\u6CA1\u5B9A\uFF0C\u76F4\u63A5\u7ED3\u675F\uFF0C\u4E0D\u5FC5\u8BF4\u660E\u3002"
    );
  }
  saveState(file, state);
  if (items.length === 0) return null;
  const reason = ["[docstrata] \u7ED3\u675F\u524D\u5904\u7406\uFF1A", ...items.map((s, i) => `${i + 1}. ${s}`)].join("\n");
  if (config.stopHook === "report") return { systemMessage: reason };
  if (newlyStale.length) return { decision: "block", reason };
  return { hookSpecificOutput: { hookEventName: "Stop", additionalContext: reason } };
}

// src/cli.ts
var HELP = `docstrata \u2014 \u9879\u76EE\u7EA7 context \u7BA1\u7406\uFF1A\u51B3\u7B56\u4E0E\u8E29\u5751\u4E00\u6761\u4E00\u4E2A\u6587\u4EF6\uFF0C\u7531\u786E\u5B9A\u6027\u68C0\u67E5\u4FDD\u6301\u65B0\u9C9C\u3002

agent \u65E5\u5E38\uFF1A
  record decision|gotcha --title "<\u6807\u9898>" [--sources "<glob>"] [--supersedes <id>] [--amends <id>] [--alias <\u65E7\u7F16\u53F7>]
                         \u6B63\u6587\u4ECE stdin \u4F20\u5165\uFF1B--supersedes \u6574\u6761\u53D6\u4EE3\uFF0C--amends \u90E8\u5206\u4FEE\u8BA2\uFF08\u65E7\u6761\u76EE\u4ECD\u6709\u6548\uFF09
  verify <id>... [--sources "<glob>"]    \u590D\u6838\u8FC7\u671F\u6761\u76EE\u540E\u5237\u65B0\u6838\u5B9E\u8BB0\u5F55

\u7528\u6237\u5076\u5C14\uFF1A
  init                     \u521D\u59CB\u5316\uFF0C\u68C0\u6D4B\u65E7 context
  check [--json]           \u6821\u9A8C\u6761\u76EE\u3001\u8FC7\u671F\u68C0\u6D4B\u3001\u5199\u4F5C lint\uFF0C\u5E76\u91CD\u5EFA\u7D22\u5F15
  index                    \u91CD\u5EFA docs/INDEX.md \u4E0E\u6761\u76EE\u76EE\u5F55 README
  migrate [--ledger <\u6587\u4EF6>...] [--archive <\u6587\u4EF6>...] [--force]
                           \u65E7 context \u8FC1\u79FB\u8BA1\u5212 / \u751F\u6210\u8FC1\u79FB\u53F0\u8D26 / \u6821\u9A8C\u53F0\u8D26\u540E\u5F52\u6863

hooks \u8C03\u7528\uFF1A
  hook session-start|stop  \u8BFB Claude Code hook \u7684 stdin JSON

\u901A\u7528\u53C2\u6570\uFF1A
  --cwd <\u76EE\u5F55>             \u5728\u6307\u5B9A\u76EE\u5F55\u6240\u5728\u7684\u9879\u76EE\u4E0A\u6267\u884C\uFF08\u9ED8\u8BA4\u5F53\u524D\u76EE\u5F55\uFF09`;
var BOOLEAN_FLAGS = /* @__PURE__ */ new Set(["json", "force", "help"]);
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
    if (value === void 0 && !BOOLEAN_FLAGS.has(name)) value = argv[++i] ?? "";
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
    return readFileSync8(0, "utf8");
  } catch {
    return "";
  }
}
function runHook(event) {
  try {
    const raw = readStdin();
    const input = raw.trim() ? JSON.parse(raw) : {};
    if (event === "session-start") {
      const out = sessionStart(input);
      if (out) process.stdout.write(out + "\n");
    } else if (event === "stop") {
      const result = stop(input);
      if (result) process.stdout.write(JSON.stringify(result) + "\n");
    } else {
      process.stderr.write(`docstrata: \u672A\u77E5 hook \u4E8B\u4EF6 ${event}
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
      return record(root, {
        kind: rest[0] ?? "",
        title: one(args, "title"),
        body: readStdin(),
        sources: list(args, "sources"),
        supersedes: list(args, "supersedes"),
        amends: list(args, "amends"),
        aliases: list(args, "alias"),
        slug: one(args, "slug"),
        status: one(args, "status")
      });
    case "verify":
      return verify(root, rest, list(args, "sources"));
    case "check":
      return check(root, args.flags.has("json"));
    case "index":
      return index(root);
    case "init":
      return init(root);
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
  if (e instanceof UserError) {
    process.stderr.write(`docstrata: ${e.message}
`);
    process.exitCode = 2;
  } else {
    throw e;
  }
}
