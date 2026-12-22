import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HookMessage } from '../../bridge/server';
import { AntigravityEvents, POLL_LIMIT_MS } from './events';
import { antigravityArgs, antigravitySettings, writeContextFolder } from './launch';
import { isAntigravityTranscript, parseAntigravity, turnEnd } from './transcript';

// Shapes as Antigravity CLI 1.6.2 writes them (checked live).
let index = 0;
const line = (type: string, more: object = {}) =>
  JSON.stringify({
    step_index: index++,
    type,
    status: 'DONE',
    created_at: '2026-01-02T03:04:05Z',
    ...more,
  });
const user = (text: string) =>
  line('USER_INPUT', {
    content: `<USER_REQUEST>\n${text}\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\ntime\n</ADDITIONAL_METADATA>`,
  });
const says = (content: string) => line('PLANNER_RESPONSE', { content });
const runs = () => line('PLANNER_RESPONSE', { tool_calls: [{ name: 'run_command', args: {} }] });
const result = (status = 'DONE') => line('GENERIC', { status, content: 'Step output' });
const asks = () =>
  line('PLANNER_RESPONSE', {
    tool_calls: [
      {
        name: 'ask_question',
        args: { questions: '[{"options":["Red","Blue"],"question":"Which?"}]' },
      },
    ],
  });
beforeEach(() => {
  index = 0;
});

describe('parseAntigravity', () => {
  it('gives prompts without metadata and responses without tool output', () => {
    const text = [
      user('Do it'),
      runs(),
      result(),
      says('DONE'),
      user('Again'),
      line('SYSTEM_MESSAGE', { content: 'x' }),
      says('Yes'),
    ].join('\n');
    expect(isAntigravityTranscript(text)).toBe(true);
    const { responses, pending } = parseAntigravity(text);
    expect(responses.map((r) => [r.prompt, r.text, r.id])).toEqual([
      ['Do it', 'DONE', 'step:0'],
      ['Again', 'Yes', 'step:4'],
    ]);
    expect(pending).toBeNull();
  });

  it('has a question pending until its result', () => {
    const open = [user('Ask me'), asks()].join('\n');
    expect(parseAntigravity(open).pending?.questions[0]).toMatchObject({
      question: 'Which?',
      options: [{ label: 'Red' }, { label: 'Blue' }],
    });
    expect(parseAntigravity(`${open}\n${result()}`).pending).toBeNull();
    const answer = line('GENERIC', { content: 'Created At: x\nCompleted At: y\nA1: Blue' });
    expect(parseAntigravity(`${open}\n${answer}`).responses[0]?.text).toContain('Answered: Blue');
  });

  it("isn't taken for Claude Code's, and skips broken lines", () => {
    expect(isAntigravityTranscript('{"type":"user","uuid":"a"}')).toBe(false);
    expect(parseAntigravity(`${user('Hi')}\n{"step_ind`).responses).toHaveLength(1);
  });

  it('tells how the turn ended', () => {
    const start = user('Go');
    expect(turnEnd(start)).toBe('running');
    expect(turnEnd([start, runs()].join('\n'))).toBe('running');
    expect(turnEnd([start, asks()].join('\n'))).toBe('question');
    expect(turnEnd([start, runs(), result('CANCELED')].join('\n'))).toBe('cancelled');
    expect(turnEnd([start, says('OK')].join('\n'))).toBe('finished');
  });
});

describe('AntigravityEvents', () => {
  let transcript = '';
  let sent: HookMessage[] = [];
  let events: AntigravityEvents;
  const source = { workspaceId: 'ws', profileId: 'work', sessionId: 't1' };
  const status = (agent_state: string, more: object = {}) =>
    events.update(source, {
      agent_state,
      conversation_id: 'c1',
      transcript_path: '/t.jsonl',
      ...more,
    });
  const names = () => sent.map((m) => m.event);
  const last = () => sent.at(-1)?.payload as Record<string, unknown>;

  beforeEach(() => {
    vi.useFakeTimers();
    transcript = '';
    sent = [];
    events = new AntigravityEvents(
      (m) => sent.push(m),
      () => transcript,
    );
    events.update(source, { agent_state: 'authenticating' });
    events.update(source, { agent_state: 'idle' });
  });
  afterEach(() => vi.useRealTimers());

  it('reports a turn: start, prompt once written, stop with the answer', () => {
    expect(names()).toEqual(['SessionStart']);
    status('working');
    expect(names()).toEqual(['SessionStart', 'PreToolUse']);
    transcript = user('Do it');
    vi.advanceTimersByTime(100);
    expect(last()).toMatchObject({
      prompt: 'Do it',
      session_id: 'c1',
      transcript_path: '/t.jsonl',
    });
    status('idle');
    expect(names()).not.toContain('Stop');
    transcript += `\n${says('DONE')}`;
    vi.advanceTimersByTime(100);
    expect(names().slice(2)).toEqual(['UserPromptSubmit', 'Stop']);
    expect(last().last_assistant_message).toBe('DONE');
    status('idle');
    expect(names()).toHaveLength(4);
  });

  it('reports a permission prompt once, and a No as waiting for input', () => {
    transcript = [user('Do it'), runs()].join('\n');
    status('working');
    status('tool_use', { tool_confirmation_pending: true });
    status('tool_use', { tool_confirmation_pending: true });
    expect(names().filter((n) => n === 'Notification')).toHaveLength(1);
    expect(last().notification_type).toBe('permission_prompt');
    status('working');
    transcript += `\n${result('CANCELED')}`;
    status('idle');
    expect(last().notification_type).toBe('idle_prompt');
    expect(names()).not.toContain('Stop');
  });

  it('finds a question behind a running tool', () => {
    transcript = user('Ask');
    status('working');
    status('tool_use');
    transcript += `\n${asks()}`;
    vi.advanceTimersByTime(100);
    expect(names().slice(-2)).toEqual(['PreToolUse', 'Notification']);
    status('working');
    expect(sent.at(-1)).toMatchObject({
      event: 'PostToolUse',
      payload: { tool_name: 'AskUserQuestion' },
    });
  });

  it('reports Esc as interrupted, and stops waiting for a transcript that never comes', () => {
    transcript = [
      user('Write'),
      line('PLANNER_RESPONSE', { status: 'CANCELED', content: 'Half' }),
    ].join('\n');
    status('working');
    status('idle');
    expect(names().at(-1)).toBe('Interrupted');
    transcript = '';
    status('working');
    status('idle');
    vi.advanceTimersByTime(POLL_LIMIT_MS + 200);
    expect(names().at(-1)).toBe('Stop');
  });
});

describe('launch', () => {
  let dir = '';
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agents-'));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('keeps the user’s own permission rules', () => {
    const settings = antigravitySettings({
      helper: "/a b/it's",
      folders: [dir],
      askBeforeLink: false,
      permissions: { allow: ['command(ls)'], ask: ['command(rm)'] },
    }) as {
      permissions: { allow: string[]; ask: string[] };
      statusLine: { command: string };
      trustedWorkspaces: string[];
    };
    expect(settings.permissions.allow).toEqual(['command(ls)']);
    expect(settings.permissions.ask[0]).toBe('command(rm)');
    expect(settings.permissions.ask.some((r) => r.includes(' link)'))).toBe(false);
    expect(settings.statusLine.command).toBe(`'/a b/it'\\''s' statusline antigravity`);
    expect(settings.trustedWorkspaces).toContain(fs.realpathSync(dir));
  });

  it('resumes by id, else the folder’s last conversation', () => {
    const base = { settings: {}, addDirs: ['/x'], own: ['--model', 'm'], prompt: null };
    expect(antigravityArgs({ ...base, resume: 'c1' })).toEqual([
      '--settings',
      '{}',
      '--conversation',
      'c1',
      '--add-dir',
      '/x',
      '--model',
      'm',
    ]);
    expect(antigravityArgs({ ...base, resume: true })).toContain('--continue');
    expect(antigravityArgs({ ...base, resume: false, prompt: 'Go' }).slice(-2)).toEqual([
      '--prompt-interactive',
      'Go',
    ]);
  });

  it('copies skills through links, fills in the plugin folder, leaves the source alone', () => {
    const skills = path.join(dir, 'skills');
    fs.mkdirSync(path.join(skills, 'check'), { recursive: true });
    const source = path.join(skills, 'check', 'SKILL.md');
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the placeholder as skills write it
    fs.writeFileSync(source, 'Run ${CLAUDE_PLUGIN_ROOT}/x.sh');
    const plugin = path.join(dir, 'plugin');
    fs.mkdirSync(path.join(plugin, '.claude-plugin'), { recursive: true });
    fs.mkdirSync(path.join(plugin, '.git'));
    fs.writeFileSync(path.join(plugin, '.claude-plugin', 'plugin.json'), '{"name":"team"}');
    fs.symlinkSync(skills, path.join(plugin, 'skills'));
    const out = path.join(dir, 'out');
    writeContextFolder(out, [plugin], 'Work here.');
    writeContextFolder(out, [plugin], 'Work here.');
    const copied = path.join(out, '.agents', 'plugins', 'team');
    expect(fs.lstatSync(path.join(copied, 'skills')).isSymbolicLink()).toBe(false);
    expect(fs.readFileSync(path.join(copied, 'skills', 'check', 'SKILL.md'), 'utf8')).toBe(
      `Run ${copied}/x.sh`,
    );
    expect(fs.readFileSync(source, 'utf8')).toContain('CLAUDE_PLUGIN_ROOT');
    expect(fs.existsSync(path.join(copied, '.git'))).toBe(false);
    expect(fs.readFileSync(path.join(out, 'AGENTS.md'), 'utf8')).toBe('Work here.\n');
  });
});
