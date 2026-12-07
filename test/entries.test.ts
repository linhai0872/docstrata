import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { Repo } from './helpers.ts';

test('record 写入统一 docs/adr/、分配编号并同步 INDEX 与 AGENTS.md', () => {
  const repo = new Repo();
  const r = repo.record('用 Postgres 存会话', '选 Postgres：已有运维经验。否决 Redis：需要持久化。', '--recheck-when', '引入多区域部署时');
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /已记录 ADR-0001/);
  const text = repo.read('docs/adr/0001-用Postgres存会话.md');
  assert.match(text, /^---\nrecheck-when: 引入多区域部署时\ncreated: \d{4}-\d{2}-\d{2}\n---/);
  assert.match(text, /\n# 用 Postgres 存会话\n\n选 Postgres/);
  assert.match(repo.read('docs/INDEX.md'), /\[ADR-0001\]\(adr\/0001-用Postgres存会话\.md\) 用 Postgres 存会话 · 重查：引入多区域部署时/);
  assert.match(repo.read('AGENTS.md'), /^- ADR-0001 用 Postgres 存会话$/m);
  assert.match(repo.read('CLAUDE.md'), /@AGENTS\.md/);
});

test('AGENTS.md 清单每行只有编号、标题和代码路径，不带链接，也不指向 INDEX', () => {
  const repo = new Repo();
  repo.write('src/a.ts', 'a\n');
  repo.write('src/b.ts', 'b\n');
  repo.record('决策一', '一。', '--sources', 'src/a.ts,src/b.ts', '--recheck-when', '换数据库时');
  const agents = repo.read('AGENTS.md');
  assert.match(agents, /^- ADR-0001 决策一 · `src\/a\.ts` \+1$/m);
  assert.doesNotMatch(agents, /\]\(docs\/adr\//);
  assert.doesNotMatch(agents, /INDEX\.md/);
  assert.match(agents, /`docs\/adr\/`/);
  // 每个会话都会读到入口，所以记录的门槛写在这里，而不是只写在 skill 里。
  // 规则只写在这一段：四个记录条件和读取时的三种处理都要在这里。
  assert.match(agents, /写成测试、类型或代码旁的注释/);
  for (const cond of ['改回去的代价高', '读代码的人会想知道原因', '有过真实的取舍', '现在仍然有效']) {
    assert.ok(agents.includes(cond), `缺少条件：${cond}`);
  }
  for (const c of ['条件没有变化', '条件已经变化', '结论已经被推翻']) {
    assert.ok(agents.includes(c), `缺少读取规则：${c}`);
  }
  // 用正面要求表达，不用“拿不准时不记”这类禁止句。
  assert.doesNotMatch(agents, /不记/);
});

test('文件名保留大小写，去掉空格和标点，只在英文词之间保留横杠', () => {
  const repo = new Repo();
  assert.equal(repo.record('取消 sources-hash 拦截，改用 Git pre-commit', '正文。').code, 0);
  assert.equal(repo.record('Use TypeScript', '正文。').code, 0);
  const names = readdirSync(join(repo.root, 'docs/adr'));
  assert.ok(names.includes('0001-取消sources-hash拦截改用Git-pre-commit.md'), names.join(' '));
  assert.ok(names.includes('0002-Use-TypeScript.md'), names.join(' '));
});

test('标题长度提示：含中文按 30 字上限，纯英文按 72 字符上限', () => {
  const repo = new Repo();
  const short = repo.record('会话存储用 Postgres', '正文。');
  assert.doesNotMatch(short.stdout, /title-length/);

  const longZh = repo.record('取消按代码哈希自动判定过期的拦截机制并改用读取时核对条件加提交前检查', '正文。');
  assert.equal(longZh.code, 0, longZh.stderr);
  assert.match(longZh.stdout, /\[title-length\].*30 字/);

  const okEn = repo.record('Use Wasm and abi_stable dual plugin runtime', 'Details.');
  assert.equal(okEn.code, 0, okEn.stderr);
  assert.doesNotMatch(okEn.stdout, /title-length/);

  const longEn = repo.record(
    'Use Wasm and abi_stable dual plugin runtime with full cross-platform sandbox isolation',
    'Details.',
  );
  assert.equal(longEn.code, 0, longEn.stderr);
  assert.match(longEn.stdout, /\[title-length\].*72 字符/);
});

test('兼容旧位置参数 decision / gotcha，均写入 docs/adr/', () => {
  const repo = new Repo();
  const r1 = repo.run(['record', 'decision', '--title', 'D'], '正文。');
  const r2 = repo.run(['record', 'gotcha', '--title', 'G'], '正文。');
  assert.equal(r1.code, 0, r1.stderr);
  assert.equal(r2.code, 0, r2.stderr);
  assert.match(r2.stdout, /已记录 ADR-0002/);
  assert.ok(existsSync(join(repo.root, 'docs/adr/0002-G.md')));
  assert.ok(!existsSync(join(repo.root, 'docs/gotchas')));
});

test('与 Matt 已有 ADR 混排：沿用序列，无 frontmatter 的 ADR 正常列入，原文不被改动', () => {
  const repo = new Repo();
  repo.write('docs/adr/0001-use-ts.md', '# Use TypeScript\n\nWe use TS because the team knows it.\n');
  repo.write('docs/adr/0002-new-db.md', '# New DB\n\nPostgres.\n');
  const r = repo.record('Next', '正文。');
  assert.match(r.stdout, /ADR-0003/);
  const json = JSON.parse(repo.run(['check', '--json']).stdout);
  assert.deepEqual(json.entries.map((e: any) => e.id), ['ADR-0001', 'ADR-0002', 'ADR-0003']);
  assert.equal(json.errors.length, 0, JSON.stringify(json.errors));
  // 文件在 docs/adr/ 中就是现在有效的结论，输出里不再有状态。
  assert.ok(json.entries.every((e: any) => !('status' in e)));
  assert.doesNotMatch(repo.read('docs/adr/README.md'), /accepted/);
  assert.equal(repo.read('docs/adr/0001-use-ts.md'), '# Use TypeScript\n\nWe use TS because the team knows it.\n');
});

test('正文首行是 H1 时作为标题', () => {
  const repo = new Repo();
  const r = repo.run(['record'], '# 构建前要先清缓存\n\n现象：旧产物残留。');
  assert.equal(r.code, 0, r.stderr);
  assert.match(repo.read('docs/adr/0001-构建前要先清缓存.md'), /# 构建前要先清缓存\n\n现象/);
});

test('缺标题、空正文、未知位置参数报错且不写文件', () => {
  const repo = new Repo();
  assert.equal(repo.run(['record'], '没有标题的正文').code, 2);
  assert.equal(repo.record('标题', '').code, 2);
  assert.equal(repo.run(['record', 'note', '--title', '标题'], '正文').code, 2);
  assert.ok(!existsSync(join(repo.root, 'docs/adr/0001-标题.md')));
});

test('supersede：并新删旧，拒绝删除脏文件，新条目继承旧编号与别名且支持短编号查询', () => {
  const repo = new Repo();
  repo.record('旧方案', '用 A。', '--alias', 'D7', '--alias', 'GOTCHA-0003');
  repo.commitAll('add old');

  // 脏文件保护：有未提交改动时拒绝删除
  repo.write('docs/adr/0001-旧方案.md', repo.read('docs/adr/0001-旧方案.md') + '\n未提交补充。\n');
  const dirty = repo.record('新方案', '改用 B。', '--supersedes', 'GOTCHA-3');
  assert.equal(dirty.code, 2);
  assert.match(dirty.stderr, /未提交改动/);

  repo.commitAll('commit edit');
  const r = repo.record('新方案', '改用 B。旧方案 A 因延迟过高被否决。', '--supersedes', 'GOTCHA-3');
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /已取代并删除：ADR-0001/);
  assert.ok(!existsSync(join(repo.root, 'docs/adr/0001-旧方案.md')));
  const next = repo.read('docs/adr/0002-新方案.md');
  assert.match(next, /supersedes: \[ADR-0001\]/);
  assert.match(next, /aliases: \[ADR-0001, D7, GOTCHA-0003\]/);
  assert.doesNotMatch(repo.read('AGENTS.md'), /旧方案/);
  assert.match(repo.read('AGENTS.md'), /新方案/);
  assert.equal(repo.run(['check']).code, 0);

  // 继承后的旧编号和旧别名仍可被再次 --supersedes 定位到新条
  repo.commitAll('commit adr2');
  const r3 = repo.record('最终方案', '改用 C。', '--supersedes', 'D7');
  assert.equal(r3.code, 0, r3.stderr);
  assert.ok(!existsSync(join(repo.root, 'docs/adr/0002-新方案.md')));
  assert.match(repo.read('docs/adr/0003-最终方案.md'), /aliases: \[ADR-0002, ADR-0001, D7, GOTCHA-0003\]/);
});

test('参数校验：多行 --recheck-when 与缺值选项报错', () => {
  const repo = new Repo();
  const ml = repo.record('A', 'a。', '--recheck-when', '第一行\n第二行');
  assert.equal(ml.code, 2);
  assert.match(ml.stderr, /不能包含换行/);

  const missingVal = repo.run(['record', '--title', 'A', '--recheck-when', '--sources', 'src/**'], 'a。');
  assert.equal(missingVal.code, 2);
  assert.match(missingVal.stderr, /缺少参数值/);
});

test('AGENTS.md 含行内代码里的标记示例时不被误覆盖', () => {
  const repo = new Repo({ init: false });
  repo.write('AGENTS.md', '# 手写规范\n\n不要手改 `<!-- docstrata:begin -->` 和 `<!-- docstrata:end -->` 之间的内容。\n');
  repo.run(['init']);
  const after = repo.read('AGENTS.md');
  assert.match(after, /不要手改 `<!-- docstrata:begin -->` 和 `<!-- docstrata:end -->` 之间的内容。/);
  assert.match(after, /## 项目上下文（docstrata）/);
});

test('AGENTS.md 在 ADR 超过 agentsInlineMax 时改为按代码位置列出编号，并指向 INDEX', () => {
  const repo = new Repo();
  repo.write('.docstrata/config.json', JSON.stringify({ agentsInlineMax: 2 }));
  repo.write('src/a.ts', 'a\n');
  repo.record('决策一', '一。', '--sources', 'src/a.ts');
  repo.record('决策二', '二。');
  assert.match(repo.read('AGENTS.md'), /^### ADR 清单（2 条）$/m);
  repo.record('决策三', '三。');
  const agents = repo.read('AGENTS.md');
  assert.match(agents, /^### ADR 清单（共 3 条，按代码位置）$/m);
  assert.match(agents, /- `src\/a\.ts`：ADR-0001/);
  assert.doesNotMatch(agents, /决策三/);
});

test('别名重复报错', () => {
  const repo = new Repo();
  repo.record('A', 'a。', '--alias', 'D1');
  assert.equal(repo.record('B', 'b。', '--alias', 'd1').code, 2);
});

test('--cwd 指定项目目录', () => {
  const repo = new Repo();
  const other = new Repo({ init: false });
  const r = other.run(['record', '--title', 'A', '--cwd', repo.root], 'a。');
  assert.equal(r.code, 0, r.stderr);
  assert.ok(existsSync(join(repo.root, 'docs/adr/0001-A.md')));
  assert.ok(!existsSync(join(other.root, 'docs/adr')));
});

test('非 git 目录：record 与 check 可用', () => {
  const repo = new Repo({ git: false });
  assert.equal(repo.record('G', 'g。', '--sources', 'src/**').code, 0);
  const r = repo.run(['check']);
  assert.equal(r.code, 0, r.stdout);
  assert.match(r.stdout, /跳过断链与代码路径匹配检查/);
});
