import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isInitialized, loadConfig, stateDir } from './config.ts';
import { loadEntries, type Entry } from './entries.ts';
import { repoRoot } from './git.ts';

// 可选 Stop hook（默认在 config.json 中关闭，仅保留拍板未记录提醒备用）。
export interface HookInput {
  session_id?: string;
  transcript_path?: string;
  cwd?: string;
  stop_hook_active?: boolean;
  agent_id?: string;
}

interface SessionState {
  entryBodies: Record<string, string>;
  checkedHuman: number;
}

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
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    if (
      !raw ||
      typeof raw !== 'object' ||
      !raw.entryBodies ||
      typeof raw.entryBodies !== 'object' ||
      Array.isArray(raw.entryBodies) ||
      typeof raw.checkedHuman !== 'number' ||
      !Number.isFinite(raw.checkedHuman)
    ) {
      return null;
    }
    return { entryBodies: raw.entryBodies, checkedHuman: raw.checkedHuman };
  } catch {
    return null;
  }
}

function saveState(file: string, state: SessionState): void {
  writeFileSync(file, JSON.stringify(state, null, 2) + '\n');
}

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

export function asksForDecision(text: string): boolean {
  if (/❓|\bQ\d+\b/.test(text)) return true;
  const options = new Set([...text.matchAll(/(?:^|\n)[\s>*_-]*(?:选项|方案)?\s*([A-E])[.、:：)）]/g)].map((m) => m[1]));
  if (options.size >= 2) return true;
  if (/[？?]/.test(text) && /推荐|建议|recommend/i.test(text)) return true;
  return text.split('\n').some((l) => /还是|\bor\b/.test(l) && /[？?][\s*]*$/.test(l));
}

export interface TranscriptSummary {
  humans: number;
  decisionMoment: boolean;
}

export function readTranscript(transcriptPath?: string): TranscriptSummary {
  const summary = { humans: 0, decisionMoment: false };
  if (!transcriptPath || !existsSync(transcriptPath)) return summary;
  let reply = '';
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

function entryBodies(entries: Entry[]): Record<string, string> {
  return Object.fromEntries(entries.map((e) => [e.id, createHash('sha1').update(e.body).digest('hex').slice(0, 12)]));
}

export type StopResult =
  | { decision: 'block'; reason: string }
  | { systemMessage: string }
  | null;

export function stop(input: HookInput): StopResult {
  if (input.agent_id) return null;
  const root = projectRoot(input);
  if (!root) return null;
  const config = loadConfig(root);
  if (config.stopHook === 'off') return null;

  const entries = loadEntries(root);
  const file = statePath(root, input.session_id ?? 'unknown');
  const bodies = entryBodies(entries);
  const { humans, decisionMoment } = readTranscript(input.transcript_path);
  const state = loadState(file);

  if (!state) {
    saveState(file, { entryBodies: bodies, checkedHuman: humans });
    return null;
  }

  const recorded = Object.entries(bodies).some(([id, hash]) => state.entryBodies[id] !== hash);
  const askRecord = decisionMoment && humans !== state.checkedHuman && !recorded;
  state.entryBodies = bodies;
  state.checkedHuman = humans;
  saveState(file, state);

  if (input.stop_hook_active || !askRecord) return null;

  const reason =
    '[docstrata] 上一轮请用户做了选择，用户已经回答，本轮还没有新增或改写 ADR。如果定下了关键且代码里看不出来的取舍，运行 `docstrata record` 记进 `docs/adr/`；如果只是局部调整已有结论，直接改写原 ADR 正文；如果还没定下来，直接结束即可。';
  if (config.stopHook === 'report') return { systemMessage: reason };
  return { decision: 'block', reason };
}
