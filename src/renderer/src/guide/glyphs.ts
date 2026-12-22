import { BRAND } from '@shared/brand';
import type { StatusGlyph as Glyph } from '@shared/status';

/** The status glyph legend (`:::glyphs`): glyph, name, shape and meaning. */
export const GLYPHS: [Glyph, string, string, string][] = [
  [
    'working',
    'Working',
    'Spinner',
    'The agent is working, or setup is running. Nothing to do yet.',
  ],
  [
    'permission',
    'Needs permission',
    'Amber triangle',
    'The agent wants to run a command or edit a file and waits for your OK.',
  ],
  [
    'input',
    'Waiting for input',
    'Pink ring',
    'The agent finished its turn and waits for your reply.',
  ],
  [
    'question',
    'Asked a question',
    'Pink ?',
    'The agent asks you to choose in its question menu. On the Board, its card shows the options.',
  ],
  [
    'approval',
    'Awaiting approval',
    'Purple diamond',
    "Your skills stopped at a workflow gate and wait for you. The row shows the gate's name.",
  ],
  [
    'done',
    'Done, not looked at yet',
    'Filled dot',
    'The agent finished its turn. The dot clears when you open the workspace.',
  ],
  [
    'exited',
    'Exited',
    'Hollow square',
    "The agent's process has ended. Start it again in its tab.",
  ],
  ['error', 'Error', '✕', 'Something failed: setup, or the agent could not start.'],
  [
    'unfinished',
    'Unfinished',
    'Two bars',
    `${BRAND.displayName} closed while the agent was at work there. Open it to continue or dismiss.`,
  ],
];
