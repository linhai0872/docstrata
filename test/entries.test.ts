import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { Repo } from './helpers.ts';

test('record 写入条目、分配编号并重建索引', () => {
  const repo = new Repo();
  const r = repo.record('decision', '用 Postgres 存会话', '选 Postgres：已有运维经验。否决 Redis：需要持久化。');
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /已记录 ADR-0001/);
  const text = repo.read('docs/adr/0001-用-postgres-存会话.md');
  assert.match(text, /^---\nstatus: accepted\n/);
  assert.match(text, /\n# 用 Postgres 存会话\n\n选 Postgres/);
  assert.match(repo.read('docs/INDEX.md'), /\[ADR-0001\]\(adr\/0001-用-postgres-存会话\.md\) 用 Postgres 存会话/);
  assert.match(repo.read('docs/adr/README.md'), /ADR-0001/);
});

test('与 Matt 已有 ADR 混排：沿用序列，无 frontmatter 的 ADR 视为 accepted', () => {
  const repo = new Repo();
  repo.write('docs/adr/0001-use-ts.md', '# Use TypeScript\n\nWe use TS because the team knows it.\n');
  repo.write('docs/adr/0002-old-db.md', '# Old DB\n\nStatus: superseded by ADR-0003\n\nUsed MySQL.\n');
  repo.write('docs/adr/0003-new-db.md', '# New DB\n\nPostgres.\n');
  const r = repo.record('decision', 'Next', '正文。');
  assert.match(r.stdout, /ADR-0004/);
  const json = JSON.parse(repo.run(['check', '--json']).stdout);
  const status = Object.fromEntries(json.entries.map((e: any) => [e.id, e.status]));
  assert.deepEqual(status, { 'ADR-0001': 'accepted', 'ADR-0002': 'superseded', 'ADR-0003': 'accepted', 'ADR-0004': 'accepted' });
  // Matt 的 ADR 文件正文不被改动
  assert.equal(repo.read('docs/adr/0001-use-ts.md'), '# Use TypeScript\n\nWe use TS because the team knows it.\n');
});

test('decision 与 gotcha 编号各自独立', () => {
  const repo = new Repo();
  repo.record('decision', 'D', '正文。');
  const r = repo.record('gotcha', 'G', '正文。');
  assert.match(r.stdout, /GOTCHA-0001/);
  assert.ok(existsSync(join(repo.root, 'docs/gotchas/0001-g.md')));
});

test('正文首行是 H1 时作为标题', () => {
  const repo = new Repo();
  const r = repo.run(['record', 'gotcha'], '# 构建前要先清缓存\n\n现象：旧产物残留。');
  assert.equal(r.code, 0, r.stderr);
  assert.match(repo.read('docs/gotchas/0001-构建前要先清缓存.md'), /# 构建前要先清缓存\n\n现象/);
});

test('缺标题、空正文、未知类型报错且不写文件', () => {
  const repo = new Repo();
  assert.equal(repo.run(['record', 'decision'], '没有标题的正文').code, 2);
  assert.equal(repo.record('decision', '标题', '').code, 2);
  assert.equal(repo.record('note', '标题', '正文').code, 2);
  assert.ok(!existsSync(join(repo.root, 'docs/adr/0001-标题.md')));
});

test('supersede：旧条目改状态、双向指针正确，INDEX 只列有效条目', () => {
  const repo = new Repo();
  repo.record('decision', '旧方案', '用 A。', '--alias', 'D7');
  const r = repo.record('decision', '新方案', '改用 B。', '--supersedes', 'D7');
  assert.equal(r.code, 0, r.stderr);
  const old = repo.read('docs/adr/0001-旧方案.md');
  assert.match(old, /status: superseded/);
  assert.match(old, /superseded-by: ADR-0002/);
  assert.match(repo.read('docs/adr/0002-新方案.md'), /supersedes: \[ADR-0001\]/);
  const index = repo.read('docs/INDEX.md');
  assert.doesNotMatch(index, /旧方案/);
  assert.match(index, /有效 1，共 2/);
  assert.equal(repo.run(['check']).code, 0);
});

test('INDEX：决策全部列出；有 sources 的踩坑只按代码位置列出，同目录合并', () => {
  const repo = new Repo();
  for (let i = 1; i <= 45; i++) repo.write(`docs/adr/${String(i).padStart(4, '0')}-d${i}.md`, `# 决策${i}\n\n正文。\n`);
  repo.write('docs/gotchas/0001-a.md', '---\nstatus: accepted\nsources: [src/x/a.ts]\n---\n\n# 坑A\n\na。\n');
  repo.write('docs/gotchas/0002-b.md', '---\nstatus: accepted\nsources: [src/x/b.ts, src/y.ts]\n---\n\n# 坑B\n\nb。\n');
  repo.write('docs/gotchas/0003-c.md', '---\nstatus: accepted\n---\n\n# 坑C\n\nc。\n');
  repo.write('docs/adr/0046-e.md', '---\nstatus: accepted\nsources: [src/y.ts]\n---\n\n# 决策E\n\ne。\n');
  repo.run(['index']);
  const index = repo.read('docs/INDEX.md');
  assert.match(index, /\[ADR-0001\]\(adr\/0001-d1\.md\) 决策1\n/);
  assert.match(index, /\[ADR-0046\]\(adr\/0046-e\.md\) 决策E\n/);
  assert.match(index, /\[GOTCHA-0003\]\([^)]*\) 坑C/);
  assert.doesNotMatch(index, /坑A|坑B/);
  assert.match(index, /- `src\/x\/`\n {2}- `a\.ts`：GOTCHA-0001\n {2}- `b\.ts`：GOTCHA-0002\n- `src\/y\.ts`：ADR-0046、GOTCHA-0002/);
});

test('不能取代已被取代的条目，提示最新条目', () => {
  const repo = new Repo();
  repo.record('decision', 'A', 'a。');
  repo.record('decision', 'B', 'b。', '--supersedes', 'ADR-0001');
  const r = repo.record('decision', 'C', 'c。', '--supersedes', 'ADR-0001');
  assert.equal(r.code, 2);
  assert.match(r.stderr, /取代它的是 ADR-0002/);
});

test('amends：旧条目保持有效、记下被谁部分修订，INDEX 与 README 在旧条目行显示', () => {
  const repo = new Repo();
  repo.record('decision', '原文保留 30 天', '原文保留 30 天，图片沿用 MIS URL。', '--alias', 'D7');
  const r = repo.record('decision', '原文长期保留', '原文改为长期保留。', '--amends', 'D7');
  assert.equal(r.code, 0, r.stderr);
  const old = repo.read('docs/adr/0001-原文保留-30-天.md');
  assert.match(old, /status: accepted/);
  assert.match(old, /amended-by: \[ADR-0002\]/);
  assert.match(repo.read('docs/adr/0002-原文长期保留.md'), /amends: \[ADR-0001\]/);
  assert.match(repo.read('docs/INDEX.md'), /ADR-0001.*原文保留 30 天.*部分修订：ADR-0002/);
  assert.match(repo.read('docs/adr/README.md'), /ADR-0001.*部分修订：ADR-0002/);
  assert.equal(repo.run(['check']).code, 0);
});

test('amends 只能指向有效条目', () => {
  const repo = new Repo();
  repo.record('decision', 'A', 'a。');
  repo.record('decision', 'B', 'b。', '--supersedes', 'ADR-0001');
  assert.match(repo.record('decision', 'C', 'c。', '--amends', 'ADR-0001').stderr, /superseded/);
  assert.match(repo.record('decision', 'D', 'd。', '--amends', 'ADR-0099').stderr, /找不到/);
});

test('check：amends 指向不存在报错、单边报提示；有效条目正文带 [过期] 提示改用 amends', () => {
  const repo = new Repo();
  repo.write('docs/adr/0001-a.md', '---\nstatus: accepted\n---\n\n# A\n\n保留 30 天 [过期] 见 D35。\n');
  repo.write('docs/adr/0002-b.md', '---\nstatus: accepted\namends: [ADR-0001]\n---\n\n# B\n\nb。\n');
  repo.write('docs/adr/0003-c.md', '---\nstatus: accepted\namends: [ADR-0099]\n---\n\n# C\n\nc。\n');
  repo.write('docs/adr/0004-d.md', '---\nstatus: deprecated\n---\n\n# D\n\n旧说法 [过期]。\n');
  const r = repo.run(['check']);
  assert.equal(r.code, 1);
  assert.match(r.stdout, /amends 指向不存在的 ADR-0099/);
  assert.match(r.stdout, /0001-a\.md.*amended-by 未列出 ADR-0002/);
  assert.match(r.stdout, /0001-a\.md:\d+ .*\[stale-note\]/);
  assert.doesNotMatch(r.stdout, /0004-d\.md.*stale-note/);
});

test('check：有效条目引用更晚的同类条目提示 stale-note；向前引用、跨类引用、反引号里的标注不报', () => {
  const repo = new Repo();
  repo.write('docs/adr/0001-a.md', '---\nstatus: accepted\n---\n\n# A\n\n保留 30 天。\n\n改为长期保留，见 D3。\n');
  repo.write('docs/adr/0002-b.md', '---\nstatus: accepted\n---\n\n# B\n\n沿用 ADR-0001。标注只用 `[过期]`。\n');
  repo.write('docs/adr/0003-c.md', '---\nstatus: accepted\naliases: [D3]\n---\n\n# C\n\n旧说法 [过期] 见 ADR-0004。\n');
  repo.write('docs/adr/0004-d.md', '---\nstatus: accepted\n---\n\n# D\n\nd。\n');
  repo.write('docs/gotchas/0001-g.md', '---\nstatus: accepted\n---\n\n# G\n\n原因见 ADR-0004。\n');
  const r = repo.run(['check']);
  assert.match(r.stdout, /0001-a\.md:\d+ .*\[stale-note\] 正文引用了更晚的条目 ADR-0003/);
  assert.doesNotMatch(r.stdout, /0002-b\.md.*stale-note/);
  assert.doesNotMatch(r.stdout, /gotchas\/0001-g\.md.*stale-note/);
  assert.equal(r.stdout.match(/0003-c\.md:\d+ .*\[stale-note\]/g)?.length, 1);
});

test('别名重复报错', () => {
  const repo = new Repo();
  repo.record('decision', 'A', 'a。', '--alias', 'D1');
  assert.equal(repo.record('decision', 'B', 'b。', '--alias', 'd1').code, 2);
});

test('check 报告取代链成环、指向不存在的条目、编号重复', () => {
  const repo = new Repo();
  repo.write('docs/adr/0001-a.md', '---\nstatus: superseded\nsuperseded-by: ADR-0002\n---\n\n# A\n\na。\n');
  repo.write('docs/adr/0002-b.md', '---\nstatus: superseded\nsuperseded-by: ADR-0001\n---\n\n# B\n\nb。\n');
  repo.write('docs/adr/0003-c.md', '---\nsupersedes: [ADR-0099]\n---\n\n# C\n\nc。\n');
  repo.write('docs/adr/0003-d.md', '# D\n\nd。\n');
  const r = repo.run(['check']);
  assert.equal(r.code, 1);
  assert.match(r.stdout, /取代链成环/);
  assert.match(r.stdout, /不存在的 ADR-0099/);
  assert.match(r.stdout, /编号与 .* 重复/);
});

test('--cwd 指定项目目录', () => {
  const repo = new Repo();
  const other = new Repo({ init: false });
  const r = other.run(['record', 'decision', '--title', 'A', '--cwd', repo.root], 'a。');
  assert.equal(r.code, 0, r.stderr);
  assert.ok(existsSync(join(repo.root, 'docs/adr/0001-a.md')));
  assert.ok(!existsSync(join(other.root, 'docs/adr')));
});

test('非 git 目录：record 可用，check 跳过过期检测', () => {
  const repo = new Repo({ git: false });
  assert.equal(repo.record('gotcha', 'G', 'g。', '--sources', 'src/**').code, 0);
  const r = repo.run(['check']);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /跳过过期检测/);
});
