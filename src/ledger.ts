import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, join, posix, sep } from 'node:path';
import { isActive, resolveEntry, type Entry } from './entries.ts';

// 迁移台账：旧文件逐个单元登记去向，归档前由 CLI 校验单元完整且硬数据未丢失。

// 不迁移内容、直接归档的旧文件不需要台账：wiki 类内容代码能推出，旧 INDEX 会重新生成。
const NO_LEDGER = new Set(['wiki.md', 'repo-wiki.md', 'INDEX.md']);

export interface Unit {
  line: number;
  text: string;
  span: string;
}

export function needsLedger(file: string): boolean {
  return !NO_LEDGER.has(basename(file));
}

export function ledgerPath(file: string): string {
  return `docs/archive/${basename(file).replace(/\.md$/, '')}.map.md`;
}

// 单元：标题、顶层列表项（以及首个标题/列表前的非空前言）。以加粗标签开头的列表项（"- **理由**："）是所在标题的字段，不单列。
export function units(text: string): Unit[] {
  const lines = text.split('\n');
  const starts: { line: number; idx: number; text: string }[] = [];
  let fence = false;
  lines.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    if (fence) return;
    const heading = /^#{1,6}\s/.test(l);
    const item = /^([-*+]|\d+[.)])\s/.test(l) && !/^[-*+]\s+\*\*[^*]+\*\*\s*[：:]/.test(l);
    if (heading || item) starts.push({ line: i + 1, idx: i, text: l.trim() });
  });
  if (starts.length === 0 && text.trim()) {
    return [{ line: 1, text: text.trim().split('\n')[0], span: text }];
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
    return { line: s.line, text: s.text, span: lines.slice(s.idx, endIdx).join('\n') };
  });
}

function stripFences(text: string): string {
  let fence = false;
  const out: string[] = [];
  for (const l of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(l)) {
      fence = !fence;
      continue;
    }
    if (!fence) out.push(l);
  }
  return out.join('\n');
}

export interface HardToken {
  kind: 'date' | 'metric' | 'code';
  raw: string;
  norm: string;
}

function normSpace(s: string): string {
  return s.replace(/\s+/g, '');
}

// 从源单元正文提取硬数据：日期（含中文年月）、带单位/百分比/比例的实测数值（含负号与可选空格）、行内代码标识符。
export function extractHardTokens(span: string, selfFile: string): HardToken[] {
  const clean = stripFences(span);
  const selfBase = basename(selfFile);
  const seen = new Set<string>();
  const out: HardToken[] = [];
  const push = (kind: HardToken['kind'], raw: string, norm: string) => {
    const key = `${kind}:${norm}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ kind, raw, norm });
  };

  for (const m of clean.matchAll(/(?<![0-9])20\d{2}[-/.]\d{1,2}(?:[-/.]\d{1,2})?(?![0-9])/g)) {
    push('date', m[0], m[0]);
  }
  for (const m of clean.matchAll(/(?<![0-9])20\d{2}\s*年\s*\d{1,2}\s*月(?:\s*\d{1,2}\s*日)?/g)) {
    push('date', m[0].trim(), normSpace(m[0]));
  }
  for (const m of clean.matchAll(
    /(?<![A-Za-z0-9_])-?\d+(?:\.\d+)?\s*(?:%|ms|s|MB|GB|KB|次|条|家|个|行|篇|份|元|万)(?![A-Za-z0-9_])|(?<![A-Za-z0-9_./-])\d+\s*\/\s*\d+(?![A-Za-z0-9_./-])/g,
  )) {
    const raw = m[0].trim();
    push('metric', raw, normSpace(raw));
  }
  for (const m of clean.matchAll(/`([^`\n]{2,60})`/g)) {
    const t = m[1].trim();
    if (!t || /^https?:\/\//i.test(t) || /^<[^>]+>$/.test(t)) continue;
    if (t === selfFile || t === selfBase) continue;
    if (!/[A-Za-z0-9_./-]/.test(t)) continue;
    push('code', t, t);
  }
  return out;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function targetContainsToken(targetText: string, token: HardToken): boolean {
  const clean = stripFences(targetText);
  if (token.kind === 'date') {
    const pattern = token.norm.replace(/[-/.]/g, '[-/.]').replace(/年/g, '\\s*年\\s*').replace(/月/g, '\\s*月\\s*').replace(/日/g, '\\s*日');
    return new RegExp(`(?<![0-9])${pattern}(?![0-9])`).test(clean);
  }
  if (token.kind === 'metric') {
    if (token.norm.includes('/')) {
      const [a, b] = token.norm.split('/');
      return new RegExp(`(?<![A-Za-z0-9_./-])${escapeRe(a)}\\s*\\/\\s*${escapeRe(b)}(?![A-Za-z0-9_./-])`).test(clean);
    }
    const m = /^(-?\d+(?:\.\d+)?)(.+)$/.exec(token.norm);
    if (!m) return clean.includes(token.raw);
    return new RegExp(`(?<![A-Za-z0-9_0-9])${escapeRe(m[1])}\\s*${escapeRe(m[2])}(?![A-Za-z0-9_])`).test(clean);
  }
  // code identifier：完整标识符边界匹配（防止 old_flag 误匹配 old_flag_v2）
  return new RegExp(`(?<![A-Za-z0-9_])${escapeRe(token.norm)}(?![A-Za-z0-9_])`).test(targetText);
}

export function renderLedger(file: string, text: string): string {
  const rows = units(text).map((u) => {
    const s = u.text.replace(/→/g, '->');
    return `- L${u.line} ${s.length > 60 ? `${s.slice(0, 60)}…` : s} → `;
  });
  return [
    `# 迁移台账：${file}`,
    '',
    `迁移时在每行 → 之后填这个单元的去向。\`docstrata migrate --archive ${file}\` 归档前会逐行核对。有去向没填、去向无效，或者原文的日期、数值、代码标识符没有出现在去向指向的文档里时，拒绝归档。去向的写法：`,
    '',
    '- ADR 的编号或别名：`ADR-0012`、`D12`，多个用逗号分隔',
    '- 文件路径：`docs/prd.md`，可带章节，例如 `docs/prd.md#需求`',
    '- 有意不保留其中部分数值或标识符时加注：`ADR-0012（删细节：<理由>）`',
    '- `删除：<理由>`，例如 `删除：代码能推出`、`删除：git 可复原`',
    '- `同上`：与上一行相同',
    '',
    '单元是标题和顶层列表项。以加粗标签开头的列表项（例如 `- **理由**：`）算作所在标题的一部分。',
    '',
    '## 单元',
    '',
    ...rows,
    '',
  ].join('\n');
}

export interface LedgerResult {
  total: number;
  unfilled: string[];
  invalid: string[];
}

function normalizeRelPath(p: string): string {
  return posix.normalize(p.replace(/\\/g, '/')).replace(/^\.\//, '');
}

function resolveSafeRepoFile(rootReal: string, root: string, relPath: string): { abs: string; rel: string } | { error: string } {
  const norm = normalizeRelPath(relPath);
  if (!norm || norm.startsWith('/') || norm === '..' || norm.startsWith('../')) {
    return { error: `路径越界（${relPath}）` };
  }
  const abs = join(root, norm);
  if (!existsSync(abs)) return { error: '不是现有的 ADR，也不是现有的文件' };
  try {
    const real = realpathSync(abs);
    if (real !== rootReal && !real.startsWith(rootReal + sep)) {
      return { error: `路径指向仓库之外（${relPath}）` };
    }
    const st = statSync(real);
    if (!st.isFile()) return { error: `目标不是普通文件（${relPath}）` };
    return { abs: real, rel: norm };
  } catch (e) {
    return { error: `无法读取目标文件（${(e as Error).message}）` };
  }
}

export function checkLedger(
  root: string,
  file: string,
  ledger: string,
  entries: Entry[],
  archivingBatch: string[] = [],
): LedgerResult {
  const rootReal = realpathSync(root);
  const normFile = normalizeRelPath(file);
  const activeEntries = entries.filter(isActive);
  const sourceText = existsSync(join(root, normFile)) ? readFileSync(join(root, normFile), 'utf8') : '';
  const sourceUnits = units(sourceText);
  const unitMap = new Map(sourceUnits.map((u) => [u.line, u]));
  const forbiddenTargets = new Set([
    normFile,
    `docs/archive/${basename(normFile)}`,
    ...archivingBatch.map(normalizeRelPath),
  ]);

  const result: LedgerResult = { total: 0, unfilled: [], invalid: [] };
  const fileCache = new Map<string, string>();
  const readCached = (abs: string): string => {
    if (!fileCache.has(abs)) fileCache.set(abs, readFileSync(abs, 'utf8'));
    return fileCache.get(abs)!;
  };

  const seenLines = new Set<number>();
  let prev = '';
  for (const row of ledger.split('\n')) {
    const m = row.match(/^\s*- L(\d+) [^→]*→(.*)$/);
    if (!m) continue;
    result.total++;
    const lineNum = Number(m[1]);
    const at = `L${lineNum}`;
    if (seenLines.has(lineNum)) {
      result.invalid.push(`${at} 台账行号重复`);
      continue;
    }
    seenLines.add(lineNum);
    const unit = unitMap.get(lineNum);
    if (!unit) {
      result.invalid.push(`${at} 源文件中不存在该单元行号（源文件可能已改动，请重新核对台账）`);
      continue;
    }

    const raw = m[2].trim();
    const dest = raw === '同上' ? prev : raw;
    prev = dest;
    if (!dest) {
      result.unfilled.push(at);
      continue;
    }
    if (dest.startsWith('删除')) {
      if (!/^删除[：:]\s*\S/.test(dest)) result.invalid.push(`${at} 删除没写理由`);
      continue;
    }

    let skipHardCheck = false;
    let cleanDest = dest;
    const dropMatch = /[（(]删细节(?:[：:]\s*([^）)]*))?[）)]/.exec(dest);
    if (dropMatch) {
      if (!dropMatch[1]?.trim()) {
        result.invalid.push(`${at} 删细节没写理由`);
        continue;
      }
      skipHardCheck = true;
      cleanDest = dest.replace(dropMatch[0], '').trim();
    }

    const tokens = cleanDest
      .split(/[,，、]/)
      .map((t) => t.replace(/`/g, '').trim())
      .filter(Boolean);
    if (tokens.length === 0) {
      result.invalid.push(`${at} 缺少有效去向目标`);
      continue;
    }

    const targetFiles: string[] = [];
    let rowBad = false;
    for (const token of tokens) {
      const pathPart = token.split('#')[0];
      const resolved = resolveEntry(activeEntries, token);
      if ('entry' in resolved) {
        const checked = resolveSafeRepoFile(rootReal, root, resolved.entry.file);
        if ('error' in checked) {
          result.invalid.push(`${at} ${token}（${checked.error}）`);
          rowBad = true;
        } else {
          targetFiles.push(checked.abs);
        }
        continue;
      }
      const normPath = normalizeRelPath(pathPart);
      if (forbiddenTargets.has(normPath)) {
        result.invalid.push(`${at} ${token}（去向不能是被归档的文件本身或同批归档文件）`);
        rowBad = true;
        continue;
      }
      const checked = resolveSafeRepoFile(rootReal, root, normPath);
      if ('error' in checked) {
        result.invalid.push(`${at} ${token}（${checked.error}）`);
        rowBad = true;
      } else {
        targetFiles.push(checked.abs);
      }
    }

    if (!rowBad && !skipHardCheck && targetFiles.length > 0) {
      const hardTokens = extractHardTokens(unit.span, normFile);
      if (hardTokens.length > 0) {
        const combined = targetFiles.map(readCached).join('\n');
        const missing = hardTokens.filter((tok) => !targetContainsToken(combined, tok));
        if (missing.length > 0) {
          const shown = missing.slice(0, 5).map((t) => `\`${t.raw}\``).join('、');
          const extra = missing.length > 5 ? ` 等 ${missing.length} 项` : '';
          result.invalid.push(`${at} 遗漏数据：${shown}${extra} 未出现在目标 ${cleanDest}（补入目标，或在去向后注"（删细节：<理由>）"）`);
        }
      }
    }
  }

  for (const u of sourceUnits) {
    if (!seenLines.has(u.line)) {
      result.invalid.push(`L${u.line} 源单元缺少对应的台账行（请补齐或重新生成台账）`);
    }
  }
  return result;
}
