import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  antigravityLookupPrompt,
  knownConnectorTools,
  parseAntigravityLookup,
  wrongTool,
} from './lookup';
import { answerOnlyArgs } from './readonly';

let home: string;
beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-lookup-'));
  const cache = path.join(home, '.gemini', 'antigravity-cli', 'mcp', 'tracker');
  fs.mkdirSync(cache, { recursive: true });
  const parameters = { required: ['key'], properties: { key: { type: 'string' }, view: {} } };
  fs.writeFileSync(path.join(cache, 'getIssue.json'), JSON.stringify({ parameters }));
  fs.writeFileSync(path.join(cache, 'closeIssue.json'), '{}');
  fs.writeFileSync(path.join(cache, 'instructions.md'), 'x');
});
afterEach(() => fs.rmSync(home, { recursive: true, force: true }));

/** A run's output, and its transcript as Antigravity 1.6.3 writes it (checked live). */
const run = (answer: object, results: [status: string, content: string][]) => {
  const dir = path.join(home, '.gemini/antigravity-cli/brain/c1/.system_generated/logs');
  fs.mkdirSync(dir, { recursive: true });
  const lines: object[] = [{ type: 'USER_INPUT', status: 'DONE', content: 'Give the title' }];
  for (const [status, content] of results) {
    lines.push({
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      tool_calls: [{ name: 'call_mcp_tool' }],
    });
    lines.push({ type: 'GENERIC', status, content });
  }
  lines.push({ type: 'PLANNER_RESPONSE', status: 'DONE', tool_calls: [{ name: 'finish' }] });
  lines.push({ type: 'GENERIC', status: 'DONE', content: 'Task is complete.' });
  fs.writeFileSync(
    path.join(dir, 'transcript.jsonl'),
    lines.map((l, step_index) => JSON.stringify({ step_index, ...l })).join('\n'),
  );
  const out = { status: 'SUCCESS', conversation_id: 'c1', structured_output: answer };
  return parseAntigravityLookup(JSON.stringify(out), home, 'ABC-1');
};

describe('a task lookup with Antigravity (spec §13.7)', () => {
  it('allows the named tools only, and denies the others it knows of', () => {
    const args = answerOnlyArgs({
      dir: home,
      prompt: 'P',
      schema: '{}',
      model: null,
      tools: ['tracker/getIssue'],
      deniedTools: knownConnectorTools(home),
    });
    const { permissions } = JSON.parse(args[args.indexOf('--settings') + 1] as string);
    expect(permissions.allow).toEqual(['mcp(tracker/getIssue)']);
    expect(permissions.deny).toContain('mcp(tracker/closeIssue)');
    expect(permissions.deny).toContain('command(*)');
    expect(permissions.deny).not.toContain('mcp(tracker/getIssue)');
    expect(permissions.deny).not.toContain('mcp(*)');
  });

  it('takes one tool of one connector, never a whole one or a path', () => {
    expect(wrongTool(['tracker/getIssue'])).toBeNull();
    for (const t of ['tracker/*', 'tracker', 'mcp__tracker__getIssue', '../x/y', 'a/../b']) {
      expect(wrongTool([t])).toBe(t);
    }
  });

  it('says in the prompt what the tool needs', () => {
    const prompt = antigravityLookupPrompt('Title of ABC-1', ['tracker/getIssue'], home);
    expect(prompt).toContain('ServerName "tracker" and ToolName "getIssue"');
    expect(prompt).toContain('{"required":["key"],"properties":{"key":{"type":"string"}}}');
    expect(antigravityLookupPrompt('T', ['other/tool'], home)).toContain('ToolName "tool"\n');
  });

  it('takes a title the tool returned', () => {
    expect(
      run({ title: 'Fix the "login"' }, [['DONE', '{"summary":"Fix the \\"login\\""}']]),
    ).toEqual({ ok: true, title: 'Fix the "login"' });
  });

  it("doesn't take an excuse for a title", () => {
    const excuse = { title: 'Cannot retrieve ABC-1', reason: 'The site is missing' };
    expect(run(excuse, [])).toMatchObject({
      ok: false,
      message: 'Antigravity got no answer from its tools',
      detail: 'The site is missing',
    });
    expect(run(excuse, [['DONE', '{"summary":"Other"}']])).toMatchObject({ notFound: true });
  });

  it('tells a task that is not there from a refused tool', () => {
    const error = '{"error":true,"message":"Issue \\"ABC-1\\" not found","statusCode":404}';
    expect(run({ title: null }, [['ERROR', error]])).toMatchObject({ ok: false, notFound: true });
    const refused = 'permission check failed for mcp "tracker/find": user denied permission';
    expect(run({ title: null }, [['ERROR', refused]])).toMatchObject({ refused: ['tracker/find'] });
    expect(run({ title: null }, [['ERROR', 'Unauthorized']])).not.toHaveProperty('notFound');
  });
});
