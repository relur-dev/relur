import { type AccountChoice, type AccountFolder, newAccountFolder } from '@shared/profiles';
import type { Profile } from '@shared/schemas';
import { DEFAULT_ACCOUNT_FOLDER } from '@shared/setup';
import { useMutation, useQuery } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { useTRPC } from '../trpc';
import { Kbd, keyHint } from '../ui/controls';
import { ProfileDot } from '../ui/profile-color';

const STATE_TEXT: Record<AccountFolder['state'], string> = {
  'signed-in': '✓ Signed in',
  'signed-out': 'Not signed in',
  'not-used': 'Not used yet',
  unknown: 'Not checked',
};

function UsedBy({ ids, profiles }: { ids: string[]; profiles: Profile[] }) {
  return (
    <>
      {profiles
        .filter((p) => ids.includes(p.id))
        .map((p) => (
          <span
            key={p.id}
            className="inline-flex items-center gap-1 rounded-sm bg-raised px-1.5 text-xs text-fg-muted"
          >
            <ProfileDot color={p.color} size={6} />
            Used by {p.name}
          </span>
        ))}
    </>
  );
}

function Choice({
  checked,
  onSelect,
  title,
  folder,
  children,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  folder?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={`rounded-lg border p-3 ${checked ? 'border-fg-subtle bg-surface' : 'border-line'}`}
    >
      <label className="flex items-center gap-2 text-base">
        <input type="radio" name="account" checked={checked} onChange={onSelect} />
        <span className="font-medium">{title}</span>
        {folder ? <span className="font-mono text-sm text-fg-muted">{folder}</span> : null}
      </label>
      {children ? <div className="mt-2 flex flex-col gap-2 pl-6">{children}</div> : null}
    </div>
  );
}

/**
 * The choice of a profile's Claude account (spec §6.11), for New profile and
 * for Claude Code added to a profile without it. `enabled` while it is shown.
 */
export function useClaudeAccount(profiles: Profile[], id: string, enabled: boolean) {
  const trpc = useTRPC();
  const [kind, setKind] = useState<AccountChoice['kind']>('default');
  const [existing, setExisting] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<AccountFolder[]>([]);
  const folders = useQuery(trpc.profiles.accountFolders.queryOptions());
  const pickFolder = useMutation(trpc.profiles.pickFolder.mutationOptions());
  const inspectFolder = useMutation(trpc.profiles.accountFolder.mutationOptions());
  const listed = [
    ...(folders.data ?? []),
    ...picked.filter((p) => !folders.data?.some((f) => f.folder === p.folder)),
  ];
  const defaultFolder = listed.find((f) => f.folder === DEFAULT_ACCOUNT_FOLDER) ?? {
    folder: DEFAULT_ACCOUNT_FOLDER,
    state: 'not-used' as const,
    email: null,
    usedBy: profiles.filter((p) => !p.env.CLAUDE_CONFIG_DIR).map((p) => p.id),
  };
  const newFolder = newAccountFolder(id);
  const newFolderTaken = listed.some((f) => f.folder === newFolder);
  const chosen: AccountFolder | null =
    kind === 'default'
      ? defaultFolder
      : kind === 'existing'
        ? (listed.find((f) => f.folder === existing) ?? null)
        : null;
  const chosenFolder = kind === 'new' ? newFolder : (chosen?.folder ?? null);
  const shared = chosen ? profiles.filter((p) => chosen.usedBy.includes(p.id)) : [];

  // The usual case needs no choice: one login, signed in, no other profile's.
  const simple =
    !open &&
    kind === 'default' &&
    defaultFolder.state === 'signed-in' &&
    defaultFolder.usedBy.length === 0;

  const browse = async () => {
    try {
      const path = await pickFolder.mutateAsync();
      if (!path) return;
      const folder = await inspectFolder.mutateAsync({ folder: path });
      setPicked((current) => [...current.filter((f) => f.folder !== folder.folder), folder]);
      setOpen(true);
      setKind('existing');
      setExisting(folder.folder);
    } catch {
      // Shown below from the mutation errors.
    }
  };
  useEffect(() => {
    if (!enabled) return;
    const listener = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyB') {
        e.preventDefault();
        void browse();
      }
    };
    window.addEventListener('keydown', listener, true);
    return () => window.removeEventListener('keydown', listener, true);
  });

  const account: AccountChoice | null =
    kind === 'default'
      ? { kind: 'default' }
      : kind === 'new'
        ? newFolderTaken
          ? null
          : { kind: 'new' }
        : existing
          ? { kind: 'existing', folder: existing }
          : null;

  return {
    account,
    /** The default folder's login, once known: it is what most profiles use. */
    signedInAs: defaultFolder.state === 'signed-in' ? (defaultFolder.email ?? '') : null,
    chosenFolder,
    error: (pickFolder.error ?? inspectFolder.error)?.message ?? null,
    fields: simple ? (
      <p data-account-summary className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
        Your default Claude login
        {defaultFolder.email ? <span className="font-mono">{defaultFolder.email}</span> : null}
        <button type="button" className="underline hover:text-fg" onClick={() => setOpen(true)}>
          Use another account
        </button>
      </p>
    ) : (
      <div role="radiogroup" aria-label="Claude account" className="flex flex-col gap-2">
        <Choice
          checked={kind === 'default'}
          onSelect={() => setKind('default')}
          title="Use my default Claude login"
          folder={DEFAULT_ACCOUNT_FOLDER}
        >
          <p className="text-sm text-fg-muted">
            The folder Claude Code uses when CLAUDE_CONFIG_DIR is not set.
          </p>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-fg-muted">{STATE_TEXT[defaultFolder.state]}</span>
            {defaultFolder.email ? (
              <span className="font-mono text-fg-muted">{defaultFolder.email}</span>
            ) : null}
            <UsedBy ids={defaultFolder.usedBy} profiles={profiles} />
          </div>
        </Choice>
        <Choice
          checked={kind === 'existing'}
          onSelect={() => setKind('existing')}
          title="Use an existing login"
        >
          {kind === 'existing' ? (
            <>
              <p className="text-sm text-fg-muted">
                Pick a Claude config folder found in your home folder.
              </p>
              <ul
                data-account-folders
                className="flex flex-col overflow-hidden rounded-md border border-line"
              >
                {folders.isPending ? (
                  <li className="px-3 py-2 text-sm text-fg-subtle">Looking for folders…</li>
                ) : null}
                {listed.map((f) => (
                  <li key={f.folder} className="border-line not-first:border-t">
                    <label className="flex min-h-8 items-center gap-2 px-3 py-1.5 text-sm">
                      <input
                        type="radio"
                        name="existing-folder"
                        checked={existing === f.folder}
                        onChange={() => setExisting(f.folder)}
                      />
                      <span className="font-mono">{f.folder}</span>
                      <span
                        data-folder-state={f.state}
                        className={f.state === 'signed-in' ? 'text-diff-add' : 'text-fg-muted'}
                      >
                        {STATE_TEXT[f.state]}
                      </span>
                      {f.email ? (
                        <span className="truncate font-mono text-fg-muted">{f.email}</span>
                      ) : null}
                      <span className="ml-auto flex gap-1">
                        <UsedBy ids={f.usedBy} profiles={profiles} />
                      </span>
                    </label>
                  </li>
                ))}
                <li className="border-t border-line">
                  <button
                    type="button"
                    className="flex h-8 w-full items-center gap-2 px-3 text-left text-sm text-fg-muted hover:bg-hover hover:text-fg"
                    onClick={() => void browse()}
                  >
                    Choose another folder… <Kbd>{keyHint('browse')}</Kbd>
                  </button>
                </li>
              </ul>
            </>
          ) : null}
        </Choice>
        <Choice
          checked={kind === 'new'}
          onSelect={() => setKind('new')}
          title="Sign in to a new account"
          folder={newFolder}
        >
          <p className="text-sm text-fg-muted">
            Creates a new folder for a separate login. You sign in during the setup check.
          </p>
          {kind === 'new' && newFolderTaken ? (
            <p className="text-sm text-st-error">
              {newFolder} already exists. Choose it under "Use an existing login".
            </p>
          ) : null}
        </Choice>
        {shared.length > 0 ? (
          <div className="rounded-md border border-st-permission/40 bg-st-permission/10 px-3 py-2 text-sm">
            <p className="font-medium">
              {chosenFolder} is used by {shared.map((p) => p.name).join(' and ')}
            </p>
            <p className="mt-0.5 text-fg-muted">
              Both profiles share one login, settings, history and plan usage. Signing out in one
              signs out both.
            </p>
          </div>
        ) : null}
      </div>
    ),
  };
}
