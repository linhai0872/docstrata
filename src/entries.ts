import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asList, asString, parseDoc, serializeFrontmatter, type FmData } from './frontmatter.ts';

export const ADR_DIR = 'docs/adr';
export const LEGACY_GOTCHA_DIR = 'docs/gotchas';

// docstrata 的格式里没有状态：文件在 docs/adr/ 中就是现行有效的条目，结论被推翻时删除文件。
// 其他工具写入的文件可能带有 status。只有 accepted 与“文件在即有效”含义相同，其余取值都由 check 报错。
export function isActive(e: Entry): boolean {
  return e.status === '' || e.status === 'accepted';
}

export interface Entry {
  id: string;
  num: number;
  file: string; // 相对仓库根
  title: string;
  status: string; // 文件里写的状态，没写时为空字符串；docstrata 自己不写这个字段
  data: FmData;
  hasFrontmatter: boolean;
  body: string; // frontmatter 之后的原文
  sources: string[];
  aliases: string[];
  supersedes: string[];
  supersededBy: string;
  recheckWhen: string;
  created: string;
}

const FILE_RE = /^(\d{4,})-(.+)\.md$/;
const FIELD_ORDER = ['supersedes', 'aliases', 'sources', 'recheck-when', 'created'];

export function formatId(num: number): string {
  return `ADR-${String(num).padStart(4, '0')}`;
}

// "adr-7" / "ADR-0007" / "gotcha-3" 统一成标准编号；其余原样返回（如 D12）。
export function normalizeRef(ref: string): string {
  const m = /^(ADR|GOTCHA)-?(\d+)$/i.exec(ref.trim());
  if (!m) return ref.trim();
  return `${m[1].toUpperCase()}-${String(Number(m[2])).padStart(4, '0')}`;
}

export function loadEntries(root: string): Entry[] {
  const entries: Entry[] = [];
  const dir = join(root, ADR_DIR);
  if (!existsSync(dir)) return entries;
  for (const name of readdirSync(dir).sort()) {
    const m = FILE_RE.exec(name);
    if (!m) continue;
    const file = `${ADR_DIR}/${name}`;
    entries.push(parseEntry(Number(m[1]), file, readFileSync(join(root, file), 'utf8')));
  }
  return entries;
}

export function legacyGotchaFiles(root: string): string[] {
  const dir = join(root, LEGACY_GOTCHA_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => FILE_RE.test(name))
    .sort()
    .map((name) => `${LEGACY_GOTCHA_DIR}/${name}`);
}

function parseEntry(num: number, file: string, text: string): Entry {
  const { data, hasFrontmatter, body } = parseDoc(text);
  const title = /^#\s+(.+?)\s*$/m.exec(body)?.[1] ?? '';
  // 没有 frontmatter 的旧格式 ADR 把状态写在正文的 "Status:" 行。
  let status = asString(data.status).toLowerCase();
  let supersededBy = asString(data['superseded-by']);
  if (!status) {
    const line = /^\**Status\**:\s*(.+)$/im.exec(body)?.[1] ?? '';
    status = /^\w+/.exec(line.toLowerCase())?.[0] ?? '';
    supersededBy ||= /superseded by\s+(ADR-?\d+)/i.exec(line)?.[1] ?? '';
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
    supersededBy: supersededBy ? normalizeRef(supersededBy) : '',
    recheckWhen: asString(data['recheck-when']),
    created: asString(data.created),
  };
}

export type Resolution = { entry: Entry } | { error: string };

export function resolveEntry(entries: Entry[], ref: string): Resolution {
  const norm = normalizeRef(ref);
  const byId = entries.find((e) => e.id === norm);
  if (byId) return { entry: byId };
  const normLower = norm.toLowerCase();
  const byAlias = entries.filter((e) => e.aliases.some((a) => normalizeRef(a).toLowerCase() === normLower));
  if (byAlias.length === 1) return { entry: byAlias[0] };
  if (byAlias.length > 1) return { error: `别名 ${ref} 对应多条 ADR：${byAlias.map((e) => e.id).join('、')}` };
  if (/^\d+$/.test(ref.trim())) {
    const byNum = entries.filter((e) => e.num === Number(ref));
    if (byNum.length === 1) return { entry: byNum[0] };
  }
  return { error: `找不到 ADR：${ref}` };
}

// 编号从现有条目以及历史被取代/别名中的最大 ADR 编号递增，避免删旧后复用已用编号。
export function nextNumber(entries: Entry[]): number {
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

// 文件名按标题原样生成：保留大小写，去掉空格和标点，只在两个英文或数字字符之间保留横杠。
export function slugify(title: string): string {
  const slug = title
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-(?![A-Za-z0-9])|(?<![A-Za-z0-9])-/g, '');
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
