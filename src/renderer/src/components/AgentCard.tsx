import { AGENTS, type AgentKind } from '@shared/agents';
import type { ReactNode } from 'react';
import type { AgentCheck } from '../../../main/agents/antigravity/setup';

export const signedInText = (email: string) => `✓ Signed in${email ? ` as ${email}` : ''}`;

/** What New profile says about an agent found, or not, on this computer. */
export function computerState(found: AgentCheck | null | undefined): string {
  if (!found) return 'Checking…';
  if (found.state === 'ready') return signedInText(found.account ?? '');
  if (found.state === 'missing') return 'Not installed: you install it in the next step';
  if (found.state === 'signed-out') return 'Not signed in: you sign in in the next step';
  return found.reason;
}

/** Antigravity's login can't be kept apart per profile (spec §22.1). */
export function OneAccount() {
  return (
    <p className="text-sm text-fg-muted">
      One account per computer: every profile that uses it shares the login.
    </p>
  );
}

/** One agent of a profile, on or off (spec §22.1): New profile and Edit profile. */
export function AgentCard({
  agent,
  checked,
  disabled,
  onChange,
  state,
  children,
}: {
  agent: AgentKind;
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
  state: string | null;
  children?: ReactNode;
}) {
  return (
    <div
      data-agent-card={agent}
      className={`rounded-lg border p-3 ${checked ? 'border-line-strong bg-surface' : 'border-line'}`}
    >
      <label className="flex items-center gap-2 text-base">
        <input
          type="checkbox"
          data-add-agent={agent}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="font-medium">{AGENTS[agent].label}</span>
        {state ? (
          <span data-agent-state className="ml-auto truncate text-sm text-fg-muted">
            {state}
          </span>
        ) : null}
      </label>
      {checked && children ? (
        <div className="mt-2.5 flex flex-col gap-2 pl-6">{children}</div>
      ) : null}
    </div>
  );
}
