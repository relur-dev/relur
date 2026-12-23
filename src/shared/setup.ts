import { AGENTS, type AgentKind, agentsOf, defaultAgent } from './agents';
import type { Profile } from './schemas';
import { shellQuote } from './shell';

/** The folder Claude Code uses when `CLAUDE_CONFIG_DIR` isn't set. */
export const DEFAULT_ACCOUNT_FOLDER = '~/.claude';

/** A profile's Claude account folder, as written in config.json (spec §3.1). */
export function accountFolder(profile: Pick<Profile, 'env'>): string {
  return profile.env.CLAUDE_CONFIG_DIR || DEFAULT_ACCOUNT_FOLDER;
}

/** One row of the setup check (spec §6.11). */
export type SetupStep<T> =
  /** A row before it didn't pass, or the check hasn't run yet. */
  | { state: 'waiting' }
  | { state: 'checking'; command: string }
  | { state: 'passed'; value: T }
  /** The user can fix it from the check: install, or sign in. */
  | { state: 'action'; reason: string }
  | { state: 'failed'; reason: string };

export interface ClaudeAccount {
  email: string | null;
  plan: string | null;
  org: string | null;
}

/** The setup check of one of a profile's agents (spec §6.11, §22.2). */
export interface SetupCheck {
  profileId: string;
  agent: AgentKind;
  /** Claude Code's account folder, as written in config.json; null for other agents. */
  folder: string | null;
  /** Whether a check is running now; the rows show how far it got. */
  running: boolean;
  /** When the last complete check finished (ms since epoch); null before the first. */
  checkedAt: number | null;
  /** Whether the last complete check passed; it stays while a new one runs. */
  passed: boolean;
  installed: SetupStep<{ version: string; path: string }> & {
    /** When claude isn't on PATH: where an installer put it, if anywhere. */
    foundAt?: string | null;
  };
  signedIn: SetupStep<ClaudeAccount>;
  ready: SetupStep<{ configDirectory: string }>;
  /** The latest install or sign-in command started from the check, if any. */
  session: SetupSession | null;
}

export function setupPassed(check: SetupCheck | null | undefined): boolean {
  return check?.passed ?? false;
}

/** The checks of a profile's agents; null or missing before the first result. */
export type ProfileSetup = Partial<Record<AgentKind, SetupCheck | null>>;

/** The profile's agents whose check passed: the ones that can start (spec §22.2). */
export function readyAgents(
  profile: Pick<Profile, 'agents'>,
  setup: ProfileSetup | null | undefined,
): AgentKind[] {
  return agentsOf(profile).filter((agent) => setupPassed(setup?.[agent]));
}

/** What **Start … here** starts (spec §22.1): the default agent, or the first that is ready. */
export function agentHere(
  profile: Parameters<typeof readyAgents>[0],
  setup: Parameters<typeof readyAgents>[1],
): AgentKind {
  const chosen = defaultAgent(profile);
  const ready = readyAgents(profile, setup);
  return ready.includes(chosen) ? chosen : (ready[0] ?? chosen);
}

/** Short words for a check that hasn't passed (spec §6.5), or null. */
export function setupWarning(check: SetupCheck | null | undefined): string | null {
  if (!check || check.running || setupPassed(check)) return null;
  const { command, short } = AGENTS[check.agent];
  if (check.installed.state === 'action' || check.installed.state === 'failed') {
    return `${command} not found`;
  }
  if (check.signedIn.state === 'action' || check.signedIn.state === 'failed') {
    return `${short} not signed in`;
  }
  if (check.ready.state === 'failed') return 'wrong config folder';
  return null;
}

/**
 * The status bar's warning: of the shown workspace's agent, else of a profile
 * where no agent is ready. Another agent that isn't ready doesn't nag.
 */
export function profileWarning(
  profile: Pick<Profile, 'agents'>,
  setup: ProfileSetup | null | undefined,
  agent?: AgentKind,
): string | null {
  if (agent) return setupWarning(setup?.[agent]);
  if (readyAgents(profile, setup).length > 0) return null;
  const checks = agentsOf(profile).map((a) => setup?.[a]);
  if (checks.some((c) => !c || c.running)) return null;
  return checks.map(setupWarning).find(Boolean) ?? null;
}

/** An official way to install an agent (spec §6.11); the command is shown and run verbatim. */
export interface InstallMethod {
  id: 'native' | 'brew';
  label: string;
  command: string;
  note: string;
  recommended: boolean;
}

/** macOS and Linux. Windows methods arrive with M7. */
export const INSTALL_METHODS: Record<AgentKind, readonly InstallMethod[]> = {
  claude: [
    {
      id: 'native',
      label: 'Native installer',
      command: 'curl -fsSL https://claude.ai/install.sh | bash',
      note: 'Updates itself in the background',
      recommended: true,
    },
    {
      id: 'brew',
      label: 'Homebrew',
      command: 'brew install --cask claude-code',
      note: "Doesn't update itself: run brew upgrade",
      recommended: false,
    },
  ],
  antigravity: [
    {
      id: 'native',
      label: 'Native installer',
      command: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
      note: 'Installs to ~/.local/bin',
      recommended: true,
    },
  ],
};

/** The agent's command in a profile: `claude`, `agy`, or what config.json says. */
export function agentCommand(
  profile: Pick<Profile, 'claude' | 'agents'>,
  agent: AgentKind,
): string {
  if (agent === 'claude') return profile.claude.command;
  return profile.agents[agent]?.command ?? AGENTS[agent].command;
}

/** The agent's own sign-in with the profile's command, run with its environment. */
export function signInCommand(agent: AgentKind, command: string): string {
  return `${shellQuote(command)} ${agent === 'claude' ? 'auth login' : 'login'}`;
}

/** The install or sign-in command of a profile's setup check, and its terminal session. */
export interface SetupSession {
  sessionId: string;
  step: 'install' | 'sign-in';
  command: string;
}
