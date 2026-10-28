import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACTIVE_STATUSES, STATUSES, type Entry } from './entries.ts';
import { matchFiles } from './git.ts';
import { compactIndex, INDEX_FILE } from './index-gen.ts';
import { lintProse, type Issue } from './lint.ts';
import { brokenLinks } from './refs.ts';
import { freshnessMap, type Freshness } from './stale.ts';

// 条目正文行数上限：决策兼容 Matt ADR 的"一段话"风格，踩坑只写现象、原因、做法。
const MAX_LINES = { decision: 40, gotcha: 30 } as const;
// SessionStart 注入上限 10,000 字符，INDEX 要留出余量。
const INDEX_MAX_CHARS = 8000;

export interface CheckReport {
  entries: Entry[];
  freshness: Map<string, Freshness>;
  errors: Issue[];
  warnings: Issue[];
}

export function runCheck(root: string, entries: Entry[], inGit: boolean): CheckReport {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const err = (file: string, rule: string, message: string) => errors.push({ level: 'error', file, rule, message });
  const warn = (file: string, rule: string, message: string, line?: number) => warnings.push({ level: 'warning', file, rule, message, line });
  const byId = new Map<string, Entry>();

  for (const e of entries) {
    const dup = byId.get(e.id);
    if (dup) err(e.file, 'duplicate-id', `编号与 ${dup.file} 重复（${e.id}），改其中一个文件的编号`);
    else byId.set(e.id, e);
  }

  const allAliases = new Map(entries.flatMap((e) => e.aliases.map((a) => [a.toLowerCase(), e.id] as [string, string])));
  const aliasOwner = new Map<string, string>();
  for (const e of entries) {
    if (!e.title) err(e.file, 'title', '缺少 "# 标题" 行');
    if (!(STATUSES as readonly string[]).includes(e.status)) {
      err(e.file, 'status', `status "${e.status}" 不在词表内（${STATUSES.join(' / ')}）`);
    }
    for (const a of e.aliases) {
      const key = a.toLowerCase();
      const owner = aliasOwner.get(key);
      if (owner && owner !== e.id) err(e.file, 'alias', `别名 ${a} 已被 ${owner} 使用`);
      if (byId.has(a.toUpperCase())) err(e.file, 'alias', `别名 ${a} 与条目编号冲突`);
      aliasOwner.set(key, e.id);
    }
    if (e.supersededBy) {
      const next = byId.get(e.supersededBy);
      if (!next) err(e.file, 'supersede', `superseded-by 指向不存在的 ${e.supersededBy}`);
      else if (!next.supersedes.includes(e.id)) warn(e.file, 'supersede', `${e.supersededBy} 的 supersedes 未列出 ${e.id}`);
      if (e.status !== 'superseded') warn(e.file, 'supersede', `有 superseded-by 但 status 是 ${e.status}`);
    } else if (e.status === 'superseded') {
      warn(e.file, 'supersede', 'status 是 superseded，但没有 superseded-by');
    }
    for (const prev of e.supersedes) {
      if (!byId.has(prev)) err(e.file, 'supersede', `supersedes 指向不存在的 ${prev}`);
    }
    for (const prev of e.amends) {
      const old = byId.get(prev);
      if (!old) err(e.file, 'amend', `amends 指向不存在的 ${prev}`);
      else if (!old.amendedBy.includes(e.id)) warn(old.file, 'amend', `${e.id} 的 amends 列出了本条，但本条 amended-by 未列出 ${e.id}`);
    }
    for (const next of e.amendedBy) {
      const by = byId.get(next);
      if (!by) err(e.file, 'amend', `amended-by 指向不存在的 ${next}`);
      else if (!by.amends.includes(e.id)) warn(e.file, 'amend', `amended-by 列出了 ${next}，但 ${next} 的 amends 未列出本条`);
    }
    if (inGit && e.sources.length && ACTIVE_STATUSES.has(e.status) && matchFiles(root, e.sources).length === 0) {
      warn(e.file, 'sources', `sources 没有匹配到任何文件：${e.sources.join(', ')}`);
    }
    const text = readFileSync(join(root, e.file), 'utf8');
    const offset = text.split('\n').length - e.body.split('\n').length;
    warnings.push(...lintProse(e.file, e.body.replace(/^#\s+.*$/m, ''), { maxLines: MAX_LINES[e.kind], lineOffset: offset }));
    // 条目只写一个现行结论，引用只指向更早的条目；被后续条目部分推翻时由新条目 amends 指向本条，而不是在本条正文里补注释。
    if (ACTIVE_STATUSES.has(e.status)) {
      const fix = '推翻它的条目上用 amends 指向本条（record --amends），并删掉这句注释';
      const later = new Set<string>();
      let firstLine = 0;
      e.body.split('\n').forEach((raw, i) => {
        const line = raw.replace(/`[^`]*`/g, '');
        if (line.includes('[过期]')) {
          warn(e.file, 'stale-note', `有效条目正文里有 [过期] 注释：读者只看标题会误以为整条仍成立。${fix}`, offset + i + 1);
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
        const ids = [...later].join('、');
        warn(e.file, 'stale-note', `正文引用了更晚的条目 ${ids}：条目写下时不知道之后的决策，这多半是事后补的说明。若它们改变了本条结论，${fix}；若只是补的指针，删掉它，由新条目引用本条`, firstLine);
      }
    }
  }

  for (const e of entries) {
    const seen = new Set<string>([e.id]);
    let cur = e.supersededBy;
    while (cur) {
      if (seen.has(cur)) {
        err(e.file, 'supersede-cycle', `取代链成环：${[...seen, cur].join(' → ')}`);
        break;
      }
      seen.add(cur);
      cur = byId.get(cur)?.supersededBy ?? '';
    }
  }

  for (const file of proseDocs(root)) {
    const text = readFileSync(join(root, file), 'utf8');
    warnings.push(...lintProse(file, text));
    const injected = file === INDEX_FILE ? compactIndex(text).length : 0;
    if (injected > INDEX_MAX_CHARS) {
      warn(file, 'length', `INDEX 注入版 ${injected} 字符，超过 ${INDEX_MAX_CHARS}：会话开始注入时会被截断，精简手写部分或缩短条目标题`);
    }
  }

  if (inGit) {
    for (const r of brokenLinks(root)) warn(r.file, 'broken-link', `链接指向不存在的文件：${r.text}`, r.line);
  }

  return { entries, freshness: freshnessMap(root, entries, inGit), errors, warnings };
}

// 一行里引用到的条目编号：标准编号（ADR-0012）和别名（D12），别名按整词匹配。
function entryRefs(line: string, aliases: Map<string, string>): string[] {
  const refs = [...line.matchAll(/\b(?:ADR|GOTCHA)-\d{4}\b/g)].map((m) => m[0]);
  for (const m of line.matchAll(/[A-Za-z][\w.-]*\d/g)) {
    const owner = aliases.get(m[0].toLowerCase());
    if (owner) refs.push(owner);
  }
  return refs;
}

// docs/ 顶层的手写文档（prd 等）也受写作规范约束；条目目录 README 是生成物，不查。
function proseDocs(root: string): string[] {
  const dir = join(root, 'docs');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => n.endsWith('.md'))
    .sort()
    .map((n) => `docs/${n}`);
}

export function formatReport(r: CheckReport, inGit: boolean): string {
  const lines: string[] = [];
  const count = (k: string) => r.entries.filter((e) => e.kind === k).length;
  lines.push(`docstrata check：${r.entries.length} 条条目（决策 ${count('decision')}，踩坑 ${count('gotcha')}）`);
  if (!inGit) lines.push('不是 git 仓库：跳过过期检测。');

  const section = (title: string, items: string[]) => {
    if (items.length === 0) return;
    lines.push('', `${title}（${items.length}）`, ...items.map((s) => `  ${s}`));
  };
  const loc = (i: Issue) => (i.line ? `${i.file}:${i.line}` : i.file);
  const pick = (f: Freshness) => r.entries.filter((e) => r.freshness.get(e.id) === f);
  const entryLine = (e: Entry) => `${e.id} ${e.title} · ${e.file}`;

  section('错误', r.errors.map((i) => `${loc(i)}  ${i.message}`));
  section('过期 — 复核后运行 docstrata verify <id>；整条不成立用 record --supersedes <id> 取代，部分不成立用 record --amends <id>', pick('stale').map(entryLine));
  section('未核实 — 有 sources 但没有核实记录，复核后运行 docstrata verify <id>', pick('unverified').map(entryLine));
  const noSources = pick('no-sources');
  if (noSources.length) lines.push('', `无 sources，不参与过期检测（${noSources.length}）：${noSources.map((e) => e.id).join('、')}`);
  const broken = r.warnings.filter((i) => i.rule === 'broken-link');
  section('断链 — 改为指向现有文件；旧文档已归档的指向 docs/archive/ 下的同名文件', broken.map((i) => `${loc(i)}  ${i.message}`));
  section('写作提示', r.warnings.filter((i) => i.rule !== 'broken-link').map((i) => `${loc(i)}  [${i.rule}] ${i.message}`));
  if (r.errors.length === 0 && r.warnings.length === 0 && pick('stale').length === 0) lines.push('', '没有问题。');
  return lines.join('\n');
}

export function reportJson(r: CheckReport): object {
  const pick = (f: Freshness) => r.entries.filter((e) => r.freshness.get(e.id) === f).map((e) => e.id);
  return {
    entries: r.entries.map((e) => ({ id: e.id, kind: e.kind, title: e.title, status: e.status, file: e.file, freshness: r.freshness.get(e.id) })),
    stale: pick('stale'),
    unverified: pick('unverified'),
    noSources: pick('no-sources'),
    errors: r.errors,
    warnings: r.warnings,
  };
}
