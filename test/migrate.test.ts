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
  assert.match(s.stdout, /规模小，现在转换/);
  assert.match(s.stdout, /D<n>/);

  const big = new Repo({ init: false });
  big.write('docs/dev.md', '坑\n'.repeat(400));
  const b = big.run(['init']);
  assert.match(b.stdout, /超过自动转换上限/);
  assert.match(b.stdout, /docstrata migrate/);
});

test('init：没有旧 context 时直接生成索引', () => {
  const repo = new Repo();
  assert.ok(existsSync(join(repo.root, 'docs/INDEX.md')));
  assert.ok(existsSync(join(repo.root, 'docs/adr/README.md')));
});

test('migrate --archive：有 D 编号未迁移时拒绝归档，补齐后用 git mv 归档', () => {
  const repo = new Repo({ init: false });
  repo.write('docs/requirements.md', REQUIREMENTS);
  repo.commitAll();
  repo.run(['init']);
  repo.record('decision', '用 A', '理由。', '--alias', 'D1');

  const refused = repo.run(['migrate', '--archive', 'docs/requirements.md']);
  assert.equal(refused.code, 2);
  assert.match(refused.stderr, /D2/);
  assert.ok(existsSync(join(repo.root, 'docs/requirements.md')));

  repo.record('decision', '用 B', '理由。', '--alias', 'D2');
  repo.run(['migrate', '--ledger', 'docs/requirements.md']);
  const map = 'docs/archive/requirements.map.md';
  repo.write(map, repo.read(map).replace(/→ $/gm, '→ 删除：标题').replace(/(D1 — 用 A.*→).*/, '$1 D1').replace(/(D2 — 用 B.*→).*/, '$1 D2'));
  const ok = repo.run(['migrate', '--archive', 'docs/requirements.md']);
  assert.equal(ok.code, 0, ok.stderr);
  assert.match(ok.stdout, /D 编号已迁移 2\/2/);
  assert.ok(existsSync(join(repo.root, 'docs/archive/requirements.md')));
  assert.match(repo.git('status', '--short'), /R {2}docs\/requirements\.md -> docs\/archive\/requirements\.md/);
});

test('migrate 台账：逐个标题与顶层列表项登记去向，未填、无效去向拒绝归档', () => {
  const repo = new Repo();
  repo.write('docs/prd.md', '# PRD\n\n## 需求\n');
  repo.write('docs/wiki.md', '# Wiki\n');
  repo.record('decision', '用 A', '理由。', '--alias', 'D1');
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
  fill(['删除：标题', '同上', 'GOTCHA-0099', '', '删除', 'docs/dev.md']);
  const r = repo.run(['migrate', '--archive', 'docs/dev.md']);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /1\/6 个单元未填去向：L8/);
  assert.match(r.stderr, /L5 GOTCHA-0099（不是现有条目/);
  assert.match(r.stderr, /L14 删除没写理由/);
  assert.match(r.stderr, /L16 docs\/dev\.md（去向不能是被归档的文件本身）/);
  assert.doesNotMatch(r.stderr, /L1 |L3 /);

  assert.match(repo.run(['migrate', '--ledger', 'docs/dev.md']).stdout, /台账已存在，未覆盖/);
  repo.write(map, repo.read(map).replace(/(L\d+ .*→).*/g, '$1 D1, docs/prd.md#需求'));
  const ok = repo.run(['migrate', '--archive', 'docs/dev.md', 'docs/wiki.md']);
  assert.equal(ok.code, 0, ok.stderr);
  assert.match(ok.stdout, /台账 docs\/archive\/dev\.map\.md 保留/);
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
  repo.write('docs/guide/a.md', '细节见 dev.md。\n');
  repo.write('docs/guide/b.md', '[归档](../archive/dev.md)、mis-api-dev.md、[别的](dev2.md)\n');
  const r = repo.run(['migrate', '--archive', 'docs/dev.md']);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /tests\/test_docs\.py:1/);
  assert.match(r.stderr, /deploy\/RUNBOOK\.md:2/);
  assert.match(r.stderr, /docs\/guide\/a\.md:1/);
  assert.doesNotMatch(r.stderr, /b\.md/);
  assert.ok(existsSync(join(repo.root, 'docs/dev.md')));
});

test('migrate --archive：指向同名其他文件的引用不算；--force 跳过并列出', () => {
  const repo = new Repo();
  repo.write('docs/dev.md', '# Dev\n');
  repo.write('web/dev.md', 'web 的说明。\n');
  repo.write('web/README.md', '[说明](dev.md)；另见 dev.md。\n');
  repo.write('src/a.py', 'open("docs/dev.md")\n');
  const r = repo.run(['migrate', '--archive', 'docs/dev.md']);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /src\/a\.py:1/);
  assert.doesNotMatch(r.stderr, /web\/README/);
  const f = repo.run(['migrate', '--archive', 'docs/dev.md', '--force']);
  assert.equal(f.code, 0, f.stderr);
  assert.match(f.stdout, /src\/a\.py:1/);
});

test('check 报告仓库 Markdown 里指向不存在文件的链接', () => {
  const repo = new Repo();
  repo.write('docs/prd.md', '# PRD\n');
  repo.write(
    'docs/guide.md',
    ['[有效](prd.md) [外链](https://x.dev/a.md) [锚点](#top)', '[断链](old/dev.md#坑)', '```', '[代码块](nope.md)', '```', '`[行内](nope.md)`'].join('\n'),
  );
  repo.write('deploy/RUNBOOK.md', '![图](img/missing.png)\n');
  repo.write('docs/archive/old.md', '[归档里的不管](gone.md)\n');
  repo.write('.gitignore', 'docs/raw/samples/\n');
  repo.write('docs/raw/index.md', '原始样本见 [samples](samples/)，本机才有。\n');
  const out = repo.run(['check']).stdout;
  assert.match(out, /docs\/guide\.md:2 .*old\/dev\.md/);
  assert.match(out, /deploy\/RUNBOOK\.md:1 .*img\/missing\.png/);
  assert.doesNotMatch(out, /nope\.md|gone\.md|x\.dev|#top|samples/);
});

test('旧格式 INDEX 被识别为待迁移；归档后重新生成', () => {
  const repo = new Repo({ init: false });
  repo.write('docs/INDEX.md', '# INDEX\n\n手写导航。\n');
  assert.match(repo.run(['init']).stdout, /docs\/INDEX\.md/);
  repo.run(['migrate', '--archive', 'docs/INDEX.md']);
  assert.match(repo.read('docs/INDEX.md'), /docstrata:begin/);
  assert.match(repo.read('docs/archive/INDEX.md'), /手写导航/);
});

test('index 保留生成区外的手写内容', () => {
  const repo = new Repo();
  const index = repo.read('docs/INDEX.md').replace('# INDEX\n', '# INDEX\n\n手写说明：先读 prd。\n');
  repo.write('docs/INDEX.md', index);
  repo.record('decision', 'A', 'a。');
  const after = repo.read('docs/INDEX.md');
  assert.match(after, /手写说明：先读 prd。/);
  assert.match(after, /ADR-0001/);
});
