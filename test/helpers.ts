import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'cli.ts');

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
      this.git('config', 'user.email', 't@example.com');
      this.git('config', 'user.name', 't');
      this.git('commit', '-q', '--allow-empty', '-m', 'init');
    }
    if (opts.init !== false) this.run(['init']);
  }

  git(...args: string[]): string {
    return execFileSync('git', args, { cwd: this.root, encoding: 'utf8' });
  }

  write(file: string, content: string): void {
    mkdirSync(dirname(join(this.root, file)), { recursive: true });
    writeFileSync(join(this.root, file), content);
  }

  read(file: string): string {
    return readFileSync(join(this.root, file), 'utf8');
  }

  commitAll(msg = 'wip'): void {
    this.git('add', '-A');
    this.git('commit', '-q', '-m', msg);
  }

  run(args: string[], stdin = ''): Run {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd: this.root, input: stdin, encoding: 'utf8' });
    return { code: r.status ?? -1, stdout: r.stdout, stderr: r.stderr };
  }

  record(kind: string, title: string, body: string, ...flags: string[]): Run {
    return this.run(['record', kind, '--title', title, ...flags], body);
  }

  hook(event: string, input: object): Run {
    return this.run(['hook', event], JSON.stringify({ cwd: this.root, session_id: 's1', ...input }));
  }

  // 伪造 Claude Code 会话日志：n 条用户发言，外加工具结果和子代理通知作干扰。
  // reply：最后一条用户发言之前 agent 的回复；askTool：最后一轮里 agent 用 AskUserQuestion 提问并得到回答。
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
