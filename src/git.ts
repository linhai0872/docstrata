import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

function git(root: string, args: string[], input?: string): string {
  return execFileSync('git', args, {
    cwd: root,
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
}

export function repoRoot(cwd: string): string | null {
  try {
    return git(cwd, ['rev-parse', '--show-toplevel']).trim();
  } catch {
    return null;
  }
}

export function isGitRepo(root: string): boolean {
  return repoRoot(root) !== null;
}

export function headCommit(root: string): string | null {
  try {
    return git(root, ['rev-parse', '--short', 'HEAD']).trim();
  } catch {
    return null;
  }
}

export function isTracked(root: string, file: string): boolean {
  try {
    git(root, ['ls-files', '--error-unmatch', '--', file]);
    return true;
  } catch {
    return false;
  }
}

export function gitMove(root: string, from: string, to: string): void {
  git(root, ['mv', '--', from, to]);
}

// sources 是相对仓库根的 glob；用 git pathspec 匹配，包含已跟踪和未忽略的新文件。
export function matchFiles(root: string, globs: string[]): string[] {
  if (globs.length === 0) return [];
  const out = git(root, ['ls-files', '-z', '-co', '--exclude-standard', '--', ...globs.map((g) => `:(glob)${g}`)]);
  const files = new Set(out.split('\0').filter((f) => f && existsSync(join(root, f))));
  return [...files].sort();
}

// sources 匹配文件当前内容（含未提交改动）的聚合哈希。匹配为空时返回 "empty"。
export function sourcesHash(root: string, globs: string[]): string {
  const files = matchFiles(root, globs);
  if (files.length === 0) return 'empty';
  const blobs = git(root, ['hash-object', '--stdin-paths'], files.join('\n') + '\n').trim().split('\n');
  const h = createHash('sha256');
  files.forEach((f, i) => h.update(`${f} ${blobs[i]}\n`));
  return h.digest('hex').slice(0, 12);
}
