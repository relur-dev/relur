import { AGENTS, type AgentKind } from './agents';
import { BRAND } from './brand';

/** What the next agent gets from the one before it (spec §22.4). */
export const HANDOFF_MODES = ['recent', 'full', 'summary', 'none'] as const;
export type HandoffMode = (typeof HANDOFF_MODES)[number];

/** In the worktree's app folder, which git ignores (spec §7.3). */
export const HANDOFF_FILE = `${BRAND.repoDirName}/handoff.md`;
export const HISTORY_FILE = `${BRAND.repoDirName}/handoff-history.md`;
export const SUMMARY_FILE = `${BRAND.repoDirName}/handoff-summary.md`;

/** The prompt that starts the next agent; editable before it is sent. */
export function handoffPrompt(from: AgentKind, mode: HandoffMode, back: boolean): string {
  if (mode === 'none') return '';
  const who = AGENTS[from].label;
  const intro = back
    ? `${who} worked on this task since your last message here.`
    : `You take over this task from ${who}.`;
  const read = {
    recent: `Read ${HANDOFF_FILE}: the latest exchanges and the changed files. Look into ${HISTORY_FILE} only if something is unclear.`,
    full: `Read ${HANDOFF_FILE}, then all of ${HISTORY_FILE}.`,
    summary: `Read ${SUMMARY_FILE}, then ${HANDOFF_FILE}. Look into ${HISTORY_FILE} only if something is unclear.`,
  }[mode];
  return `${intro} ${read} Check the current changes with git, then continue.`;
}

/** What the outgoing agent is asked for a summary. */
export const SUMMARY_PROMPT = `Another agent takes over this task. Write ${SUMMARY_FILE}, at most 60 lines: the goal, what is done, decisions and why, what failed, what is left, and the next step. Change nothing else.`;
