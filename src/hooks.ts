import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isInitialized, loadConfig, stateDir } from './config.ts';
import { loadEntries, type Entry } from './entries.ts';
import { headCommit, isGitRepo, repoRoot } from './git.ts';
import { compactIndex, readIndex } from './index-gen.ts';
import { freshnessMap, idsWith } from './stale.ts';

// Claude Code hook 的 stdin 字段（只列用到的）。
export interface HookInput {
  session_id?: string;
  transcript_path?: string;
  cwd?: string;
  source?: string;
  stop_hook_active?: boolean;
  agent_id?: string;
}

interface SessionState {
  startHead: string | null;
  startStale: string[]; // 会话开始前就过期的条目，Stop 不为它们拦截
  notified: string[]; // 已提醒过的过期条目，每条只提醒一次
  entryBodies: Record<string, string>; // 条目编号 → 正文哈希：新增条目或改写正文都算记录了
  checkedHuman: number; // 已检查过拍板记录的用户发言数，同一轮只提醒一次
}

// SessionStart 输出上限 10,000 字符，留出余量。
const INJECT_MAX = 9000;

const RULE = [
  '规则：用户拍板一个取舍、或你踩到一个代码里看不出来的坑时，当场运行',
  '`docstrata record decision|gotcha --title "<标题>" --sources "<glob>"`，正文从 stdin 传入（写法见 docstrata skill）。',
  '改动某条目 sources 覆盖的代码后复核该条目：仍成立运行 `docstrata verify <id>`；整条不成立用 `record --supersedes <id>` 写新条目取代；只有部分不成立时直接改写该条目正文，写明修订理由，再 verify。',
].join('\n');

function projectRoot(input: HookInput): string | null {
  const cwd = input.cwd || process.cwd();
  const root = repoRoot(cwd) ?? cwd;
  return isInitialized(root) ? root : null;
}

function statePath(root: string, sessionId: string): string {
  return join(stateDir(root), `${sessionId.replace(/[^A-Za-z0-9_-]/g, '_') || 'unknown'}.json`);
}

function loadState(file: string): SessionState | null {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function saveState(file: string, state: SessionState): void {
  writeFileSync(file, JSON.stringify(state, null, 2) + '\n');
}

// 用户真正说的话：排除工具结果、子代理通知、命令输出、压缩摘要。
function isHumanTurn(o: any): boolean {
  if (o.type !== 'user' || o.isMeta || o.isCompactSummary || o.isSidechain) return false;
  if (o.origin) return o.origin.kind === 'human';
  const c = o.message?.content;
  let text = '';
  if (typeof c === 'string') text = c;
  else if (Array.isArray(c) && !c.some((b: any) => b.type === 'tool_result')) {
    text = c.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
  }
  const t = text.trimStart();
  return Boolean(t) && !t.startsWith('<') && !t.startsWith('[Request interrupted');
}

// 回复是否在请用户拍板：编号问题、A/B 选项、带推荐的提问、"X 还是 Y？"。
// 只问"要我继续吗？"不算。
export function asksForDecision(text: string): boolean {
  if (/❓|\bQ\d+\b/.test(text)) return true;
  const options = new Set([...text.matchAll(/(?:^|\n)[\s>*_-]*(?:选项|方案)?\s*([A-E])[.、:：)）]/g)].map((m) => m[1]));
  if (options.size >= 2) return true;
  if (/[？?]/.test(text) && /推荐|建议|recommend/i.test(text)) return true;
  return text.split('\n').some((l) => /还是|\bor\b/.test(l) && /[？?][\s*]*$/.test(l));
}

export interface TranscriptSummary {
  humans: number;
  // 本轮是拍板时刻：上一条回复在请用户选择，或本轮 agent 用 AskUserQuestion 得到了回答。
  decisionMoment: boolean;
}

export function readTranscript(transcriptPath?: string): TranscriptSummary {
  const summary = { humans: 0, decisionMoment: false };
  if (!transcriptPath || !existsSync(transcriptPath)) return summary;
  let reply = ''; // agent 最后一次调用工具之后的文字，即它停下来时说的话
  let prevReply = '';
  let askedTool = false;
  for (const line of readFileSync(transcriptPath, 'utf8').split('\n')) {
    if (!line.includes('"user"') && !line.includes('"assistant"')) continue;
    let o: any;
    try {
      o = JSON.parse(line);
    } catch {
      continue;
    }
    if (o.type === 'assistant' && !o.isSidechain && Array.isArray(o.message?.content)) {
      for (const b of o.message.content) {
        if (b.type === 'text') reply += `${b.text}\n`;
        if (b.type === 'tool_use') {
          reply = '';
          if (b.name === 'AskUserQuestion') askedTool = true;
        }
      }
    } else if (isHumanTurn(o)) {
      summary.humans++;
      prevReply = reply;
      reply = '';
      askedTool = false;
    }
  }
  summary.decisionMoment = askedTool || (summary.humans > 0 && asksForDecision(prevReply));
  return summary;
}

// 只看正文：verify 和 supersede 只改 frontmatter，不算记录。
function entryBodies(entries: Entry[]): Record<string, string> {
  return Object.fromEntries(entries.map((e) => [e.id, createHash('sha1').update(e.body).digest('hex').slice(0, 12)]));
}

function initialState(root: string, entries: Entry[], stale: string[], input: HookInput): SessionState {
  return {
    startHead: headCommit(root),
    startStale: stale,
    notified: [],
    entryBodies: entryBodies(entries),
    checkedHuman: readTranscript(input.transcript_path).humans,
  };
}

export function sessionStart(input: HookInput): string {
  const root = projectRoot(input);
  if (!root) return '';
  const entries = loadEntries(root);
  const inGit = isGitRepo(root);
  const stale = idsWith(freshnessMap(root, entries, inGit), 'stale');
  const file = statePath(root, input.session_id ?? 'unknown');
  // resume / compact 沿用原会话状态，避免重复提醒。
  if (!loadState(file)) saveState(file, initialState(root, entries, stale, input));

  const parts = ['[docstrata] 本项目用 docstrata 管理决策与踩坑。', RULE];
  if (stale.length) parts.push(`过期待复核：${stale.join('、')}（运行 \`docstrata check\` 查看详情）。`);
  const index = readIndex(root);
  if (index) parts.push('以下是 docs/INDEX.md：', compactIndex(index));
  const out = parts.join('\n\n');
  return out.length > INJECT_MAX ? `${out.slice(0, INJECT_MAX)}\n…（INDEX 过长被截断，完整内容见 docs/INDEX.md）` : out;
}

export type StopResult =
  | { decision: 'block'; reason: string }
  | { hookSpecificOutput: { hookEventName: 'Stop'; additionalContext: string } }
  | { systemMessage: string }
  | null;

export function stop(input: HookInput): StopResult {
  if (input.agent_id) return null;
  const root = projectRoot(input);
  if (!root) return null;
  const config = loadConfig(root);
  if (config.stopHook === 'off') return null;

  const entries = loadEntries(root);
  const inGit = isGitRepo(root);
  const stale = idsWith(freshnessMap(root, entries, inGit), 'stale');
  const file = statePath(root, input.session_id ?? 'unknown');
  const state = loadState(file);
  if (!state) {
    // 会话开始时没跑 SessionStart（如中途安装插件）：以当前为起点，本轮不拦。
    saveState(file, initialState(root, entries, stale, input));
    return null;
  }

  const { humans, decisionMoment } = readTranscript(input.transcript_path);
  const bodies = entryBodies(entries);
  const before = state.entryBodies ?? {};
  const recorded = Object.entries(bodies).some(([id, hash]) => before[id] !== hash);
  const askRecord = decisionMoment && humans !== state.checkedHuman && !recorded;
  state.entryBodies = bodies;
  state.checkedHuman = humans;
  if (input.stop_hook_active) {
    // 续接回合：只更新状态，避免这期间记的条目被算到下一轮。
    saveState(file, state);
    return null;
  }

  const newlyStale = stale.filter((id) => !state.startStale.includes(id) && !state.notified.includes(id));

  const items: string[] = [];
  if (newlyStale.length) {
    const list = entries.filter((e) => newlyStale.includes(e.id)).map((e) => `${e.id} ${e.title}（${e.file}）`);
    items.push(
      `本会话的改动让这些条目过期：${list.join('；')}。逐条打开复核：仍成立运行 \`docstrata verify <id>\`；不成立用 \`docstrata record ... --supersedes <id>\` 写新条目取代；只有部分不成立时直接改写条目正文，写明修订理由，再 verify。`,
    );
    state.notified.push(...newlyStale);
  }
  if (askRecord) {
    items.push(
      '你上一轮请用户做了选择，用户已回答，本轮没有新增条目。用户的回答若定下了一个取舍，用 `docstrata record decision` 记下（含被否方案），只改了已有决策的一部分时直接改写那条正文；若只是同意执行、或还没定，直接结束，不必说明。',
    );
  }
  saveState(file, state);
  if (items.length === 0) return null;

  const reason = ['[docstrata] 结束前处理：', ...items.map((s, i) => `${i + 1}. ${s}`)].join('\n');
  if (config.stopHook === 'report') return { systemMessage: reason };
  // 过期是确定性条件，用 block 要求处理；只有拍板提醒时用非错误的 hook 反馈。
  if (newlyStale.length) return { decision: 'block', reason };
  return { hookSpecificOutput: { hookEventName: 'Stop', additionalContext: reason } };
}
