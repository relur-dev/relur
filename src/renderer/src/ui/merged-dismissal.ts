import { useEffect, useState } from 'react';
import { remember } from './remember';

const KEY = 'merged-bar-dismissed';
/** The most workspaces remembered; the oldest dismissals go first. */
const LIMIT = 200;

function load(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function save(ids: string[]) {
  remember(KEY, ids.length > 0 ? JSON.stringify(ids.slice(-LIMIT)) : null);
}

/**
 * Whether a merged workspace's Delete workspace? bar was dismissed with ×
 * (spec §14.2): remembered per workspace across restarts in the window's local
 * storage, and forgotten once the workspace is seen not merged, so the bar
 * shows again when it is merged again. Home's Board is not affected.
 */
export function useMergedDismissal(workspaceId: string, merged: boolean) {
  const [dismissed, setDismissed] = useState(() => load().includes(workspaceId));
  useEffect(() => setDismissed(load().includes(workspaceId)), [workspaceId]);
  useEffect(() => {
    if (merged) return;
    const ids = load();
    if (ids.includes(workspaceId)) save(ids.filter((id) => id !== workspaceId));
    setDismissed(false);
  }, [workspaceId, merged]);
  return {
    dismissed: merged && dismissed,
    dismiss: () => {
      save([...load().filter((id) => id !== workspaceId), workspaceId]);
      setDismissed(true);
    },
  };
}
