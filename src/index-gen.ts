import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, type Config } from './config.ts';
import { ACTIVE_STATUSES, ADR_DIR, type Entry } from './entries.ts';

const BEGIN = '<!-- docstrata:begin 以下由 docstrata 生成，手改会被覆盖 -->';
const END = '<!-- docstrata:end -->';
const BEGIN_LINE_RE = /^[ \t]*<!-- docstrata:begin[^\n]*-->[ \t]*$/m;
const END_LINE_RE = /^[ \t]*<!-- docstrata:end -->[ \t]*$/m;

export const INDEX_FILE = 'docs/INDEX.md';
export const AGENTS_FILE = 'AGENTS.md';

const ADR_README_HEAD =
  '# 项目决策与经验记录（`docs/adr/`）\n\n记录代码里看不出来的关键决策、被否方案、实验数据和外部限制。\n';

const INDEX_HEAD =
  '# INDEX\n\n本项目的上下文索引。决策、实验数据和踩坑统一放在 `docs/adr/`，一条一个文件；改动某条 `sources` 覆盖的代码前，先打开对应条目核对当时的条件。\n';

const AGENTS_HEAD = '# 项目协作说明\n';

export type MarkerState =
  | { kind: 'none' }
  | { kind: 'valid'; start: number; end: number }
  | { kind: 'malformed'; reason: string };

export function findGeneratedRegion(text: string): MarkerState {
  const b = BEGIN_LINE_RE.exec(text);
  const e = END_LINE_RE.exec(text);
  if (!b && !e) return { kind: 'none' };
  if (b && !e) return { kind: 'malformed', reason: '找到 docstrata:begin 标记，但缺少配对的 <!-- docstrata:end --> 结束行' };
  if (!b && e) return { kind: 'malformed', reason: '找到 <!-- docstrata:end --> 结束行，但缺少配对的 docstrata:begin 开始行' };
  const start = b!.index;
  const endStart = e!.index;
  if (endStart < start) return { kind: 'malformed', reason: '<!-- docstrata:end --> 出现在 docstrata:begin 之前' };
  return { kind: 'valid', start, end: endStart + e![0].length };
}

export function hasValidGeneratedRegion(text: string): boolean {
  return findGeneratedRegion(text).kind === 'valid';
}

export function replaceGenerated(existing: string | null, head: string, generated: string): string {
  const region = `${BEGIN}\n\n${generated.trim()}\n\n${END}\n`;
  if (existing === null) return `${head}\n${region}`;
  const state = findGeneratedRegion(existing);
  if (state.kind === 'malformed') throw new Error(`托管区标记残缺：${state.reason}`);
  if (state.kind === 'none') return `${existing.trimEnd()}\n\n${region}`;
  return existing.slice(0, state.start) + region + existing.slice(state.end).replace(/^\n+/, '');
}

// 仅转义会破坏 Markdown 链接解析的字符，保留 UTF-8 中文可读性。
function encodeLinkTarget(relPath: string): string {
  return relPath.replace(/[% #()<>]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`);
}

function sanitizeInline(s: string): string {
  return s.replace(/[\r\n]+/g, ' ').replace(/<!--|-->/g, '').trim();
}

function writeIfChanged(root: string, file: string, content: string): boolean {
  const abs = join(root, file);
  if (existsSync(abs) || lstatSafe(abs)) {
    const st = lstatSafe(abs);
    if (st?.isSymbolicLink()) throw new Error(`拒绝覆盖符号链接文件：${file}`);
  }
  const old = existsSync(abs) ? readFileSync(abs, 'utf8') : null;
  if (old === content) return false;
  writeFileSync(abs, content);
  return true;
}

function lstatSafe(abs: string) {
  try {
    return lstatSync(abs);
  } catch {
    return null;
  }
}

function sourceHint(e: Entry): string {
  if (e.sources.length === 0) return '';
  const more = e.sources.length > 1 ? ` +${e.sources.length - 1}` : '';
  return ` · \`${sanitizeInline(e.sources[0])}\`${more}`;
}

function recheckHint(e: Entry): string {
  return e.recheckWhen ? ` · 重查：${sanitizeInline(e.recheckWhen)}` : '';
}

function readmeLine(e: Entry): string {
  const name = e.file.split('/').pop()!;
  const parts = [`[${e.id}](${encodeLinkTarget(name)}) ${sanitizeInline(e.title) || '（缺标题）'}`, e.status];
  if (e.aliases.length) parts.push(`别名 ${e.aliases.join('、')}`);
  return `- ${parts.join(' · ')}${sourceHint(e)}${recheckHint(e)}`;
}

function renderReadme(entries: Entry[]): string {
  const active = entries.filter((e) => ACTIVE_STATUSES.has(e.status)).length;
  if (entries.length === 0) return '暂无条目。';
  return [`有效 ${active} 条，共 ${entries.length} 条。`, '', ...entries.map(readmeLine)].join('\n');
}

function otherDocs(root: string, config: Config): string[] {
  const docs: string[] = [];
  const docsDir = join(root, 'docs');
  const docsStat = lstatSafe(docsDir);
  if (docsStat?.isDirectory() && !docsStat.isSymbolicLink()) {
    for (const name of readdirSync(docsDir).sort()) {
      const st = lstatSafe(join(docsDir, name));
      if (st?.isFile() && !st.isSymbolicLink() && name.endsWith('.md') && name !== 'INDEX.md') {
        docs.push(`- [${name}](${encodeLinkTarget(name)})`);
      }
    }
    for (const sub of config.docDirs) {
      if (sub === 'adr' || sub === 'archive') continue;
      const subDir = join(docsDir, sub);
      const subStat = lstatSafe(subDir);
      if (!subStat?.isDirectory() || subStat.isSymbolicLink()) continue;
      for (const name of readdirSync(subDir).sort()) {
        const st = lstatSafe(join(subDir, name));
        if (st?.isFile() && !st.isSymbolicLink() && name.endsWith('.md') && !name.startsWith('.')) {
          docs.push(`- [${sub}/${name}](${encodeLinkTarget(`${sub}/${name}`)})`);
        }
      }
    }
  }
  for (const name of ['GLOSSARY.md', 'GLOSSARY-MAP.md', 'CONTEXT.md']) {
    const st = lstatSafe(join(root, name));
    if (st?.isFile() && !st.isSymbolicLink()) docs.push(`- [${name}](../${encodeLinkTarget(name)})`);
  }
  return docs;
}

// 按 sources 的目录分组：同目录多条时目录单列一行，下面缩进列文件名，省掉重复的长前缀。
export function locationLines(active: Entry[]): string[] {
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

export function renderIndex(root: string, entries: Entry[]): string {
  const config = loadConfig(root);
  const out: string[] = [];
  const active = entries.filter((e) => ACTIVE_STATUSES.has(e.status));
  out.push(`## 有效 ADR · adr/（${active.length} 条）`, '');
  if (active.length === 0) out.push('暂无有效条目。');
  for (const e of active) {
    const rel = `adr/${e.file.split('/').pop()!}`;
    out.push(`- [${e.id}](${encodeLinkTarget(rel)}) ${sanitizeInline(e.title)}${recheckHint(e)}`);
  }
  out.push('');
  const located = locationLines(active);
  if (located.length) out.push('## 按代码位置 · 改动这些文件前，先打开对应条目', '', ...located, '');
  const docs = otherDocs(root, config);
  if (docs.length) out.push('## 其他文档', '', ...docs);
  return out.join('\n');
}

export function renderAgentsBlock(entries: Entry[], config: Config): string {
  const active = entries.filter((e) => ACTIVE_STATUSES.has(e.status));
  const out: string[] = [
    '## 项目上下文（docstrata）',
    '',
    '- 定下了方案取舍、测出了关键数据，或发现了外部限制时，先看它能否写成测试、类型或代码旁的注释，能就写进代码。写不进代码，并且同时满足以下三点时，才运行 `docstrata record` 记成 ADR（写法见 `docstrata` skill）：以后改回去的代价高；读代码的人会想知道为什么这样做；当时有别的可行方案，或者结论来自实测数据和外部限制。记完在收尾时用一句话告诉用户记了什么。',
    '- 触及下方列出的结论或改动对应代码路径前，先打开那条 ADR 核对当时的测试条件。条件没变就按既有结论劝阻重提；条件变了就说明原结论测于旧条件，建议先做小样本重测；结论被推翻时用 `--supersedes` 更新。',
    `- \`docs/\` 下的文档按用途放进固定子目录（${config.docDirs.map((d) => `\`${d}/\``).join('、')}），由人阅读的文档使用中文文件名，程序或跨团队按原名引用的文件除外；提交前先通过 \`docstrata check\`。`,
    '',
  ];

  if (active.length === 0) {
    out.push('当前暂无 ADR。');
    return out.join('\n');
  }

  if (active.length <= config.agentsInlineMax) {
    // 每个会话都会读到这份清单，所以每行只留编号、标题和代码路径；全文按编号到 docs/adr/ 下找。
    out.push(`### 现行 ADR（${active.length} 条）`, '', '全文在 `docs/adr/` 下，文件名以编号开头。', '');
    for (const e of active) {
      out.push(`- ${e.id} ${sanitizeInline(e.title)}${sourceHint(e)}`);
    }
  } else {
    out.push(`### 按代码位置索引（共 ${active.length} 条现行 ADR · 完整清单见 [docs/INDEX.md](docs/INDEX.md)）`, '');
    const located = locationLines(active);
    if (located.length) out.push(...located);
    else out.push('见 [docs/INDEX.md](docs/INDEX.md)。');
  }
  return out.join('\n');
}

export interface PlannedManagedFile {
  file: string;
  content: string;
  changed: boolean;
}

// 在写盘前一次性算出全部托管文件的期望内容，避免中途出错导致部分写入；同时支持 --no-write 只读比对。
export function planManagedFiles(
  root: string,
  entries: Entry[],
  opts: { ensureAgents?: boolean; skipLegacyIndex?: boolean } = {},
): PlannedManagedFile[] {
  const config = loadConfig(root);
  const plans: PlannedManagedFile[] = [];

  const readmeFile = `${ADR_DIR}/README.md`;
  const oldReadme = existsSync(join(root, readmeFile)) ? readFileSync(join(root, readmeFile), 'utf8') : null;
  const nextReadme = replaceGenerated(oldReadme, ADR_README_HEAD, renderReadme(entries));
  plans.push({ file: readmeFile, content: nextReadme, changed: oldReadme !== nextReadme });

  const oldIndex = existsSync(join(root, INDEX_FILE)) ? readFileSync(join(root, INDEX_FILE), 'utf8') : null;
  const isLegacyIndex = oldIndex !== null && !hasValidGeneratedRegion(oldIndex);
  if (!(opts.skipLegacyIndex && isLegacyIndex)) {
    const nextIndex = replaceGenerated(oldIndex, INDEX_HEAD, renderIndex(root, entries));
    plans.push({ file: INDEX_FILE, content: nextIndex, changed: oldIndex !== nextIndex });
  }

  const agentsAbs = join(root, AGENTS_FILE);
  if (opts.ensureAgents || existsSync(agentsAbs)) {
    const oldAgents = existsSync(agentsAbs) ? readFileSync(agentsAbs, 'utf8') : null;
    const nextAgents = replaceGenerated(oldAgents, AGENTS_HEAD, renderAgentsBlock(entries, config));
    plans.push({ file: AGENTS_FILE, content: nextAgents, changed: oldAgents !== nextAgents });
  }

  return plans;
}

// 重建 INDEX、docs/adr/README.md 与 AGENTS.md 托管区，返回有改动的文件。
export function rebuildIndexes(
  root: string,
  entries: Entry[],
  opts: { ensureAgents?: boolean; skipLegacyIndex?: boolean } = {},
): string[] {
  const plans = planManagedFiles(root, entries, opts);
  mkdirSync(join(root, ADR_DIR), { recursive: true });
  const changed: string[] = [];
  for (const p of plans) {
    if (p.changed && writeIfChanged(root, p.file, p.content)) changed.push(p.file);
  }
  return changed;
}

export function readIndex(root: string): string | null {
  const abs = join(root, INDEX_FILE);
  return existsSync(abs) ? readFileSync(abs, 'utf8') : null;
}
