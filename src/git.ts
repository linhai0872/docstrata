import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

function git(root: string, args: string[], input?: string): string {
  return execFileSync('git', args, {
    cwd: root,
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
}

function stripEol(s: string): string {
  return s.replace(/\r?\n$/, '');
}

export function repoRoot(cwd: string): string | null {
  try {
    return stripEol(git(cwd, ['rev-parse', '--show-toplevel']));
  } catch {
    return null;
  }
}

export function isGitRepo(root: string): boolean {
  return repoRoot(root) !== null;
}

export function gitCommonDir(root: string): string | null {
  try {
    const p = stripEol(git(root, ['rev-parse', '--git-common-dir']));
    return p ? resolve(root, p) : null;
  } catch {
    return null;
  }
}

export function gitPath(root: string, subPath: string): string | null {
  try {
    const p = stripEol(git(root, ['rev-parse', '--git-path', subPath]));
    return p ? resolve(root, p) : null;
  } catch {
    return null;
  }
}

export function gitHooksPathConfig(root: string): string | null {
  try {
    const p = stripEol(git(root, ['config', '--get', 'core.hooksPath']));
    return p || null;
  } catch {
    return null;
  }
}

export function isTracked(root: string, file: string): boolean {
  try {
    git(root, ['ls-files', '--error-unmatch', '--', `:(literal)${file}`]);
    return true;
  } catch {
    return false;
  }
}

export function isFileDirty(root: string, file: string): boolean {
  try {
    const out = git(root, ['status', '--porcelain', '--', `:(literal)${file}`]);
    return out.trim().length > 0;
  } catch {
    return false;
  }
}

export function gitMove(root: string, from: string, to: string): void {
  git(root, ['mv', '--', from, to]);
}

export function gitRemove(root: string, file: string): void {
  git(root, ['rm', '--', `:(literal)${file}`]);
}

// sources 是相对仓库根的 glob；用 git pathspec 匹配，包含已跟踪和未忽略的新文件。
export function matchFiles(root: string, globs: string[]): string[] {
  if (globs.length === 0) return [];
  const out = git(root, ['ls-files', '-z', '-co', '--exclude-standard', '--', ...globs.map((g) => `:(glob)${g}`)]);
  const files = new Set(out.split('\0').filter((f) => f && existsSync(join(root, f))));
  return [...files].sort();
}
