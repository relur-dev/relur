import { AGENTS, type AgentKind, agentsOf, defaultAgent } from '@shared/agents';
import { branchFromTemplate } from '@shared/branch';
import { type CheckedOut, taskFromBranch } from '@shared/existing-branch';
import type { Profile, Project } from '@shared/schemas';
import { readyAgents, setupWarning } from '@shared/setup';
import { parseTask } from '@shared/tasks';
import { LINK_TRUST_NOTE } from '@shared/workspaces';
import { useMutation, useQuery } from '@tanstack/react-query';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { GuideLink } from '../guide/link';
import { type AppRouterOutputs, useTRPC } from '../trpc';
import { button, inputClass, Kbd, keyHint, labelClass } from '../ui/controls';
import { remember } from '../ui/remember';
import { ExistingBranchPicker, type PickedBranch } from './ExistingBranchPicker';
import { Modal, ModalBody, ModalFooter, modalForm } from './Modal';

export type CreatedWorkspace = AppRouterOutputs['workspaces']['create'];

type LookupResult = AppRouterOutputs['workflow']['lookupTitle'];
/** How a task lookup ended: its result, or the call's own error. */
interface LookupOutcome {
  result: LookupResult | null;
  error: string | null;
}
/** A task lookup of New workspace (spec §13.7), started while typing or by ↵. */
interface LookupRun {
  /** The project and id it is for. */
  key: string;
  id: string;
  requestId: string;
  outcome: Promise<LookupOutcome>;
  /** The outcome, once it came. */
  settled: LookupOutcome | null;
}

/** The title preview of an id alone while it is looked up (spec §13.7). */
function lookupPreview(outcome: LookupOutcome | null): string {
  if (!outcome) return 'looking up…';
  if (outcome.result?.ok) return outcome.result.title;
  return outcome.result?.notFound ? 'not found' : "couldn't look it up";
}

/** A value that settles `ms` after it stops changing. */
function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** The projects last ticked under Also in, per project (spec §21.2). */
const alsoInKey = (projectId: string) => `alsoIn:${projectId}`;
function rememberedAlsoIn(projectId: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(alsoInKey(projectId)) ?? '[]');
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}
function rememberAlsoIn(projectId: string, ids: string[]): void {
  remember(alsoInKey(projectId), JSON.stringify(ids));
}

/** Let the agent add others when needed, per project (spec §21.9): on unless last unticked. */
const mayLinkKey = (projectId: string) => `claudeMayLink:${projectId}`;
function rememberedMayLink(projectId: string): boolean {
  try {
    return localStorage.getItem(mayLinkKey(projectId)) !== 'false';
  } catch {
    return true;
  }
}

/** The Task field's text for an id and a title. */
const joinTask = (id: string | null, title: string) => [id, title].filter(Boolean).join(' ');

/**
 * New workspace (spec §7.1): **New branch** or **Existing branch** (§7.6:
 * the branch is checked out, tracking its remote one, and names the task);
 * one Task field (a leading `ABC-123` or `#42` is
 * the id, the rest the title), a branch derived from the profile's branch
 * template until edited, and the base branch inherited from the project.
 * "Run setup, then start Claude" shows when the project has setup commands
 * (spec §8.3). **Also in** links the profile's other projects (§21.2). Any
 * text gives a branch; a taken one from the task becomes the next free name.
 * A key alone is looked up first when the profile has a task lookup (§13.7):
 * the title fills in and the workspace is created; a key the lookup doesn't
 * know is created without a title; a failed lookup offers Create anyway.
 */
export function NewWorkspaceDialog({
  profile,
  projects,
  initialProject,
  onClose,
  onCreated,
  onOpenElsewhere,
  onSetUp,
}: {
  profile: Profile;
  /** The profile's projects. */
  projects: Project[];
  initialProject: Project | null;
  onClose: () => void;
  onCreated: (created: CreatedWorkspace) => void;
  /** An existing branch is checked out elsewhere: open that instead (spec §7.6). */
  /** Opens the profile's setup check, for an agent that isn't ready. */
  onSetUp: () => void;
  onOpenElsewhere: (at: CheckedOut, project: Project) => void;
}) {
  const trpc = useTRPC();
  const [projectId, setProjectId] = useState(initialProject?.id ?? projects[0]?.id ?? '');
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const existingMode = mode === 'existing';
  const [picked, setPicked] = useState<PickedBranch | null>(null);
  // A typed branch that exists, carried over by "Use the existing branch".
  const [searchSeed, setSearchSeed] = useState('');
  const [taskText, setTaskText] = useState('');
  // Spec §7.6: the task comes from the picked branch (or its PR) until typed.
  const [taskTyped, setTaskTyped] = useState(false);
  const { id: taskId, title } = parseTask(taskText);
  // Edits; null means "use the derived or inherited value".
  const [branchEdit, setBranch] = useState<string | null>(null);
  const [baseEdit, setBase] = useState<string | null>(null);

  const project = projects.find((p) => p.id === projectId) ?? null;
  const others = projects.filter((p) => p.id !== projectId);
  const [alsoIn, setAlsoIn] = useState<string[]>(() =>
    rememberedAlsoIn(projectId).filter((id) => others.some((p) => p.id === id)),
  );
  const [alsoRemembered, setAlsoRemembered] = useState(alsoIn.length > 0);
  const [mayLink, setMayLink] = useState(() => rememberedMayLink(projectId));
  const linkedProjectIds = others.filter((p) => alsoIn.includes(p.id)).map((p) => p.id);
  const derived = branchFromTemplate(profile.defaults.branchTemplate, {
    id: taskId ?? '',
    title,
  });
  // The branch asked for: typed, else from the task.
  const wanted = branchEdit ?? derived;
  const base = baseEdit ?? project?.baseBranch ?? profile.defaults.baseBranch;
  // Spec §7.3: each remote is asked, and its base fetched, as the dialog opens
  // (again for another project, base or Also in), so Create can reuse it.
  const prepareRemotes = useMutation(trpc.workspaces.prepareRemotes.mutationOptions());
  const preparedBase = useDebounced(base.trim(), 500);
  const preparedLinks = linkedProjectIds.join('\n');
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per project, links and base
  useEffect(() => {
    if (!project || !preparedBase) return;
    prepareRemotes.mutate({
      projectId: project.id,
      linkedProjectIds: preparedLinks ? preparedLinks.split('\n') : [],
      baseBranch: preparedBase,
    });
  }, [project?.id, preparedLinks, preparedBase]);

  const checkedBranch = useDebounced(wanted.trim(), 250);
  const check = useQuery(
    trpc.workspaces.branchCheck.queryOptions(
      { projectId, branch: checkedBranch, linkedProjectIds },
      { enabled: Boolean(project && checkedBranch) },
    ),
  );
  const checked =
    !existingMode && checkedBranch === wanted.trim() && wanted.trim() ? (check.data ?? null) : null;
  // A taken branch from the task becomes the next free name (spec §7.1); a
  // typed one is the user's to change, with the free name offered.
  const renamed =
    branchEdit === null && checked?.problem && checked.suggestion ? checked.suggestion : null;
  const branch = existingMode ? (picked?.branch ?? '') : (branchEdit ?? renamed ?? derived);
  const bases = useQuery(
    trpc.workspaces.baseBranches.queryOptions({ projectId }, { enabled: Boolean(project) }),
  );
  const create = useMutation(trpc.workspaces.create.mutationOptions());
  const lookup = project ? (profile.taskLookup ?? null) : null;
  const lookupTitle = useMutation(trpc.workflow.lookupTitle.mutationOptions());
  const cancelLookup = useMutation(trpc.workflow.cancelLookup.mutationOptions());
  // The lookup of the id typed alone, in this project (spec §13.7): started
  // while typing, its outcome kept for ↵.
  const lookupKey = project && lookup && taskId && !title ? `${project.id}\n${taskId}` : null;
  const run = useRef<LookupRun | null>(null);
  /** The key Stop or Create now stopped: only ↵ looks it up again (spec §13.7). */
  const stopped = useRef<string | null>(null);
  const [lookupState, setLookupState] = useState<{
    key: string;
    outcome: LookupOutcome | null;
  } | null>(null);
  // Create waits for this lookup; a stale answer (after Stop) is ignored.
  const [lookingUp, setLookingUp] = useState<{ id: string; requestId: string } | null>(null);
  const waitingFor = useRef<string | null>(null);
  const [lookupError, setLookupError] = useState<{
    id: string;
    message: string;
    /** Claude's own explanation, when it gave one. */
    detail?: string;
  } | null>(null);
  const taskInput = useRef<HTMLInputElement>(null);
  const startLookup = (projectId: string, id: string): LookupRun => {
    const requestId = crypto.randomUUID();
    const key = `${projectId}\n${id}`;
    const entry: LookupRun = {
      key,
      id,
      requestId,
      settled: null,
      outcome: lookupTitle
        .mutateAsync({ requestId, profileId: profile.id, projectId, taskId: id, lookup: null })
        .then(
          (result): LookupOutcome => ({ result, error: null }),
          (error: unknown): LookupOutcome => ({
            result: null,
            error: error instanceof Error ? error.message : String(error),
          }),
        ),
    };
    void entry.outcome.then((outcome) => {
      entry.settled = outcome;
      if (run.current === entry) setLookupState({ key, outcome });
    });
    run.current = entry;
    setLookupState({ key, outcome: null });
    return entry;
  };
  /** Cancels the lookup of the typed id, running or done. */
  const dropLookup = () => {
    if (run.current) cancelLookup.mutate({ requestId: run.current.requestId });
    run.current = null;
    setLookupState(null);
  };
  const stopLookup = () => {
    stopped.current = run.current?.key ?? null;
    waitingFor.current = null;
    setLookingUp(null);
    dropLookup();
  };
  // Another id, or text that isn't an id alone, cancels the lookup.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new key only
  useEffect(() => {
    if (run.current && run.current.key !== lookupKey) dropLookup();
    if (stopped.current !== lookupKey) stopped.current = null;
  }, [lookupKey]);
  // An id alone is looked up 600 ms after it was typed (spec §13.7).
  const settledKey = useDebounced(lookupKey, 600);
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a settled key only
  useEffect(() => {
    if (!settledKey || settledKey !== lookupKey || run.current?.key === settledKey) return;
    if (stopped.current === settledKey) return;
    if (project && taskId && !lookingUp) startLookup(project.id, taskId);
  }, [settledKey]);
  // Closing the dialog stops a lookup still running.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only on unmount
  useEffect(() => () => stopLookup(), []);
  const setup = useQuery(
    trpc.projects.setup.queryOptions({ projectId }, { enabled: Boolean(project), staleTime: 0 }),
  );
  const hasSetup = (setup.data?.setup.length ?? 0) > 0;
  const [runSetup, setRunSetup] = useState(true);
  // Only agents that can start are offered (spec §7.1, §22.2).
  const agentSetup = useQuery(trpc.setup.get.queryOptions({ profileId: profile.id }));
  const ready = readyAgents(profile, agentSetup.data);
  const [chosenAgent, setAgent] = useState<AgentKind | null>(null);
  const agent =
    [chosenAgent, defaultAgent(profile), ...ready].find((k) => k && ready.includes(k)) ?? undefined;
  const notReady = agentsOf(profile).flatMap((k) => {
    const warning = setupWarning(agentSetup.data?.[k]);
    return warning ? [{ agent: k, warning }] : [];
  });

  // Spec §7.6: the picked branch's PR title, when the PR status command can tell.
  const branchPr = useQuery(
    trpc.workspaces.branchPr.queryOptions(
      { projectId, branch: picked?.branch ?? '', baseBranch: base.trim() },
      { enabled: Boolean(existingMode && picked && project?.remote), staleTime: 60_000 },
    ),
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new pick or PR title only
  useEffect(() => {
    if (!existingMode || !picked || taskTyped) return;
    const fromBranch = taskFromBranch(picked.branch);
    const prTitle = branchPr.data?.title ? parseTask(branchPr.data.title) : null;
    setTaskText(
      prTitle
        ? joinTask(prTitle.id ?? fromBranch.id, prTitle.title)
        : joinTask(fromBranch.id, fromBranch.title),
    );
  }, [picked?.branch, branchPr.data?.title, existingMode]);
  // Also in with an existing branch (spec §7.6): which projects have it too.
  const presence = useQuery(
    trpc.workspaces.branchPresence.queryOptions(
      { projectIds: linkedProjectIds, branch: picked?.branch ?? '' },
      { enabled: Boolean(existingMode && picked && linkedProjectIds.length > 0), staleTime: 0 },
    ),
  );
  const presenceOf = (id: string) =>
    existingMode && picked ? presence.data?.find((p) => p.projectId === id) : undefined;
  const linkedCheckedOut = existingMode
    ? (presence.data ?? []).filter((p) => linkedProjectIds.includes(p.projectId) && p.checkedOut)
    : [];

  const branchError = !existingMode && !renamed && checked?.problem ? checked.problem : null;
  const canCreate =
    project !== null &&
    (title !== '' || taskId !== null) &&
    branch.trim() !== '' &&
    base.trim() !== '' &&
    !branchError &&
    (!existingMode ||
      (picked !== null && !picked.checkedOut && !picked.base && linkedCheckedOut.length === 0)) &&
    !create.isPending &&
    !lookingUp;

  /** Creates the workspace; `note` joins the notice the window shows after (spec §7.1). */
  const createWith = (
    project: Project,
    taskTitle: string,
    taskBranch: string,
    note: string | null = null,
  ) => {
    create.mutate(
      {
        projectId: project.id,
        taskId,
        title: taskTitle,
        branch: taskBranch.trim(),
        baseBranch: base.trim(),
        runSetup: hasSetup ? runSetup : undefined,
        linkedProjectIds,
        agent,
        claudeMayLink: others.length > 0 ? mayLink : undefined,
        // A branch from the task, not typed: a taken one gets the next free name.
        uniqueBranch: !existingMode && branchEdit === null,
        existing: existingMode && picked ? { remote: picked.remote } : undefined,
      },
      {
        onSuccess: (created) =>
          onCreated({ ...created, notes: [...(note ? [note] : []), ...created.notes] }),
      },
    );
    rememberAlsoIn(project.id, linkedProjectIds);
    if (others.length > 0) remember(mayLinkKey(project.id), mayLink ? null : 'false');
  };

  /** Create now (spec §13.7): stops the lookup and creates without a title. */
  const createNow = () => {
    if (!project || create.isPending) return;
    stopLookup();
    createWith(project, '', branch);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canCreate || !project) return;
    if (!taskId || title || !lookup) {
      createWith(project, title, branch);
      return;
    }
    // Create anyway after a failed lookup: no title, the branch from what was typed.
    if (lookupError?.id === taskId) {
      createWith(project, '', branch);
      return;
    }
    // A key alone: its title from the lookup, then create (spec §13.7); the
    // one started while typing when there is one.
    const id = taskId;
    const current =
      run.current && run.current.key === lookupKey ? run.current : startLookup(project.id, id);
    setLookupError(null);
    const finish = ({ result, error }: LookupOutcome) => {
      if (result?.ok) {
        setTaskText(`${id} ${result.title}`);
        createWith(
          project,
          result.title,
          existingMode
            ? branch
            : (branchEdit ??
                branchFromTemplate(profile.defaults.branchTemplate, { id, title: result.title })),
        );
        return;
      }
      // An id the lookup doesn't know: created anyway, without a title.
      if (result && !result.ok && result.notFound) {
        createWith(
          project,
          '',
          branch,
          existingMode
            ? `${id} wasn't found`
            : `${id} wasn't found; the branch is named after what you typed`,
        );
        return;
      }
      setLookupError({
        id,
        message: result?.message ?? error ?? 'The lookup failed',
        detail: result && !result.ok ? result.detail : undefined,
      });
      requestAnimationFrame(() => {
        const input = taskInput.current;
        input?.focus();
        input?.setSelectionRange(input.value.length, input.value.length);
      });
    };
    // Already answered: at once, without "Looking up".
    if (current.settled) {
      finish(current.settled);
      return;
    }
    const { requestId } = current;
    waitingFor.current = requestId;
    setLookingUp({ id, requestId });
    void current.outcome.then((outcome) => {
      if (waitingFor.current !== requestId) return;
      waitingFor.current = null;
      setLookingUp(null);
      finish(outcome);
    });
  };

  return (
    <Modal
      title="New workspace"
      description={
        project ? (
          <>
            In <span className="font-mono text-fg">{project.name}</span> ·{' '}
            {existingMode
              ? 'checks out an existing branch in a new worktree.'
              : 'creates a worktree and branch.'}
          </>
        ) : (
          'Add a project first.'
        )
      }
      onClose={onClose}
    >
      <form onSubmit={submit} className={`${modalForm} text-md`}>
        <ModalBody className="space-y-3">
          {initialProject === null && projects.length > 1 ? (
            <div>
              <label htmlFor="ws-project" className={labelClass}>
                Project
              </label>
              <select
                id="ws-project"
                className={`${inputClass} font-mono text-sm`}
                value={projectId}
                onChange={(e) => {
                  const id = e.target.value;
                  setProjectId(id);
                  setBase(null);
                  setPicked(null);
                  const remembered = rememberedAlsoIn(id).filter((o) => o !== id);
                  setAlsoIn(remembered);
                  setAlsoRemembered(remembered.length > 0);
                  setMayLink(rememberedMayLink(id));
                }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {project ? (
            <fieldset
              data-branch-mode
              aria-label="Branch"
              className="flex rounded-lg border border-line bg-surface p-0.5"
              onKeyDown={(e) => {
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                e.preventDefault();
                const next = mode === 'new' ? 'existing' : 'new';
                setMode(next);
                (
                  e.currentTarget.querySelector(`[data-mode="${next}"]`) as HTMLButtonElement | null
                )?.focus();
              }}
            >
              {(
                [
                  ['new', 'New branch'],
                  ['existing', 'Existing branch'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  data-mode={value}
                  aria-pressed={mode === value}
                  tabIndex={mode === value ? 0 : -1}
                  className={`h-6.5 flex-1 rounded-md text-md ${
                    mode === value
                      ? 'bg-raised font-medium text-fg ring-1 ring-line-strong'
                      : 'text-fg-muted hover:text-fg'
                  }`}
                  onClick={() => setMode(value)}
                >
                  {label}
                </button>
              ))}
            </fieldset>
          ) : null}

          {project && existingMode ? (
            <div>
              <div className={`${labelClass} flex items-center gap-1.5`}>
                Branch{' '}
                <GuideLink
                  to="new-workspace#from-an-existing-branch"
                  label="From an existing branch"
                  before={onClose}
                />
              </div>
              <ExistingBranchPicker
                projectId={project.id}
                projectName={project.name}
                initialSearch={searchSeed}
                value={picked}
                onPick={(next) => {
                  setPicked(next);
                  if (next?.branch !== picked?.branch) setTaskTyped(false);
                }}
                onOpenElsewhere={(at) => onOpenElsewhere(at, project)}
              />
            </div>
          ) : null}

          {project && others.length > 0 ? (
            <fieldset data-also-in className="space-y-1.5">
              <legend className="flex w-full items-baseline gap-2 text-sm text-fg-muted">
                <span>Also in</span>
                <span className="flex-1" />
                {alsoRemembered && alsoIn.length > 0 ? (
                  <span className="text-xs text-fg-subtle">Last used with {project.name}</span>
                ) : null}
                <GuideLink
                  to="tasks-across-repositories#creating-one"
                  label="Tasks across repositories"
                  before={onClose}
                />
              </legend>
              {/* Ten rows of 30px with their 1px gaps (fewer in a short window), then it scrolls. */}
              <div className="scroll-visible flex max-h-[min(calc(var(--spacing)*75+9px),35vh)] flex-col gap-px overflow-y-auto rounded-md border border-line bg-line">
                {others.map((p) => (
                  <label
                    key={p.id}
                    className="flex h-7.5 shrink-0 items-center gap-2.5 bg-raised px-2.5 text-md hover:bg-selected"
                  >
                    <input
                      type="checkbox"
                      checked={alsoIn.includes(p.id)}
                      onChange={(e) => {
                        setAlsoRemembered(false);
                        setAlsoIn((ids) =>
                          e.target.checked ? [...ids, p.id] : ids.filter((id) => id !== p.id),
                        );
                      }}
                    />
                    <span className="font-mono text-sm">{p.name}</span>
                    <span className="flex-1" />
                    {presenceOf(p.id) ? (
                      <span data-presence={p.id} className="text-xs text-fg-muted">
                        {presenceOf(p.id)?.exists ? 'uses its branch' : 'new branch'}
                      </span>
                    ) : null}
                    <span className="font-mono text-xs text-fg-subtle">
                      ← {p.baseBranch ?? profile.defaults.baseBranch}
                    </span>
                  </label>
                ))}
              </div>
              <label data-claude-may-link className="flex items-start gap-2 pt-1 text-md">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={mayLink}
                  onChange={(e) => setMayLink(e.target.checked)}
                />
                <span>
                  Let the agent add others when needed
                  <span className="block text-sm text-fg-subtle">
                    The agent is told about this profile’s other projects and links one when the
                    task needs changes there.
                  </span>
                </span>
              </label>
              {linkedProjectIds.length > 0 ? (
                <p className="text-sm text-fg-muted">
                  One agent works in all of them, starting in {project.name}.
                </p>
              ) : null}
              {existingMode && picked && linkedProjectIds.length > 0 ? (
                <p className="text-sm text-fg-muted">
                  Where <span className="font-mono">{picked.branch}</span> exists it is checked out;
                  elsewhere it is made new from that project's base.
                </p>
              ) : null}
              {linkedCheckedOut.map((p) => (
                <p key={p.projectId} role="alert" className="text-sm text-st-error select-text">
                  ✕ {p.checkedOut}
                </p>
              ))}
              <p data-trust-note className="text-sm text-fg-subtle">
                {LINK_TRUST_NOTE}
              </p>
            </fieldset>
          ) : null}

          {ready.length > 1 || notReady.length > 0 ? (
            <div data-ws-agents>
              {ready.length > 1 ? (
                <>
                  <span className={labelClass}>Agent</span>
                  <div
                    role="radiogroup"
                    aria-label="Agent"
                    className="inline-flex gap-0.5 rounded-md border border-line bg-surface p-0.5"
                  >
                    {ready.map((k) => (
                      <label
                        key={k}
                        className={`flex h-7 cursor-default items-center rounded px-3 text-md has-focus-visible:ring-2 has-focus-visible:ring-fg-subtle ${agent === k ? 'bg-raised font-medium text-fg ring-1 ring-line-strong' : 'text-fg-muted hover:text-fg'}`}
                      >
                        <input
                          type="radio"
                          name="ws-agent"
                          value={k}
                          className="sr-only"
                          checked={agent === k}
                          onChange={() => setAgent(k)}
                        />
                        {AGENTS[k].short}
                      </label>
                    ))}
                  </div>
                </>
              ) : null}
              {notReady.map(({ agent: k, warning }) => (
                <p key={k} data-agent-not-ready={k} className="mt-1 text-sm text-fg-subtle">
                  {warning} ·{' '}
                  <button type="button" className="underline hover:text-fg" onClick={onSetUp}>
                    Set up
                  </button>
                </p>
              ))}
            </div>
          ) : null}

          <div>
            <label htmlFor="ws-task" className={`${labelClass} flex items-center gap-1.5`}>
              Task{' '}
              <GuideLink
                to="new-workspace#the-task-field"
                label="The Task field"
                before={onClose}
              />
            </label>
            <input
              id="ws-task"
              className={inputClass}
              placeholder="PROJ-123 Fix login timeout"
              // biome-ignore lint/a11y/noAutofocus: the task is the field you start with
              autoFocus={!existingMode}
              data-autofocus={existingMode ? undefined : true}
              ref={taskInput}
              readOnly={lookingUp !== null}
              value={taskText}
              onChange={(e) => {
                setTaskText(e.target.value);
                setTaskTyped(true);
                setLookupError(null);
              }}
            />
            {taskText.trim() ? (
              <p data-task-preview className="mt-1 flex gap-3 text-sm text-fg-muted">
                {taskId ? (
                  <span>
                    ID <span className="font-mono text-fg">{taskId}</span>
                  </span>
                ) : null}
                <span className="min-w-0 truncate">
                  Title{' '}
                  <span data-title-preview className="text-fg">
                    {title ||
                      (taskId && lookup
                        ? lookupPreview(lookupState?.key === lookupKey ? lookupState.outcome : null)
                        : '—')}
                  </span>
                </span>
              </p>
            ) : null}
          </div>

          {existingMode ? null : (
            <div>
              <label htmlFor="ws-branch" className={labelClass}>
                Branch name
              </label>
              <div className="relative">
                <input
                  id="ws-branch"
                  className={`${inputClass} ${linkedProjectIds.length > 0 ? 'pr-44' : 'pr-28'} font-mono text-sm`}
                  spellCheck={false}
                  value={branch}
                  aria-invalid={Boolean(branchError) || undefined}
                  onChange={(e) => setBranch(e.target.value)}
                />
                {branchEdit === null ? (
                  <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm text-fg-subtle">
                    from the task
                    {linkedProjectIds.length > 0
                      ? ` · same in all ${linkedProjectIds.length + 1}`
                      : ''}
                  </span>
                ) : null}
              </div>
              {renamed ? (
                <p data-branch-renamed className="mt-1 text-sm text-fg-muted">
                  {checked?.problem}; using <span className="font-mono text-fg">{renamed}</span>
                </p>
              ) : null}
              {branchError ? (
                <p role="alert" className="mt-1 flex items-center gap-2 text-sm text-st-error">
                  <span>✕ {branchError}</span>
                  {checked?.suggestion ? (
                    <button
                      type="button"
                      data-use-branch
                      className={button('ghost', 'sm')}
                      onClick={() => setBranch(checked.suggestion)}
                    >
                      Use <span className="font-mono">{checked.suggestion}</span>
                    </button>
                  ) : null}
                  {branchEdit !== null &&
                  linkedProjectIds.length === 0 &&
                  /already (exists|has a branch)/.test(branchError) ? (
                    <button
                      type="button"
                      data-use-existing
                      className={button('ghost', 'sm')}
                      onClick={() => {
                        setSearchSeed(branch.trim());
                        setMode('existing');
                      }}
                    >
                      Use the existing branch
                    </button>
                  ) : null}
                </p>
              ) : null}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ws-base" className={labelClass}>
                Base branch
              </label>
              <input
                id="ws-base"
                className={`${inputClass} font-mono text-sm`}
                spellCheck={false}
                list="ws-base-branches"
                value={base}
                onChange={(e) => setBase(e.target.value)}
              />
              <datalist id="ws-base-branches">
                {(bases.data ?? []).map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
          </div>

          {hasSetup ? (
            <label className="flex items-start gap-2 text-md">
              <input
                type="checkbox"
                id="ws-run-setup"
                className="mt-0.5"
                checked={runSetup}
                onChange={(e) => setRunSetup(e.target.checked)}
              />
              <span>
                Run setup, then start the agent with the task brief
                <span className="block text-sm text-fg-subtle">
                  {setup.data?.source === 'repo'
                    ? 'Setup from the repository'
                    : 'Setup from the project settings'}
                  : <span className="font-mono">{setup.data?.setup.join(' && ')}</span>
                  {linkedProjectIds.length > 0
                    ? '. Setup runs in every repository; the agent starts once all have passed.'
                    : null}
                </span>
              </span>
            </label>
          ) : null}
          {setup.data?.error ? (
            <p role="alert" className="text-sm text-st-error select-text">
              ✕ {setup.data.error}
            </p>
          ) : null}

          {lookingUp ? (
            <p data-lookup-running className="flex items-center gap-2 text-sm text-fg-muted">
              Looking up <span className="font-mono text-fg">{lookingUp.id}</span>…
              <button type="button" className={button('secondary', 'sm')} onClick={createNow}>
                Create now
              </button>
              <button type="button" className={button('ghost', 'sm')} onClick={stopLookup}>
                Stop
              </button>
            </p>
          ) : null}
          {lookupError ? (
            <div data-lookup-error role="alert" className="space-y-0.5 text-sm select-text">
              <p className="text-st-error">
                ✕ Couldn't look up {lookupError.id}: {lookupError.message}.
              </p>
              {lookupError.detail ? (
                <p data-lookup-detail className="text-fg-muted">
                  {AGENTS[(lookup?.kind === 'prompt' && lookup.agent) || 'claude'].short}:{' '}
                  {lookupError.detail}
                </p>
              ) : null}
              <p className="text-fg-muted">
                Create anyway names the branch after what you typed, or type the title after the id.
              </p>
            </div>
          ) : null}
          {create.isPending ? (
            <p className="text-sm text-fg-muted">
              {existingMode && picked?.remote
                ? `Fetching ${picked.remote}/${picked.branch}, then a`
                : project?.remote
                  ? `Fetching ${project.remote}/${base}, then a`
                  : 'A'}
              dding the worktree
              {linkedProjectIds.length > 0 ? 's' : ''}…
            </p>
          ) : null}
          {create.error ? (
            <p role="alert" className="text-sm text-st-error select-text">
              ✕ {create.error.message}
            </p>
          ) : null}
        </ModalBody>

        <ModalFooter>
          <button type="button" className={button('ghost', 'lg')} onClick={onClose}>
            Cancel <Kbd>Esc</Kbd>
          </button>
          <button type="submit" className={button('primary', 'lg')} disabled={!canCreate}>
            {lookupError ? 'Create anyway' : 'Create workspace'}{' '}
            <Kbd onFg>{keyHint('confirm')}</Kbd>
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
