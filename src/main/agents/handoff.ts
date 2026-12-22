import fs from 'node:fs';
import path from 'node:path';
import { AGENTS, type AgentKind } from '@shared/agents';
import { HANDOFF_FILE, HISTORY_FILE } from '@shared/handoff';
import type { TranscriptResponse } from '../claude/transcript';

/** How many exchanges the handoff itself has, and how long one text in it may be. */
const RECENT = 3;
const MAX_TEXT = 4000;

export interface HandoffInput {
  from: AgentKind;
  task: string;
  branch: string;
  baseBranch: string;
  /** The workflow status, when there is one (spec §13.4). */
  status: string | null;
  responses: TranscriptResponse[];
  /** Only what came after this: the next agent knows the rest (spec §22.4). */
  since: string | null;
  /** `git status --short` and `git diff --stat` against the base. */
  changes: string;
}

const clip = (text: string) =>
  text.length > MAX_TEXT
    ? `${text.slice(0, MAX_TEXT)}\n\n[Shortened: the whole text is in ${HISTORY_FILE}]`
    : text;

const exchange = (r: TranscriptResponse, agent: string, limit: (t: string) => string) =>
  [
    `### User${r.promptAt ? ` (${r.promptAt})` : ''}`,
    limit(r.prompt ?? '(no prompt recorded)'),
    `### ${agent}${r.interrupted ? ' (interrupted)' : ''}`,
    limit(r.text || '(no text)'),
  ].join('\n\n');

/** The handoff and the whole history as Markdown, made without a model (spec §22.4). */
export function handoffFiles(input: HandoffInput): { handoff: string; history: string } {
  const agent = AGENTS[input.from].label;
  const { since } = input;
  const responses = since
    ? input.responses.filter((r) => (r.at ?? r.promptAt ?? '') > since)
    : input.responses;
  const recent = responses.slice(-RECENT);
  const older = responses.length - recent.length;
  const handoff = [
    `# Handoff from ${agent}`,
    [
      `- Task: ${input.task || '(none)'}`,
      `- Branch: ${input.branch} (base ${input.baseBranch})`,
      ...(input.status ? [`- Workflow status: ${input.status}`] : []),
    ].join('\n'),
    '## Changed files',
    input.changes.trim() ? `\`\`\`\n${input.changes.trim()}\n\`\`\`` : 'None.',
    '## Latest exchanges',
    ...(older > 0 ? [`${older} earlier in ${HISTORY_FILE}.`] : []),
    ...(recent.length > 0 ? recent.map((r) => exchange(r, agent, clip)) : ['None.']),
  ].join('\n\n');
  const history = [
    `# Conversation with ${agent}`,
    ...(responses.length > 0
      ? responses.map((r) => exchange(r, agent, (t) => t))
      : ['Nothing recorded.']),
  ].join('\n\n');
  return { handoff: `${handoff}\n`, history: `${history}\n` };
}

export function writeHandoff(worktree: string, input: HandoffInput): void {
  const { handoff, history } = handoffFiles(input);
  fs.mkdirSync(path.dirname(path.join(worktree, HANDOFF_FILE)), { recursive: true });
  fs.writeFileSync(path.join(worktree, HANDOFF_FILE), handoff);
  fs.writeFileSync(path.join(worktree, HISTORY_FILE), history);
}
