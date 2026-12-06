import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { Repo } from './helpers.ts';

const REQUIREMENTS = '# Requirements\n\n## 关键决策\n\n### D1 — 用 A\n\n理由。\n\n### D2 — 用 B\n\n理由。\n';

test('init：旧 context 规模小时给出转换步骤，规模大时要求先确认再 migrate', () => {
  const small = new Repo({ init: false });
  small.write('docs/requirements.md', REQUIREMENTS);
  const s = small.run(['init']);
  assert.match(s.stdout, /规模小，可立即按计划转换/);
  assert.match(s.stdout, /D<n>/);

  const big = new Repo({ init: false });
  big.write('docs/dev.md', '坑\n'.repeat(400));
  const b = big.run(['init']);
  assert.match(b.stdout, /超过自动转换上限/);
  assert.match(b.stdout, /docstrata migrate/);
});

test('init：没有旧 context 时直接生成索引、AGENTS.md 与 CLAUDE.md', () => {
  const repo = new Repo();
  assert.ok(existsSync(join(repo.root, 'docs/INDEX.md')));
  assert.ok(existsSync(join(repo.root, 'docs/adr/README.md')));
  assert.ok(existsSync(join(repo.root, 'AGENTS.md')));
  assert.ok(existsSync(join(repo.root, 'CLAUDE.md')));
});

test('migrate --archive：有 D 编号未迁移时拒绝归档，补齐后用 git mv 归档', () => {
  const repo = new Repo({ init: false });
  repo.write('docs/requirements.md', REQUIREMENTS);
  repo.commitAll();
  repo.run(['init']);
  repo.record('用 A', '理由。', '--alias', 'D1');

  const refused = repo.run(['migrate', '--archive', 'docs/requirements.md']);
  assert.equal(refused.code, 2);
  assert.match(refused.stderr, /D2/);
  assert.ok(existsSync(join(repo.root, 'docs/requirements.md')));

  repo.record('用 B', '理由。', '--alias', 'D2');
  repo.run(['migrate', '--ledger', 'docs/requirements.md']);
  const map = 'docs/archive/requirements.map.md';
  repo.write(map, repo.read(map).replace(/→ $/gm, '→ 删除：标题').replace(/(D1 — 用 A.*→).*/, '$1 D1').replace(/(D2 — 用 B.*→).*/, '$1 D2'));
  const ok = repo.run(['migrate', '--archive', 'docs/requirements.md']);
  assert.equal(ok.code, 0, ok.stderr);
  assert.match(ok.stdout, /D 编号已迁移 2\/2/);
  assert.ok(existsSync(join(repo.root, 'docs/archive/requirements.md')));
  assert.match(repo.git('status', '--short'), /R {2}docs\/requirements\.md -> docs\/archive\/requirements\.md/);
});

test('migrate 台账：逐单元登记去向，未填与无效去向拒绝归档', () => {
  const repo = new Repo();
  repo.write('docs/prd.md', '# PRD\n\n## 需求\n');
  repo.write('docs/wiki.md', '# Wiki\n');
  repo.record('用 A', '理由。', '--alias', 'D1');
  repo.write(
    'docs/dev.md',
    '# Dev\n\n## 坑\n\n- 重推不刷新。\n  - 子项。\n- **原因**：缓存。\n- 端口冲突。\n\n```\n- 代码里的列表\n```\n\n## 需求\n\n1. R1 支持中文。\n',
  );
  assert.match(repo.run(['migrate', '--archive', 'docs/dev.md']).stderr, /没有迁移台账.*migrate --ledger docs\/dev\.md/);

  const g = repo.run(['migrate', '--ledger', 'docs/dev.md', 'docs/wiki.md']);
  assert.match(g.stdout, /docs\/archive\/dev\.map\.md（6 个单元）/);
  assert.match(g.stdout, /wiki\.md 不迁移内容/);
  const map = 'docs/archive/dev.map.md';
  const rows = repo.read(map).split('\n').filter((l) => /^- L\d+/.test(l));
  assert.deepEqual(rows.map((l) => l.match(/^- L(\d+)/)![1]), ['1', '3', '5', '8', '14', '16']);

  const fill = (dests: string[]) => {
    let i = 0;
    repo.write(map, repo.read(map).replace(/→ $/gm, () => `→ ${dests[i++]}`));
  };
  fill(['删除：标题', '同上', 'ADR-0099', '', '删除', 'docs/dev.md']);
  const r = repo.run(['migrate', '--archive', 'docs/dev.md']);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /1\/6 个单元未填去向：L8/);
  assert.match(r.stderr, /L5 ADR-0099（不是现有条目/);
  assert.match(r.stderr, /L14 删除没写理由/);
  assert.match(r.stderr, /L16 docs\/dev\.md（去向不能是被归档的文件本身/);

  repo.write(map, repo.read(map).replace(/(L\d+ .*→).*/g, '$1 D1, docs/prd.md#需求'));
  const ok = repo.run(['migrate', '--archive', 'docs/dev.md', 'docs/wiki.md']);
  assert.equal(ok.code, 0, ok.stderr);
  assert.match(ok.stdout, /台账 docs\/archive\/dev\.map\.md 保留/);
});

test('migrate 台账硬数据核验：漏掉日期、实测比例或代码标识符时拒绝归档，补全或注删细节后通过', () => {
  const repo = new Repo();
  repo.write(
    'docs/dev.md',
    '# Dev\n\n## 实测结论\n\n- 2026-07-15 实测 `hunter_fallback` 在 20家样本里 13/20 搭错，响应耗时 800ms。\n',
  );
  repo.run(['migrate', '--ledger', 'docs/dev.md']);
  // 故意写丢了 2026-07-15、13/20、800ms 和 hunter_fallback
  repo.record('不做 Hunter 兜底', '实测搭错率太高，不采用。', '--recheck-when', '接口升级时');

  const map = 'docs/archive/dev.map.md';
  repo.write(
    map,
    repo.read(map)
      .replace(/(# Dev.*→).*/, '$1 删除：文档标题')
      .replace(/(## 实测结论.*→).*/, '$1 删除：节标题')
      .replace(/(hunter_fallback.*→).*/, '$1 ADR-0001'),
  );

  const missed = repo.run(['migrate', '--archive', 'docs/dev.md']);
  assert.equal(missed.code, 2);
  assert.match(missed.stderr, /遗漏硬数据/);
  assert.match(missed.stderr, /2026-07-15/);
  assert.match(missed.stderr, /13\/20/);
  assert.match(missed.stderr, /hunter_fallback/);

  // 边界防误判：1800ms 和 hunter_fallback_v2 不应被当作保留了 800ms 和 hunter_fallback
  repo.write(
    'docs/adr/0001-不做Hunter兜底.md',
    '---\nstatus: accepted\ncreated: 2026-12-06\n---\n\n# 不做 Hunter 兜底\n\n2026-07-15 实测 `hunter_fallback_v2` 在 20 家样本中 13/20 搭错，平均耗时 1800ms。\n',
  );
  const partialMatch = repo.run(['migrate', '--archive', 'docs/dev.md']);
  assert.equal(partialMatch.code, 2);
  assert.match(partialMatch.stderr, /800ms/);
  assert.match(partialMatch.stderr, /hunter_fallback/);

  // 补齐硬数据后通过
  repo.write(
    'docs/adr/0001-不做Hunter兜底.md',
    '---\nstatus: accepted\ncreated: 2026-12-06\n---\n\n# 不做 Hunter 兜底\n\n2026-07-15 实测 `hunter_fallback` 在 20 家样本中 13/20 搭错，平均耗时 800ms，因此否决。\n',
  );
  const passed = repo.run(['migrate', '--archive', 'docs/dev.md']);
  assert.equal(passed.code, 0, passed.stderr);

  // 校验相对路径自指（./docs/dev.md）与空目标（仅填删细节）被拒绝
  const repo2 = new Repo();
  repo2.write('docs/dev.md', '# Dev\n\n- 2026年5月 旧配置 `legacy_flag` 耗时 500 ms。\n');
  repo2.run(['migrate', '--ledger', 'docs/dev.md']);
  repo2.record('保留结论', '旧配置已移除。');
  const map2 = 'docs/archive/dev.map.md';
  repo2.write(
    map2,
    repo2.read(map2)
      .replace(/(# Dev.*→).*/, '$1 删除：标题')
      .replace(/(legacy_flag.*→).*/, '$1 ./docs/dev.md'),
  );
  assert.equal(repo2.run(['migrate', '--archive', 'docs/dev.md']).code, 2);

  repo2.write(map2, repo2.read(map2).replace('./docs/dev.md', '（删细节：旧开关下线）'));
  assert.equal(repo2.run(['migrate', '--archive', 'docs/dev.md']).code, 2);

  repo2.write(map2, repo2.read(map2).replace('（删细节：旧开关下线）', 'ADR-0001（删细节：旧开关已彻底下线）'));
  assert.equal(repo2.run(['migrate', '--archive', 'docs/dev.md']).code, 0);
});

test('migrate --archive --force 跳过覆盖检查并在输出中列出', () => {
  const repo = new Repo();
  repo.write('docs/requirements.md', REQUIREMENTS);
  const r = repo.run(['migrate', '--archive', 'docs/requirements.md', '--force']);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /--force 跳过：D1、D2/);
});

test('migrate --archive：仓库里还有引用旧文件的地方时拒绝归档并列出位置', () => {
  const repo = new Repo();
  repo.write('docs/dev.md', '# Dev\n\n- 坑。\n');
  repo.write('tests/test_docs.py', 'text = (REPO / "docs" / "dev.md").read_text()\n');
  repo.write('deploy/RUNBOOK.md', '说明。\n见 [dev](../docs/dev.md#坑)。\n');
  repo.write('docs/guides/说明.md', '细节见 dev.md。\n');
  repo.write('docs/guides/其他.md', '[归档](../archive/dev.md)、mis-api-dev.md、[别的](dev2.md)\n');
  const r = repo.run(['migrate', '--archive', 'docs/dev.md']);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /tests\/test_docs\.py:1/);
  assert.match(r.stderr, /deploy\/RUNBOOK\.md:2/);
  assert.match(r.stderr, /docs\/guides\/说明\.md:1/);
  assert.doesNotMatch(r.stderr, /其他\.md/);
  assert.ok(existsSync(join(repo.root, 'docs/dev.md')));
});

test('旧格式 INDEX 被识别为待迁移；归档后重新生成', () => {
  const repo = new Repo({ init: false });
  repo.write('docs/INDEX.md', '# INDEX\n\n手写导航。\n');
  assert.match(repo.run(['init']).stdout, /docs\/INDEX\.md/);
  repo.run(['migrate', '--archive', 'docs/INDEX.md']);
  assert.match(repo.read('docs/INDEX.md'), /docstrata:begin/);
  assert.match(repo.read('docs/archive/INDEX.md'), /手写导航/);
});

test('record 不改动手写的旧 INDEX，归档之后才生成新索引', () => {
  const repo = new Repo({ init: false });
  const handwritten = '# INDEX\n\n手写导航。\n';
  repo.write('docs/INDEX.md', handwritten);
  repo.run(['init']);
  assert.equal(repo.record('A', 'a。').code, 0);
  assert.equal(repo.read('docs/INDEX.md'), handwritten);
  assert.match(repo.run(['migrate']).stdout, /docs\/INDEX\.md/);
  repo.run(['migrate', '--archive', 'docs/INDEX.md']);
  assert.equal(repo.read('docs/archive/INDEX.md'), handwritten);
  assert.match(repo.read('docs/INDEX.md'), /ADR-0001/);
});

test('index 保留生成区外的手写内容', () => {
  const repo = new Repo();
  const index = repo.read('docs/INDEX.md').replace('# INDEX\n', '# INDEX\n\n手写说明：先读 prd。\n');
  repo.write('docs/INDEX.md', index);
  repo.record('A', 'a。');
  const after = repo.read('docs/INDEX.md');
  assert.match(after, /手写说明：先读 prd。/);
  assert.match(after, /ADR-0001/);
});
