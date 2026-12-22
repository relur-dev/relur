import { AGENTS, type AgentKind } from '@shared/agents';
import type { Profile } from '@shared/schemas';
import { useMutation, useQuery } from '@tanstack/react-query';
import { GuideLink } from '../guide/link';
import { useTRPC } from '../trpc';
import { button, inputClass, labelClass } from '../ui/controls';

/** Edit profile's Agents (spec §22.1): Antigravity on or off, and the default; saved at once. */
export function ProfileAgents({ profile, onGuide }: { profile: Profile; onGuide: () => void }) {
  const trpc = useTRPC();
  const added = Boolean(profile.agents.antigravity);
  const save = useMutation(trpc.profiles.setAgents.mutationOptions());
  const check = useQuery(
    trpc.profiles.checkAgent.queryOptions(
      { profileId: profile.id, agent: 'antigravity' },
      { enabled: added, staleTime: 0 },
    ),
  );
  const result = check.data;
  return (
    <div data-profile-agents>
      <span className={`${labelClass} flex items-center gap-1.5`}>
        Agents <GuideLink to="agents#adding-antigravity" label="Agents" before={onGuide} />
      </span>
      <label className="flex items-center gap-2 text-md">
        <input
          type="checkbox"
          data-add-agent="antigravity"
          checked={added}
          disabled={save.isPending}
          onChange={(e) =>
            save.mutate({
              profileId: profile.id,
              antigravity: e.target.checked,
              default: e.target.checked ? profile.agents.default : 'claude',
            })
          }
        />
        <span>
          Use {AGENTS.antigravity.label} (<span className="font-mono">agy</span>) in this profile
          too
        </span>
      </label>
      {added ? (
        <>
          <p data-agent-state className="mt-1 flex items-center gap-2 text-sm text-fg-muted">
            {check.isFetching || !result
              ? 'Checking…'
              : result.state === 'ready'
                ? `✓ Signed in${result.account ? ` as ${result.account}` : ''} · ${result.version}`
                : `✕ ${result.reason}`}
            {!check.isFetching && result && result.state !== 'ready' ? (
              <button
                type="button"
                className={button('secondary', 'sm')}
                onClick={() => void check.refetch()}
              >
                Check again
              </button>
            ) : null}
          </p>
          <label className={`${labelClass} mt-2`} htmlFor="edit-profile-default-agent">
            New workspaces start with
          </label>
          <select
            id="edit-profile-default-agent"
            className={inputClass}
            value={profile.agents.default}
            disabled={save.isPending}
            onChange={(e) =>
              save.mutate({
                profileId: profile.id,
                antigravity: true,
                default: e.target.value as AgentKind,
              })
            }
          >
            <option value="claude">{AGENTS.claude.label}</option>
            <option value="antigravity">{AGENTS.antigravity.label}</option>
          </select>
          <p className="mt-1 text-sm text-fg-subtle">
            Antigravity has one account per computer: every profile that uses it shares the login.
          </p>
        </>
      ) : null}
      {save.error ? <p className="mt-1 text-sm text-st-error">✕ {save.error.message}</p> : null}
    </div>
  );
}
