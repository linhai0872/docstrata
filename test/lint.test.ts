import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Repo } from './helpers.ts';

function rules(repo: Repo): string[] {
  return JSON.parse(repo.run(['check', '--json']).stdout).warnings.map((w: any) => w.rule);
}

test('写作 lint：非标准标注、旧标注、开放列举、模糊词、虚化动词', () => {
  const repo = new Repo();
  const r = repo.record(
    'A',
    [
      '结论 [实测]。',
      '还没定 [待确认]。',
      '支持 MySQL、Postgres 等。',
      '这样可能更快。',
      '对接口进行优化。',
    ].join('\n'),
  );
  assert.match(r.stdout, /写作提示/);
  const found = rules(repo);
  for (const rule of ['label', 'open-list', 'hedge', 'vague-verb']) assert.ok(found.includes(rule), `缺少 ${rule}：${found}`);
  assert.equal(found.filter((x) => x === 'label').length, 2);
});

test('写作 lint：合规写法不报', () => {
  const repo = new Repo();
  repo.record(
    'A',
    [
      '选 Postgres [推断]：负载可能翻倍 [推断]。',
      '[链接文字](https://example.com) 与 `代码里的 进行处理 等`。',
      '```',
      '代码块里 可能、等等 都不查',
      '```',
    ].join('\n'),
  );
  repo.write('docs/prd.md', '# PRD\n\n旧接口 [过期] 见 ADR-0002。\n');
  assert.deepEqual(rules(repo), []);
});

test('写作 lint：含"等"的词不误报开放列举；行号对应文件实际行', () => {
  const repo = new Repo();
  repo.record('A', '第一段。\n\n已验证大报告、幂等 upsert、投影与相等比较。\n\n支持 A、B 等。');
  const warnings = JSON.parse(repo.run(['check', '--json']).stdout).warnings;
  assert.equal(warnings.length, 1, JSON.stringify(warnings));
  const lines = repo.read('docs/adr/0001-A.md').split('\n');
  assert.equal(lines[warnings[0].line - 1], '支持 A、B 等。');
});

test('写作 lint：正文超过 20 行给出 length 提示，附录一节不计入', () => {
  const body = (n: number) => Array.from({ length: n }, (_, i) => `第 ${i} 行。`).join('\n');
  const long = new Repo();
  long.record('G', body(25));
  assert.ok(rules(long).includes('length'));

  const withAppendix = new Repo();
  withAppendix.record('H', `${body(10)}\n\n## 附录：原始数据\n\n${body(30)}`);
  assert.ok(!rules(withAppendix).includes('length'));
});

test('写作 lint：英文正常多句段落不误报 long-sentence，超 200 字符英文单句才提示', () => {
  const repo = new Repo();
  repo.record(
    'Use Postgres for sessions',
    'Decisions that cannot live in code go here. Each file holds one active conclusion. Verify dates and test conditions before relying on old numbers.',
  );
  assert.deepEqual(rules(repo), []);

  const tooLong = new Repo();
  tooLong.record(
    'Long sentence',
    'This single English sentence keeps going without a period and explains every minor detail in one unbroken clause so that the character count clearly exceeds two hundred characters and triggers a gentle split warning.',
  );
  assert.ok(rules(tooLong).includes('long-sentence'));
});
