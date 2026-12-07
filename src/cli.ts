#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { check, docs, index, init, migrate, migrateLedger, record, UserError, type Output } from './commands.ts';
import { ConfigError, isLocale } from './config.ts';
import { repoRoot } from './git.ts';
import { stop, type HookInput } from './hooks.ts';

const HELP = `docstrata：把代码里看不出来的决策记成 docs/adr/ 下的 ADR，把 ADR 清单写进 AGENTS.md，并检查 docs/ 的目录和文件名。

日常记录：
  record --title "<结论标题>" [--sources "<glob>"] [--recheck-when "<重查条件>"] [--supersedes <id>] [--alias <旧编号>]
                         正文从 stdin 传入。--supersedes 记一条新 ADR 取代旧的，并删除旧文件

初始化与检查：
  init [--locale <zh|en>]
                         创建配置，把 ADR 清单写进 AGENTS.md，让 CLAUDE.md 引用它，并安装 git pre-commit 钩子
  check [--json] [--no-write]
                         检查 ADR 的格式、实验数据是否带条件、失效链接、AGENTS.md 清单，以及 docs/ 的目录和文件名。
                         --no-write 只检查不写文件，供 pre-commit 使用
  docs [--json]          列出 docs/ 下目录或文件名不符合规则的文档，不修改文件
  index                  重新生成 docs/INDEX.md、docs/adr/README.md 和 AGENTS.md 中的 docstrata 区段
  migrate [--ledger <文件>...] [--archive <文件>...] [--force]
                         迁移旧版文档：不带参数时列出计划，--ledger 生成台账，--archive 核对后归档

可选 hook（默认关闭，见 .docstrata/config.json 的 stopHook）：
  hook stop              读取 Claude Code Stop hook 的 stdin JSON

通用参数：
  --cwd <目录>           在指定目录所在的项目上运行（默认当前目录）`;

interface Args {
  positional: string[];
  flags: Map<string, string[]>;
}

const BOOLEAN_FLAGS = new Set(['json', 'force', 'help', 'no-write']);

function parseArgs(argv: string[]): Args {
  const positional: string[] = [];
  const flags = new Map<string, string[]>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      positional.push(a);
      continue;
    }
    const eq = a.indexOf('=');
    const name = eq === -1 ? a.slice(2) : a.slice(2, eq);
    let value = eq === -1 ? undefined : a.slice(eq + 1);
    if (value === undefined && !BOOLEAN_FLAGS.has(name)) {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) {
        throw new UserError(`选项 --${name} 缺少参数值（如需传以 -- 开头的值请用 --${name}=<值>）`);
      }
      value = argv[++i];
    }
    flags.set(name, [...(flags.get(name) ?? []), value ?? 'true']);
  }
  return { positional, flags };
}

// 列表型参数：可重复，也可逗号分隔。
function list(args: Args, name: string): string[] {
  return (args.flags.get(name) ?? []).flatMap((v) => v.split(',')).map((s) => s.trim()).filter(Boolean);
}

function one(args: Args, name: string): string | undefined {
  return args.flags.get(name)?.at(-1);
}

function readStdin(): string {
  if (process.stdin.isTTY) return '';
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function runHook(event: string | undefined): void {
  // hook 出错一律放行，不能把用户卡住。
  try {
    const raw = readStdin();
    const input: HookInput = raw.trim() ? JSON.parse(raw) : {};
    if (event === 'stop') {
      const result = stop(input);
      if (result) process.stdout.write(JSON.stringify(result) + '\n');
    } else {
      process.stderr.write(`docstrata: 未知或已停用的 hook 事件 ${event}\n`);
    }
  } catch (e) {
    process.stderr.write(`docstrata hook ${event} 出错（已放行）：${(e as Error).message}\n`);
  }
}

function main(argv: string[]): Output | null {
  const args = parseArgs(argv);
  const [cmd, ...rest] = args.positional;
  if (!cmd || cmd === 'help' || args.flags.has('help')) return { out: HELP, code: 0 };
  if (cmd === 'hook') {
    runHook(rest[0]);
    return null;
  }
  const cwd = one(args, 'cwd') ?? process.cwd();
  const root = repoRoot(cwd) ?? cwd;
  switch (cmd) {
    case 'record':
      if (args.flags.has('status')) {
        throw new UserError('--status 已取消：docs/adr/ 中的文件都是现在有效的结论。还没有定下来的想法不记录，定下来之后再运行 docstrata record');
      }
      return record(root, {
        kind: rest[0] ?? '',
        title: one(args, 'title'),
        body: readStdin(),
        sources: list(args, 'sources'),
        recheckWhen: one(args, 'recheck-when'),
        supersedes: list(args, 'supersedes'),
        aliases: list(args, 'alias'),
        slug: one(args, 'slug'),
      });
    case 'check':
      return check(root, args.flags.has('json'), args.flags.has('no-write'));
    case 'docs':
      return docs(root, args.flags.has('json'));
    case 'index':
      return index(root);
    case 'init': {
      const locale = one(args, 'locale');
      if (locale !== undefined && !isLocale(locale)) {
        throw new UserError(`--locale 必须是 zh 或 en，收到："${locale}"`);
      }
      return init(root, { locale });
    }
    case 'migrate':
      if (args.flags.has('ledger')) return migrateLedger(root, list(args, 'ledger').concat(rest));
      return migrate(root, list(args, 'archive').concat(args.flags.has('archive') ? rest : []), args.flags.has('force'));
    default:
      throw new UserError(`未知命令：${cmd}\n\n${HELP}`);
  }
}

try {
  const result = main(process.argv.slice(2));
  if (result) {
    process.stdout.write(result.out + '\n');
    process.exitCode = result.code;
  }
} catch (e) {
  if (e instanceof UserError || e instanceof ConfigError) {
    process.stderr.write(`docstrata: ${e.message}\n`);
    process.exitCode = 2;
  } else {
    throw e;
  }
}
