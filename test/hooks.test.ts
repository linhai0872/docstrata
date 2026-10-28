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
  assert.match(out, /- ADR-0001 缓存策略\n/);
  assert.match(out, /- `src\/a\.ts`：ADR-0001/);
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

const OPTIONS_REPLY = '❓ **Q1** - **缓存淘汰**：用哪种？\n\n**A. LRU**\n**B. LFU**\n\n➡️ 推荐 A';

function startedRepo(): Repo {
  const repo = repoWithEntry();
  repo.hook('session-start', { source: 'startup', transcript_path: repo.transcript(0) });
  return repo;
}

test('stop：agent 请用户选择、用户作答、本轮没有新条目 → 用 additionalContext 提醒一次', () => {
  const repo = startedRepo();
  const t = repo.transcript(2, { reply: OPTIONS_REPLY });
  const r = stopResult(repo, { transcript_path: t });
  assert.equal(r.decision, undefined);
  assert.equal(r.hookSpecificOutput.hookEventName, 'Stop');
  assert.match(r.hookSpecificOutput.additionalContext, /docstrata record decision/);
  assert.equal(stopResult(repo, { transcript_path: t }), null);
});

test('stop：作答后本轮已 record → 不提醒', () => {
  const repo = startedRepo();
  repo.record('decision', '缓存淘汰用 LRU', 'x。');
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(2, { reply: OPTIONS_REPLY }) }), null);
});

test('stop：作答后改写了已有条目正文 → 不提醒；只 verify 不算记录', () => {
  const edited = startedRepo();
  const file = 'docs/adr/0001-缓存策略.md';
  edited.write(file, edited.read(file).replace('用 LRU。', '原为 LRU，改为 LFU：热点稳定。'));
  assert.equal(stopResult(edited, { transcript_path: edited.transcript(2, { reply: OPTIONS_REPLY }) }), null);

  const verified = startedRepo();
  verified.write('src/a.ts', 'changed\n');
  verified.run(['verify', 'ADR-0001']);
  const r = stopResult(verified, { transcript_path: verified.transcript(2, { reply: OPTIONS_REPLY }) });
  assert.ok(r?.hookSpecificOutput, '只 verify 时仍应提醒');
});

test('stop：只有上一条回复在请用户拍板时才提醒', () => {
  const repo = startedRepo();
  const cases: [string, boolean][] = [
    ['改好了，测试全部通过。', false],
    ['已提交。要我继续写文档吗？', false],
    ['缓存用 Redis 还是 Memcached？', true],
    ['**A. 本期做**\n**B. 放到第 2 期**', true],
    ['我推荐先拆模块，你看可以吗？', true],
  ];
  cases.forEach(([reply, expected], i) => {
    const r = stopResult(repo, { transcript_path: repo.transcript(i + 2, { reply }) });
    assert.equal(r !== null, expected, reply);
  });
});

test('stop：本轮用 AskUserQuestion 得到回答也算拍板时刻', () => {
  const repo = startedRepo();
  const r = stopResult(repo, { transcript_path: repo.transcript(1, { askTool: true }) });
  assert.match(r.hookSpecificOutput.additionalContext, /docstrata record decision/);
});

test('stop：续接回合里记的条目不抵消下一轮的提醒', () => {
  const repo = startedRepo();
  assert.ok(stopResult(repo, { transcript_path: repo.transcript(2, { reply: OPTIONS_REPLY }) }));
  repo.record('decision', '缓存淘汰用 LRU', 'x。');
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(2, { reply: OPTIONS_REPLY }), stop_hook_active: true }), null);
  assert.ok(stopResult(repo, { transcript_path: repo.transcript(3, { reply: OPTIONS_REPLY }) }));
});

test('stop：两条规则同时触发合并成一次 block', () => {
  const repo = startedRepo();
  repo.write('src/a.ts', 'changed\n');
  const r = stopResult(repo, { transcript_path: repo.transcript(2, { reply: OPTIONS_REPLY }) });
  assert.equal(r.decision, 'block');
  assert.match(r.reason, /1\. 本会话的改动/);
  assert.match(r.reason, /2\. .*docstrata record decision/);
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
