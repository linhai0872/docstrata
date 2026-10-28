import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asList, asString, parseDoc, serializeFrontmatter, type FmData } from './frontmatter.ts';

export type Kind = 'decision' | 'gotcha';

export const KIND_INFO: Record<Kind, { dir: string; prefix: string; label: string }> = {
  decision: { dir: 'docs/adr', prefix: 'ADR', label: '决策' },
  gotcha: { dir: 'docs/gotchas', prefix: 'GOTCHA', label: '踩坑' },
};

export const KINDS = Object.keys(KIND_INFO) as Kind[];

// 沿用 Matt ADR 的状态词表。
export const STATUSES = ['proposed', 'accepted', 'deprecated', 'superseded'] as const;
export const ACTIVE_STATUSES = new Set(['proposed', 'accepted']);

export interface Entry {
  kind: Kind;
  id: string;
  num: number;
  file: string; // 相对仓库根
  title: string;
  status: string;
  data: FmData;
  hasFrontmatter: boolean;
  body: string; // frontmatter 之后的原文
  sources: string[];
  aliases: string[];
  supersedes: string[];
  supersededBy: string;
  amends: string[]; // 本条部分修订的旧条目，旧条目仍有效
  amendedBy: string[];
  verifiedAt: string;
  sourcesHash: string;
}

const FILE_RE = /^(\d{4})-(.+)\.md$/;
const FIELD_ORDER = ['status', 'superseded-by', 'supersedes', 'amended-by', 'amends', 'aliases', 'sources', 'sources-hash', 'verified-at', 'created'];

export function formatId(kind: Kind, num: number): string {
  return `${KIND_INFO[kind].prefix}-${String(num).padStart(4, '0')}`;
}

// "adr-7" / "ADR-0007" / "GOTCHA-3" 统一成标准编号；不是编号形态的原样返回（可能是别名）。
export function normalizeRef(ref: string): string {
  const m = /^(ADR|GOTCHA)-?(\d+)$/i.exec(ref.trim());
  if (!m) return ref.trim();
  const kind = m[1].toUpperCase() === 'ADR' ? 'decision' : 'gotcha';
  return formatId(kind, Number(m[2]));
}

export function loadEntries(root: string): Entry[] {
  const entries: Entry[] = [];
  for (const kind of KINDS) {
    const dir = join(root, KIND_INFO[kind].dir);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) {
      const m = FILE_RE.exec(name);
      if (!m) continue;
      const file = `${KIND_INFO[kind].dir}/${name}`;
      entries.push(parseEntry(kind, Number(m[1]), file, readFileSync(join(root, file), 'utf8')));
    }
  }
  return entries;
}

function parseEntry(kind: Kind, num: number, file: string, text: string): Entry {
  const { data, hasFrontmatter, body } = parseDoc(text);
  const title = /^#\s+(.+?)\s*$/m.exec(body)?.[1] ?? '';
  // 没有 frontmatter 的 Matt ADR：从正文的 "Status:" 行读状态，缺省为 accepted。
  let status = asString(data.status).toLowerCase();
  let supersededBy = asString(data['superseded-by']);
  if (!status) {
    const line = /^\**Status\**:\s*(.+)$/im.exec(body)?.[1] ?? '';
    status = /^\w+/.exec(line.toLowerCase())?.[0] ?? 'accepted';
    supersededBy ||= /superseded by\s+(ADR-?\d+)/i.exec(line)?.[1] ?? '';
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
    supersededBy: supersededBy ? normalizeRef(supersededBy) : '',
    amends: asList(data.amends).map(normalizeRef),
    amendedBy: asList(data['amended-by']).map(normalizeRef),
    verifiedAt: asString(data['verified-at']),
    sourcesHash: asString(data['sources-hash']),
  };
}

export type Resolution = { entry: Entry } | { error: string };

export function resolveEntry(entries: Entry[], ref: string): Resolution {
  const norm = normalizeRef(ref);
  const byId = entries.find((e) => e.id === norm);
  if (byId) return { entry: byId };
  const lower = ref.trim().toLowerCase();
  const byAlias = entries.filter((e) => e.aliases.some((a) => a.toLowerCase() === lower));
  if (byAlias.length === 1) return { entry: byAlias[0] };
  if (byAlias.length > 1) return { error: `别名 ${ref} 对应多个条目：${byAlias.map((e) => e.id).join('、')}` };
  if (/^\d+$/.test(ref.trim())) {
    const byNum = entries.filter((e) => e.num === Number(ref));
    if (byNum.length === 1) return { entry: byNum[0] };
    if (byNum.length > 1) return { error: `编号 ${ref} 有歧义：${byNum.map((e) => e.id).join('、')}` };
  }
  return { error: `找不到条目：${ref}` };
}

// 部分修订了 e 的条目：两端字段取并集，单边漏写时显示也不丢。
export function amendersOf(entries: Entry[], e: Entry): string[] {
  const ids = new Set([...e.amendedBy, ...entries.filter((x) => x.amends.includes(e.id)).map((x) => x.id)]);
  return [...ids].sort();
}

export function nextNumber(entries: Entry[], kind: Kind): number {
  return Math.max(0, ...entries.filter((e) => e.kind === kind).map((e) => e.num)) + 1;
}

export function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return [...slug].slice(0, 48).join('').replace(/-+$/, '') || 'entry';
}

export function orderData(data: FmData): FmData {
  const out: FmData = {};
  for (const key of FIELD_ORDER) if (key in data) out[key] = data[key];
  for (const [key, value] of Object.entries(data)) if (!(key in out)) out[key] = value;
  return out;
}

export function renderNewEntry(data: FmData, title: string, body: string): string {
  return `${serializeFrontmatter(orderData(data))}\n# ${title}\n\n${body.trim()}\n`;
}

// 只改 frontmatter，正文原样保留。
export function updateFrontmatter(root: string, entry: Entry, patch: FmData): void {
  const data = orderData({ ...entry.data, ...patch });
  const body = entry.hasFrontmatter ? entry.body : `\n${entry.body}`;
  writeFileSync(join(root, entry.file), serializeFrontmatter(data) + body);
}
