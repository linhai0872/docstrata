import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Repo } from './helpers.ts';

function stopResult(repo: Repo, input: object = {}): any {
  const r = repo.hook('stop', input);
  assert.equal(r.code, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout) : null;
}

const OPTIONS_REPLY = '❓ **Q1** - **缓存淘汰**：用哪种？\n\n**A. LRU**\n**B. LFU**\n\n➡️ 推荐 A';

test('默认配置 stopHook=off：Stop hook 静默放行', () => {
  const repo = new Repo();
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(1) }), null);
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(2, { reply: OPTIONS_REPLY }) }), null);
});

test('启用 stopHook=block 后：请用户选择且未新增 ADR 时返回 block 提醒一次', () => {
  const repo = new Repo();
  repo.write('.docstrata/config.json', JSON.stringify({ stopHook: 'block' }));
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(1) }), null);

  const t = repo.transcript(2, { reply: OPTIONS_REPLY });
  const r = stopResult(repo, { transcript_path: t });
  assert.equal(r.decision, 'block');
  assert.match(r.reason, /docstrata record/);
  assert.equal(stopResult(repo, { transcript_path: t }), null);
});

test('启用 stopHook=block 后：本轮已 record 或改写 ADR 正文时不提醒；损坏的状态文件可自动恢复', () => {
  const repo = new Repo();
  repo.write('.docstrata/config.json', JSON.stringify({ stopHook: 'block' }));
  // 写入损坏的旧状态 JSON
  repo.write('.docstrata/state/s1.json', '{"entryBodies": null}');
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(1) }), null);
  repo.record('缓存淘汰用 LRU', 'x。');
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(2, { reply: OPTIONS_REPLY }) }), null);

  // 仅改写正文也不提醒
  const file = 'docs/adr/0001-缓存淘汰用-lru.md';
  repo.write(file, repo.read(file).replace('x。', '原为 LRU，改为 LFU。'));
  assert.equal(stopResult(repo, { transcript_path: repo.transcript(3, { reply: OPTIONS_REPLY }) }), null);
});

test('stopHook=report 输出 systemMessage；stop_hook_active 与 subagent 放行', () => {
  const repo = new Repo();
  repo.write('.docstrata/config.json', JSON.stringify({ stopHook: 'report' }));
  stopResult(repo, { transcript_path: repo.transcript(1) });
  const t = repo.transcript(2, { reply: OPTIONS_REPLY });
  assert.equal(stopResult(repo, { transcript_path: t, agent_id: 'sub-1' }), null);
  assert.equal(stopResult(repo, { transcript_path: t, stop_hook_active: true }), null);

  const r = stopResult(repo, { transcript_path: repo.transcript(3, { reply: OPTIONS_REPLY }) });
  assert.match(r.systemMessage, /docstrata record/);
});

test('hook 输入异常时放行且不报错退出', () => {
  const repo = new Repo();
  const r = repo.run(['hook', 'stop'], '{not json');
  assert.equal(r.code, 0);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /已放行/);
});
