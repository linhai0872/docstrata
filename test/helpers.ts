import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'cli.ts');

// 在临时目录生成指向当前源码 src/cli.ts 的 docstrata 启动器，避免 pre-commit 测试命中过期 dist。
const SHIM_DIR = mkdtempSync(join(tmpdir(), 'docstrata-bin-'));
const SHIM = join(SHIM_DIR, 'docstrata');
writeFileSync(SHIM, `#!/bin/sh\nexec "${process.execPath}" "${CLI}" "$@"\n`);
chmodSync(SHIM, 0o755);

function testEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
  env[pathKey] = `${SHIM_DIR}${delimiter}${env[pathKey] ?? ''}`;
  return env;
}

export interface Run {
  code: number;
  stdout: string;
  stderr: string;
}

export class Repo {
  readonly root: string;

  constructor(opts: { git?: boolean; init?: boolean } = {}) {
    this.root = mkdtempSync(join(tmpdir(), 'docstrata-test-'));
    if (opts.git !== false) {
      this.git('init', '-q');
      // 隔离全局 core.hooksPath，防止测试污染宿主机共享钩子。
      this.git('config', 'core.hooksPath', join(this.root, '.git', 'hooks'));
      this.git('config', 'user.email', 't@example.com');
      this.git('config', 'user.name', 't');
      this.git('commit', '-q', '--allow-empty', '-m', 'init');
    }
    if (opts.init !== false) this.run(['init']);
  }

  git(...args: string[]): string {
    return execFileSync('git', args, {
      cwd: this.root,
      encoding: 'utf8',
      env: testEnv(),
    });
  }

  gitRun(...args: string[]): Run {
    const r = spawnSync('git', args, {
      cwd: this.root,
      encoding: 'utf8',
      env: testEnv(),
    });
    return { code: r.status ?? -1, stdout: r.stdout, stderr: r.stderr };
  }

  write(file: string, content: string): void {
    mkdirSync(dirname(join(this.root, file)), { recursive: true });
    writeFileSync(join(this.root, file), content);
  }

  read(file: string): string {
    return readFileSync(join(rootPath(this.root, file)), 'utf8');
  }

  commitAll(msg = 'wip'): void {
    this.git('add', '-A');
    this.git('commit', '-q', '-m', msg);
  }

  run(args: string[], stdin = ''): Run {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd: this.root, input: stdin, encoding: 'utf8' });
    return { code: r.status ?? -1, stdout: r.stdout, stderr: r.stderr };
  }

  record(title: string, body: string, ...flags: string[]): Run {
    return this.run(['record', '--title', title, ...flags], body);
  }

  hook(event: string, input: object): Run {
    return this.run(['hook', event], JSON.stringify({ cwd: this.root, session_id: 's1', ...input }));
  }

  transcript(humanTurns: number, opts: { reply?: string; askTool?: boolean } = {}): string {
    const assistant = (block: object) => ({ type: 'assistant', message: { role: 'assistant', content: [block] } });
    const lines: object[] = [];
    for (let i = 0; i < humanTurns; i++) {
      lines.push({ type: 'user', origin: { kind: 'human' }, message: { role: 'user', content: `第 ${i} 轮` } });
      lines.push(assistant({ type: 'tool_use', name: 'Bash', input: {} }));
      lines.push({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', content: 'x' }] } });
      lines.push({ type: 'user', origin: { kind: 'task-notification' }, message: { role: 'user', content: '<task-notification>' } });
      const last = i === humanTurns - 1;
      if (i === humanTurns - 2 && opts.reply) lines.push(assistant({ type: 'text', text: opts.reply }));
      else if (!last) lines.push(assistant({ type: 'text', text: `第 ${i} 轮完成。` }));
      if (last && opts.askTool) {
        lines.push(assistant({ type: 'tool_use', name: 'AskUserQuestion', input: {} }));
        lines.push({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', content: 'The user answered: A' }] } });
      }
    }
    const file = join(this.root, '.transcript.jsonl');
    writeFileSync(file, lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
    return file;
  }
}

function rootPath(root: string, file: string): string {
  return join(root, file);
}
