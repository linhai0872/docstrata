import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Entry } from './entries.ts';

// 迁移台账：旧文件逐个单元登记去向，归档前由 CLI 校验，防止拆分时漏掉内容。

// 不迁移内容、直接归档的旧文件不需要台账：wiki 类内容代码能推出（D26），旧 INDEX 会重新生成。
const NO_LEDGER = new Set(['wiki.md', 'repo-wiki.md', 'INDEX.md']);

export function needsLedger(file: string): boolean {
  return !NO_LEDGER.has(basename(file));
}

export function ledgerPath(file: string): string {
  return `docs/archive/${basename(file).replace(/\.md$/, '')}.map.md`;
}

// 单元：标题、顶层列表项。以加粗标签开头的列表项（"- **理由**："）是所在标题的字段，不单列。
export function units(text: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  let fence = false;
  text.split('\n').forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    if (fence) return;
    const heading = /^#{1,6}\s/.test(l);
    const item = /^([-*+]|\d+[.)])\s/.test(l) && !/^[-*+]\s+\*\*[^*]+\*\*\s*[：:]/.test(l);
    if (heading || item) out.push({ line: i + 1, text: l.trim() });
  });
  // 没有标题和列表的文件整体算一个单元。
  if (out.length === 0 && text.trim()) out.push({ line: 1, text: text.trim().split('\n')[0] });
  return out;
}

export function renderLedger(file: string, text: string): string {
  const rows = units(text).map((u) => {
    const s = u.text.replace(/→/g, '->');
    return `- L${u.line} ${s.length > 60 ? `${s.slice(0, 60)}…` : s} → `;
  });
  return [
    `# 迁移台账：${file}`,
    '',
    `迁移时在每行 → 之后填这个单元的去向。\`docstrata migrate --archive ${file}\` 归档前逐行校验，有未填或无效的去向就拒绝归档。去向写法：`,
    '',
    '- 条目编号或别名：`ADR-0012`、`GOTCHA-0003`、`D12`，多个用逗号分隔',
    '- 文件路径：`docs/prd.md`，可带章节，例如 `docs/prd.md#需求`',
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

export function checkLedger(root: string, file: string, ledger: string, entries: Entry[]): LedgerResult {
  const known = new Set(entries.flatMap((e) => [e.id, ...e.aliases.map((a) => a.toUpperCase())]));
  const self = new Set([file, `docs/archive/${basename(file)}`]);
  const result: LedgerResult = { total: 0, unfilled: [], invalid: [] };
  let prev = '';
  for (const row of ledger.split('\n')) {
    const m = row.match(/^\s*- L(\d+) [^→]*→(.*)$/);
    if (!m) continue;
    result.total++;
    const at = `L${m[1]}`;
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
    for (const token of dest.split(/[,，、]/).map((t) => t.replace(/`/g, '').trim()).filter(Boolean)) {
      const path = token.split('#')[0];
      if (known.has(token.toUpperCase())) continue;
      if (self.has(path)) result.invalid.push(`${at} ${token}（去向不能是被归档的文件本身）`);
      else if (!path || !existsSync(join(root, path))) result.invalid.push(`${at} ${token}（不是现有条目，也不是现有文件）`);
    }
  }
  return result;
}
