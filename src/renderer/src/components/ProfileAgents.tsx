import { AGENT_KINDS, AGENTS, type AgentKind, agentsOf, defaultAgent } from '@shared/agents';
import type { AccountChoice } from '@shared/profiles';
import type { Profile } from '@shared/schemas';
import { accountFolder, setupPassed, setupWarning } from '@shared/setup';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { GuideLink } from '../guide/link';
import { useTRPC } from '../trpc';
import { button } from '../ui/controls';
import { AgentCard, OneAccount, signedInText } from './AgentCard';
import { useClaudeAccount } from './ClaudeAccount';
import { TerminalShortcut } from './TerminalShortcut';

/**
 * Edit profile › Agents (spec §22.1): the same cards as in New profile. Every
 * change is saved at once; an added agent is checked, and set up from here.
 */
export function ProfileAgents({
  profile,
  profiles,
  onGuide,
  onCheckSetup,
}: {
  profile: Profile;
  profiles: Profile[];
  onGuide: () => void;
  onCheckSetup: () => void;
}) {
  const trpc = useTRPC();
  const has = agentsOf(profile);
  const first = defaultAgent(profile);
  const save = useMutation(trpc.profiles.setAgents.mutationOptions());
  const setup = useQuery(trpc.setup.get.queryOptions({ profileId: profile.id }));
  // Claude Code added to a profile without it: its account is chosen first.
  const [choosing, setChoosing] = useState(false);
  const claude = useClaudeAccount(
    profiles.filter((p) => p.id !== profile.id),
    profile.id,
    choosing,
  );
  const set = (agents: AgentKind[], start: AgentKind, account?: AccountChoice) =>
    save.mutate(
      { profileId: profile.id, agents, default: start, account },
      { onSuccess: () => setChoosing(false) },
    );
  const toggle = (agent: AgentKind, on: boolean) => {
    if (agent === 'claude' && !has.includes('claude')) setChoosing(on);
    else
      set(
        AGENT_KINDS.filter((k) => (k === agent ? on : has.includes(k))),
        first,
      );
  };
  const stateOf = (agent: AgentKind) => {
    if (!has.includes(agent)) return null;
    const check = setup.data?.[agent];
    if (!setupPassed(check)) return setupWarning(check) ?? 'Checking…';
    return signedInText(
      check?.signedIn.state === 'passed' ? (check.signedIn.value.email ?? '') : '',
    );
  };
  return (
    <div data-profile-agents className="flex flex-col gap-2.5">
      <p className="text-md text-fg-muted">
        <span className="float-right ml-2">
          <GuideLink to="agents#agents-of-a-profile" label="Agents" before={onGuide} />
        </span>
        The coding agents this profile can use. Changes are saved at once.
      </p>
      {AGENT_KINDS.map((agent) => {
        const added = has.includes(agent);
        return (
          <AgentCard
            key={agent}
            agent={agent}
            checked={added || (agent === 'claude' && choosing)}
            // A profile keeps at least one.
            disabled={save.isPending || (added && has.length === 1)}
            onChange={(on) => toggle(agent, on)}
            state={stateOf(agent)}
          >
            {agent === 'claude' && !added ? (
              <>
                {claude.fields}
                <div>
                  <button
                    type="button"
                    className={button('primary')}
                    disabled={!claude.account || save.isPending}
                    onClick={() => claude.account && set(['claude', ...has], first, claude.account)}
                  >
                    Add Claude Code
                  </button>
                </div>
              </>
            ) : (
              <>
                {agent === 'claude' ? (
                  <p className="text-sm text-fg-muted">
                    Account folder{' '}
                    <span id="edit-profile-folder" className="font-mono">
                      {accountFolder(profile)}
                    </span>
                    . To use a different Claude account, create a new profile.
                  </p>
                ) : (
                  <OneAccount />
                )}
                <div className="flex flex-wrap items-center gap-3">
                  {setup.data?.[agent] && !setupPassed(setup.data[agent]) ? (
                    <button type="button" className={button('primary')} onClick={onCheckSetup}>
                      Set up {AGENTS[agent].short}
                    </button>
                  ) : null}
                  {has.length > 1 ? (
                    <label className="flex items-center gap-2 text-md">
                      <input
                        type="radio"
                        name="default-agent"
                        data-default-agent={agent}
                        checked={first === agent}
                        disabled={save.isPending}
                        onChange={() => set(has, agent)}
                      />
                      New workspaces start with it
                    </label>
                  ) : null}
                </div>
                {agent === 'claude' ? <TerminalShortcut profileId={profile.id} /> : null}
              </>
            )}
          </AgentCard>
        );
      })}
      <div>
        <button type="button" className={button('secondary')} onClick={onCheckSetup}>
          Check setup
        </button>
      </div>
      {save.error || claude.error ? (
        <p role="alert" className="text-sm text-st-error">
          ✕ {save.error?.message ?? claude.error}
        </p>
      ) : null}
    </div>
  );
}
