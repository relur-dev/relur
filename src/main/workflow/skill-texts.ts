import fs from 'node:fs';
import path from 'node:path';

/** One argument may hold 128 KiB on Linux; the rest of the prompt needs some of it. */
const MAX_TOTAL_BYTES = 100_000;
const MAX_FILE_BYTES = 60_000;
const MAX_ENTRIES = 5000;
const MAX_DEPTH = 6;

export interface SkillTexts {
  files: { path: string; text: string }[];
  /** Files that didn't fit. */
  leftOut: string[];
}

/**
 * The Markdown of a skill source, for an agent that may not read files itself
 * (spec §13.10): those that name the status file first, then `SKILL.md`s, up to
 * a limit. Links that leave the source aren't followed.
 */
export function readSkillTexts(root: string, statusFile: string): SkillTexts {
  const found: { path: string; text: string | null; rank: number }[] = [];
  const base = fs.realpathSync(root);
  const inside = (p: string) => p === base || p.startsWith(base + path.sep);
  const seen = new Set<string>();
  let entries = 0;
  const walk = (dir: string, rel: string, depth: number) => {
    let names: string[];
    try {
      const real = fs.realpathSync(dir);
      if (!inside(real) || seen.has(real)) return;
      seen.add(real);
      names = fs.readdirSync(real).sort();
    } catch {
      return;
    }
    for (const name of names) {
      if (++entries > MAX_ENTRIES) return;
      if (name.startsWith('.') || name === 'node_modules') continue;
      const relPath = rel ? `${rel}/${name}` : name;
      try {
        const full = fs.realpathSync(path.join(dir, name));
        const stat = fs.statSync(full);
        if (stat.isDirectory()) {
          if (depth < MAX_DEPTH) walk(full, relPath, depth + 1);
        } else if (stat.isFile() && /\.md$/i.test(name) && inside(full)) {
          const text = stat.size > MAX_FILE_BYTES ? null : fs.readFileSync(full, 'utf8');
          const names = text?.includes(path.posix.basename(statusFile)) ? 0 : 2;
          found.push({ path: relPath, text, rank: names + (name === 'SKILL.md' ? 0 : 1) });
        }
      } catch {
        // Gone, or a link to nowhere.
      }
    }
  };
  walk(root, '', 0);
  found.sort((a, b) => a.rank - b.rank || a.path.localeCompare(b.path));
  const result: SkillTexts = { files: [], leftOut: [] };
  let left = MAX_TOTAL_BYTES;
  for (const file of found) {
    const size = file.text === null ? Infinity : Buffer.byteLength(file.text);
    if (file.text === null || size > left) {
      result.leftOut.push(file.path);
      continue;
    }
    left -= size;
    result.files.push({ path: file.path, text: file.text });
  }
  return result;
}
