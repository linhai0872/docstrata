import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, posix } from 'node:path';
import { matchFiles } from './git.ts';

// 文件之间的引用：Markdown 断链检测，以及归档前查找"谁还引用这个文件"。

export interface Ref {
  file: string;
  line: number;
  text: string;
}

export const ARCHIVE_DIR = 'docs/archive/';

// 路径里可以出现的字符：排除空白、引号、括号和中英文标点。
const PATH_CHAR = String.raw`[^\s"'()<>\[\]{}\x60,;|*，。、；：（）「」]`;

function resolveFrom(fromFile: string, p: string): string {
  return posix.normalize(p.startsWith('/') ? p.replace(/^\/+/, '') : posix.join(dirname(fromFile), p));
}

// 一行里的 Markdown 链接目标（行内链接、图片、引用式定义），跳过行内代码。
function linkTargets(line: string): string[] {
  const text = line.replace(/`[^`]*`/g, '');
  const targets = [...text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^)]*)?\)/g)].map((m) => m[1]);
  const def = text.match(/^\s*\[[^\]]+\]:\s*<?([^\s>]+)>?/);
  if (def) targets.push(def[1]);
  return targets;
}

// 本地文件目标：去掉锚点和查询串；外链、纯锚点返回 null。
function localTarget(t: string): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) || t.startsWith('#') || t.startsWith('//')) return null;
  const p = t.split('#')[0].split('?')[0];
  if (!p) return null;
  try {
    return decodeURIComponent(p);
  } catch {
    return p;
  }
}

// 被 gitignore 的路径（本机才有的原始材料、构建产物）不在仓库里，链接到它们不算断链。
// 路径不存在时 git 不知道它是目录，"dir/" 规则只匹配带斜杠的写法，所以两种都查。
function ignoredPaths(root: string, paths: string[]): Set<string> {
  if (paths.length === 0) return new Set();
  const input = paths.flatMap((p) => [p, `${p}/`]).join('\n') + '\n';
  try {
    const out = execFileSync('git', ['check-ignore', '--no-index', '--stdin'], { cwd: root, input, encoding: 'utf8' });
    return new Set(out.split('\n').filter(Boolean).map((p) => p.replace(/\/$/, '')));
  } catch {
    return new Set(); // 退出码 1：没有被忽略的路径
  }
}

// 仓库内 Markdown（归档目录除外）指向不存在文件的链接。代码块里的、指向被忽略路径的不算。
export function brokenLinks(root: string): Ref[] {
  const missing: (Ref & { path: string })[] = [];
  for (const file of matchFiles(root, ['**/*.md'])) {
    if (file.startsWith(ARCHIVE_DIR)) continue;
    let fence = false;
    readFileSync(join(root, file), 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (/^\s*(```|~~~)/.test(line)) fence = !fence;
        if (fence || /^\s*(```|~~~)/.test(line)) return;
        for (const t of linkTargets(line)) {
          const p = localTarget(t);
          const path = p && resolveFrom(file, p);
          if (path && !existsSync(join(root, path))) missing.push({ file, line: i + 1, text: t, path });
        }
      });
  }
  const ignored = ignoredPaths(root, [...new Set(missing.map((m) => m.path.replace(/\/$/, '')))].filter((p) => !p.startsWith('..')));
  return missing.filter((m) => !ignored.has(m.path.replace(/\/$/, ''))).map(({ file, line, text }) => ({ file, line, text }));
}

// docstrata 生成区（INDEX、条目目录 README）会随索引重建，里面的引用不需要人改。
function inGeneratedRegion(root: string, file: string, line: number): boolean {
  if (!file.endsWith('.md')) return false;
  const lines = readFileSync(join(root, file), 'utf8').split('\n');
  let inside = false;
  for (let i = 0; i < line; i++) {
    if (lines[i].startsWith('<!-- docstrata:begin')) inside = true;
    else if (lines[i].startsWith('<!-- docstrata:end')) inside = false;
  }
  return inside;
}

// 仓库里提到 target 的位置：Markdown 链接、代码里的路径字符串、正文里的文件名。
// 判断规则：
// - 链接或 ./ ../ 开头的相对路径：按所在文件解析，等于 target 才算；
// - 带目录前缀（如 docs/dev.md）：前缀 + 文件名与 target 吻合才算；
// - 只有文件名：按所在文件解析等于 target，或仓库里没有其他同名文件时才算；
// - 指向 docs/archive/ 的不算；exclude 里的文件（同批归档的）不查。
export function referencesTo(root: string, target: string, exclude: string[] = []): Ref[] {
  const base = basename(target);
  let raw: string;
  try {
    raw = execFileSync(
      'git',
      ['-c', 'core.quotePath=false', 'grep', '-n', '-I', '--untracked', '--exclude-standard', '-F', '-e', base],
      { cwd: root, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 },
    );
  } catch {
    return []; // 没有匹配（git grep 退出码 1）或不是 git 仓库
  }
  const sameName = matchFiles(root, [`**/${base}`]).some((f) => f !== target && !f.startsWith(ARCHIVE_DIR));
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?<!${PATH_CHAR})((?:${PATH_CHAR}*/)?)${escaped}(?![\\w-])`, 'g');

  const refersTo = (file: string, content: string, idx: number, prefix: string): boolean => {
    if (prefix.endsWith('archive/')) return false;
    const p = prefix + base;
    const inLink = content.slice(0, idx).endsWith('](');
    if (inLink || prefix.startsWith('./') || prefix.startsWith('../')) return resolveFrom(file, p) === target;
    if (prefix === '') return resolveFrom(file, p) === target || !sameName;
    const q = p.replace(/^\/+/, '');
    return q === target || target.endsWith(`/${q}`) || q.endsWith(`/${target}`);
  };

  const out: Ref[] = [];
  for (const row of raw.split('\n')) {
    const m = row.match(/^(.+?):(\d+):(.*)$/);
    if (!m) continue;
    const [, file, line, content] = m;
    if (file === target || exclude.includes(file) || file.startsWith(ARCHIVE_DIR)) continue;
    if (inGeneratedRegion(root, file, Number(line))) continue;
    for (const hit of content.matchAll(re)) {
      if (refersTo(file, content, hit.index, hit[1])) {
        out.push({ file, line: Number(line), text: content.trim() });
        break;
      }
    }
  }
  return out;
}
