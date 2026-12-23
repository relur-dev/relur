import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PROPOSAL_SCHEMA } from '@shared/proposal';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readSkillTexts } from '../../workflow/skill-texts';
import { answerAsClaude, answerOnlyArgs, writeAnswerOnlyFolder } from './readonly';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'readonly-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('a background answer from Antigravity (spec §13.10)', () => {
  const args = () => answerOnlyArgs({ dir, prompt: 'P', schema: PROPOSAL_SCHEMA, model: null });
  const argOf = (flag: string) => args()[args().indexOf(flag) + 1] as string;

  it('has an agent with no tool but its answer, and every permission denied', () => {
    writeAnswerOnlyFolder(dir);
    const agent = fs.readFileSync(path.join(dir, '.agents', 'agents', 'answer-only.md'), 'utf8');
    expect(argOf('--agent')).toBe('answer-only');
    // Rules don't cover the web search: only the agent's tools leave it out.
    expect(agent).toContain('excludeDefaultComponents: true\ntools:\n  - finish\n---');
    const { permissions } = JSON.parse(argOf('--settings'));
    expect(permissions).toEqual({
      deny: expect.arrayContaining(['read_file(*)', 'write_file(*)', 'command(*)', 'mcp(*)']),
    });
    expect(args()).toEqual(expect.arrayContaining(['--no-server', '--sandbox']));
    expect(args()).not.toContain('--add-dir');
    expect(args()).not.toContain('--dangerously-skip-permissions');
  });

  it('gives Gemini no enum that may be null', () => {
    const { matchEquals, matchField } = JSON.parse(argOf('--json-schema')).properties;
    expect(matchEquals).toEqual({ type: 'string', enum: ['branch', 'taskId'] });
    expect(matchField).toEqual({ type: ['string', 'null'] });
  });

  it('reads its answer, its errors and anything else', () => {
    expect(
      JSON.parse(answerAsClaude('{"status":"SUCCESS","response":"x","structured_output":{"a":1}}')),
    ).toEqual({ result: 'x', structured_output: { a: 1 }, is_error: false });
    expect(
      JSON.parse(answerAsClaude('{"status":"ERROR","response":"","error":"no quota"}')),
    ).toMatchObject({ result: 'no quota', is_error: true });
    expect(answerAsClaude('oops')).toBe('oops');
  });
});

describe('the skills given as text (spec §13.10)', () => {
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, 'src', file)), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', file), text);
  };

  it('puts the files that name the status file first, and skips what is not Markdown', () => {
    write('a/SKILL.md', 'other');
    write('b/notes.md', 'sets it in spec.md');
    write('b/SKILL.md', 'writes spec.md');
    write('b/run.sh', 'spec.md');
    write('.git/x.md', 'spec.md');
    expect(
      readSkillTexts(path.join(dir, 'src'), 'docs/x/spec.md').files.map((f) => f.path),
    ).toEqual(['b/SKILL.md', 'b/notes.md', 'a/SKILL.md']);
  });

  it('never follows a link out of the source', () => {
    write('a/SKILL.md', 'here');
    fs.mkdirSync(path.join(dir, 'private'));
    fs.writeFileSync(path.join(dir, 'private', 'secret.md'), 'secret');
    fs.symlinkSync(path.join(dir, 'private'), path.join(dir, 'src', 'linked'));
    fs.symlinkSync(path.join(dir, 'private', 'secret.md'), path.join(dir, 'src', 'secret.md'));
    const { files, leftOut } = readSkillTexts(path.join(dir, 'src'), 'spec.md');
    expect(files.map((f) => f.path)).toEqual(['a/SKILL.md']);
    expect(leftOut).toEqual([]);
  });

  it('names what did not fit', () => {
    write('a/SKILL.md', 'spec.md');
    write('huge.md', 'x'.repeat(70_000));
    write('one.md', 'x'.repeat(55_000));
    write('two.md', 'x'.repeat(55_000));
    const { files, leftOut } = readSkillTexts(path.join(dir, 'src'), 'spec.md');
    expect(files.map((f) => f.path)).toEqual(['a/SKILL.md', 'one.md']);
    expect(leftOut).toEqual(['huge.md', 'two.md']);
  });
});
