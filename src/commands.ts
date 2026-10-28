import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { formatReport, reportJson, runCheck } from './check.ts';
import { isInitialized, loadConfig, writeDefaultConfig } from './config.ts';
import {
  ACTIVE_STATUSES,
  formatId,
  KIND_INFO,
  loadEntries,
  nextNumber,
  renderNewEntry,
  resolveEntry,
  slugify,
  updateFrontmatter,
  type Entry,
  type Kind,
} from './entries.ts';
import type { FmData } from './frontmatter.ts';
import { gitMove, headCommit, isGitRepo, isTracked, matchFiles, sourcesHash } from './git.ts';
import { INDEX_FILE, rebuildIndexes } from './index-gen.ts';
import { checkLedger, ledgerPath, needsLedger, renderLedger, units } from './ledger.ts';
import { lintProse } from './lint.ts';
import { referencesTo } from './refs.ts';

export class UserError extends Error {}

// 归档前列出的失效引用条数上限，其余只给计数。
const REF_LIST_MAX = 30;

export interface Output {
  out: string;
  code: number;
}

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function verifiedFields(root: string, sources: string[]): FmData {
  if (!isGitRepo(root)) return {};
  return {
    'verified-at': headCommit(root) ?? '',
    'sources-hash': sources.length ? sourcesHash(root, sources) : '',
  };
}

function changedLine(changed: string[]): string[] {
  return changed.length ? [`已更新索引：${changed.join('、')}`] : [];
}

export interface RecordArgs {
  kind: string;
  title?: string;
  body: string;
  sources: string[];
  supersedes: string[];
  amends: string[];
  aliases: string[];
  slug?: string;
  status?: string;
}

export function record(root: string, a: RecordArgs): Output {
  if (a.kind !== 'decision' && a.kind !== 'gotcha') throw new UserError('用法：docstrata record decision|gotcha --title "<标题>"，正文从 stdin 传入');
  const kind = a.kind as Kind;
  let body = a.body.trim();
  let title = a.title?.trim() ?? '';
  const h1 = /^#\s+(.+?)\s*(\n|$)/.exec(body);
  if (h1) {
    title ||= h1[1];
    body = body.slice(h1[0].length).trim();
  }
  if (!title) throw new UserError('缺少标题：用 --title，或让正文第一行是 "# 标题"');
  if (!body) throw new UserError('正文为空：正文从 stdin 传入，例如 docstrata record decision --title "…" <<\'EOF\' … EOF');
  const status = a.status ?? 'accepted';
  if (!ACTIVE_STATUSES.has(status)) throw new UserError('--status 只能是 accepted 或 proposed');

  const entries = loadEntries(root);
  const replaced: Entry[] = [];
  for (const ref of a.supersedes) {
    const r = resolveEntry(entries, ref);
    if ('error' in r) throw new UserError(r.error);
    if (!ACTIVE_STATUSES.has(r.entry.status)) {
      throw new UserError(`${r.entry.id} 状态是 ${r.entry.status}，不能再被取代${r.entry.supersededBy ? `；取代它的是 ${r.entry.supersededBy}` : ''}`);
    }
    replaced.push(r.entry);
  }
  const amended: Entry[] = [];
  for (const ref of a.amends) {
    const r = resolveEntry(entries, ref);
    if ('error' in r) throw new UserError(r.error);
    if (!ACTIVE_STATUSES.has(r.entry.status)) throw new UserError(`${r.entry.id} 状态是 ${r.entry.status}，已失效，不需要再修订`);
    amended.push(r.entry);
  }
  for (const alias of a.aliases) {
    const r = resolveEntry(entries, alias);
    if ('entry' in r) throw new UserError(`别名 ${alias} 已被 ${r.entry.id} 使用`);
  }

  const num = nextNumber(entries, kind);
  const id = formatId(kind, num);
  const file = `${KIND_INFO[kind].dir}/${String(num).padStart(4, '0')}-${a.slug ? slugify(a.slug) : slugify(title)}.md`;
  const data: FmData = {
    status,
    supersedes: replaced.map((e) => e.id),
    amends: amended.map((e) => e.id),
    aliases: a.aliases,
    sources: a.sources,
    ...verifiedFields(root, a.sources),
    created: today(),
  };
  mkdirSync(join(root, KIND_INFO[kind].dir), { recursive: true });
  writeFileSync(join(root, file), renderNewEntry(data, title, body));
  for (const e of replaced) updateFrontmatter(root, e, { status: 'superseded', 'superseded-by': id });
  for (const e of amended) updateFrontmatter(root, e, { 'amended-by': [...e.amendedBy, id] });

  const lines = [`已记录 ${id}：${file}`];
  if (replaced.length) lines.push(`已标记为 superseded：${replaced.map((e) => e.id).join('、')}`);
  if (amended.length) lines.push(`已在 ${amended.map((e) => e.id).join('、')} 记下被 ${id} 部分修订（旧条目仍有效，正文不改）`);
  if (a.sources.length === 0) lines.push('提示：没有 --sources，这条不参与过期检测。对应代码明确时补上：docstrata verify ' + id + ' --sources "<glob>"');
  else if (isGitRepo(root) && matchFiles(root, a.sources).length === 0) lines.push(`提示：sources 没有匹配到任何文件：${a.sources.join(', ')}`);
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root))));
  const issues = lintProse(file, body);
  if (issues.length) lines.push('写作提示：', ...issues.map((i) => `  [${i.rule}] ${i.message}`));
  return { out: lines.join('\n'), code: 0 };
}

export function verify(root: string, refs: string[], sources: string[]): Output {
  if (refs.length === 0) throw new UserError('用法：docstrata verify <id>... [--sources "<glob>"]');
  if (sources.length && refs.length > 1) throw new UserError('--sources 一次只能用于一个条目');
  if (!isGitRepo(root)) throw new UserError('不是 git 仓库：过期检测不可用，无需 verify');
  const entries = loadEntries(root);
  const lines: string[] = [];
  for (const ref of refs) {
    const r = resolveEntry(entries, ref);
    if ('error' in r) throw new UserError(r.error);
    const e = r.entry;
    const src = sources.length ? sources : e.sources;
    if (src.length === 0) throw new UserError(`${e.id} 没有 sources：用 --sources "<glob>" 补上对应代码`);
    updateFrontmatter(root, e, { sources: src, ...verifiedFields(root, src) });
    lines.push(`已核实 ${e.id}（sources 匹配 ${matchFiles(root, src).length} 个文件）`);
  }
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root))));
  return { out: lines.join('\n'), code: 0 };
}

export function check(root: string, json: boolean): Output {
  const inGit = isGitRepo(root);
  const changed = rebuildIndexes(root, loadEntries(root));
  const report = runCheck(root, loadEntries(root), inGit);
  const code = report.errors.length ? 1 : 0;
  if (json) return { out: JSON.stringify(reportJson(report), null, 2), code };
  return { out: [formatReport(report, inGit), ...(changed.length ? ['', ...changedLine(changed)] : [])].join('\n'), code };
}

export function index(root: string): Output {
  const changed = rebuildIndexes(root, loadEntries(root));
  return { out: changed.length ? changedLine(changed).join('') : '索引已是最新。', code: 0 };
}

// 旧版 docstrata 的层文件。wiki / repo-wiki 是代码能推出的内容，直接归档不迁移（D26）。
const LEGACY: { file: string; plan: string }[] = [
  {
    file: 'docs/requirements.md',
    plan: '每个 "### D<n>" 决策 → record decision --alias D<n>（[过期] 的也迁移，再用 --supersedes 接上取代关系）；Background / Goals / Non-goals → 并入 docs/prd.md；R<n> 需求与验收标准 → docs/prd.md 的"需求"节，保留编号；Constraints 每条 → record decision',
  },
  { file: 'docs/dev.md', plan: '每个坑 → record gotcha（带 --sources）；"关键实现决策"类 → record decision；代码能推出的说明删除' },
  { file: 'docs/wiki.md', plan: '不迁移（代码能推出），直接归档' },
  { file: 'docs/repo-wiki.md', plan: '不迁移（代码能推出），直接归档' },
];

function hasGeneratedRegion(root: string, file: string): boolean {
  return readFileSync(join(root, file), 'utf8').includes('<!-- docstrata:begin');
}

function legacyFiles(root: string): { file: string; plan: string; lines: number }[] {
  const items = [...LEGACY];
  if (existsSync(join(root, INDEX_FILE)) && !hasGeneratedRegion(root, INDEX_FILE)) {
    items.push({ file: INDEX_FILE, plan: '旧格式 INDEX：归档，由 docstrata index 重新生成' });
  }
  return items
    .filter((i) => existsSync(join(root, i.file)))
    .map((i) => ({ ...i, lines: readFileSync(join(root, i.file), 'utf8').split('\n').length }));
}

export function init(root: string): Output {
  const lines: string[] = [];
  lines.push(writeDefaultConfig(root) ? '已创建 .docstrata/config.json' : '.docstrata/config.json 已存在');
  const legacy = legacyFiles(root);
  if (legacy.length === 0) {
    lines.push(...changedLine(rebuildIndexes(root, loadEntries(root))));
    lines.push('初始化完成。之后用户拍板或踩坑时运行 docstrata record。');
    return { out: lines.join('\n'), code: 0 };
  }
  const config = loadConfig(root);
  const total = legacy.reduce((n, i) => n + i.lines, 0);
  const summary = legacy.map((i) => `${i.file}（${i.lines} 行）`).join('、');
  if (legacy.length <= config.autoMigrateMaxFiles && total <= config.autoMigrateMaxLines) {
    lines.push(`检测到旧 context：${summary}。规模小，现在转换：`, migratePlan(legacy));
  } else {
    lines.push(
      `检测到旧 context：${summary}，共 ${total} 行，超过自动转换上限（${config.autoMigrateMaxFiles} 个文件 / ${config.autoMigrateMaxLines} 行）。`,
      '先向用户说明规模并确认，再运行 docstrata migrate 查看逐文件计划。',
    );
  }
  return { out: lines.join('\n'), code: 0 };
}

function migratePlan(legacy: { file: string; plan: string; lines: number }[]): string {
  return [
    ...legacy.map((i, n) => `${n + 1}. ${i.file}（${i.lines} 行）：${i.plan}`),
    '拆分方法见 docstrata skill 的 references/migrate.md。每个要拆分的文件先运行 docstrata migrate --ledger <文件> 生成台账，拆分时逐行填去向，处理完运行 docstrata migrate --archive <文件>，全部完成后运行 docstrata check。',
  ].join('\n');
}

export function migrate(root: string, archive: string[], force: boolean): Output {
  if (!isInitialized(root)) throw new UserError('先运行 docstrata init');
  if (archive.length === 0) {
    const legacy = legacyFiles(root);
    if (legacy.length === 0) return { out: '没有需要迁移的旧 context。', code: 0 };
    return { out: `迁移计划（逐文件执行）：\n${migratePlan(legacy)}`, code: 0 };
  }
  const entries = loadEntries(root);
  const aliases = new Set(entries.flatMap((e) => e.aliases.map((a) => a.toUpperCase())));
  // 先检查全部文件、一次报全，再统一归档。
  const checks = archive.map((file) => {
    if (!existsSync(join(root, file))) throw new UserError(`文件不存在：${file}`);
    // 有 D 编号的旧决策必须逐条迁移，防止拆分时漏条。
    const ids = [...readFileSync(join(root, file), 'utf8').matchAll(/^#{2,4}\s+(D\d+)\b/gm)].map((m) => m[1].toUpperCase());
    const missing = [...new Set(ids)].filter((id) => !aliases.has(id));
    // 归档会让代码、测试、文档里对旧文件的引用失效；INDEX 会原地重新生成，不查。
    const refs = file === INDEX_FILE ? [] : referencesTo(root, file, archive);
    const refList = refs.slice(0, REF_LIST_MAX).map((r) => `  ${r.file}:${r.line}  ${r.text.slice(0, 80)}`);
    if (refs.length > REF_LIST_MAX) refList.push(`  另有 ${refs.length - REF_LIST_MAX} 处`);
    return { file, ids, missing, refs, refList, ledger: ledgerProblems(root, file, entries) };
  });
  const problems: string[] = [];
  for (const { file, missing, refs, refList, ledger } of checks) {
    problems.push(...ledger);
    if (missing.length) problems.push(`${file} 里这些决策还没有对应条目（按别名匹配）：${missing.join('、')}。补录后再归档。`);
    if (refs.length) {
      problems.push(
        `${file} 归档后，这些位置的引用会失效：`,
        ...refList,
        `逐处改为指向对应条目，或指向归档路径 docs/archive/${basename(file)}，再归档。`,
      );
    }
  }
  if (problems.length && !force) throw new UserError([...problems, '确认不处理时加 --force。'].join('\n'));

  const lines: string[] = [];
  for (const { file, ids, missing, refs, refList, ledger } of checks) {
    mkdirSync(join(root, 'docs/archive'), { recursive: true });
    let target = `docs/archive/${basename(file)}`;
    if (existsSync(join(root, target))) target = target.replace(/\.md$/, `-${today()}.md`);
    if (isGitRepo(root) && isTracked(root, file)) gitMove(root, file, target);
    else renameSync(join(root, file), join(root, target));
    const uniq = new Set(ids).size;
    const coverage = uniq ? `；D 编号已迁移 ${uniq - missing.length}/${uniq}` : '';
    lines.push(`已归档 ${file} → ${target}${coverage}${missing.length ? `（--force 跳过：${missing.join('、')}）` : ''}`);
    if (ledger.length) lines.push('--force 跳过台账检查：', ...ledger.map((s) => `  ${s}`));
    else if (needsLedger(file)) lines.push(`台账 ${ledgerPath(file)} 保留，记录每个单元的去向`);
    if (refs.length) lines.push(`--force 跳过 ${refs.length} 处失效引用：`, ...refList);
  }
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root))));
  return { out: lines.join('\n'), code: 0 };
}

function ledgerProblems(root: string, file: string, entries: Entry[]): string[] {
  if (!needsLedger(file)) return [];
  const path = ledgerPath(file);
  if (!existsSync(join(root, path))) return [`${file} 没有迁移台账：运行 docstrata migrate --ledger ${file}，拆分时逐行填去向。`];
  const r = checkLedger(root, file, readFileSync(join(root, path), 'utf8'), entries);
  const out: string[] = [];
  if (r.unfilled.length) {
    const shown = r.unfilled.slice(0, REF_LIST_MAX).join('、');
    out.push(`${path} 有 ${r.unfilled.length}/${r.total} 个单元未填去向：${shown}${r.unfilled.length > REF_LIST_MAX ? '…' : ''}`);
  }
  if (r.invalid.length) {
    out.push(`${path} 有 ${r.invalid.length} 个无效去向：`, ...r.invalid.slice(0, REF_LIST_MAX).map((s) => `  ${s}`));
  }
  return out;
}

export function migrateLedger(root: string, files: string[]): Output {
  if (!isInitialized(root)) throw new UserError('先运行 docstrata init');
  if (files.length === 0) throw new UserError('用法：docstrata migrate --ledger <文件>...');
  for (const file of files) if (!existsSync(join(root, file))) throw new UserError(`文件不存在：${file}`);
  const lines: string[] = [];
  for (const file of files) {
    const path = ledgerPath(file);
    if (!needsLedger(file)) lines.push(`${file} 不迁移内容，直接 --archive，不需要台账。`);
    else if (existsSync(join(root, path))) lines.push(`台账已存在，未覆盖：${path}`);
    else {
      const text = readFileSync(join(root, file), 'utf8');
      mkdirSync(join(root, 'docs/archive'), { recursive: true });
      writeFileSync(join(root, path), renderLedger(file, text));
      lines.push(`已生成台账 ${path}（${units(text).length} 个单元）。拆分时逐行填去向，填完再 --archive。`);
    }
  }
  return { out: lines.join('\n'), code: 0 };
}
