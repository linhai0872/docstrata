#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { check, index, init, migrate, migrateLedger, record, UserError, verify, type Output } from './commands.ts';
import { repoRoot } from './git.ts';
import { sessionStart, stop, type HookInput } from './hooks.ts';

const HELP = `docstrata — 项目级 context 管理：决策与踩坑一条一个文件，由确定性检查保持新鲜。

agent 日常：
  record decision|gotcha --title "<标题>" [--sources "<glob>"] [--supersedes <id>] [--amends <id>] [--alias <旧编号>]
                         正文从 stdin 传入；--supersedes 整条取代，--amends 部分修订（旧条目仍有效）
  verify <id>... [--sources "<glob>"]    复核过期条目后刷新核实记录

用户偶尔：
  init                     初始化，检测旧 context
  check [--json]           校验条目、过期检测、写作 lint，并重建索引
  index                    重建 docs/INDEX.md 与条目目录 README
  migrate [--ledger <文件>...] [--archive <文件>...] [--force]
                           旧 context 迁移计划 / 生成迁移台账 / 校验台账后归档

hooks 调用：
  hook session-start|stop  读 Claude Code hook 的 stdin JSON

通用参数：
  --cwd <目录>             在指定目录所在的项目上执行（默认当前目录）`;

interface Args {
  positional: string[];
  flags: Map<string, string[]>;
}

const BOOLEAN_FLAGS = new Set(['json', 'force', 'help']);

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
    if (value === undefined && !BOOLEAN_FLAGS.has(name)) value = argv[++i] ?? '';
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
    if (event === 'session-start') {
      const out = sessionStart(input);
      if (out) process.stdout.write(out + '\n');
    } else if (event === 'stop') {
      const result = stop(input);
      if (result) process.stdout.write(JSON.stringify(result) + '\n');
    } else {
      process.stderr.write(`docstrata: 未知 hook 事件 ${event}\n`);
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
      return record(root, {
        kind: rest[0] ?? '',
        title: one(args, 'title'),
        body: readStdin(),
        sources: list(args, 'sources'),
        supersedes: list(args, 'supersedes'),
        amends: list(args, 'amends'),
        aliases: list(args, 'alias'),
        slug: one(args, 'slug'),
        status: one(args, 'status'),
      });
    case 'verify':
      return verify(root, rest, list(args, 'sources'));
    case 'check':
      return check(root, args.flags.has('json'));
    case 'index':
      return index(root);
    case 'init':
      return init(root);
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
  if (e instanceof UserError) {
    process.stderr.write(`docstrata: ${e.message}\n`);
    process.exitCode = 2;
  } else {
    throw e;
  }
}
