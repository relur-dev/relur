import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Env } from '../../env/scrub';

/** What the check of an agent other than Claude Code found (spec §22.2). */
export type AgentCheck =
  | { state: 'ready'; version: string; account: string | null }
  | { state: 'missing' | 'signed-out' | 'failed'; reason: string };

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
  if (login.code !== 0) {
    return { state: 'signed-out', reason: `Not signed in: run ${command} login in a terminal` };
  }
  return {
    state: 'ready',
    version: version.out.split('\n')[0]?.trim() ?? '',
    account: /[^\s<>()]+@[^\s<>()]+/.exec(login.out)?.[0] ?? null,
  };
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
