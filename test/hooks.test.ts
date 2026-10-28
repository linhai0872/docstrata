import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Repo } from './helpers.ts';

function stopResult(repo: Repo, input: object = {}): any {
  const r = repo.hook('stop', input);
  assert.equal(r.code, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout) : null;
}

function repoWithEntry(): Repo {
  const repo = new Repo();
  repo.write('src/a.ts', 'a\n');
  repo.record('decision', '缓存策略', '用 LRU。', '--sources', 'src/a.ts');
  repo.commitAll();
  return repo;
}

test('未 init 的项目：hooks 静默', () => {
  const repo = new Repo({ init: false });
  assert.equal(repo.hook('session-start', { source: 'startup' }).stdout, '');
  assert.equal(stopResult(repo), null);
});

test('session-start 注入规则与 INDEX，并列出会话前已过期的条目', () => {
  const repo = repoWithEntry();
  repo.write('src/a.ts', 'changed\n');
  const out = repo.hook('session-start', { source: 'startup' }).stdout;
  assert.match(out, /docstrata record decision\|gotcha/);
  assert.match(out, /- ADR-0001 缓存策略 · `src\/a\.ts`/);
  assert.match(out, /docs\/adr\/<编号>-\*\.md/);
  assert.match(out, /过期待复核：ADR-0001/);
  assert.doesNotMatch(out, /docstrata:begin/);
});

test('stop：本会话新变过期的条目只拦一次；会话前已过期的不拦', () => {
  const repo = repoWithEntry();
  repo.write('src/b.ts', 'b\n');
  repo.record('gotcha', '另一个坑', 'g。', '--sources', 'src/b.ts');
  repo.write('src/b.ts', 'changed before session\n');
  repo.hook('session-start', { source: 'startup' });
  const t = repo.transcript(1);

  assert.equal(stopResult(repo, { transcript_path: t }), null);

  repo.write('src/a.ts', 'changed in session\n');
  const first = stopResult(repo, { transcript_path: t });
  assert.equal(first.decision, 'block');
  assert.match(first.reason, /ADR-0001 缓存策略/);
  assert.doesNotMatch(first.reason, /GOTCHA-0001/);

  assert.equal(stopResult(repo, { transcript_path: t }), null);
});

test('stop：stop_hook_active 或 subagent 时放行', () => {
  const repo = repoWithEntry();
  repo.hook('session-start', { source: 'startup' });
  repo.write('src/a.ts', 'changed\n');
  assert.equal(stopResult(repo, { stop_hook_active: true }), null);
  assert.equal(stopResult(repo, { agent_id: 'sub-1' }), null);
  assert.equal(stopResult(repo).decision, 'block');
});

test('stop：漏记自查按用户发言轮数周期触发，新增条目后重新计数', () => {
  const repo = repoWithEntry();
  repo.hook('session-start', { source: 'startup', transcript_path: repo.transcript(0) });

  assert.equal(stopResult(repo, { transcript_path: repo.transcript(3) }), null);
  const r = stopResult(repo, { transcript_path: repo.transcript(4) });
  assert.match(r.reason, /漏记自查/);
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(5) }), null);

  repo.record('decision', '新决策', 'x。');
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(7) }), null);
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(10) }), null);
  assert.match(stopResult(repo, { transcript_path: repo.transcript(11) }).reason, /漏记自查/);
});

test('stop：两条规则同时触发合并成一次拦截', () => {
  const repo = repoWithEntry();
  repo.hook('session-start', { source: 'startup', transcript_path: repo.transcript(0) });
  repo.write('src/a.ts', 'changed\n');
  const r = stopResult(repo, { transcript_path: repo.transcript(4) });
  assert.match(r.reason, /1\. 本会话的改动/);
  assert.match(r.reason, /2\. 漏记自查/);
});

test('stop：stopHook=off 不拦，report 只提示用户', () => {
  const repo = repoWithEntry();
  repo.hook('session-start', { source: 'startup' });
  repo.write('src/a.ts', 'changed\n');
  repo.write('.docstrata/config.json', JSON.stringify({ stopHook: 'off' }));
  assert.equal(stopResult(repo), null);
  repo.write('.docstrata/config.json', JSON.stringify({ stopHook: 'report' }));
  assert.match(stopResult(repo).systemMessage, /ADR-0001/);
});

test('stop：没跑过 session-start 时以当前为起点，不拦', () => {
  const repo = repoWithEntry();
  repo.write('src/a.ts', 'changed\n');
  assert.equal(stopResult(repo, { session_id: 'late' }), null);
});

test('hook 输入异常时放行且不报错退出', () => {
  const repo = repoWithEntry();
  const r = repo.run(['hook', 'stop'], '{not json');
  assert.equal(r.code, 0);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /已放行/);
});

test('非 git 项目：hooks 不崩', () => {
  const repo = new Repo({ git: false });
  repo.record('decision', 'A', 'a。', '--sources', 'src/**');
  assert.equal(repo.hook('session-start', { source: 'startup' }).code, 0);
  assert.equal(stopResult(repo), null);
});
