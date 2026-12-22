import fs from 'node:fs';
import path from 'node:path';
import { BRAND } from '@shared/brand';

const PLUGIN_ROOT = /\$\{CLAUDE_PLUGIN_ROOT\}|\$CLAUDE_PLUGIN_ROOT\b/g;
/** Never copied with a plugin: large, and no skill reads them. */
const SKIPPED = new Set(['.git', 'node_modules']);

export interface SettingsOptions {
  /** The app's helper; null in a build without one. */
  helper: string | null;
  /** Every folder the session starts in or is given. */
  folders: string[];
  /** Ask before `<slug> link` too (spec §21.9). */
  askBeforeLink: boolean;
  /** The user's own `permissions`, kept next to the app's rules. */
  permissions?: unknown;
}

const quote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
const real = (p: string) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
};

/**
 * The `--settings` of one session (spec §22.3): never saved by Antigravity.
 * The status line reports to the app, the session's folders are trusted (each
 * worktree would ask otherwise), and linking and merging ask first.
 */
export function antigravitySettings(options: SettingsOptions): Record<string, unknown> {
  const own =
    options.permissions && typeof options.permissions === 'object'
      ? (options.permissions as Record<string, unknown>)
      : {};
  const commands = [BRAND.cliCommand, BRAND.helperCommand];
  const ask = [
    ...(Array.isArray(own.ask) ? own.ask : []),
    ...commands.map((c) => `command(${c} merge)`),
    ...(options.askBeforeLink ? commands.map((c) => `command(${c} link)`) : []),
  ];
  return {
    ...(options.helper
      ? {
          statusLine: {
            type: 'command',
            command: `${quote(options.helper)} statusline antigravity`,
          },
        }
      : {}),
    trustedWorkspaces: [...new Set(options.folders.flatMap((f) => [f, real(f)]))],
    permissions: { ...own, ask },
  };
}

export interface ArgsOptions {
  settings: Record<string, unknown>;
  /** The conversation to go on with: its id, or true for the folder's last one. */
  resume: string | boolean;
  addDirs: string[];
  own: string[];
  prompt: string | null;
}

export function antigravityArgs({ settings, resume, addDirs, own, prompt }: ArgsOptions): string[] {
  return [
    '--settings',
    JSON.stringify(settings),
    ...(typeof resume === 'string' ? ['--conversation', resume] : resume ? ['--continue'] : []),
    ...addDirs.flatMap((dir) => ['--add-dir', dir]),
    ...own,
    ...(prompt ? ['--prompt-interactive', prompt] : []),
  ];
}

function pluginInfo(dir: string): { name: string; description: string } {
  let manifest: Record<string, unknown> = {};
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(dir, '.claude-plugin', 'plugin.json'), 'utf8'));
  } catch {
    // The folder's name does.
  }
  const text = (v: unknown, fallback: string) => (typeof v === 'string' && v ? v : fallback);
  const name = text(manifest.name, path.basename(dir));
  return { name, description: text(manifest.description, `Skills of ${name}`) };
}

/** Fills in the plugin's folder where its Markdown names it: Antigravity doesn't. */
function fillPluginRoot(dir: string, root: string): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) fillPluginRoot(file, root);
    else if (entry.isFile() && entry.name.endsWith('.md')) {
      const text = fs.readFileSync(file, 'utf8');
      const filled = text.replace(PLUGIN_ROOT, () => root);
      if (filled !== text) fs.writeFileSync(file, filled);
    }
  }
}

/**
 * The folder a session gets with `--add-dir` (spec §22.5): the profile's skill
 * plugins, and the session note as `AGENTS.md`. Made again at each start, in
 * the app's own data; the sources are only read. Copies, because Antigravity
 * doesn't follow links to skills (checked live with 1.6.2).
 */
export function writeContextFolder(dir: string, pluginDirs: string[], note: string | null): void {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  if (note) fs.writeFileSync(path.join(dir, 'AGENTS.md'), `${note}\n`);
  for (const source of pluginDirs) {
    const { name, description } = pluginInfo(source);
    const target = path.join(dir, '.agents', 'plugins', name.replace(/[^A-Za-z0-9._-]+/g, '-'));
    // The first of two plugins with one name wins, as the sources are listed.
    if (fs.existsSync(target)) continue;
    fs.cpSync(source, target, {
      recursive: true,
      dereference: true,
      filter: (from) => !SKIPPED.has(path.basename(from)),
    });
    fs.writeFileSync(
      path.join(target, 'plugin.json'),
      `${JSON.stringify({ name, description }, null, 2)}\n`,
    );
    fillPluginRoot(target, target);
  }
}
