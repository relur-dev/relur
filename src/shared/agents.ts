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

/** The agents part of a profile, as config.json has it (spec §22.1). */
interface WithAgents {
  agents: { claude: boolean; default: AgentKind; antigravity?: object | null };
}

/** The agents a profile has, in a fixed order; never none. */
export function agentsOf(profile: WithAgents): AgentKind[] {
  const has = AGENT_KINDS.filter((k) => Boolean(profile.agents[k]));
  return has.length > 0 ? has : ['claude'];
}

/** The agent new workspaces start with: the chosen one, if the profile has it. */
export function defaultAgent(profile: WithAgents): AgentKind {
  const has = agentsOf(profile);
  return has.includes(profile.agents.default) ? profile.agents.default : (has[0] as AgentKind);
}

/**
 * A text written for Claude, for the agent it is about: one about a workspace
 * names that workspace's agent (spec §22). For the app's own words only, never
 * for something a person or an agent wrote.
 */
export function forAgent(text: string, agent: AgentKind | undefined): string {
  return agent && agent !== 'claude' ? text.replace(/\bClaude\b/g, AGENTS[agent].short) : text;
}
