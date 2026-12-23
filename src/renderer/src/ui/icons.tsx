/**
 * Small line icons (components.md: Icons), 14px, stroked in the current text
 * colour so they follow both themes. Decorative: the control carries the
 * label (aria-label and a tooltip with its shortcut).
 */
function Icon({ children, size = 14 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** Responses: a speech bubble. */
export const ResponsesIcon = () => (
  <Icon>
    <path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" />
  </Icon>
);

/** Notes: a page with lines. */
export const NotesIcon = () => (
  <Icon>
    <path d="M3.5 2.5h9v11h-9zM5.5 5.5h5M5.5 8h5M5.5 10.5h3" />
  </Icon>
);

/** Add files: a paper clip. */
export const AttachIcon = () => (
  <Icon>
    <path d="M10.5 4.5 5.8 9.2a1.4 1.4 0 0 0 2 2l5-5a2.8 2.8 0 0 0-4-4l-5 5a4.2 4.2 0 0 0 6 6l4.2-4.2" />
  </Icon>
);

/** Open in editor: a square with an arrow out of it. */
export const EditorIcon = () => (
  <Icon>
    <path d="M9.5 2.5h4v4M13.5 2.5 8 8M12 9.5v3.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-8a.5.5 0 0 1 .5-.5H7" />
  </Icon>
);

/** Changes: plus over minus. */
export const ChangesIcon = () => (
  <Icon>
    <path d="M8 2.5v6M5 5.5h6M5 12.5h6" />
  </Icon>
);

/** Delete: a trash can. */
export const TrashIcon = () => (
  <Icon>
    <path d="M2.5 4.5h11M6.5 4.5v-2h3v2M4 4.5l.7 8.6a.5.5 0 0 0 .5.4h5.6a.5.5 0 0 0 .5-.4l.7-8.6M6.7 7v4M9.3 7v4" />
  </Icon>
);

/** A caret: points down while open, right while closed (a project or group in the sidebar). */
export const CaretIcon = ({ open }: { open: boolean }) => (
  <Icon size={12}>
    <path d={open ? 'M4.5 6.5 8 10l3.5-3.5' : 'M6.5 4.5 10 8l-3.5 3.5'} />
  </Icon>
);

/** Done or chosen: a check (a finished workflow step, a ticked menu item, setup done). */
export const CheckIcon = ({ size = 12 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" strokeWidth="1.75" />
  </Icon>
);

/** The Error status shape: a bold cross, drawn like the other status shapes. */
export const ErrorMarkIcon = () => (
  <Icon size={10}>
    <path d="M4 4l8 8M12 4l-8 8" strokeWidth="2.5" />
  </Icon>
);

/** A menu's chevron: a small down caret after a button's label (Group, Columns, ▾ menus). */
export const ChevronDownIcon = () => (
  <Icon size={10}>
    <path d="M4 6.5 8 10.5l4-4" />
  </Icon>
);

/** Switch to another agent: arrows both ways. */
export const SwitchIcon = () => (
  <Icon size={12}>
    <path d="M2.5 5.5h11M10.5 2.5l3 3-3 3M13.5 10.5h-11M5.5 7.5l-3 3 3 3" />
  </Icon>
);

/** More: three dots (a menu of further actions). */
export const MoreIcon = () => (
  <Icon>
    <path d="M3.5 8h.01M8 8h.01M12.5 8h.01" strokeWidth="2.25" />
  </Icon>
);

/** Add: a plus (New profile, Add project). */
export const PlusIcon = () => (
  <Icon>
    <path d="M8 3v10M3 8h10" />
  </Icon>
);

/** Close: a cross (a tab's ×). */
export const CloseIcon = ({ size = 14 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
  </Icon>
);

/** A read-only document: a page with a folded corner (the workflow's status file tab). */
export const DocumentIcon = () => (
  <Icon>
    <path d="M4 2.5h5l3 3v8H4zM9 2.5v3h3M6 8.5h4M6 11h4" />
  </Icon>
);

/** Overview: three columns, the Board. */
export const BoardIcon = () => (
  <Icon>
    <path d="M2.5 3.5h3v9h-3zM6.5 3.5h3v6h-3zM10.5 3.5h3v7.5h-3z" />
  </Icon>
);

/** Terminal: a prompt and a cursor. */
export const TerminalIcon = () => (
  <Icon>
    <path d="M3 4.5 6.5 8 3 11.5M8 11.5h5" />
  </Icon>
);

/** Home: a house. */
export const HomeIcon = () => (
  <Icon>
    <path d="M2.5 7.5 8 3l5.5 4.5M4 6.5v6.5h3v-3.5h2V13h3V6.5" />
  </Icon>
);

/** The Guide: a question mark in a circle. */
export const HelpIcon = () => (
  <Icon>
    <circle cx="8" cy="8" r="6.25" />
    <path d="M6.25 6.25a1.75 1.75 0 1 1 2.6 1.53c-.5.28-.85.62-.85 1.22v.25M8 11.25v.01" />
  </Icon>
);

/** Details: an i in a circle (a Board card's ⓘ). */
export const InfoIcon = () => (
  <Icon>
    <circle cx="8" cy="8" r="6.25" />
    <path d="M8 7.25v4M8 4.75v.01" />
  </Icon>
);

/**
 * Flag (spec §6.7): a pennant on a pole; filled for a flagged workspace,
 * outlined for Flag… in the workspace header. 12px on cards and rows.
 */
export const FlagIcon = ({ filled = true, size = 14 }: { filled?: boolean; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M4 14V2.5" />
    <path d="M4 2.75h8.5l-2 3.25 2 3.25H4z" fill={filled ? 'currentColor' : 'none'} />
  </svg>
);
