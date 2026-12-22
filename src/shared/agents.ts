import { z } from 'zod';

/** The coding agents the app can run in a workspace (spec §22). */
export const AGENT_KINDS = ['claude', 'antigravity'] as const;
export type AgentKind = (typeof AGENT_KINDS)[number];
export const AgentKindSchema = z.enum(AGENT_KINDS);

/** What an agent can do in the app; the UI hides what it can't (spec §22.2). */
export interface AgentCapabilities {
  /** The app chooses a new conversation's id; otherwise it learns it from the agent. */
  choosesSessionId: boolean;
}

export interface AgentInfo {
  kind: AgentKind;
  /** "Claude Code": the product. */
  label: string;
  /** "Claude": tab names and buttons. */
  short: string;
  command: string;
  capabilities: AgentCapabilities;
}

export const AGENTS: Record<AgentKind, AgentInfo> = {
  claude: {
    kind: 'claude',
    label: 'Claude Code',
    short: 'Claude',
    command: 'claude',
    capabilities: { choosesSessionId: true },
  },
  antigravity: {
    kind: 'antigravity',
    label: 'Antigravity CLI',
    short: 'Antigravity',
    command: 'agy',
    capabilities: { choosesSessionId: false },
  },
};
