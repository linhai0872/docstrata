import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACTIVE_STATUSES, amendersOf, KIND_INFO, KINDS, type Entry, type Kind } from './entries.ts';

const BEGIN = '<!-- docstrata:begin 以下由 docstrata index 生成，手改会被覆盖 -->';
const END = '<!-- docstrata:end -->';

export const INDEX_FILE = 'docs/INDEX.md';

const README_HEAD: Record<Kind, string> = {
  decision: '# 决策（ADR）\n\n用户拍板的取舍与被否方案。格式兼容 Matt Pocock 的 ADR。\n',
  gotcha: '# 踩坑\n\n实现中踩过的坑：现象、原因、正确做法。\n',
};

const INDEX_HEAD =
  '# INDEX\n\n本项目的 context 入口。决策与踩坑一条一个文件；改动某条目 sources 覆盖的代码前，先打开该条目。\n';

export function replaceGenerated(existing: string | null, head: string, generated: string): string {
  const region = `${BEGIN}\n\n${generated.trim()}\n\n${END}\n`;
  if (existing === null) return `${head}\n${region}`;
  const start = existing.indexOf('<!-- docstrata:begin');
  const end = existing.indexOf(END);
  if (start === -1 || end === -1 || end < start) return `${existing.trimEnd()}\n\n${region}`;
  return existing.slice(0, start) + region + existing.slice(end + END.length).replace(/^\n+/, '');
}

function writeIfChanged(root: string, file: string, content: string): boolean {
  const abs = join(root, file);
  const old = existsSync(abs) ? readFileSync(abs, 'utf8') : null;
  if (old === content) return false;
  writeFileSync(abs, content);
  return true;
}

function sourceHint(e: Entry): string {
  if (e.sources.length === 0) return '';
  const more = e.sources.length > 1 ? ` +${e.sources.length - 1}` : '';
  return ` · \`${e.sources[0]}\`${more}`;
}

function amendHint(entries: Entry[], e: Entry): string {
  const by = amendersOf(entries, e);
  return by.length ? ` · 部分修订：${by.join('、')}` : '';
}

function readmeLine(entries: Entry[], e: Entry): string {
  const name = e.file.split('/').pop();
  const parts = [`[${e.id}](${name}) ${e.title || '（缺标题）'}${amendHint(entries, e)}`, e.status];
  if (e.supersededBy) parts.push(`→ ${e.supersededBy}`);
  if (e.aliases.length) parts.push(`别名 ${e.aliases.join('、')}`);
  return `- ${parts.join(' · ')}${sourceHint(e)}`;
}

function renderReadme(kind: Kind, entries: Entry[]): string {
  const list = entries.filter((e) => e.kind === kind);
  const active = list.filter((e) => ACTIVE_STATUSES.has(e.status)).length;
  if (list.length === 0) return '暂无条目。';
  return [`有效 ${active} 条，共 ${list.length} 条。`, '', ...list.map((e) => readmeLine(entries, e))].join('\n');
}

function otherDocs(root: string): string[] {
  const docs: string[] = [];
  const docsDir = join(root, 'docs');
  if (existsSync(docsDir)) {
    for (const name of readdirSync(docsDir).sort()) {
      if (name.endsWith('.md') && name !== 'INDEX.md') docs.push(`- [${name}](${name})`);
    }
  }
  for (const name of ['GLOSSARY.md', 'GLOSSARY-MAP.md', 'CONTEXT.md']) {
    if (existsSync(join(root, name))) docs.push(`- [${name}](../${name})`);
  }
  return docs;
}

// 按 sources 的目录分组：同目录多条时目录单列一行，下面缩进列文件名，省掉重复的长前缀。
function locationLines(active: Entry[]): string[] {
  const byPath = new Map<string, string[]>();
  for (const e of active) for (const s of e.sources) byPath.set(s, [...(byPath.get(s) ?? []), e.id]);
  const byDir = new Map<string, [string, string[]][]>();
  for (const [path, ids] of [...byPath].sort(([a], [b]) => a.localeCompare(b))) {
    const cut = path.lastIndexOf('/') + 1;
    const dir = path.slice(0, cut);
    byDir.set(dir, [...(byDir.get(dir) ?? []), [path.slice(cut), ids]]);
  }
  const out: string[] = [];
  for (const [dir, items] of byDir) {
    if (items.length === 1) out.push(`- \`${dir}${items[0][0]}\`：${items[0][1].join('、')}`);
    else out.push(`- \`${dir}\``, ...items.map(([name, ids]) => `  - \`${name}\`：${ids.join('、')}`));
  }
  return out;
}

// 决策全部列标题；踩坑数量多、按改动位置查更准，有 sources 的只进"按代码位置"一节。
export function renderIndex(root: string, entries: Entry[]): string {
  const out: string[] = [];
  const activeAll = entries.filter((e) => ACTIVE_STATUSES.has(e.status));
  for (const kind of KINDS) {
    const { dir, label } = KIND_INFO[kind];
    const rel = dir.replace(/^docs\//, '');
    const all = entries.filter((e) => e.kind === kind);
    const active = all.filter((e) => ACTIVE_STATUSES.has(e.status));
    out.push(`## ${label} · ${rel}/（有效 ${active.length}，共 ${all.length}）`, '');
    if (active.length === 0) out.push('暂无有效条目。');
    const located = kind === 'gotcha' ? active.filter((e) => e.sources.length) : [];
    for (const e of active.filter((x) => !located.includes(x))) {
      out.push(`- [${e.id}](${rel}/${e.file.split('/').pop()}) ${e.title}${amendHint(entries, e)}`);
    }
    if (located.length) out.push(`- 另有 ${located.length} 条有 sources，列在"按代码位置"；按现象查找时搜 ${rel}/ 下的标题`);
    if (all.length > active.length) {
      out.push(`- 已取代或废弃的 ${all.length - active.length} 条见 [${rel}/README.md](${rel}/README.md)`);
    }
    out.push('');
  }
  const located = locationLines(activeAll);
  if (located.length) out.push('## 按代码位置 · 改动这些文件前，先打开对应条目', '', ...located, '');
  const docs = otherDocs(root);
  if (docs.length) out.push('## 其他文档', '', ...docs);
  return out.join('\n');
}

// 重建 INDEX 与各目录 README，返回有改动的文件。
export function rebuildIndexes(root: string, entries: Entry[]): string[] {
  const changed: string[] = [];
  for (const kind of KINDS) {
    const file = `${KIND_INFO[kind].dir}/README.md`;
    mkdirSync(join(root, KIND_INFO[kind].dir), { recursive: true });
    const abs = join(root, file);
    const old = existsSync(abs) ? readFileSync(abs, 'utf8') : null;
    if (writeIfChanged(root, file, replaceGenerated(old, README_HEAD[kind], renderReadme(kind, entries)))) changed.push(file);
  }
  const abs = join(root, INDEX_FILE);
  const old = existsSync(abs) ? readFileSync(abs, 'utf8') : null;
  if (writeIfChanged(root, INDEX_FILE, replaceGenerated(old, INDEX_HEAD, renderIndex(root, entries)))) changed.push(INDEX_FILE);
  return changed;
}

// 会话注入用的紧凑版：去掉生成标记和条目链接（文件名带长 slug，占一半篇幅），
// 条目文件按编号就能找到。
export function compactIndex(index: string): string {
  return [
    '条目文件：docs/adr/<编号>-*.md、docs/gotchas/<编号>-*.md。',
    '',
    index
      .replace(/<!-- docstrata:(begin|end)[^>]*-->\n?/g, '')
      .replace(/\[((?:ADR|GOTCHA)-\d{4})\]\([^)]*\)/g, '$1')
      .trim(),
  ].join('\n');
}

export function readIndex(root: string): string | null {
  const abs = join(root, INDEX_FILE);
  return existsSync(abs) ? readFileSync(abs, 'utf8') : null;
}
