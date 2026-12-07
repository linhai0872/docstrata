// 写作 lint：把 skill 中“正文的写法”里能机械判定的规则落成检查。
// 只报 warning，不阻断；结构性问题（编号、取代链）由 check 报 error。

export interface Issue {
  level: 'error' | 'warning';
  file: string;
  line?: number;
  rule: string;
  message: string;
}

const LABELS = new Set(['推断', '未确认', '过期']);
const LEGACY_LABELS: Record<string, string> = { 待确认: '未确认' };
const LABEL_RE = /\[([\u4e00-\u9fff]{2,5})(?:[:：][^\]]*)?\](?![([])/g;
// "等"只在紧跟标点或行尾时算开放列举；排除"幂等""相等"这类词。
const OPEN_LIST_RE = /、[^。；;\n]{0,40}?(等等|之类|(?<![幂平相对同均高初中上])等)(?=[。；;，,）)]|$)/;
const HEDGE_RE = /可能|大概|也许|似乎|或许|应该是|估计/;
const VAGUE_VERB_RE = /(进行|加以|予以)(?=[\u4e00-\u9fff])/;
const SENTENCE_MAX_CJK = 90;
const SENTENCE_MAX_NON_CJK = 200;
const CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;
const SENTENCE_SPLIT_RE = /(?:\.(?=\s|$)|[。！？；!?;])/;
const GENERATED_BEGIN = '<!-- docstrata:begin';
const GENERATED_END = '<!-- docstrata:end';
// 以“附录”或“Appendix”开头的小节用来存放原始数据和对照表，不计入正文长度；它之后的内容都算附录。
const APPENDIX_RE = /^#{2,}\s*(?:附录|Appendix\b)/i;

export interface LintOptions {
  maxLines?: number;
  lineOffset?: number; // 正文在文件中的起始行（frontmatter 之后）
}

function cleanLine(line: string): string {
  return line
    .replace(/`[^`]*`/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '');
}

export function lintProse(file: string, text: string, opts: LintOptions = {}): Issue[] {
  const issues: Issue[] = [];
  const offset = opts.lineOffset ?? 0;
  const lines = text.split('\n');
  let inFence = false;
  let inGenerated = false;
  let contentLines = 0;
  let inAppendix = false;
  const warn = (i: number, rule: string, message: string) =>
    issues.push({ level: 'warning', file, line: i + 1 + offset, rule, message });

  lines.forEach((raw, i) => {
    if (/^\s*(```|~~~)/.test(raw)) {
      inFence = !inFence;
      return;
    }
    if (raw.startsWith(GENERATED_BEGIN)) inGenerated = true;
    if (raw.startsWith(GENERATED_END)) {
      inGenerated = false;
      return;
    }
    if (inFence || inGenerated || !raw.trim()) return;
    if (APPENDIX_RE.test(raw)) inAppendix = true;
    if (!inAppendix) contentLines++;
    const line = cleanLine(raw);

    for (const m of line.matchAll(LABEL_RE)) {
      const name = m[1];
      if (LABELS.has(name)) continue;
      if (LEGACY_LABELS[name]) warn(i, 'label', `旧标注 [${name}]，改为 [${LEGACY_LABELS[name]}]`);
      else warn(i, 'label', `非标准标注 [${name}]，认知标注只用 [推断] [未确认] [过期]`);
    }
    const open = OPEN_LIST_RE.exec(line);
    if (open) warn(i, 'open-list', `列举以"${open[1]}"结尾：列全，或说明取舍标准`);
    const hedge = HEDGE_RE.exec(line);
    if (hedge && !/\[(推断|未确认)/.test(line)) warn(i, 'hedge', `"${hedge[0]}"：确定的直接陈述，不确定的标 [推断] 或 [未确认]`);
    const vague = VAGUE_VERB_RE.exec(line);
    if (vague) warn(i, 'vague-verb', `"${vague[1]}"后接动词：直接用后面的动词`);
    if (!/^\s*(#|\|)/.test(raw)) {
      for (const s of line.replace(/^\s*([-*]|\d+\.)\s+/, '').split(SENTENCE_SPLIT_RE)) {
        const trimmed = s.trim();
        const chars = [...trimmed];
        const limit = CJK_RE.test(trimmed) ? SENTENCE_MAX_CJK : SENTENCE_MAX_NON_CJK;
        if (chars.length > limit) {
          warn(i, 'long-sentence', `句子 ${chars.length} 字（"${chars.slice(0, 20).join('')}…"），超过 ${limit} 字：拆成一句一事`);
          break;
        }
      }
    }
  });

  if (opts.maxLines && contentLines > opts.maxLines) {
    issues.push({
      level: 'warning',
      file,
      rule: 'length',
      message: `正文 ${contentLines} 行，超过 ${opts.maxLines} 行上限：只留结论和理由，原始数据和对照表移到文末的“## 附录”一节`,
    });
  }
  return issues;
}
