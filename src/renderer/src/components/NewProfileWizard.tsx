import { AGENT_KINDS, AGENTS, type AgentKind, agentsOf } from '@shared/agents';
import { PROFILE_COLORS, type ProfileColor, profileColorLabel } from '@shared/profile-colors';
import { colorChoices, profileIdFor } from '@shared/profiles';
import type { Profile } from '@shared/schemas';
import { readyAgents } from '@shared/setup';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  type FormEvent,
  Fragment,
  type KeyboardEvent as ReactKeyboardEvent,
  useRef,
  useState,
} from 'react';
import { useTRPC } from '../trpc';
import { button, inputClass, Kbd, keyHint, labelClass } from '../ui/controls';
import { PROFILE_DOT, ProfileDot } from '../ui/profile-color';
import { AgentCard, computerState, OneAccount, signedInText } from './AgentCard';
import { useClaudeAccount } from './ClaudeAccount';
import { Modal, ModalBody, ModalFooter, modalForm } from './Modal';
import { SetupCheckPanel } from './SetupCheck';
import { TerminalShortcut } from './TerminalShortcut';

type Step = 'name' | 'agents' | 'check' | 'done';
const STEPS: { id: Step; label: string }[] = [
  { id: 'name', label: 'Name & color' },
  { id: 'agents', label: 'Agents' },
  { id: 'check', label: 'Setup check' },
  { id: 'done', label: 'Done' },
];

/**
 * The twelve swatches in one row, in palette order, scrolling sideways when
 * they don't fit (spec §3.1, components.md). A radio group: Tab reaches the
 * chosen color, the arrow keys move and choose, Home and End go to the first
 * and last. Colors other
 * profiles use are dimmed and say by whom, and can still be chosen.
 */
export function ColorPicker({
  value,
  onChange,
  others,
}: {
  value: ProfileColor;
  onChange: (color: ProfileColor) => void;
  others: Profile[];
}) {
  const buttons = useRef(new Map<ProfileColor, HTMLButtonElement>());
  const choose = (color: ProfileColor) => {
    onChange(color);
    buttons.current.get(color)?.focus();
  };
  const onKeyDown = (event: ReactKeyboardEvent) => {
    const at = PROFILE_COLORS.indexOf(value);
    const last = PROFILE_COLORS.length - 1;
    const to =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? Math.min(last, at + 1)
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? Math.max(0, at - 1)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (to === null) return;
    event.preventDefault();
    choose(PROFILE_COLORS[to] as ProfileColor);
  };
  return (
    <div
      role="radiogroup"
      aria-label="Color"
      data-color-grid
      onKeyDown={onKeyDown}
      className="-m-1 flex min-w-0 gap-1 overflow-x-auto p-1"
    >
      {PROFILE_COLORS.map((color) => {
        const users = others.filter((p) => p.color === color).map((p) => p.name);
        const label = profileColorLabel(color);
        const chosen = value === color;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a row of swatches that moves focus with the choice
          <button
            key={color}
            ref={(el) => {
              if (el) buttons.current.set(color, el);
              else buttons.current.delete(color);
            }}
            type="button"
            role="radio"
            aria-checked={chosen}
            aria-label={label}
            title={users.length > 0 ? `${label} · used by ${users.join(', ')}` : label}
            data-color={color}
            data-used={users.length > 0 || undefined}
            tabIndex={chosen ? 0 : -1}
            onClick={() => choose(color)}
            className={`flex size-7 shrink-0 items-center justify-center rounded-full ${chosen ? 'ring-2 ring-fg ring-offset-2 ring-offset-raised' : ''} ${users.length > 0 ? 'opacity-75' : ''}`}
          >
            <span className={`size-5 rounded-full ${PROFILE_DOT[color]}`} />
          </button>
        );
      })}
    </div>
  );
}

/**
 * New profile (spec §6.11): name and color, its agents with their accounts,
 * the setup check, then the optional terminal shortcut.
 */
export function NewProfileWizard({
  profiles,
  onClose,
  onOpen,
}: {
  profiles: Profile[];
  onClose: () => void;
  /** Open the created profile ("Open <name>"). */
  onOpen: (profile: Profile) => void;
}) {
  const trpc = useTRPC();
  const [first] = useState(profiles.length === 0);
  const [step, setStep] = useState<Step>('name');
  const [name, setName] = useState('');
  const [color, setColor] = useState<ProfileColor>(
    () => colorChoices(profiles.map((p) => p.color)).free[0] ?? 'blue',
  );
  const [created, setCreated] = useState<Profile | null>(null);

  const claude = useClaudeAccount(
    profiles,
    profileIdFor(
      name.trim(),
      profiles.map((p) => p.id),
    ),
    step === 'agents',
  );
  const antigravity = useQuery(
    trpc.setup.onThisComputer.queryOptions({ agent: 'antigravity' }, { staleTime: 0 }),
  );
  // Until something is ticked: the agents already signed in to, else Claude Code.
  const [ticked, setTicked] = useState<AgentKind[] | null>(null);
  const signedIn = AGENT_KINDS.filter((agent) =>
    agent === 'claude' ? claude.signedInAs !== null : antigravity.data?.state === 'ready',
  );
  const agents = ticked ?? (signedIn.length > 0 ? signedIn : ['claude' as const]);
  const toggle = (agent: AgentKind, on: boolean) =>
    setTicked(AGENT_KINDS.filter((k) => (k === agent ? on : agents.includes(k))));
  const create = useMutation(trpc.profiles.create.mutationOptions());
  const setup = useQuery({
    ...trpc.setup.get.queryOptions({ profileId: created?.id ?? '' }),
    enabled: Boolean(created),
  });

  const ready = created ? readyAgents(created, setup.data) : [];
  const account = agents.includes('claude') ? claude.account : ({ kind: 'default' } as const);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (step === 'name' && name.trim()) setStep('agents');
    else if (step === 'agents' && account && agents.length > 0) {
      create.mutate(
        { name: name.trim(), color, agents, account },
        {
          onSuccess: (profile) => {
            setCreated(profile);
            setStep('check');
          },
        },
      );
    } else if (step === 'check' && ready.length > 0) setStep('done');
    else if (step === 'done' && created) onOpen(created);
  };

  const stepIndex = STEPS.findIndex((s) => s.id === step);
  const primary: Record<Step, { label: string; disabled: boolean }> = {
    name: { label: 'Next', disabled: !name.trim() },
    agents: {
      label: 'Create profile',
      disabled: !account || agents.length === 0 || create.isPending,
    },
    check: { label: 'Continue', disabled: ready.length === 0 },
    done: { label: `Open ${created?.name ?? name}`, disabled: false },
  };
  const error = create.error?.message ?? claude.error;

  return (
    <Modal
      title={first ? 'Create your first profile' : 'New profile'}
      icon={<ProfileDot color={color} />}
      wide
      onClose={onClose}
    >
      <ol className="-mt-1 mb-4 flex gap-4 border-b border-line text-sm">
        {STEPS.map((s, index) => (
          <li
            key={s.id}
            aria-current={s.id === step ? 'step' : undefined}
            className={`-mb-px pb-2 ${s.id === step ? 'border-b-2 border-fg font-medium text-fg' : index < stepIndex ? 'text-fg-muted' : 'text-fg-subtle'}`}
          >
            {index < stepIndex ? '✓ ' : ''}
            {s.label}
          </li>
        ))}
      </ol>
      <form className={modalForm} onSubmit={submit}>
        <ModalBody>
          <div>
            {step === 'name' ? (
              <div className="flex flex-col gap-4">
                <div>
                  <label className={labelClass} htmlFor="profile-name">
                    Name
                  </label>
                  <input
                    id="profile-name"
                    className={inputClass}
                    value={name}
                    placeholder="Personal"
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <span className={labelClass}>Color</span>
                  <ColorPicker value={color} onChange={setColor} others={profiles} />
                  <p className="mt-1.5 text-sm text-fg-subtle">
                    You can change the color later in Edit profile.
                  </p>
                </div>
                <div
                  aria-hidden
                  className="flex items-end gap-0.5 overflow-x-auto rounded-md border border-line bg-chrome px-2 pt-2"
                >
                  {profiles.map((p) => (
                    <span
                      key={p.id}
                      className="flex h-7 shrink-0 items-center gap-2 whitespace-nowrap px-3 text-sm text-fg-muted"
                    >
                      <ProfileDot color={p.color} />
                      {p.name}
                    </span>
                  ))}
                  <span className="flex h-7.5 shrink-0 items-center gap-2 whitespace-nowrap rounded-t-lg border border-b-0 border-line bg-canvas px-3 text-sm font-medium">
                    <ProfileDot color={color} />
                    {name.trim() || 'New profile'}
                  </span>
                </div>
              </div>
            ) : null}

            {step === 'agents' ? (
              <div className="flex flex-col gap-2.5">
                <p className="text-md text-fg-muted">
                  The coding agents this profile can use. You can change them later in Edit profile.
                </p>
                {AGENT_KINDS.map((agent) => (
                  <AgentCard
                    key={agent}
                    agent={agent}
                    checked={agents.includes(agent)}
                    onChange={(on) => toggle(agent, on)}
                    state={
                      agent === 'claude'
                        ? claude.signedInAs === null
                          ? null
                          : signedInText(claude.signedInAs)
                        : computerState(antigravity.data)
                    }
                  >
                    {agent === 'claude' ? claude.fields : <OneAccount />}
                  </AgentCard>
                ))}
              </div>
            ) : null}

            {step === 'check' && created ? (
              <SetupCheckPanel profile={created} header={null} />
            ) : null}

            {step === 'done' && created ? (
              <div className="flex flex-col gap-4">
                <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 text-md">
                  <dt className="text-fg-muted">Profile</dt>
                  <dd className="flex items-center gap-2">
                    <ProfileDot color={created.color} />
                    {created.name}
                  </dd>
                  {agentsOf(created).map((agent) => {
                    const check = setup.data?.[agent];
                    return (
                      <Fragment key={agent}>
                        <dt className="text-fg-muted">{AGENTS[agent].label}</dt>
                        <dd>
                          {check?.signedIn.state === 'passed'
                            ? (check.signedIn.value.email ?? 'Signed in')
                            : 'Not signed in yet'}
                          {check?.folder ? (
                            <span className="ml-2 font-mono text-sm text-fg-muted">
                              {check.folder}
                            </span>
                          ) : null}
                        </dd>
                      </Fragment>
                    );
                  })}
                </dl>
                {agentsOf(created).includes('claude') ? (
                  <TerminalShortcut profileId={created.id} />
                ) : null}
              </div>
            ) : null}
          </div>

          {error ? <p className="mt-3 text-md text-st-error">{error}</p> : null}
        </ModalBody>
        <ModalFooter>
          {step === 'agents' ? (
            <button
              type="button"
              className={`${button('ghost')} mr-auto`}
              onClick={() => setStep('name')}
            >
              Back
            </button>
          ) : null}
          {step === 'check' ? (
            <button type="button" className={button('ghost')} onClick={() => setStep('done')}>
              Finish later
            </button>
          ) : (
            <button type="button" className={button('ghost')} onClick={onClose}>
              {created ? 'Close' : 'Cancel'}
            </button>
          )}
          <button type="submit" className={button('primary')} disabled={primary[step].disabled}>
            {primary[step].label} <Kbd onFg>{keyHint('confirm')}</Kbd>
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
