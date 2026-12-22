import { EventEmitter } from 'node:events';
import { AGENTS, type AgentKind, agentsOf } from '@shared/agents';
import {
  accountFolder,
  agentCommand,
  INSTALL_METHODS,
  type InstallMethod,
  type ProfileSetup,
  type SetupCheck,
  type SetupSession,
  setupPassed,
  signInCommand,
} from '@shared/setup';
import type { SessionInfo } from '@shared/terminal-protocol';
import type { AgentCheck } from '../agents/antigravity/setup';
import {
  antigravitySetupCheck,
  checkAntigravity,
  withoutApiKeys,
} from '../agents/antigravity/setup';
import type { ConfigStore } from '../config/store';
import type { EnvService } from '../env/service';
import { resolveExecutable } from '../env/which';
import type { TerminalService } from '../services/terminals';
import { runSetupCheck } from './check';

/** Focus re-checks are skipped this soon after the last one. */
const FOCUS_INTERVAL_MS = 3000;

const keyOf = (profileId: string, agent: AgentKind) => `${profileId}/${agent}`;

/**
 * Setup check results per profile and agent (spec §6.11, §22.2). Each agent of
 * a profile runs one check at a time; asking again while it runs returns the
 * running one.
 */
export class SetupService {
  private readonly results = new Map<string, SetupCheck>();
  private readonly running = new Map<string, Promise<SetupCheck>>();
  /** The latest install or sign-in session per profile and agent. */
  private readonly sessions = new Map<string, SetupSession>();
  private readonly events = new EventEmitter();
  private lastFocusCheck = 0;

  constructor(
    private readonly config: ConfigStore,
    private readonly env: EnvService,
    /** Runs install and sign-in commands; null where they aren't needed (tests). */
    private readonly terminals: TerminalService | null,
    private readonly timeouts?: { versionMs?: number; statusMs?: number },
  ) {
    // A removed profile's or agent's result goes with it; a changed folder and
    // an added agent need a new check.
    config.onChange(({ config: current }) => {
      if (!current) return;
      for (const [key, result] of this.results) {
        const profile = current.profiles.find((p) => p.id === result.profileId);
        if (!profile || !agentsOf(profile).includes(result.agent)) this.results.delete(key);
        else if (result.agent === 'claude' && accountFolder(profile) !== result.folder) {
          this.background(profile.id, 'claude');
        }
      }
      for (const profile of current.profiles) {
        for (const agent of agentsOf(profile)) this.get(profile.id, agent);
      }
    });
  }

  /** The last result, starting the first check if there is none. */
  get(profileId: string, agent: AgentKind = 'claude'): SetupCheck | null {
    const key = keyOf(profileId, agent);
    const result = this.results.get(key);
    if (!result && !this.running.has(key)) this.background(profileId, agent);
    return result ?? null;
  }

  /** The last results of all of a profile's agents. */
  ofProfile(profileId: string): ProfileSetup {
    const agents = agentsOf(this.env.profile(profileId));
    return Object.fromEntries(agents.map((agent) => [agent, this.get(profileId, agent)]));
  }

  /**
   * An agent on this computer before a profile has it, for the New profile
   * wizard; null for Claude Code, whose logins are per folder.
   */
  async onThisComputer(agent: AgentKind): Promise<AgentCheck | null> {
    if (agent !== 'antigravity') return null;
    const env = withoutApiKeys((await this.env.login()).env);
    const { command } = AGENTS.antigravity;
    return checkAntigravity(command, resolveExecutable(command, env), env);
  }

  /**
   * The official install methods available here; Homebrew only on macOS (its
   * casks don't exist on Linux) and when brew is on PATH.
   */
  async installMethods(agent: AgentKind = 'claude'): Promise<InstallMethod[]> {
    // TODO(M7): Windows methods.
    if (process.platform !== 'darwin' && process.platform !== 'linux') return [];
    const { env } = await this.env.login();
    return INSTALL_METHODS[agent].filter(
      (m) => m.id !== 'brew' || (process.platform === 'darwin' && resolveExecutable('brew', env)),
    );
  }

  /** Runs an official installer in a visible terminal, after the user clicked Install. */
  async install(
    profileId: string,
    methodId: InstallMethod['id'],
    agent: AgentKind = 'claude',
  ): Promise<SessionInfo> {
    const { label } = AGENTS[agent];
    const method = (await this.installMethods(agent)).find((m) => m.id === methodId);
    if (!method) throw new Error("This install method isn't available here");
    // The installers install for the user; never as root.
    if (process.getuid?.() === 0) throw new Error(`${label} isn't installed as root`);
    return this.startSession(profileId, agent, 'install', `Install ${label}`, method.command);
  }

  /** Runs the agent's own sign-in with the profile's environment in a visible terminal. */
  signIn(profileId: string, agent: AgentKind = 'claude'): Promise<SessionInfo> {
    const profile = this.env.profile(profileId);
    return this.startSession(
      profileId,
      agent,
      'sign-in',
      `Sign in to ${AGENTS[agent].short}`,
      signInCommand(agent, agentCommand(profile, agent)),
    );
  }

  private async startSession(
    profileId: string,
    agent: AgentKind,
    step: SetupSession['step'],
    title: string,
    command: string,
  ): Promise<SessionInfo> {
    if (!this.terminals) throw new Error('Setup commands are not available');
    const { host } = this.terminals;
    const key = keyOf(profileId, agent);
    const previous = this.sessions.get(key);
    if (previous && host.has(previous.sessionId)) {
      if (host.get(previous.sessionId).status === 'running') {
        throw new Error('A setup command is still running');
      }
      await host.remove(previous.sessionId);
    }
    const session = await this.terminals.setupSession(profileId, title, command);
    this.sessions.set(key, { sessionId: session.id, step, command });
    const result = this.results.get(key);
    if (result) this.store(result);

    void host
      .waitForExit(session.id)
      .then(async () => {
        // The installer changes PATH in the shell's startup files.
        if (step === 'install') await this.env.refreshLogin();
        // A check that started before the exit may have used the old PATH or login.
        await this.running.get(key)?.catch(() => {});
        await this.check(profileId, agent);
      })
      .catch(() => {});
    return session;
  }

  /** Every profile's last result, by profile id; starts the first check of any without one. */
  all(): Record<string, ProfileSetup> {
    const out: Record<string, ProfileSetup> = {};
    for (const profile of this.config.get().config?.profiles ?? []) {
      out[profile.id] = this.ofProfile(profile.id);
    }
    return out;
  }

  /** The Claude Code version the first profile's last check found, in profile order; '' if none. */
  claudeVersion(): string {
    for (const profile of this.config.get().config?.profiles ?? []) {
      const installed = this.results.get(keyOf(profile.id, 'claude'))?.installed;
      if (installed?.state === 'passed') return installed.value.version;
    }
    return '';
  }

  passed(profileId: string, agent: AgentKind = 'claude'): boolean {
    return setupPassed(this.results.get(keyOf(profileId, agent)));
  }

  /** The gate (spec §6.11): an agent starts only in a profile where its check passed. */
  async refusal(
    profileId: string,
    agent: AgentKind = 'claude',
    fresh = false,
  ): Promise<string | null> {
    const profile = this.env.profile(profileId);
    const { label, short } = AGENTS[agent];
    if (!agentsOf(profile).includes(agent)) {
      return `${profile.name} doesn't use ${label}: add it in Edit profile › Agents`;
    }
    const key = keyOf(profileId, agent);
    const running = this.running.get(key);
    if (running) await running.catch(() => {});
    else if (fresh || !this.results.has(key)) await this.check(profileId, agent).catch(() => {});
    if (this.passed(profileId, agent)) return null;
    return `Finish setting up ${short} in ${profile.name} first: open its setup check`;
  }

  startFailed(profileId: string, agent: AgentKind = 'claude'): void {
    this.background(profileId, agent);
  }

  /** Checks every profile's agents once, at startup. */
  checkAll(): void {
    for (const profile of this.config.get().config?.profiles ?? []) this.checkAgents(profile.id);
  }

  /** Checks all of a profile's agents again (Check again, ⌘R). */
  checkAgents(profileId: string): void {
    for (const agent of agentsOf(this.env.profile(profileId))) this.background(profileId, agent);
  }

  /** Runs the check now, or joins the one already running. */
  check(profileId: string, agent: AgentKind = 'claude'): Promise<SetupCheck> {
    const key = keyOf(profileId, agent);
    const existing = this.running.get(key);
    if (existing) return existing;
    const started = (async () => {
      const profile = this.env.profile(profileId);
      const env = await this.env.forProfile(profileId);
      const previous = this.results.get(key);
      // Rows update as they run; the last complete time and verdict stay until this one ends.
      const onProgress = (partial: SetupCheck) =>
        this.store(
          partial.running
            ? {
                ...partial,
                checkedAt: previous?.checkedAt ?? null,
                passed: previous?.passed ?? false,
              }
            : partial,
        );
      if (agent === 'antigravity') {
        return antigravitySetupCheck({
          profileId,
          command: agentCommand(profile, agent),
          env: withoutApiKeys(env, profile.env),
          onProgress,
        });
      }
      return runSetupCheck({
        profileId,
        folder: accountFolder(profile),
        command: profile.claude.command,
        env,
        timeouts: this.timeouts,
        onProgress,
      });
    })().finally(() => this.running.delete(key));
    this.running.set(key, started);
    return started;
  }

  /**
   * When the window gains focus: re-checks only profiles that haven't passed,
   * so a working profile doesn't start claude on every focus.
   */
  checkUnpassedOnFocus(): void {
    const now = Date.now();
    if (now - this.lastFocusCheck < FOCUS_INTERVAL_MS) return;
    this.lastFocusCheck = now;
    for (const profile of this.config.get().config?.profiles ?? []) {
      for (const agent of agentsOf(profile)) {
        if (!this.passed(profile.id, agent)) this.background(profile.id, agent);
      }
    }
  }

  /** A check nobody waits for; a profile removed meanwhile just has no result. */
  private background(profileId: string, agent: AgentKind): void {
    this.check(profileId, agent).catch(() => {});
  }

  /** Emits the profile id whenever its result changes. */
  onChange(listener: (profileId: string) => void): () => void {
    this.events.on('change', listener);
    return () => this.events.off('change', listener);
  }

  private store(result: SetupCheck): void {
    // A profile removed while its check ran.
    if (!this.config.get().config?.profiles.some((p) => p.id === result.profileId)) return;
    const key = keyOf(result.profileId, result.agent);
    this.results.set(key, {
      ...result,
      session: this.sessions.get(key) ?? null,
    });
    this.events.emit('change', result.profileId);
  }
}
