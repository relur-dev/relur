import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { SetupCheck } from '@shared/setup';
import type { Env } from '../../env/scrub';
import { resolveExecutable } from '../../env/which';
import { defaultInstallLocations } from '../../setup/check';

/** What the check of an agent other than Claude Code found (spec §22.2). */
export type AgentCheck =
  | { state: 'ready'; version: string; account: string | null }
  | { state: 'signed-out'; version: string; reason: string }
  | { state: 'missing'; reason: string }
  | { state: 'failed'; reason: string };

function run(file: string, args: string[], env: Env, timeout: number) {
  return new Promise<{ code: number | null; out: string }>((resolve) => {
    execFile(
      file,
      args,
      { env, cwd: env.HOME, timeout, killSignal: 'SIGKILL', encoding: 'utf8' },
      (error, stdout, stderr) => {
        const code = (error as { code?: unknown } | null)?.code;
        resolve({
          code: error ? (typeof code === 'number' ? code : null) : 0,
          out: `${stdout}\n${stderr}`.trim(),
        });
      },
    );
  });
}

/** Whether Antigravity CLI runs and is signed in, by its own commands only (decision D12). */
export async function checkAntigravity(
  command: string,
  file: string | null,
  env: Env,
  timeoutMs = 10_000,
): Promise<AgentCheck> {
  if (!file) {
    return { state: 'missing', reason: `${command} was not found on your login shell's PATH` };
  }
  const [version, login] = await Promise.all([
    run(file, ['--version'], env, timeoutMs),
    run(file, ['login', '--status'], env, timeoutMs),
  ]);
  if (version.code !== 0) return { state: 'failed', reason: `${command} --version didn't work` };
  if (login.code === null) {
    return { state: 'failed', reason: `${command} login --status didn't answer in time` };
  }
  const versionText = version.out.split('\n')[0]?.trim() ?? '';
  if (login.code !== 0) {
    return {
      state: 'signed-out',
      version: versionText,
      reason: `Not signed in: run ${command} login in a terminal`,
    };
  }
  return {
    state: 'ready',
    version: versionText,
    account: /[^\s<>()]+@[^\s<>()]+/.exec(login.out)?.[0] ?? null,
  };
}

/** Keys that would bill an API instead of the signed-in account (as rule R4). */
const API_KEYS = ['GEMINI_API_KEY', 'GOOGLE_API_KEY'];

/** Takes the API keys out of `env`, except ones the profile sets itself. */
export function withoutApiKeys(env: Env, own: Record<string, string> = {}): Env {
  return Object.fromEntries(
    Object.entries(env).filter(([key]) => !API_KEYS.includes(key) || key in own),
  ) as Env;
}

/** The check as the setup check's rows (spec §6.11, §22.2); it has no folder of its own. */
export async function antigravitySetupCheck(options: {
  profileId: string;
  command: string;
  env: Env;
  onProgress?: (check: SetupCheck) => void;
}): Promise<SetupCheck> {
  const { command, env } = options;
  const homeDir = env.HOME || os.homedir();
  const check: SetupCheck = {
    profileId: options.profileId,
    agent: 'antigravity',
    folder: null,
    running: true,
    checkedAt: null,
    passed: false,
    installed: { state: 'checking', command: `${command} --version` },
    signedIn: { state: 'waiting' },
    ready: { state: 'waiting' },
    session: null,
  };
  options.onProgress?.(structuredClone(check));
  const file = resolveExecutable(command, env, homeDir);
  const found = await checkAntigravity(command, file, env);
  if (found.state === 'missing') {
    const foundAt = command.includes('/')
      ? null
      : (defaultInstallLocations(homeDir)
          .map((dir) => resolveExecutable(path.join(dir, command), env, homeDir))
          .find(Boolean) ?? null);
    check.installed = { state: 'action', reason: found.reason, foundAt };
  } else if (found.state === 'failed') {
    check.installed = { state: 'failed', reason: found.reason };
  } else {
    check.installed = { state: 'passed', value: { version: found.version, path: file ?? command } };
    if (found.state === 'signed-out') check.signedIn = { state: 'action', reason: 'Not signed in' };
    else {
      check.signedIn = { state: 'passed', value: { email: found.account, plan: null, org: null } };
      check.ready = { state: 'passed', value: { configDirectory: '' } };
      check.passed = true;
    }
  }
  check.running = false;
  check.checkedAt = Date.now();
  options.onProgress?.(structuredClone(check));
  return check;
}

/** The user's own Antigravity settings the app keeps next to its session settings. */
export function ownSettings(home: string): { permissions?: unknown; statusLine: string | null } {
  try {
    const file = path.join(home, '.gemini', 'antigravity-cli', 'settings.json');
    const settings = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
    const line = settings.statusLine as { command?: unknown } | undefined;
    return {
      permissions: settings.permissions,
      statusLine: typeof line?.command === 'string' ? line.command : null,
    };
  } catch {
    return { statusLine: null };
  }
}
