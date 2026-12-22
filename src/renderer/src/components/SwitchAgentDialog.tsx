import { AGENTS, type AgentKind } from '@shared/agents';
import type { HandoffMode } from '@shared/handoff';
import type { SessionInfo } from '@shared/terminal-protocol';
import type { Workspace } from '@shared/workspaces';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { GuideLink } from '../guide/link';
import { useTRPC } from '../trpc';
import { button, inputClass, Kbd, keyHint, labelClass } from '../ui/controls';
import { Modal, ModalBody, ModalFooter, modalForm } from './Modal';

const modes = (from: string): { mode: HandoffMode; label: string; text: string }[] => [
  {
    mode: 'recent',
    label: 'Recent',
    text: 'The latest exchanges and the changed files; older ones are there to look up. Costs little.',
  },
  {
    mode: 'full',
    label: 'Full history',
    text: 'It reads the whole conversation. Costs more after a long one.',
  },
  {
    mode: 'summary',
    label: `Summary by ${from}`,
    text: `${from} writes a summary first: one more turn, which may fail at a plan limit.`,
  },
  { mode: 'none', label: 'Nothing', text: 'It starts without knowing what was done.' },
];

/** Switch to another agent… (spec §22.4): what it gets from the current one, and its first prompt. */
export function SwitchAgentDialog({
  workspace,
  agent,
  onClose,
  onSwitched,
}: {
  workspace: Workspace;
  agent: AgentKind;
  onClose: () => void;
  onSwitched: (session: SessionInfo) => void;
}) {
  const trpc = useTRPC();
  const from = AGENTS[workspace.agent].short;
  const to = AGENTS[agent].short;
  const [mode, setMode] = useState<HandoffMode>('recent');
  const [edited, setEdited] = useState<string | null>(null);
  const suggested = useQuery(
    trpc.workspaces.handoffPrompt.queryOptions(
      { workspaceId: workspace.id, agent, mode },
      { staleTime: 0 },
    ),
  );
  const prompt = edited ?? suggested.data ?? '';
  const change = useMutation(
    trpc.workspaces.switchAgent.mutationOptions({
      onSuccess: (session) => {
        onSwitched(session);
        onClose();
      },
    }),
  );
  return (
    <Modal title={`Switch to ${to}`} onClose={onClose}>
      <form
        data-switch-agent
        className={modalForm}
        onSubmit={(e) => {
          e.preventDefault();
          change.mutate({ workspaceId: workspace.id, agent, mode, prompt });
        }}
      >
        <ModalBody className="flex flex-col gap-4">
          <p className="text-md text-fg-muted">
            {from} stops and {to} goes on in the same worktree and branch. {from}’s conversation is
            kept for when you switch back.
          </p>
          <div role="radiogroup" aria-label={`What ${to} gets`} className="grid gap-2">
            {modes(from).map((m) => (
              <label
                key={m.mode}
                className={`flex gap-2.5 rounded-lg border px-3 py-2 ${mode === m.mode ? 'border-line-strong bg-raised' : 'border-line'}`}
              >
                <input
                  type="radio"
                  name="handoff-mode"
                  value={m.mode}
                  className="mt-1"
                  checked={mode === m.mode}
                  onChange={() => {
                    setMode(m.mode);
                    setEdited(null);
                  }}
                />
                <span>
                  <span className="font-medium">{m.label}</span>
                  <span className="block text-sm text-fg-muted">{m.text}</span>
                </span>
              </label>
            ))}
          </div>
          <div>
            <label className={labelClass} htmlFor="handoff-prompt">
              First prompt <span className="text-fg-subtle">· empty sends none</span>
            </label>
            <textarea
              id="handoff-prompt"
              className={`${inputClass} h-auto py-1.5`}
              rows={4}
              value={prompt}
              onChange={(e) => setEdited(e.target.value)}
            />
          </div>
          <p className="flex items-center gap-1.5 text-sm text-fg-subtle">
            <GuideLink to="agents#switching" label="Agents" before={onClose} />
            How switching works
          </p>
          {change.isPending ? (
            <p className="text-sm text-fg-muted">
              {mode === 'summary' ? `${from} writes its summary…` : `Starting ${to}…`}
            </p>
          ) : null}
          {change.error ? (
            <p role="alert" className="text-sm text-st-error select-text">
              ✕ {change.error.message}
            </p>
          ) : null}
        </ModalBody>
        <ModalFooter>
          <button type="button" className={button('ghost', 'lg')} onClick={onClose}>
            Cancel <Kbd>Esc</Kbd>
          </button>
          <button
            type="submit"
            data-autofocus
            className={button('primary', 'lg')}
            disabled={change.isPending || suggested.isPending}
          >
            Switch to {to} <Kbd onFg>{keyHint('confirm')}</Kbd>
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
