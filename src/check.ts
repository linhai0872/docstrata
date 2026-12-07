import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { loadConfig, type Config } from './config.ts';
import { ACTIVE_STATUSES, legacyGotchaFiles, normalizeRef, STATUSES, type Entry } from './entries.ts';
import { matchFiles } from './git.ts';
import { AGENTS_FILE, findGeneratedRegion, INDEX_FILE, planManagedFiles } from './index-gen.ts';
import { lintProse, type Issue } from './lint.ts';
import { brokenLinks } from './refs.ts';

// 条目正文行数上限：决策兼容 Matt ADR 的"一段话"风格。
const MAX_LINES = 20;
// 实测断言词与条件锚点：实测类结论须在同段给出测试日期/样本量，或写明 recheck-when。
const EMPIRICAL_CLAIM_RE = /实测|压测|基准测试|基准对比|命中率|准确率|召回率/;
const CONDITION_ANCHOR_RE =
  /(?<![0-9])20\d{2}\s*[-年/.]|(?<![A-Za-z0-9_])\d+(?:\.\d+)?\s*(?:家|条|个|次|篇|份|样本|并发|QPS|ms\b)|(?<![A-Za-z0-9_./-])\d+\s*\/\s*\d+(?![A-Za-z0-9_./-])/i;

export interface DocGovItem {
  file: string;
  status: 'ok' | 'wrong-dir' | 'non-chinese-name';
  lines: number;
  title: string;
  reason?: string;
}

export interface CheckReport {
  entries: Entry[];
  docs: DocGovItem[];
  errors: Issue[];
  warnings: Issue[];
}

function stripFences(text: string): string {
  let fence = false;
  const kept: string[] = [];
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    if (!fence) kept.push(line);
  }
  return kept.join('\n');
}

function matchesPattern(name: string, patterns: string[]): boolean {
  return patterns.some((pat) => {
    const escaped = pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`, 'i').test(name);
  });
}

function lstatSafe(abs: string) {
  try {
    return lstatSync(abs);
  } catch {
    return null;
  }
}

function walkDocs(absDir: string, relDir: string, out: string[]): void {
  const dirStat = lstatSafe(absDir);
  if (!dirStat?.isDirectory() || dirStat.isSymbolicLink()) return;
  for (const name of readdirSync(absDir).sort()) {
    if (name.startsWith('.')) continue;
    const rel = relDir ? `${relDir}/${name}` : name;
    if (rel === 'adr' || rel === 'archive' || rel === 'gotchas' || rel === 'knowledge/raw') continue;
    const abs = join(absDir, name);
    const st = lstatSafe(abs);
    if (!st || st.isSymbolicLink()) continue;
    if (st.isDirectory()) walkDocs(abs, rel, out);
    else if (st.isFile() && name.endsWith('.md')) out.push(rel);
  }
}

export function scanDocsGovernance(root: string, config: Config = loadConfig(root)): DocGovItem[] {
  const docsRoot = join(root, 'docs');
  const relFiles: string[] = [];
  walkDocs(docsRoot, '', relFiles);

  return relFiles.map((rel) => {
    const file = `docs/${rel}`;
    const text = readFileSync(join(root, file), 'utf8');
    const lines = text.split('\n').length;
    const title = /^#\s+(.+?)\s*$/m.exec(text)?.[1] ?? '';
    const parts = rel.split('/');
    const base = basename(rel);
    const stem = base.replace(/\.md$/i, '');

    if (file === INDEX_FILE) return { file, status: 'ok', lines, title };

    if (parts.length === 1) {
      if (matchesPattern(base, config.keepOriginalNames)) return { file, status: 'ok', lines, title };
      return {
        file,
        status: 'wrong-dir',
        lines,
        title,
        reason: `不应散放在 docs/ 根目录，请归入规范子目录（${config.docDirs.map((d) => `${d}/`).join('、')}）或按旧文档迁移`,
      };
    }

    const subdir = parts[0];
    if (!config.docDirs.includes(subdir)) {
      return {
        file,
        status: 'wrong-dir',
        lines,
        title,
        reason: `子目录 docs/${subdir}/ 不在规范目录内（允许：${config.docDirs.join('、')}）`,
      };
    }

    if (!matchesPattern(base, config.keepOriginalNames) && !/[\u4e00-\u9fff]/.test(stem)) {
      return {
        file,
        status: 'non-chinese-name',
        lines,
        title,
        reason: '给人读的文档文件名要包含中文（程序或跨团队按原名引用的文件可加入 .docstrata/config.json 的 keepOriginalNames）',
      };
    }

    return { file, status: 'ok', lines, title };
  });
}

export function runCheck(
  root: string,
  entries: Entry[],
  inGit: boolean,
  opts: { verifyIndexSync?: boolean } = {},
): CheckReport {
  const config = loadConfig(root);
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const err = (file: string, rule: string, message: string, line?: number) => errors.push({ level: 'error', file, rule, message, line });
  const warn = (file: string, rule: string, message: string, line?: number) => warnings.push({ level: 'warning', file, rule, message, line });
  const byId = new Map<string, Entry>();

  for (const e of entries) {
    const dup = byId.get(e.id);
    if (dup) err(e.file, 'duplicate-id', `编号与 ${dup.file} 重复（${e.id}），改其中一个文件的编号`);
    else byId.set(e.id, e);
  }

  const aliasOwner = new Map<string, string>();
  for (const e of entries) {
    if (!e.title) err(e.file, 'title', '缺少“# 标题”行');
    const bodyWithoutTitle = e.body.replace(/^#\s+.*$/m, '').trim();
    if (!bodyWithoutTitle) err(e.file, 'empty-body', '正文为空：写清结论与理由');

    if (!(STATUSES as readonly string[]).includes(e.status)) {
      err(e.file, 'status', `status "${e.status}" 不在词表内（${STATUSES.join(' / ')}）`);
    } else if (!ACTIVE_STATUSES.has(e.status)) {
      err(e.file, 'inactive-entry', `已失效条目（${e.status}）不应留在 docs/adr/：把有价值的被否方案与证据并入现行 ADR 后删除本文件`);
    } else if (e.supersededBy) {
      err(e.file, 'inactive-entry', `条目带有 superseded-by（${e.supersededBy}），说明已被取代：请合并到现行 ADR 后删除本文件，或清除该字段`);
    }

    for (const a of e.aliases) {
      const key = normalizeRef(a).toLowerCase();
      const owner = aliasOwner.get(key);
      if (owner && owner !== e.id) err(e.file, 'alias', `别名 ${a} 已被 ${owner} 使用`);
      if (byId.has(normalizeRef(a)) && byId.get(normalizeRef(a))?.id !== e.id) {
        err(e.file, 'alias', `别名 ${a} 与现行条目编号冲突`);
      }
      aliasOwner.set(key, e.id);
    }

    if (inGit && e.sources.length && ACTIVE_STATUSES.has(e.status) && matchFiles(root, e.sources).length === 0) {
      warn(e.file, 'sources', `sources 没有匹配到任何文件（代码可能已移动或删除，请复核该 ADR）：${e.sources.join(', ')}`);
    }

    const text = readFileSync(join(root, e.file), 'utf8');
    const offset = text.split('\n').length - e.body.split('\n').length;
    warnings.push(...lintProse(e.file, e.body.replace(/^#\s+.*$/m, ''), { maxLines: MAX_LINES, lineOffset: offset }));

    if (ACTIVE_STATUSES.has(e.status)) {
      const noFence = stripFences(bodyWithoutTitle);
      if (!e.recheckWhen) {
        for (const para of noFence.split(/\n\s*\n/)) {
          const claimText = para.replace(/`[^`]*`/g, '');
          if (
            EMPIRICAL_CLAIM_RE.test(claimText) &&
            !CONDITION_ANCHOR_RE.test(para) &&
            !/\[(推断|未确认)\]/.test(claimText)
          ) {
            err(
              e.file,
              'empirical-condition',
              '实测结论缺少当时的测试条件：在同段补充测试日期/样本量，或用 frontmatter 字段 recheck-when 写明重查条件',
            );
            break;
          }
        }
      }

      e.body.split('\n').forEach((line, i) => {
        if (!line.replace(/`[^`]*`/g, '').includes('[过期]')) return;
        warn(
          e.file,
          'stale-note',
          '有效条目正文里有 [过期] 注释：读者会把旧结论当成现行结论。把正文改写成现行结论，或用 --supersedes 取代并删除旧条',
          offset + i + 1,
        );
      });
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

  const agentsPath = join(root, AGENTS_FILE);
  if (!existsSync(agentsPath)) {
    err(AGENTS_FILE, 'entrypoint', '缺少 AGENTS.md 入口文件：运行 docstrata init 写入入口指引');
  } else {
    const marker = findGeneratedRegion(readFileSync(agentsPath, 'utf8'));
    if (marker.kind === 'none') err(AGENTS_FILE, 'entrypoint', 'AGENTS.md 缺少 docstrata 托管区：运行 docstrata init 写入入口指引');
    else if (marker.kind === 'malformed') err(AGENTS_FILE, 'entrypoint', `AGENTS.md 托管区残缺（${marker.reason}）：请修复后重新运行 docstrata index`);
  }

  if (opts.verifyIndexSync && !errors.some((i) => i.rule === 'entrypoint')) {
    try {
      const plans = planManagedFiles(root, entries, { skipLegacyIndex: true });
      for (const p of plans) {
        if (p.changed) {
          err(p.file, 'index-out-of-sync', '生成索引或入口托管区与当前内容不一致：运行 docstrata index 并暂存变更后再提交');
        }
      }
    } catch (e) {
      err(INDEX_FILE, 'index-out-of-sync', (e as Error).message);
    }
  }

  const legacyGotchas = legacyGotchaFiles(root);
  if (legacyGotchas.length > 0) {
    err('docs/gotchas', 'legacy-gotchas', `旧目录 docs/gotchas/ 仍有 ${legacyGotchas.length} 条未迁入 docs/adr/，请迁移后删除该目录`);
  }

  for (const file of proseDocs(root)) {
    const text = readFileSync(join(root, file), 'utf8');
    warnings.push(...lintProse(file, text));
  }

  const docs = config.docGovernance ? scanDocsGovernance(root, config) : [];
  if (config.docGovernance) {
    for (const d of docs) {
      if (d.status === 'wrong-dir') err(d.file, 'doc-dir', d.reason ?? '文档目录不合规');
      else if (d.status === 'non-chinese-name') err(d.file, 'doc-name', d.reason ?? '文档文件名缺少中文');
    }
  }

  if (inGit) {
    for (const r of brokenLinks(root)) err(r.file, 'broken-link', `链接指向不存在的文件：${r.text}`, r.line);
  }

  return { entries, docs, errors, warnings };
}

function proseDocs(root: string): string[] {
  const dir = join(root, 'docs');
  const st = lstatSafe(dir);
  if (!st?.isDirectory() || st.isSymbolicLink()) return [];
  return readdirSync(dir)
    .filter((n) => {
      if (!n.endsWith('.md')) return false;
      const fs = lstatSafe(join(dir, n));
      return Boolean(fs?.isFile() && !fs.isSymbolicLink());
    })
    .sort()
    .map((n) => `docs/${n}`);
}

export function formatReport(r: CheckReport, inGit: boolean): string {
  const lines: string[] = [];
  const activeCount = r.entries.filter((e) => ACTIVE_STATUSES.has(e.status)).length;
  lines.push(`docstrata check：${activeCount} 条有效 ADR（共 ${r.entries.length} 个文件）`);
  if (!inGit) lines.push('不是 git 仓库：跳过断链与代码路径匹配检查。');

  const section = (title: string, items: string[]) => {
    if (items.length === 0) return;
    lines.push('', `${title}（${items.length}）`, ...items.map((s) => `  ${s}`));
  };
  const loc = (i: Issue) => (i.line ? `${i.file}:${i.line}` : i.file);

  section('错误（阻断提交）', r.errors.map((i) => `${loc(i)}  [${i.rule}] ${i.message}`));
  section('提示', r.warnings.map((i) => `${loc(i)}  [${i.rule}] ${i.message}`));
  if (r.errors.length === 0 && r.warnings.length === 0) lines.push('', '没有问题。');
  return lines.join('\n');
}

export function reportJson(r: CheckReport): object {
  return {
    entries: r.entries.map((e) => ({
      id: e.id,
      title: e.title,
      status: e.status,
      file: e.file,
      recheckWhen: e.recheckWhen || undefined,
    })),
    docs: r.docs,
    errors: r.errors,
    warnings: r.warnings,
  };
}
