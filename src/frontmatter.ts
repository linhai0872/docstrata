// YAML frontmatter 的最小子集：标量、行内列表 [a, b]、块列表（- a）。
// docstrata 只写这几种形态；读到不认识的写法原样当字符串保留。

export type FmValue = string | string[];
export type FmData = Record<string, FmValue>;

export interface ParsedDoc {
  data: FmData;
  hasFrontmatter: boolean;
  body: string;
}

const FENCE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function parseDoc(text: string): ParsedDoc {
  const m = FENCE.exec(text);
  if (!m) return { data: {}, hasFrontmatter: false, body: text };
  return { data: parseYaml(m[1]), hasFrontmatter: true, body: text.slice(m[0].length) };
}

function parseYaml(src: string): FmData {
  const data: FmData = {};
  let listKey: string | null = null;
  for (const line of src.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const item = /^\s+-\s*(.*)$/.exec(line);
    if (item && listKey) {
      (data[listKey] as string[]).push(unquote(item[1]));
      continue;
    }
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const [, key, raw] = kv;
    const value = stripComment(raw).trim();
    if (value === '') {
      data[key] = [];
      listKey = key;
    } else if (value.startsWith('[') && value.endsWith(']')) {
      data[key] = splitInline(value.slice(1, -1));
      listKey = null;
    } else {
      data[key] = unquote(value);
      listKey = null;
    }
  }
  return data;
}

function stripComment(raw: string): string {
  let quote = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === '#' && (i === 0 || /\s/.test(raw[i - 1]))) {
      return raw.slice(0, i);
    }
  }
  return raw;
}

function splitInline(s: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote = '';
  let depth = 0;
  for (const c of s) {
    if (quote) {
      cur += c;
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") {
      quote = c;
      cur += c;
    } else if (c === '{') {
      depth++;
      cur += c;
    } else if (c === '}') {
      depth--;
      cur += c;
    } else if (c === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out.map((x) => unquote(x.trim())).filter((x) => x !== '');
}

function unquote(s: string): string {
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

function quoteIfNeeded(s: string): string {
  return /[,[\]{}#"'&*!|>%@`]|^\s|\s$|: |^-/.test(s) || s === '' ? JSON.stringify(s) : s;
}

export function serializeFrontmatter(data: FmData): string {
  const lines = ['---'];
  for (const [key, value] of Object.entries(data)) {
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      lines.push(`${key}: [${value.map(quoteIfNeeded).join(', ')}]`);
    } else if (value !== '') {
      lines.push(`${key}: ${quoteIfNeeded(value)}`);
    }
  }
  lines.push('---');
  return lines.join('\n') + '\n';
}

export function asList(v: FmValue | undefined): string[] {
  if (v === undefined) return [];
  return Array.isArray(v) ? v : v.split(',').map((x) => x.trim()).filter(Boolean);
}

export function asString(v: FmValue | undefined): string {
  if (v === undefined) return '';
  return Array.isArray(v) ? v.join(', ') : v;
}
