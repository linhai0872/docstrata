import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Repo } from './helpers.ts';

function staleIds(repo: Repo): string[] {
  return JSON.parse(repo.run(['check', '--json']).stdout).stale;
}

test('sources 文件改动（未提交也算）→ 过期；verify 后恢复', () => {
  const repo = new Repo();
  repo.write('src/auth/login.ts', 'export const a = 1;\n');
  repo.commitAll();
  repo.record('gotcha', '登录要先刷新 token', '现象与做法。', '--sources', 'src/auth/**');
  assert.deepEqual(staleIds(repo), []);

  repo.write('src/auth/login.ts', 'export const a = 2;\n');
  assert.deepEqual(staleIds(repo), ['GOTCHA-0001']);

  const v = repo.run(['verify', 'GOTCHA-0001']);
  assert.equal(v.code, 0, v.stderr);
  assert.deepEqual(staleIds(repo), []);
});

test('会话中途记录、代码稍后提交：提交本身不导致过期', () => {
  const repo = new Repo();
  repo.write('src/a.ts', 'x\n');
  repo.record('decision', 'A', 'a。', '--sources', 'src/a.ts');
  repo.commitAll();
  assert.deepEqual(staleIds(repo), []);
});

test('改无关文件不过期；sources 下新增或删除文件算过期', () => {
  const repo = new Repo();
  repo.write('src/auth/a.ts', 'a\n');
  repo.write('src/auth/b.ts', 'b\n');
  repo.write('src/other.ts', 'o\n');
  repo.commitAll();
  repo.record('decision', 'A', 'a。', '--sources', 'src/auth/**');

  repo.write('src/other.ts', 'changed\n');
  assert.deepEqual(staleIds(repo), []);

  repo.write('src/auth/c.ts', 'new\n');
  assert.deepEqual(staleIds(repo), ['ADR-0001']);
  repo.run(['verify', 'ADR-0001']);

  repo.git('rm', '-q', 'src/auth/b.ts');
  assert.deepEqual(staleIds(repo), ['ADR-0001']);
});

test('gitignore 的文件不参与哈希', () => {
  const repo = new Repo();
  repo.write('.gitignore', 'dist/\n');
  repo.write('src/a.ts', 'a\n');
  repo.commitAll();
  repo.record('decision', 'A', 'a。', '--sources', 'src/**,dist/**');
  repo.write('dist/out.js', 'built\n');
  assert.deepEqual(staleIds(repo), []);
});

test('无 sources 单列；sources 匹配为空给提示', () => {
  const repo = new Repo();
  repo.record('decision', '无代码对应', 'a。');
  const r = repo.record('decision', '路径写错', 'b。', '--sources', 'nope/**');
  assert.match(r.stdout, /没有匹配到任何文件/);
  const json = JSON.parse(repo.run(['check', '--json']).stdout);
  assert.deepEqual(json.noSources, ['ADR-0001']);
  assert.ok(json.warnings.some((w: any) => w.rule === 'sources'));
});

test('手写 sources 但没核实过 → 未核实；verify --sources 可补写 sources', () => {
  const repo = new Repo();
  repo.write('src/a.ts', 'a\n');
  repo.write('docs/adr/0001-x.md', '---\nsources: [src/a.ts]\n---\n\n# X\n\nx。\n');
  assert.deepEqual(JSON.parse(repo.run(['check', '--json']).stdout).unverified, ['ADR-0001']);

  repo.record('gotcha', 'G', 'g。');
  assert.equal(repo.run(['verify', 'GOTCHA-0001', '--sources', 'src/a.ts']).code, 0);
  assert.match(repo.read('docs/gotchas/0001-g.md'), /sources: \[src\/a\.ts\]\nsources-hash: [0-9a-f]{12}/);
});

test('superseded 条目不参与过期检测', () => {
  const repo = new Repo();
  repo.write('src/a.ts', 'a\n');
  repo.record('decision', 'A', 'a。', '--sources', 'src/a.ts');
  repo.record('decision', 'B', 'b。', '--supersedes', 'ADR-0001');
  repo.write('src/a.ts', 'changed\n');
  assert.deepEqual(staleIds(repo), []);
});
