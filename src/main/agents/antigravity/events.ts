import fs from 'node:fs';
import { AGENTS } from '@shared/agents';
import { QUESTION_TOOL } from '@shared/question';
import type { HookMessage } from '../../bridge/server';
import { parseAntigravity, turnEnd } from './transcript';

/** How often, and for how long, the transcript is read for what a status line left open. */
export const POLL_MS = 100;
export const POLL_LIMIT_MS = 2000;

/** Who a status line is from, as the helper tags it. */
export interface StatusSource {
  workspaceId: string | null;
  profileId: string | null;
  sessionId: string;
}

interface Session {
  source: StatusSource;
  started: boolean;
  /** A turn is under way. */
  busy: boolean;
  /** What it waits for in its terminal. */
  menu: 'permission' | 'question' | null;
  /** A menu was shown in this turn: a cancelled turn was then answered No. */
  asked: boolean;
  /** The turn's prompt still has to be reported. */
  promptDue: boolean;
  /** Prompts seen so far, so a turn's own is told from the one before. */
  prompts: number;
  conversationId: string | null;
  transcript: string | null;
  timer: NodeJS.Timeout | null;
}

const record = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const str = (v: unknown) => (typeof v === 'string' && v !== '' ? v : null);

const NAME = AGENTS.antigravity.short;

/**
 * Antigravity's status line as the hook events Claude Code sends (spec
 * §22.3), so states, alerts, suspension and the conversation aids work the
 * same for both. Its hooks can't be given for one session, and none tells
 * about a permission prompt; its status line does both (checked live with
 * 1.6.2). What the line leaves open (the prompt's text, whether a turn
 * finished, a question) is read from the transcript it names.
 */
export class AntigravityEvents {
  private readonly sessions = new Map<string, Session>();

  constructor(
    private readonly emit: (message: HookMessage) => void,
    private readonly read: (file: string) => string = (file) => fs.readFileSync(file, 'utf8'),
  ) {}

  /** A status line of the app's terminal session `source.sessionId`. */
  update(source: StatusSource, payload: unknown): void {
    const line = record(payload);
    const state = str(line.agent_state);
    if (!state || state === 'authenticating' || state === 'initializing') return;
    const s = this.session(source);
    const id = str(line.conversation_id);
    if (id && id !== s.conversationId) {
      s.conversationId = id;
      s.transcript = null;
      s.prompts = 0;
    }
    s.transcript = str(line.transcript_path) ?? s.transcript;
    if (!s.started) {
      s.started = true;
      s.prompts = this.promptsOf(s).length;
      this.send(s, 'SessionStart', { source: id ? 'resume' : 'startup' });
    }
    if (state === 'idle' || state === 'error') this.idle(s);
    else this.busy(s, state, line.tool_confirmation_pending === true);
  }

  /** The session's process has ended. */
  end(sessionId: string): void {
    const s = this.sessions.get(sessionId);
    if (s?.timer) clearTimeout(s.timer);
    this.sessions.delete(sessionId);
  }

  private session(source: StatusSource): Session {
    let s = this.sessions.get(source.sessionId);
    if (!s) {
      s = {
        source,
        started: false,
        busy: false,
        menu: null,
        asked: false,
        promptDue: false,
        prompts: 0,
        conversationId: null,
        transcript: null,
        timer: null,
      };
      this.sessions.set(source.sessionId, s);
    }
    return s;
  }

  private busy(s: Session, state: string, permission: boolean): void {
    if (!s.busy) {
      this.stopPolling(s);
      s.busy = true;
      s.asked = false;
      s.promptDue = true;
      // Working at once; the prompt follows when the transcript has it.
      this.send(s, 'PreToolUse');
      this.poll(
        s,
        () => this.reportPrompt(s),
        () => this.reportPrompt(s, true),
      );
    }
    if (permission) {
      if (s.menu === 'permission') return;
      this.reportPrompt(s, true);
      s.menu = 'permission';
      s.asked = true;
      this.send(s, 'Notification', {
        notification_type: 'permission_prompt',
        message: `${NAME} needs your permission`,
      });
      return;
    }
    if (s.menu === 'permission' || (s.menu === 'question' && state !== 'tool_use')) {
      const tool = s.menu === 'question' ? { tool_name: QUESTION_TOOL } : {};
      s.menu = null;
      this.send(s, 'PostToolUse', tool);
    }
    // A question shows as a tool at work; only the transcript tells them apart.
    if (state === 'tool_use' && !s.menu) this.poll(s, () => this.reportQuestion(s));
  }

  private idle(s: Session): void {
    if (!s.busy) return;
    s.busy = false;
    this.reportPrompt(s, true);
    const finish = (end: 'finished' | 'cancelled') => {
      if (s.menu === 'question') this.send(s, 'PostToolUse', { tool_name: QUESTION_TOOL });
      s.menu = null;
      if (end === 'finished') {
        const last = this.conversation(s)?.responses.at(-1)?.parts.at(-1)?.text ?? null;
        this.send(s, 'Stop', { last_assistant_message: last });
      } else if (s.asked) {
        this.send(s, 'Notification', {
          notification_type: 'idle_prompt',
          message: `Declined. What should ${NAME} do instead?`,
        });
      } else {
        this.send(s, 'Interrupted');
      }
    };
    this.poll(
      s,
      () => {
        const text = this.text(s);
        const end = text === null ? 'running' : turnEnd(text);
        if (end !== 'finished' && end !== 'cancelled') return false;
        finish(end);
        return true;
      },
      () => finish('finished'),
    );
  }

  /** Reports the turn's prompt once the transcript has it, or without its text when `force`d. */
  private reportPrompt(s: Session, force = false): boolean {
    if (!s.promptDue) return true;
    const prompts = this.promptsOf(s);
    const found = prompts.length > s.prompts;
    if (!found && !force) return false;
    s.promptDue = false;
    if (found) s.prompts = prompts.length;
    this.send(s, 'UserPromptSubmit', { prompt: found ? prompts.at(-1) : null });
    return true;
  }

  private reportQuestion(s: Session): boolean {
    this.reportPrompt(s);
    const text = this.text(s);
    if (text === null || turnEnd(text) !== 'question') return false;
    this.reportPrompt(s, true);
    s.menu = 'question';
    s.asked = true;
    this.send(s, 'PreToolUse', { tool_name: QUESTION_TOOL });
    this.send(s, 'Notification', { notification_type: 'permission_prompt' });
    return true;
  }

  /** Tries now and every POLL_MS until it succeeds; one at a time per session. */
  private poll(s: Session, attempt: () => boolean, giveUp: () => void = () => {}): void {
    this.stopPolling(s);
    const until = Date.now() + POLL_LIMIT_MS;
    const step = () => {
      s.timer = null;
      if (attempt()) return;
      if (Date.now() >= until) return giveUp();
      s.timer = setTimeout(step, POLL_MS);
    };
    step();
  }

  private stopPolling(s: Session): void {
    if (s.timer) clearTimeout(s.timer);
    s.timer = null;
  }

  private text(s: Session): string | null {
    if (!s.transcript) return null;
    try {
      return this.read(s.transcript);
    } catch {
      return null;
    }
  }

  private conversation(s: Session) {
    const text = this.text(s);
    return text === null ? null : parseAntigravity(text);
  }

  private promptsOf(s: Session): string[] {
    return (this.conversation(s)?.responses ?? []).flatMap((r) => (r.prompt ? [r.prompt] : []));
  }

  private send(s: Session, event: string, payload: Record<string, unknown> = {}): void {
    this.emit({
      event,
      ...s.source,
      payload: { ...payload, session_id: s.conversationId, transcript_path: s.transcript },
    });
  }
}
