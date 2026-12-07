import assert from 'node:assert/strict';
import { chmodSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Repo } from './helpers.ts';

function checkJson(repo: Repo, ...extra: string[]): { code: number; data: any } {
  const r = repo.run(['check', '--json', ...extra]);
  return { code: r.code, data: JSON.parse(r.stdout) };
}

test('check 阻断：实测断言在同段缺少测试条件且无 recheck-when 报错，补上后通过', () => {
  const repo = new Repo();
  // 第二段有年份但与第一段实测无关 → 依然报错
  repo.record('不用 Hunter 兜底', '实测发现 Hunter 命中率太低，不要用。\n\n2026 年迁移旧系统时顺带清理。');
  const bad = checkJson(repo);
  assert.equal(bad.code, 1);
  assert.ok(bad.data.errors.some((e: any) => e.rule === 'empirical-condition'));

  // 同段补日期/样本量 → 通过
  repo.write(
    'docs/adr/0001-不用Hunter兜底.md',
    '---\nstatus: accepted\ncreated: 2026-12-06\n---\n\n# 不用 Hunter 兜底\n\n2026-07 实测 20 家公司中 13 家搭错，不用于兜底。\n',
  );
  assert.equal(checkJson(repo).code, 0);

  // 无日期但提供 recheck-when → 通过
  repo.write(
    'docs/adr/0001-不用Hunter兜底.md',
    '---\nstatus: accepted\nrecheck-when: Hunter 升级企业匹配接口后\ncreated: 2026-12-06\n---\n\n# 不用 Hunter 兜底\n\n实测命中率过低，暂不使用。\n',
  );
  assert.equal(checkJson(repo).code, 0);
});

test('check 阻断：文件在即有效，带有其他状态或 superseded-by 的条目留在 docs/adr/ 报错', () => {
  const repo = new Repo();
  repo.write('docs/adr/0001-old.md', '---\nstatus: superseded\n---\n\n# 旧决策\n\n已作废。\n');
  repo.write('docs/adr/0002-half.md', '---\nstatus: accepted\nsuperseded-by: ADR-0003\n---\n\n# 半失效\n\n内容。\n');
  repo.write('docs/adr/0003-draft.md', '---\nstatus: proposed\n---\n\n# 还没定\n\n内容。\n');
  // 不在任何词表里的取值同样报错，规则不依赖枚举。
  repo.write('docs/adr/0004-other.md', '---\nstatus: rejected\n---\n\n# 别的工具写的\n\n内容。\n');
  // 无 frontmatter、状态写在正文里的旧格式也要识别。
  repo.write('docs/adr/0005-inline.md', '# 正文里写状态\n\nStatus: Deprecated\n\n内容。\n');
  // accepted 与“文件在即有效”含义相同，放行。
  repo.write('docs/adr/0006-ok.md', '---\nstatus: accepted\n---\n\n# 兼容旧格式\n\n内容。\n');
  const r = checkJson(repo);
  assert.equal(r.code, 1);
  const flagged = r.data.errors.filter((e: any) => e.rule === 'inactive-entry').map((e: any) => e.file).sort();
  assert.deepEqual(flagged, [
    'docs/adr/0001-old.md',
    'docs/adr/0002-half.md',
    'docs/adr/0003-draft.md',
    'docs/adr/0004-other.md',
    'docs/adr/0005-inline.md',
  ]);
});

test('record 不写 status，也不接受 --status', () => {
  const repo = new Repo();
  const r = repo.run(['record', '--title', '还没定的想法', '--status', 'proposed'], '正文。');
  assert.notEqual(r.code, 0);
  assert.match(r.stderr, /--status/);
  assert.equal(repo.record('定下来的结论', '正文。').code, 0);
  assert.doesNotMatch(repo.read('docs/adr/0001-定下来的结论.md'), /^status:/m);
});

test('check 阻断：旧目录 docs/gotchas/ 仍有条目时报错', () => {
  const repo = new Repo();
  repo.write('docs/gotchas/0001-坑.md', '# 坑\n\n说明。\n');
  const r = checkJson(repo);
  assert.equal(r.code, 1);
  assert.ok(r.data.errors.some((e: any) => e.rule === 'legacy-gotchas'));
});

test('check 阻断：缺少或残缺 AGENTS.md 托管入口块时报错', () => {
  const repo = new Repo();
  unlinkSync(join(repo.root, 'AGENTS.md'));
  assert.equal(checkJson(repo).code, 1);

  repo.write('AGENTS.md', '# 手写规范\n\n<!-- docstrata:begin -->\n手写内容未闭合\n');
  const malformed = checkJson(repo);
  assert.equal(malformed.code, 1);
  assert.ok(malformed.data.errors.some((e: any) => e.rule === 'entrypoint'));
});

test('check 阻断：docs/ 目录放错或非豁免英文文件名报错，且自定义 keepOriginalNames 不误伤 docs/INDEX.md', () => {
  const repo = new Repo();
  repo.write('.docstrata/config.json', JSON.stringify({ keepOriginalNames: ['README.md', 'vendor-*'] }));
  repo.write('docs/optimization/post-gray.md', '# Post Gray\n\n内容。\n');
  repo.write('docs/guides/mis-e2e.md', '# E2E\n\n内容。\n');
  repo.write('docs/guides/联调测试指南.md', '# 联调测试指南\n\n内容。\n');
  repo.write('docs/specs/README.md', '# Specs\n\n目录说明。\n');
  repo.write('docs/specs/vendor-api.md', '# Vendor\n\n内容。\n');

  const r = checkJson(repo);
  assert.equal(r.code, 1);
  const byFile = Object.fromEntries(r.data.errors.map((e: any) => [e.file, e.rule]));
  assert.equal(byFile['docs/INDEX.md'], undefined);
  assert.equal(byFile['docs/optimization/post-gray.md'], 'doc-dir');
  assert.equal(byFile['docs/guides/mis-e2e.md'], 'doc-name');
  assert.equal(byFile['docs/guides/联调测试指南.md'], undefined);
  assert.equal(byFile['docs/specs/vendor-api.md'], undefined);
});

test('config 校验：非法 docDirs（路径穿越或非数组）返回错误码 2', () => {
  const repo = new Repo();
  repo.write('.docstrata/config.json', JSON.stringify({ docDirs: ['../../shared'] }));
  const r1 = repo.run(['check']);
  assert.equal(r1.code, 2);
  assert.match(r1.stderr, /非法一级目录名/);

  repo.write('.docstrata/config.json', JSON.stringify({ docDirs: null }));
  assert.equal(repo.run(['check']).code, 2);
});

test('check 阻断：仓库 Markdown 断链升级为 error（退出码 1）；含空格和括号的文件名生成合法编码链接', () => {
  const repo = new Repo();
  repo.write('docs/guides/部署(v2) 指南.md', '# 部署\n\n说明。\n');
  repo.run(['index']);
  assert.equal(checkJson(repo).code, 0);

  repo.write('docs/guides/说明.md', '[断链](../specs/不存在.md)\n');
  const r = checkJson(repo);
  assert.equal(r.code, 1);
  assert.ok(r.data.errors.some((e: any) => e.rule === 'broken-link' && e.file === 'docs/guides/说明.md'));
});

test('init 挂载 git pre-commit 钩子：保留已有 shell 钩子、拒绝修改非 shell 钩子、真实拦截未同步索引与违规提交', () => {
  // 1. 非 shell 钩子（Python）不被破坏
  const pyRepo = new Repo({ init: false });
  pyRepo.write('.git/hooks/pre-commit', '#!/usr/bin/env python3\nprint("ok")\n');
  chmodSync(join(pyRepo.root, '.git/hooks/pre-commit'), 0o755);
  const pyInit = pyRepo.run(['init']);
  assert.match(pyInit.stdout, /不是 POSIX shell 脚本/);
  assert.doesNotMatch(pyRepo.read('.git/hooks/pre-commit'), /docstrata:begin/);

  // 2. 已有 shell 钩子（结尾带 exit 0）：插入在 shebang 后
  const repo = new Repo({ init: false });
  repo.write('.git/hooks/pre-commit', '#!/bin/sh\necho "existing-hook-ran"\nexit 0\n');
  chmodSync(join(repo.root, '.git/hooks/pre-commit'), 0o755);
  const initRes = repo.run(['init']);
  assert.equal(initRes.code, 0, initRes.stderr);
  const hookContent = repo.read('.git/hooks/pre-commit');
  assert.ok(hookContent.indexOf('# docstrata:begin') < hookContent.indexOf('exit 0'));

  // 违规文档被 pre-commit 拦截（变红）
  repo.write('docs/optimization/bad.md', '# Bad\n');
  repo.git('add', '-A');
  const blocked = repo.gitRun('commit', '-m', 'should fail');
  assert.notEqual(blocked.code, 0, '违规文档应被 pre-commit 拦截');
  assert.match(blocked.stderr, /doc-dir/);

  // 修正为合规文档但未跑 index → pre-commit --no-write 提示索引不同步，且不弄脏工作树
  unlinkSync(join(repo.root, 'docs/optimization/bad.md'));
  repo.write('docs/guides/合规说明.md', '# 合规说明\n\n正文。\n');
  repo.git('add', '-A');
  const outOfSync = repo.gitRun('commit', '-m', 'forgot index');
  assert.notEqual(outOfSync.code, 0);
  assert.match(outOfSync.stderr, /index-out-of-sync/);

  // 运行 docstrata index 并暂存后提交 → 放行（变绿）且提交后工作树干净
  repo.run(['index']);
  repo.git('add', '-A');
  const passed = repo.gitRun('commit', '-m', 'should pass');
  assert.equal(passed.code, 0, passed.stderr);
  assert.equal(repo.git('status', '--short').trim(), '');
});

test('pre-commit 钩子在没有初始化 docstrata 的分支上不拦截提交', () => {
  const repo = new Repo();
  repo.git('add', '-A');
  repo.git('commit', '-q', '-m', 'docstrata init');
  // 钩子存放在 .git/hooks，所有分支共用；切到没有 .docstrata/ 的分支时应当直接放行。
  repo.git('checkout', '-q', '--orphan', 'plain');
  repo.git('rm', '-rfq', '.');
  repo.write('docs/NOTES.md', '# 散放的笔记\n');
  repo.git('add', '-A');
  const r = repo.gitRun('commit', '-m', 'no docstrata here');
  assert.equal(r.code, 0, r.stderr);
});

test('pre-commit 钩子在 PATH 中找不到 docstrata 时，改用 init 时记录的路径运行检查', () => {
  const repo = new Repo();
  repo.git('add', '-A');
  repo.git('commit', '-q', '-m', 'docstrata init');
  // 只装了 Claude Code 插件时，终端里没有 docstrata 命令；模拟这种环境。
  const env = { ...process.env, PATH: '/usr/bin:/bin' };
  const commit = (msg: string) => spawnSync('git', ['commit', '-q', '-m', msg], { cwd: repo.root, encoding: 'utf8', env });
  repo.write('docs/notes/x.md', '# 散放的笔记\n');
  repo.git('add', '-A');
  const blocked = commit('bad');
  assert.notEqual(blocked.status, 0, '找不到命令时也应当运行检查并拦住违规提交');
  assert.match(blocked.stderr, /doc-dir/);
  repo.git('rm', '-q', '--cached', 'docs/notes/x.md');
  unlinkSync(join(repo.root, 'docs/notes/x.md'));
  repo.write('a.txt', 'a\n');
  repo.git('add', 'a.txt');
  const ok = commit('ok');
  assert.equal(ok.status, 0, ok.stderr);
});

test('docNaming 策略：ascii 放行英文并阻断中文，any 放行任意语种，两者均保留根目录防散放检查', () => {
  const repo = new Repo();
  repo.write('.docstrata/config.json', JSON.stringify({ locale: 'zh', docNaming: 'ascii' }));
  repo.write('docs/architecture/01-architecture.md', '# Architecture\n\n内容。\n');
  repo.write('docs/specs/中文设计.md', '# 中文设计\n\n内容。\n');
  repo.write('docs/loose.md', '# Loose\n\n内容。\n');

  const initOut = repo.run(['init']);
  assert.equal(initOut.code, 0, initOut.stderr);
  assert.match(initOut.stdout, /待归类或需英文命名的文档/);

  const agentsAscii = repo.read('AGENTS.md');
  assert.match(agentsAscii, /英文\/ASCII 文件名/);
  assert.doesNotMatch(agentsAscii, /用中文文件名/);

  const docsOut = repo.run(['docs']);
  assert.match(docsOut.stdout, /\[需英文命名\] docs\/specs\/中文设计\.md/);

  const rAscii = checkJson(repo);
  assert.equal(rAscii.code, 1);
  const byFileAscii = Object.fromEntries(rAscii.data.errors.map((e: any) => [e.file, e.rule]));
  assert.equal(byFileAscii['docs/architecture/01-architecture.md'], undefined);
  assert.equal(byFileAscii['docs/specs/中文设计.md'], 'doc-name');
  assert.equal(byFileAscii['docs/loose.md'], 'doc-dir');

  // 切换为 any：中英文子目录文档均通过，但根目录散放文档仍被 doc-dir 阻断。
  repo.write('.docstrata/config.json', JSON.stringify({ locale: 'zh', docNaming: 'any' }));
  const initAny = repo.run(['init']);
  assert.equal(initAny.code, 0, initAny.stderr);
  assert.match(initAny.stdout, /待归类的文档/);
  const agentsAny = repo.read('AGENTS.md');
  assert.doesNotMatch(agentsAny, /中文文件名|ASCII 文件名/);

  const rAny = checkJson(repo);
  assert.equal(rAny.code, 1);
  const byFileAny = Object.fromEntries(rAny.data.errors.map((e: any) => [e.file, e.rule]));
  assert.equal(byFileAny['docs/architecture/01-architecture.md'], undefined);
  assert.equal(byFileAny['docs/specs/中文设计.md'], undefined);
  assert.equal(byFileAny['docs/loose.md'], 'doc-dir');
});

test('init --locale en：生成英文托管模板并默认 docNaming=any，已有 config 不被覆盖', () => {
  const repo = new Repo({ init: false });
  const rInit = repo.run(['init', '--locale', 'en']);
  assert.equal(rInit.code, 0, rInit.stderr);

  const cfg = JSON.parse(repo.read('.docstrata/config.json'));
  assert.equal(cfg.locale, 'en');
  assert.equal(cfg.docNaming, 'any');

  repo.write('docs/architecture/01-architecture.md', '# Architecture\n\nDetails.\n');
  repo.write('src/runtime.ts', 'export const x = 1;\n');
  repo.run(['index']);
  repo.commitAll('seed');
  assert.equal(repo.record('Use Wasm and abi_stable dual plugin runtime', 'Details.', '--sources', 'src/runtime.ts').code, 0);

  const agents = repo.read('AGENTS.md');
  assert.match(agents, /## Project Context \(docstrata\)/);
  assert.match(agents, /### ADR list \(1\)/);
  assert.doesNotMatch(agents, /用中文文件名/);

  const index = repo.read('docs/INDEX.md');
  assert.match(index, /## ADRs \(1\)/);
  assert.match(index, /## By code location/);

  const adrReadme = repo.read('docs/adr/README.md');
  assert.match(adrReadme, /1 active, 1 total\./);

  const chk = checkJson(repo, '--no-write');
  assert.equal(chk.code, 0, JSON.stringify(chk.data.errors));
  assert.deepEqual(chk.data.warnings, []);

  // 已有 config 时传不同 --locale 不覆盖原配置，并给出提示。
  const rReinit = repo.run(['init', '--locale', 'zh']);
  assert.equal(rReinit.code, 0, rReinit.stderr);
  assert.match(rReinit.stdout, /未覆盖 locale/);
  assert.equal(JSON.parse(repo.read('.docstrata/config.json')).locale, 'en');
});

test('config 与 CLI 校验：非法 locale 或 docNaming 返回错误码 2', () => {
  const repo = new Repo({ init: false });
  const badFlag = repo.run(['init', '--locale', 'fr']);
  assert.equal(badFlag.code, 2);
  assert.match(badFlag.stderr, /--locale/);

  repo.run(['init']);
  repo.write('.docstrata/config.json', JSON.stringify({ locale: 'zh-CN' }));
  const badLocale = repo.run(['check']);
  assert.equal(badLocale.code, 2);
  assert.match(badLocale.stderr, /locale/);

  repo.write('.docstrata/config.json', JSON.stringify({ docNaming: 'english' }));
  const badNaming = repo.run(['check']);
  assert.equal(badNaming.code, 2);
  assert.match(badNaming.stderr, /docNaming/);
});
