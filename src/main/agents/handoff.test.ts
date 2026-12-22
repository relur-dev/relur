import { HISTORY_FILE, handoffPrompt } from '@shared/handoff';
import { expect, it } from 'vitest';
import type { TranscriptResponse } from '../claude/transcript';
import { handoffFiles } from './handoff';

const response = (n: number, text = `answer ${n}`): TranscriptResponse => ({
  text,
  parts: [],
  at: `2026-01-0${n}T10:00:00Z`,
  prompt: `prompt ${n}`,
  interrupted: false,
  id: `${n}`,
  promptAt: `2026-01-0${n}T09:00:00Z`,
  queued: [],
});
const input = {
  from: 'claude' as const,
  task: 'T-1 Fix',
  branch: 't-1',
  baseBranch: 'main',
  status: null,
  responses: [1, 2, 3, 4, 5].map((n) => response(n)),
  since: null,
  changes: ' M a.ts',
};

it('has the latest exchanges, and all of them in the history', () => {
  const { handoff, history } = handoffFiles(input);
  expect(handoff).toContain('answer 5');
  expect(handoff).not.toContain('answer 2');
  expect(handoff).toContain(`2 earlier in ${HISTORY_FILE}`);
  expect(history).toContain('answer 1');
});

it('gives an agent that comes back only what came since it left', () => {
  const { history } = handoffFiles({ ...input, since: '2026-01-04T00:00:00Z' });
  expect(history).not.toContain('answer 3');
  expect(history).toContain('answer 4');
});

it('shortens a long text in the handoff only', () => {
  const { handoff, history } = handoffFiles({
    ...input,
    responses: [response(1, 'x'.repeat(9000))],
  });
  expect(handoff.length).toBeLessThan(6000);
  expect(history).toContain('x'.repeat(9000));
});

it('has no prompt without a handoff', () => {
  expect(handoffPrompt('claude', 'none', false)).toBe('');
  expect(handoffPrompt('antigravity', 'recent', true)).toContain('since your last message');
});
