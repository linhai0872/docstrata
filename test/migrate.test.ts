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
  const ok = repo.run(['migrate', '--archive', 'docs/requirements.md']);
  assert.equal(ok.code, 0, ok.stderr);
  assert.match(ok.stdout, /D 编号已迁移 2\/2/);
  assert.ok(existsSync(join(repo.root, 'docs/archive/requirements.md')));
  assert.match(repo.git('status', '--short'), /R {2}docs\/requirements\.md -> docs\/archive\/requirements\.md/);
});

test('migrate --archive --force 跳过覆盖检查并在输出中列出', () => {
  const repo = new Repo();
  repo.write('docs/requirements.md', REQUIREMENTS);
  const r = repo.run(['migrate', '--archive', 'docs/requirements.md', '--force']);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /--force 跳过：D1、D2/);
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
