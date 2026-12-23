import { type AskedQuestion, type PendingQuestion, questionMarkdown } from '@shared/question';
import type { Conversation, ResponsePart, TranscriptResponse } from '../../claude/transcript';

/** The tool Antigravity asks its questions with (checked live with 1.6.2). */
const ASK_TOOL = 'ask_question';

interface Step {
  index: number;
  type: string;
  status: string;
  at: string | null;
  content: string;
  calls: { name: string; args: Record<string, unknown> }[];
}

const record = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const str = (v: unknown) => (typeof v === 'string' ? v : '');

function parseStep(line: string): Step | null {
  let entry: Record<string, unknown> | null;
  try {
    entry = record(JSON.parse(line));
  } catch {
    return null;
  }
  if (typeof entry?.step_index !== 'number' || typeof entry.type !== 'string') return null;
  const calls = (Array.isArray(entry.tool_calls) ? entry.tool_calls : []).flatMap((c) => {
    const call = record(c);
    return call ? [{ name: str(call.name), args: record(call.args) ?? {} }] : [];
  });
  return {
    index: entry.step_index,
    type: entry.type,
    status: str(entry.status),
    at: str(entry.created_at) || null,
    content: str(entry.content),
    calls,
  };
}

const steps = (text: string): Step[] =>
  text.split('\n').flatMap((line) => {
    const step = line.trim() ? parseStep(line) : null;
    return step ? [step] : [];
  });

/**
 * The connector calls of a conversation with what each gave, in order: a turn's
 * calls are followed by one step each. `refused` names a tool the rules refused.
 */
export function connectorCalls(
  text: string,
): { ok: boolean; content: string; refused: string | null }[] {
  const pending: string[] = [];
  return steps(text).flatMap((step) => {
    if (step.type === 'PLANNER_RESPONSE') {
      pending.splice(0, pending.length, ...step.calls.map((c) => c.name));
      return [];
    }
    if (step.type === 'USER_INPUT') return [];
    const name = pending.shift() ?? '';
    if (name !== 'call_mcp_tool' && !name.startsWith('mcp_')) return [];
    const refused = /permission check failed for mcp "([^"]+)"/.exec(step.content)?.[1] ?? null;
    return [{ ok: step.status === 'DONE', content: step.content, refused }];
  });
}

/** Whether a transcript is Antigravity's: its first entry is one of its steps. */
export function isAntigravityTranscript(text: string): boolean {
  const first = text.trimStart().split('\n', 1)[0] ?? '';
  return parseStep(first) !== null;
}

/** What the user typed, without the metadata Antigravity adds around it. */
const promptOf = (content: string): string =>
  (/<USER_REQUEST>\n?([\s\S]*?)\n?<\/USER_REQUEST>/.exec(content)?.[1] ?? content).trim();

/** The questions of an `ask_question` call: `questions` is a list, or that list as JSON. */
function questionsOf(args: Record<string, unknown>): AskedQuestion[] {
  let list = args.questions;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch {
      return [];
    }
  }
  return (Array.isArray(list) ? list : []).flatMap((q) => {
    const r = record(q);
    const question = str(r?.question).trim();
    if (!r || !question) return [];
    const options = (Array.isArray(r.options) ? r.options : [])
      .map((o) => str(o) || str(record(o)?.label))
      .filter(Boolean)
      .map((label) => ({ label, description: null }));
    return [{ question, header: null, options, multiSelect: false }];
  });
}

/** The answers in a question's result, by question: a line `A1: Blue` for the first one. */
function answersOf(questions: AskedQuestion[], content: string): Record<string, string> {
  return Object.fromEntries(
    questions.flatMap((q, i) => {
      const answer = new RegExp(`^A${i + 1}: (.+)$`, 'm').exec(content)?.[1];
      return answer ? [[q.question, answer]] : [];
    }),
  );
}

/** An Antigravity transcript as the Responses panel shows one (spec §6.8, §22.4). */
export function parseAntigravity(text: string): Conversation {
  const responses: TranscriptResponse[] = [];
  let current: TranscriptResponse | null = null;
  let pending: PendingQuestion | null = null;
  /** The question asked last, to add its answers from the next step. */
  let asked: { part: ResponsePart; questions: AskedQuestion[] } | null = null;
  const entry = (): TranscriptResponse => {
    if (!current) {
      current = {
        text: '',
        parts: [],
        at: null,
        prompt: null,
        interrupted: false,
        id: null,
        promptAt: null,
        queued: [],
      };
      responses.push(current);
    }
    return current;
  };
  for (const step of steps(text)) {
    if (step.type === 'USER_INPUT') {
      current = null;
      pending = null;
      Object.assign(entry(), {
        prompt: promptOf(step.content),
        at: step.at,
        promptAt: step.at,
        id: `step:${step.index}`,
      });
      continue;
    }
    // Notes Antigravity gives the model, not shown to the user.
    if (step.type === 'SYSTEM_MESSAGE') continue;
    const into = entry();
    pending = null;
    if (asked && step.type !== 'PLANNER_RESPONSE') {
      asked.part.text = questionMarkdown(asked.questions, answersOf(asked.questions, step.content));
    }
    asked = null;
    into.interrupted = step.status === 'CANCELED';
    if (step.type !== 'PLANNER_RESPONSE') continue;
    const add = (part: ResponsePart) => {
      into.parts.push(part);
      into.at = step.at ?? into.at;
    };
    if (step.content.trim()) add({ text: step.content.trim(), afterBackground: false });
    for (const call of step.calls) {
      if (call.name !== ASK_TOOL) continue;
      const questions = questionsOf(call.args);
      if (questions.length === 0) continue;
      const part: ResponsePart = {
        text: questionMarkdown(questions),
        afterBackground: false,
        question: true,
      };
      add(part);
      asked = { part, questions };
      pending = { id: `step:${step.index}`, questions };
    }
  }
  for (const r of responses) r.text = r.parts.map((p) => p.text).join('\n\n');
  return { responses, pending };
}

/** Where the last turn is: over, cancelled (Esc, a No), waiting on a question, or going on. */
export type TurnEnd = 'finished' | 'cancelled' | 'question' | 'running';

export function turnEnd(text: string): TurnEnd {
  const last = steps(text)
    .filter((s) => s.type !== 'SYSTEM_MESSAGE')
    .at(-1);
  if (!last) return 'running';
  if (last.status === 'CANCELED') return 'cancelled';
  if (last.type !== 'PLANNER_RESPONSE') return 'running';
  if (last.calls.some((c) => c.name === ASK_TOOL)) return 'question';
  return last.calls.length === 0 && last.content.trim() ? 'finished' : 'running';
}
