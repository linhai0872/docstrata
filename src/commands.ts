import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';
import { formatReport, reportJson, runCheck, scanDocsGovernance } from './check.ts';
import { CONFIG_FILE, isInitialized, loadConfig, writeDefaultConfig, type Locale } from './config.ts';
import {
  isActive,
  ADR_DIR,
  formatId,
  legacyGotchaFiles,
  loadEntries,
  nextNumber,
  normalizeRef,
  renderNewEntry,
  resolveEntry,
  slugify,
  type Entry,
} from './entries.ts';
import type { FmData } from './frontmatter.ts';
import { gitCommonDir, gitHooksPathConfig, gitMove, gitPath, gitRemove, isFileDirty, isGitRepo, isTracked, matchFiles } from './git.ts';
import { AGENTS_FILE, hasValidGeneratedRegion, INDEX_FILE, rebuildIndexes } from './index-gen.ts';
import { checkLedger, ledgerPath, needsLedger, renderLedger, units } from './ledger.ts';
import { lintProse } from './lint.ts';
import { referencesTo } from './refs.ts';

export class UserError extends Error {}

// 标题会进入 AGENTS.md 清单和文件名，超过上限时提示写短（CJK 按 30 字，非 CJK 放宽至 72 字符）。
const TITLE_MAX_CJK = 30;
const TITLE_MAX_NON_CJK = 72;
const CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;
// 归档前列出的失效引用条数上限，其余只给计数。
const REF_LIST_MAX = 30;
const HOOK_BEGIN = '# docstrata:begin';
const HOOK_END = '# docstrata:end';
// 钩子存放在 .git/hooks，所有分支和 worktree 共用，所以只在当前检出的内容初始化过 docstrata 时才检查。
// 这里用 if 包住而不是提前 exit，因为这段代码会插在已有钩子的前面，提前退出会跳过原有的钩子逻辑。
// PATH 中没有 docstrata 时（例如只装了 Claude Code 插件），改用 init 时记录的 node 与 CLI 路径。
// 记录的路径失效时（插件升级或卸载），提示重新运行 docstrata init。
function hookSnippet(): string {
  const node = shellQuote(process.execPath);
  const cli = shellQuote(realpathSync(process.argv[1] ?? ''));
  return [
    HOOK_BEGIN,
    `if [ -f ${CONFIG_FILE} ]; then`,
    '  if command -v docstrata >/dev/null 2>&1; then',
    '    set -- docstrata',
    `  elif [ -x ${node} ] && [ -f ${cli} ]; then`,
    `    set -- ${node} ${cli}`,
    '  else',
    '    echo "docstrata: 找不到 docstrata 命令。安装后在项目根目录重新运行 docstrata init（或临时用 git commit --no-verify）" >&2',
    '    exit 1',
    '  fi',
    '  DOCSTRATA_OUT=$("$@" check --no-write 2>&1) || { printf \'%s\\n\' "$DOCSTRATA_OUT" >&2; exit 1; }',
    'fi',
    HOOK_END,
  ].join('\n');
}

// 用单引号包住路径，路径里的单引号写成 '\''。
function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

const SHELL_SHEBANG_RE = /^#!\s*(?:\/usr\/bin\/env\s+(?:-S\s+)?(?:sh|bash|zsh|dash)|(?:\/[\w.-]+)*\/(?:sh|bash|zsh|dash))(?:\s|$)/;

export interface Output {
  out: string;
  code: number;
}

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function changedLine(changed: string[]): string[] {
  return changed.length ? [`已更新：${changed.join('、')}`] : [];
}

function dedupeAliases(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const item = normalizeRef(raw);
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export interface RecordArgs {
  kind?: string;
  title?: string;
  body: string;
  sources: string[];
  recheckWhen?: string;
  supersedes: string[];
  aliases: string[];
  slug?: string;
}

const ACCEPTED_LEGACY_KINDS = new Set(['', 'adr', 'decision', 'gotcha']);

export function record(root: string, a: RecordArgs): Output {
  const rawKind = (a.kind ?? '').trim().toLowerCase();
  if (!ACCEPTED_LEGACY_KINDS.has(rawKind)) {
    throw new UserError(`未知参数 "${a.kind}"。用法：docstrata record --title "<结论标题>" [--sources "<glob>"] [--recheck-when "<条件>"] [--supersedes <id>]`);
  }
  let body = a.body.trim();
  let title = a.title?.trim() ?? '';
  const h1 = /^#\s+(.+?)\s*(\n|$)/.exec(body);
  if (h1) {
    title ||= h1[1];
    body = body.slice(h1[0].length).trim();
  }
  if (!title) throw new UserError('缺少标题：用 --title，或让正文第一行是 "# 标题"');
  if (!body) throw new UserError('正文为空：正文从 stdin 传入，例如 docstrata record --title "…" <<\'EOF\' … EOF');
  if (a.recheckWhen && /[\r\n]/.test(a.recheckWhen)) {
    throw new UserError('--recheck-when 不能包含换行，请写成单行条件');
  }

  const entries = loadEntries(root);
  const legacyGotchas = legacyGotchaFiles(root);
  const replaced: Entry[] = [];
  const replacedIds = new Set<string>();
  for (const ref of a.supersedes) {
    if (rawKind === 'gotcha' && legacyGotchas.length > 0 && /^\d+$/.test(ref.trim())) {
      throw new UserError(`存在未迁移的 docs/gotchas/，裸数字 "${ref}" 有歧义：请使用完整编号如 ADR-0001 或迁入后的 GOTCHA-0001 别名`);
    }
    const r = resolveEntry(entries, ref);
    if ('error' in r) throw new UserError(r.error);
    if (replacedIds.has(r.entry.id)) continue;
    replacedIds.add(r.entry.id);
    replaced.push(r.entry);
  }

  // 删除前预检：拒绝覆盖有未提交修改的被取代 ADR，防止丢失工作树改动。
  const inGit = isGitRepo(root);
  if (inGit) {
    for (const e of replaced) {
      if (isTracked(root, e.file) && isFileDirty(root, e.file)) {
        throw new UserError(`被取代的 ${e.id}（${e.file}）有未提交改动，拒绝直接删除：请先提交或清理该文件改动后再 --supersedes`);
      }
    }
  }

  const remainingEntries = entries.filter((e) => !replacedIds.has(e.id));
  for (const alias of a.aliases) {
    const r = resolveEntry(remainingEntries, alias);
    if ('entry' in r) throw new UserError(`别名 ${alias} 已被 ${r.entry.id} 使用`);
  }

  const inheritedAliases = dedupeAliases([
    ...a.aliases,
    ...replaced.flatMap((e) => [e.id, ...e.aliases]),
  ]);

  const num = nextNumber(entries);
  const id = formatId(num);
  const file = `${ADR_DIR}/${String(num).padStart(4, '0')}-${a.slug ? slugify(a.slug) : slugify(title)}.md`;
  const data: FmData = {
    supersedes: replaced.map((e) => e.id),
    aliases: inheritedAliases,
    sources: a.sources,
    ...(a.recheckWhen?.trim() ? { 'recheck-when': a.recheckWhen.trim() } : {}),
    created: today(),
  };

  mkdirSync(join(root, ADR_DIR), { recursive: true });
  writeFileSync(join(root, file), renderNewEntry(data, title, body));

  const danglingRefs: string[] = [];
  for (const e of replaced) {
    // 仅排除同批删除的文件，保留新 ADR 参与引用检查（防止新正文误链旧文件名）。
    const refs = referencesTo(root, e.file, replaced.map((x) => x.file));
    for (const r of refs.slice(0, 10)) danglingRefs.push(`  ${r.file}:${r.line}  ${r.text.slice(0, 80)}`);
    if (inGit && isTracked(root, e.file)) gitRemove(root, e.file);
    else if (existsSync(join(root, e.file))) unlinkSync(join(root, e.file));
  }

  const lines = [`已记录 ${id}：${file}`];
  if (replaced.length) {
    lines.push(`已取代并删除：${replaced.map((e) => e.id).join('、')}（它们的编号和别名现在指向 ${id}）`);
  }
  if (danglingRefs.length) {
    lines.push(`注意：以下位置仍直接引用了已删除的旧文件名，请改为指向 ${file}：`, ...danglingRefs);
  }
  if (a.sources.length && inGit && matchFiles(root, a.sources).length === 0) {
    lines.push(`提示：sources 没有匹配到任何文件：${a.sources.join(', ')}`);
  }
  // 手写的旧 INDEX 留给 migrate 归档，这里不往里追加生成内容。
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root), { skipLegacyIndex: true })));
  const tips = lintProse(file, body).map((i) => `  [${i.rule}] ${i.message}`);
  const titleLength = [...title].length;
  const titleLimit = CJK_RE.test(title) ? TITLE_MAX_CJK : TITLE_MAX_NON_CJK;
  if (titleLength > titleLimit) {
    const unit = titleLimit === TITLE_MAX_CJK ? '字' : '字符';
    tips.unshift(
      `  [title-length] 标题 ${titleLength} ${unit}，超过 ${titleLimit} ${unit}：标题会进入 AGENTS.md 清单和文件名，请写成一句短结论`,
    );
  }
  if (tips.length) lines.push('写作提示：', ...tips);
  return { out: lines.join('\n'), code: 0 };
}

export function check(root: string, json: boolean, noWrite = false): Output {
  const inGit = isGitRepo(root);
  // 先校验入口是否缺失或残缺，再按需重建索引（--no-write 模式绝不修改工作树）。
  let changed: string[] = [];
  if (!noWrite) {
    const agentsAbs = join(root, AGENTS_FILE);
    const hasAgents = existsSync(agentsAbs) && hasValidGeneratedRegion(readFileSync(agentsAbs, 'utf8'));
    if (hasAgents) {
      changed = rebuildIndexes(root, loadEntries(root), { skipLegacyIndex: true });
    }
  }
  const report = runCheck(root, loadEntries(root), inGit, { verifyIndexSync: noWrite });
  const code = report.errors.length ? 1 : 0;
  if (json) return { out: JSON.stringify(reportJson(report), null, 2), code };
  return { out: [formatReport(report, inGit), ...(changed.length ? ['', ...changedLine(changed)] : [])].join('\n'), code };
}

export function index(root: string): Output {
  const changed = rebuildIndexes(root, loadEntries(root), { ensureAgents: true });
  return { out: changed.length ? changedLine(changed).join('') : '索引已是最新。', code: 0 };
}

export function docs(root: string, json: boolean): Output {
  const config = loadConfig(root);
  const items = scanDocsGovernance(root, config);
  if (json) return { out: JSON.stringify(items, null, 2), code: 0 };
  if (items.length === 0) return { out: 'docs/ 下暂无待盘点的非 ADR 文档。', code: 0 };
  const bad = items.filter((i) => i.status !== 'ok');
  const lines = [`docs/ 文档盘点：共 ${items.length} 份（合规 ${items.length - bad.length}，待整理 ${bad.length}）`, ''];
  const nameTag = config.docNaming === 'zh' ? '需中文命名' : config.docNaming === 'ascii' ? '需英文命名' : '文件名不合规';
  for (const item of items) {
    const tag = item.status === 'ok' ? 'OK' : item.status === 'wrong-dir' ? '目录不合规' : nameTag;
    const titlePart = item.title ? ` — ${item.title}` : '';
    lines.push(`- [${tag}] ${item.file}（${item.lines} 行）${titlePart}`);
    if (item.reason) lines.push(`    ${item.reason}`);
  }
  return { out: lines.join('\n'), code: 0 };
}

// 旧版 docstrata 的层文件。wiki / repo-wiki 是代码能推出的内容，直接归档不迁移。
const LEGACY: { file: string; plan: string }[] = [
  {
    file: 'docs/requirements.md',
    plan: '仍然有效的 "### D<n>" 决策用 record --alias D<n> 记成 ADR。已经被推翻的决策写进取代它的 ADR，旧的 D<n> 也传给 --alias。背景、目标和 R<n> 需求并入 docs/prd.md',
  },
  { file: 'docs/dev.md', plan: '能写进代码的内容写成注释或测试。满足记录条件的决策、被否决的方案和实测数据用 record 记成 ADR，数据带上日期和样本量。其余内容不保留' },
  { file: 'docs/wiki.md', plan: '内容可以从代码看出来，不迁移，直接归档' },
  { file: 'docs/repo-wiki.md', plan: '内容可以从代码看出来，不迁移，直接归档' },
];

function legacyFiles(root: string): { file: string; plan: string; lines: number }[] {
  const items = [...LEGACY];
  if (existsSync(join(root, INDEX_FILE)) && !hasValidGeneratedRegion(readFileSync(join(root, INDEX_FILE), 'utf8'))) {
    items.push({ file: INDEX_FILE, plan: '手写的索引，直接归档。归档后由 docstrata index 重新生成' });
  }
  return items
    .filter((i) => existsSync(join(root, i.file)))
    .map((i) => ({ ...i, lines: readFileSync(join(root, i.file), 'utf8').split('\n').length }));
}

function hasClaudeImportLine(text: string): boolean {
  let fence = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    if (!fence && new RegExp(`^\\s*@${AGENTS_FILE.replace('.', '\\.')}\\s*$`).test(line)) return true;
  }
  return false;
}

function ensureClaudeBridge(root: string): string | null {
  const claudePath = join(root, 'CLAUDE.md');
  try {
    const st = lstatSync(claudePath);
    if (st.isSymbolicLink()) return '跳过 CLAUDE.md：检测到符号链接，请手动确认其指向 AGENTS.md';
  } catch {
    // 不存在则创建
  }
  if (!existsSync(claudePath)) {
    writeFileSync(claudePath, `@${AGENTS_FILE}\n`);
    return '已创建 CLAUDE.md（指向 @AGENTS.md）';
  }
  const existing = readFileSync(claudePath, 'utf8');
  if (hasClaudeImportLine(existing)) return null;
  writeFileSync(claudePath, `${existing.trimEnd()}\n\n@${AGENTS_FILE}\n`);
  return '已更新 CLAUDE.md（追加 @AGENTS.md 引用）';
}

function installPreCommitHook(root: string): string | null {
  const HOOK_SNIPPET = hookSnippet();
  if (!isGitRepo(root)) return null;
  const hooksCfg = gitHooksPathConfig(root);
  if (hooksCfg === '/dev/null') {
    return '跳过 pre-commit 安装：当前仓库 core.hooksPath 指向 /dev/null（已禁用钩子）';
  }
  const hookFile = gitPath(root, 'hooks/pre-commit');
  const commonDir = gitCommonDir(root);
  if (!hookFile || !commonDir) return null;

  // 防止覆写用户全局或仓库外的共享 hooks 目录（同时兼容 macOS /var -> /private/var）。
  const commonReal = realpathSync(commonDir);
  const rootReal = realpathSync(root);
  const hookDir = dirname(hookFile);
  const hookDirReal = existsSync(hookDir) ? realpathSync(hookDir) : hookDir;
  const hookInRepo =
    hookDirReal === commonReal ||
    hookDirReal.startsWith(commonReal + sep) ||
    hookDirReal === rootReal ||
    hookDirReal.startsWith(rootReal + sep);
  if (!hookInRepo) {
    return `跳过 pre-commit 安装：core.hooksPath 指向仓库外路径（${hookFile}），请手动集成 \`docstrata check --no-write\``;
  }

  mkdirSync(dirname(hookFile), { recursive: true });

  if (!existsSync(hookFile)) {
    writeFileSync(hookFile, `#!/bin/sh\n${HOOK_SNIPPET}\n`);
    chmodSync(hookFile, 0o755);
    return '已安装 git pre-commit 钩子（提交前自动运行 docstrata check --no-write）';
  }

  const st = lstatSync(hookFile);
  if (st.isSymbolicLink()) return `跳过 pre-commit 安装：${hookFile} 是符号链接，请手动集成 \`docstrata check --no-write\``;
  const existing = readFileSync(hookFile, 'utf8');
  if (existing.startsWith('#!') && !SHELL_SHEBANG_RE.test(existing)) {
    return `跳过 pre-commit 安装：现有钩子不是 POSIX shell 脚本（${existing.split('\n')[0]}），请手动调用 \`docstrata check --no-write\``;
  }
  if ((st.mode & 0o111) === 0) {
    return '跳过 pre-commit 安装：现有钩子文件未启用可执行权限，请手动启用并集成 `docstrata check --no-write`';
  }

  const start = existing.indexOf(HOOK_BEGIN);
  const end = existing.indexOf(HOOK_END);
  let next: string;
  if (start !== -1 && end !== -1 && end >= start) {
    next = existing.slice(0, start) + HOOK_SNIPPET + existing.slice(end + HOOK_END.length);
  } else if (existing.startsWith('#!')) {
    const nl = existing.indexOf('\n');
    const shebang = nl === -1 ? existing : existing.slice(0, nl);
    const rest = nl === -1 ? '' : existing.slice(nl + 1);
    next = `${shebang}\n${HOOK_SNIPPET}\n${rest}`;
  } else {
    next = `#!/bin/sh\n${HOOK_SNIPPET}\n${existing}`;
  }

  if (next === existing) return null;
  writeFileSync(hookFile, next);
  return '已更新 git pre-commit 钩子（保留原有钩子逻辑与权限）';
}

export function init(root: string, opts: { locale?: Locale } = {}): Output {
  const lines: string[] = [];
  const created = writeDefaultConfig(root, opts.locale);
  const config = loadConfig(root);
  if (created) {
    lines.push('已创建 .docstrata/config.json');
  } else if (opts.locale && config.locale !== opts.locale) {
    lines.push(`.docstrata/config.json 已存在，未覆盖 locale（当前为 ${config.locale}；如需切换请直接修改 .docstrata/config.json）`);
  } else {
    lines.push('.docstrata/config.json 已存在');
  }
  // 先识别旧版文件（特别是无生成标记的手写 docs/INDEX.md），再重建索引，避免提前覆盖旧 INDEX。
  const legacy = legacyFiles(root);
  const gotchas = legacyGotchaFiles(root);
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root), { ensureAgents: true, skipLegacyIndex: true })));
  const claudeMsg = ensureClaudeBridge(root);
  if (claudeMsg) lines.push(claudeMsg);
  const hookMsg = installPreCommitHook(root);
  if (hookMsg) lines.push(hookMsg);

  const unsorted = scanDocsGovernance(root, config).filter((d) => d.status !== 'ok' && !legacy.some((l) => l.file === d.file));

  if (legacy.length === 0 && gotchas.length === 0 && unsorted.length === 0) {
    lines.push('初始化完成。记录条件和写法见 AGENTS.md 中的 docstrata 区段。');
    return { out: lines.join('\n'), code: 0 };
  }

  if (legacy.length > 0) {
    const total = legacy.reduce((n, i) => n + i.lines, 0);
    const summary = legacy.map((i) => `${i.file}（${i.lines} 行）`).join('、');
    if (legacy.length <= config.autoMigrateMaxFiles && total <= config.autoMigrateMaxLines) {
      lines.push(`检测到旧版文档：${summary}。可以按下面的计划迁移：`, migratePlan(legacy));
    } else {
      lines.push(
        `检测到旧版文档：${summary}，共 ${total} 行，超过了不必先确认的规模（${config.autoMigrateMaxFiles} 个文件 / ${config.autoMigrateMaxLines} 行）。`,
        '先向用户说明规模，得到确认后运行 docstrata migrate 查看每个文件的计划。',
      );
    }
  }
  if (gotchas.length > 0) {
    lines.push(`检测到旧目录 docs/gotchas/（${gotchas.length} 条）：请并入 docs/adr/ 后删除 docs/gotchas/。`);
  }
  if (unsorted.length > 0) {
    const label =
      config.docNaming === 'zh'
        ? '待归类或需中文命名的文档'
        : config.docNaming === 'ascii'
          ? '待归类或需英文命名的文档'
          : '待归类的文档';
    lines.push(`检测到 ${unsorted.length} 份${label}：运行 docstrata docs 查看盘点清单。`);
  }
  return { out: lines.join('\n'), code: 0 };
}

function migratePlan(legacy: { file: string; plan: string; lines: number }[]): string {
  return [
    ...legacy.map((i, n) => `${n + 1}. ${i.file}（${i.lines} 行）：${i.plan}`),
    '逐节拆分方法见 docstrata skill 的 references/migrate.md。先运行 docstrata migrate --ledger <文件> 生成台账，逐节拆分并填去向，完成后运行 docstrata migrate --archive <文件> 核对并归档，最后运行 docstrata check。',
  ].join('\n');
}

export function migrate(root: string, archive: string[], force: boolean): Output {
  if (!isInitialized(root)) throw new UserError('先运行 docstrata init');
  if (archive.length === 0) {
    const legacy = legacyFiles(root);
    if (legacy.length === 0) return { out: '没有需要迁移的旧版文档。', code: 0 };
    return { out: `迁移计划（逐文件、逐节执行）：\n${migratePlan(legacy)}`, code: 0 };
  }
  const entries = loadEntries(root);
  const activeEntries = entries.filter(isActive);
  const aliases = new Set(activeEntries.flatMap((e) => [e.id.toUpperCase(), ...e.aliases.map((a) => normalizeRef(a).toUpperCase())]));
  // 先检查全部文件、一次报全，再统一归档。
  const checks = archive.map((file) => {
    if (!existsSync(join(root, file))) throw new UserError(`文件不存在：${file}`);
    // 有 D 编号的旧决策必须逐条覆盖（直接迁移或作为被取代别名继承），防止拆分时漏条。
    const ids = [...readFileSync(join(root, file), 'utf8').matchAll(/^#{2,4}\s+(D\d+)\b/gm)].map((m) => m[1].toUpperCase());
    const missing = [...new Set(ids)].filter((id) => !aliases.has(id));
    // 归档会让代码、测试、文档里对旧文件的引用失效；INDEX 会原地重新生成，不查。
    const refs = file === INDEX_FILE ? [] : referencesTo(root, file, archive);
    const refList = refs.slice(0, REF_LIST_MAX).map((r) => `  ${r.file}:${r.line}  ${r.text.slice(0, 80)}`);
    if (refs.length > REF_LIST_MAX) refList.push(`  另有 ${refs.length - REF_LIST_MAX} 处`);
    return { file, ids, missing, refs, refList, ledger: ledgerProblems(root, file, entries, archive) };
  });
  const problems: string[] = [];
  for (const { file, missing, refs, refList, ledger } of checks) {
    problems.push(...ledger);
    if (missing.length) problems.push(`${file} 中的这些决策还没有对应的 ADR（按别名查找）：${missing.join('、')}。用 --alias 记录它们之后再归档。`);
    if (refs.length) {
      problems.push(
        `${file} 归档后，这些位置的引用会失效：`,
        ...refList,
        `逐处改为指向对应的 ADR，或者指向归档后的路径 docs/archive/${basename(file)}，再归档。`,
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
  lines.push(...changedLine(rebuildIndexes(root, loadEntries(root), { skipLegacyIndex: true })));
  return { out: lines.join('\n'), code: 0 };
}

function ledgerProblems(root: string, file: string, entries: Entry[], batch: string[]): string[] {
  if (!needsLedger(file)) return [];
  const path = ledgerPath(file);
  if (!existsSync(join(root, path))) return [`${file} 没有迁移台账：运行 docstrata migrate --ledger ${file}，拆分时逐行填去向。`];
  const r = checkLedger(root, file, readFileSync(join(root, path), 'utf8'), entries, batch);
  const out: string[] = [];
  if (r.unfilled.length) {
    const shown = r.unfilled.slice(0, REF_LIST_MAX).join('、');
    out.push(`${path} 有 ${r.unfilled.length}/${r.total} 个单元未填去向：${shown}${r.unfilled.length > REF_LIST_MAX ? '…' : ''}`);
  }
  if (r.invalid.length) {
    out.push(`${path} 有 ${r.invalid.length} 个问题：`, ...r.invalid.slice(0, REF_LIST_MAX).map((s) => `  ${s}`));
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
      lines.push(`已生成台账 ${path}（${units(text).length} 个单元）。逐节拆分并填去向，填完再 --archive。`);
    }
  }
  return { out: lines.join('\n'), code: 0 };
}
