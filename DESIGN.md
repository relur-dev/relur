---
name: The app
description: Parallel Claude Code sessions, each framed by its worktree, with one loud signal for what needs you.
colors:
  chrome: "oklch(0.945 0.003 280)"
  canvas: "oklch(0.965 0.002 280)"
  surface: "oklch(0.982 0.0015 280)"
  term: "oklch(0.995 0.001 280)"
  raised: "oklch(1 0 0)"
  selected: "oklch(0.925 0.006 280)"
  line: "oklch(0.9 0.004 280)"
  line-strong: "oklch(0.84 0.006 280)"
  fg: "oklch(0.21 0.006 280)"
  fg-muted: "oklch(0.42 0.008 280)"
  fg-subtle: "oklch(0.5 0.008 280)"
  on-fg: "oklch(0.985 0.002 280)"
  accent: "oklch(0.52 0.21 280)"
  accent-hover: "oklch(0.47 0.2 280)"
  on-accent: "oklch(1 0 0)"
  accent-fg: "oklch(0.5 0.21 280)"
  focus: "oklch(0.56 0.2 280)"
  hover: "oklch(0.3 0.02 280 / 0.06)"
  band: "oklch(0.3 0.02 280 / 0.04)"
  band-strong: "oklch(0.3 0.02 280 / 0.07)"
  st-permission: "oklch(0.51 0.125 62)"
  st-input: "oklch(0.52 0.19 355)"
  st-approval: "oklch(0.5 0.17 318)"
  st-error: "oklch(0.52 0.19 27)"
  flag: "oklch(0.48 0.1 195)"
  needs-bg: "oklch(0.965 0.028 75)"
  needs-input-bg: "oklch(0.962 0.022 355)"
  diff-add: "oklch(0.47 0.12 150)"
  diff-del: "oklch(0.5 0.17 25)"
  scrim: "oklch(0.2 0.01 280 / 0.32)"
typography:
  title-xl:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: "26px"
  title-lg:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: "20px"
  prose:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
  control:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "19px"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
  meta:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: "15px"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
  kbd:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: "14px"
rounded:
  xs: "3px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
spacing:
  step: "4px"
  row: "28px"
  control-sm: "24px"
  control-md: "28px"
  control-lg: "30px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "28px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    textColor: "{colors.fg}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "28px"
  button-ghost:
    textColor: "{colors.fg-muted}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "28px"
  button-danger:
    backgroundColor: "{colors.st-error}"
    textColor: "{colors.on-fg}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "28px"
  icon-button:
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.sm}"
    size: "24px"
  input:
    backgroundColor: "{colors.term}"
    textColor: "{colors.fg}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "30px"
  sidebar-row:
    textColor: "{colors.fg}"
    rounded: "{rounded.md}"
    padding: "0 8px"
    height: "28px"
  sidebar-row-selected:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.fg}"
  board-card:
    backgroundColor: "{colors.raised}"
    rounded: "{rounded.lg}"
  dialog:
    backgroundColor: "{colors.raised}"
    rounded: "{rounded.xl}"
  menu:
    backgroundColor: "{colors.raised}"
    rounded: "{rounded.lg}"
    padding: "4px"
---

# Design System: The app

Frontmatter values are the light theme. Dark values live on `[data-theme="dark"]` in `src/renderer/src/styles/theme.css` and are listed below. Component sizes, states and keyboard behaviour are in [docs/components.md](docs/components.md); behaviour is in [docs/SPEC.md](docs/SPEC.md) §6. This file is the short version for someone adding a screen.

## Overview

**Creative North Star: "The Quiet Frame"**

The app frames the real Claude Code terminal and stays out of its way. Everything structural (tabs, sidebar, headers, Board columns) is a cool near-neutral grey, separated by hairlines and small steps in lightness, so the chrome never competes with the terminal. Against that calm, the only loud thing on screen is what needs you: the amber, pink and violet status glyphs, the tinted Needs you column and the count badges.

It is the category standard on purpose, at the finish of Linear, Raycast and Zed: dense, keyboard-first, two themes of equal care, nothing decorative and no quirks. One violet accent marks the action to take next and where keyboard focus is; it is never a status.

**Key Characteristics:**
- Five layered neutral surfaces (hue 280) plus a selected tint, the same structure in light and dark.
- One accent for every profile; profile identity is a small coloured dot, never a theme.
- Status is colour plus a distinct shape plus a word, always.
- Inter at whole-pixel sizes for UI; JetBrains Mono for ids, paths, branches, counts and key hints.
- Shadows only on things that lift off the page: cards, menus, dialogs, the dragged card.

## Colors

A neutral grey world with one violet accent and a small, saturated status palette reserved for attention.

### Primary
- **Indigo Violet** (`accent`; light oklch(0.52 0.21 280), dark oklch(0.56 0.2 280)): the fill of the one primary button per view, native checkbox and radio ticks (`accent-color` on `html`), and, as `term-sel`, the terminal selection. Hover darkens to `accent-hover` (light 0.47 0.2 280, dark 0.52 0.2 280); text on it is `on-accent` (white in both).
- **Violet Text** (`accent-fg`; light 0.5 0.21 280, dark 0.71 0.15 280): the accent as text or icon where it must read at 4.5:1.
- **Focus** (`focus`; light 0.56 0.2 280, dark 0.72 0.15 280): keyboard focus rings, input focus borders, insertion lines and drop targets.

### Neutral
Surfaces, from the window frame inwards (light / dark):
- **Chrome** (0.945 / 0.165): profile tab strip, status bar.
- **Canvas** (0.965 / 0.18): sidebar, Board columns, panel headers, the active profile tab.
- **Surface** (0.982 / 0.195): headers and tab strips inside content, bars, segmented controls.
- **Term** (0.995 / 0.155): content area, terminal, input fields.
- **Raised** (1.0 / 0.215): cards, menus, dialogs, popovers.
- **Selected** (0.925 / 0.255): the selected row, file or pressed toggle.

All are oklch(L, chroma 0.0015–0.008, hue 280). Lines: `line` (0.9 / 0.27) for hairlines, `line-strong` (0.84 / 0.34) for control borders, menus and dialogs. Text: `fg` (0.21 / 0.955), `fg-muted` (0.42 / 0.78), `fg-subtle` (0.5 / 0.66), `on-fg` for text on an `fg` or error fill. Translucent tints that work on every surface: `hover` (6%), `band` (4%) and `band-strong` (7%) of a dark ink in light, of white in dark. `scrim` dims the window behind dialogs.

### Status (attention)
- **Permission Amber** (`st-permission`; 0.51 0.125 62 / 0.83 0.15 75): Claude needs permission. The most urgent colour; also every attention count badge.
- **Input Pink** (`st-input`; 0.52 0.19 355 / 0.77 0.15 355): waiting for input, a question, Unfinished.
- **Approval Magenta-Violet** (`st-approval`; 0.5 0.17 318 / 0.77 0.13 318): a workflow gate awaiting approval.
- **Error Red** (`st-error`; 0.52 0.19 27 / 0.72 0.18 25): errors and the danger button.
- **Flag Cyan** (`flag`; 0.48 0.1 195 / 0.8 0.1 190): a flagged workspace, kept apart from status and focus.
- **Needs you tints**: `needs-bg` (amber, 0.965 0.028 75 / 0.215 0.025 75) or `needs-input-bg` (pink) with a border mixed 35% from the status colour into `line`, on the Needs you column while it has cards, in the most urgent card's colour.
- Working is a neutral `fg-muted` spinner and Done a neutral `fg` dot: calm states stay grey.

### Diff, terminal and profiles
- `diff-add` / `diff-del` with translucent `-bg` tints for changed lines.
- The light terminal has its own 16 ANSI inks (`--term-ansi-0…15`), each 4.5:1 on `term`; dark keeps xterm's palette.
- Twelve profile colours (blue, sky, teal, green, olive, graphite, then deeper indigo, slate, petrol, pine, plum, charcoal; paler in dark), shown only as the profile's dot and the active tab's 2px top edge (`--color-profile`, set by `data-profile-color`).

### Guarantees (enforced by `src/renderer/src/styles/theme.test.ts`)
Every value comes from `theme.css`; a palette change that breaks one of these fails `npm run check`:
- In both themes, `fg`, `fg-muted`, `fg-subtle`, the four status colours, `flag`, `diff-add`, `diff-del` and `accent-fg` read at 4.5:1 or more on all six surfaces (chrome, canvas, surface, term, raised, selected).
- Text on fills reads at 4.5:1: `on-accent` on `accent` and `accent-hover`, `on-permission` on the amber and pink badges, `on-fg` on `st-error`, status and `fg-subtle` text on the Needs you tints, `fg` on terminal selection and diff tints.
- `focus` and the terminal cursor reach 3:1 on every surface.
- Status glyph colours (and the neutral `fg` / `fg-muted`) are at least 0.09 apart in OKLab; `accent` and `accent-fg` are at least 0.09 from every status colour and the flag; the flag is at least 0.09 from status, neutrals and focus; the twelve profile colours read on every surface and stay apart from each other and from the status colours.
- Light ANSI colours read at 4.5:1 on the terminal.

### Named Rules
**The One Loud Thing Rule.** Saturated colour on screen means "this needs you". Status colours, the Needs you tint and attention badges are for attention only; nothing decorative, structural or promotional uses them.

**The Accent Is Not a Status Rule.** The violet accent marks the next action and keyboard focus. It never signals a session state, and status colours never fill a button except `st-error` on a destructive one.

**The Shape Before Colour Rule.** Every status has its own glyph shape and a text label; colour is never the only signal.

## Typography

**UI Font:** Inter 4 (variable, bundled, optical sizing on), with `system-ui` fallback. Neutral and compact; hierarchy comes from weight and a small size step, not from size jumps.
**Mono Font:** JetBrains Mono 400/500/700 (bundled), for the terminal, task ids, project names in the sidebar, branches, paths, counts, elapsed times and key hints.

Nothing loads from the network. Sizes are whole pixels on a small scale (Tailwind `text-*` keys):

### Hierarchy
- **Title XL** (600, 20/26, `text-xl`): the project name on the project view.
- **Title LG** (600, 15/20, `text-lg`): workspace title, dialog title.
- **Prose** (400, 14px/1.6): long-form reading only: the Guide's article text and rendered Markdown (`.doc-markdown`).
- **Control** (500 on primary, 400 elsewhere; 13/19, `text-md`): buttons, tabs.
- **Body** (400, 13/18, `text-base`): the UI default.
- **Meta** (400, 12/16, `text-sm`): details, captions, secondary lines, mono ids and paths. The most used size.
- **Label** (500, 11/15, `text-xs`): status labels, badges, the sidebar's PROJECTS group label (uppercase, `tracking-wider`, `fg-subtle`).
- **Kbd** (mono 400, 11/14, `text-2xs`): shortcut hints inside controls, right-aligned, `fg-subtle` (70% opacity on an accent button).

Weights in use: 400, 500 (selected rows, primary buttons, labels), 600 (titles, column heads, unread Done). Bold 700 only in the Question glyph.

## Layout

- Spacing is Tailwind's 4px step. Rows and default controls are 28px (`h-7`); small buttons and icon buttons 24px; inputs and large buttons 30px.
- The window, direction A (spec §6): browser-style profile tabs on `chrome`; a 240px sidebar on `canvas` (208px below 900px window width) with Home, then projects and their workspace rows; content on `term`; a status bar on `chrome` at the bottom.
- The workspace view has a two-row header on `surface` (identity: id chip, title, actions; then branch line, workflow row), a 1px separator, then the tab strip and the terminal.
- Home and project views: a tab strip, a quick-actions row with the one primary button, then the Board's five columns (Needs you first) on `canvas` with cards on `raised`.
- Density is high and deliberate: it is an all-day tool glanced at between tasks. The terminal keeps focus by default; only dialogs and ⌘K take it.

## Elevation & Depth

Depth is tonal first: surfaces step in lightness and are separated by 1px `line` hairlines. Shadows appear only on things that are lifted:

**Shadow Vocabulary**
- **card** (`0 1px 2px oklch(0.2 0.01 280 / 0.05)`; dark `/ 0.3` black): Board cards.
- **overlay** (`0 8px 24px oklch(0.2 0.01 280 / 0.12)`; dark `0.45`): menus, popovers, drop pills.
- **dialog** (`0 24px 56px oklch(0.2 0.01 280 / 0.2)`; dark `0.6`): modal dialogs over `scrim`.
- **drag** (`0 10px 24px oklch(0.2 0.01 280 / 0.2)`): a dragged tab or card.

**The Flat Chrome Rule.** Bars, tabs, sidebar rows, columns and buttons have no shadow, and hover never adds one.

## Shapes

- Radii: `xs` 3px (kbd, checkbox, chips inside rows), `sm` 4px (icon buttons, id chips, small badges), `md` 6px (buttons, inputs, rows), `lg` 8px (cards, menus, panels, profile tab tops), `xl` 12px (dialogs, Board columns). Counts are `rounded-full` pills.
- Borders are 1px: `line` for separation, `line-strong` for controls, menus and dialogs. Dashed `line-strong` only for empty states.
- Active tabs merge into what they sit on (no bottom border); the active profile tab carries a 2px inset top edge in the profile colour.

## Components

Full specifications: [docs/components.md](docs/components.md). Shared classes: `src/renderer/src/ui/controls.tsx` (`button(variant, size)`, `iconButton`, `inputClass`, `labelClass`, `Kbd`).

- **Buttons.** Primary (accent fill), secondary (`line-strong` border), ghost (`fg-muted`, hover `fg`), danger (`st-error` fill, hover 87% opacity), danger-quiet (`st-error` text). Sizes sm 24, md 28, lg 30 (dialogs). Disabled is 40% opacity with no hover. A pressed toggle is `bg-selected border-line-strong text-fg` with `aria-pressed`.
- **Icon buttons.** 24px square (20px in dense rows), `rounded-sm`, `fg-muted` to `fg` on hover, with an `aria-label` and a tooltip carrying the shortcut.
- **Inputs.** `term` field, `line-strong` border, 30px; focus shows a `focus` border and a 3px halo at 35%; error a `st-error` border, `aria-invalid` and a message below. Native selects, checkboxes and radios follow `color-scheme`.
- **Icons** (`ui/icons.tsx`). Line icons on a 16-unit box, 1.5 stroke, round caps and joins, drawn in `currentColor`, 14px by default (12px check and caret, 10px chevron, 11–14px flag). Decorative (`aria-hidden`); the control carries the label. Close, more, check, caret and chevron are always these icons, never text glyphs.
- **Status glyphs** (`ui/StatusGlyph.tsx`). A 12px box, a shape per state: Working a rotating open ring (`fg-muted`), Permission a filled triangle, Input a hollow ring, Question a mono "?", Approval a filled diamond, Done a filled dot (`fg`), Exited a hollow square (`fg-subtle`), Error the drawn cross, Unfinished two bars. Each has `role="img"` and its state name as label.
- **Sidebar rows.** 28px, `rounded-md`, inset 6px; selected `bg-selected font-medium` with `aria-current`; status label on the right in its status colour.
- **Board.** Columns on `canvas`, `rounded-xl`; cards on `raised`, `rounded-lg`, `shadow-card`, hover `line-strong` border. The Needs you column takes the needs tint and border and a count badge while it has cards.
- **Dialogs and menus.** `raised`, `line-strong` border; dialogs `rounded-xl shadow-dialog` over `scrim`, menus `rounded-lg shadow-overlay p-1`. Most context menus are native.
- **Badges.** Attention counts: a 16px pill, `st-permission` fill, `on-permission` mono 11px semibold, hidden at 0.

### Interaction rules
- **Primary action:** at most one accent button per view (dialog, quick-actions row, panel footer): the thing to do next. Everything else is secondary or ghost.
- **Hover:** `bg-hover` (a translucent tint, so it shows on raised cards too); text may step from `fg-muted` to `fg`. No movement, no shadow change. 120ms `ease-out-quiet` (`cubic-bezier(0.2, 0, 0, 1)`).
- **Focus:** only on keyboard focus (`:focus-visible`), a 2px `focus` outline at 2px offset; inputs use the border and halo instead; cards a `focus` border plus a 1px ring.
- **Selection:** the selected row, file or pressed toggle is neutral `bg-selected`, not accent. A secondary "also open here" row uses `bg-band-strong`. Text selection uses `band-strong`; the terminal's uses `term-sel` (accent hue).
- **Motion:** colour transitions at 120ms; the working spinner (1.1s); nothing decorative. Reduced motion stops all animation and transition.

## Do's and Don'ts

### Do:
- **Do** take every colour from a `theme.css` token (`bg-raised`, `text-fg-muted`, `border-line`) and check both themes.
- **Do** add new text or status colours to `theme.test.ts` so the 4.5:1 and OKLab distance guarantees cover them.
- **Do** pair every status colour with its glyph shape and a word.
- **Do** keep one primary (accent) button per view, with its shortcut hint inside it.
- **Do** use `fg-subtle` mono `text-2xs` for key hints and the shared `Kbd`.
- **Do** use the line icons from `ui/icons.tsx` at 14px in `currentColor` for any new icon, drawn on the same 16-unit, 1.5-stroke grid.
- **Do** place a new surface on the existing layering: content on `term`, lifted things on `raised`, headers on `surface`.

### Don't:
- **Don't** use a status colour, the Needs you tint or an attention badge for anything that isn't asking for the user.
- **Don't** use the accent for status, selection of rows, decoration or a second primary button.
- **Don't** give profiles more than a dot and the active tab's top edge; profile colour never tints surfaces or buttons.
- **Don't** add shadows to chrome, rows, columns or hover states, or use hard offset shadows.
- **Don't** introduce sizes off the type scale (no fractional pixels), new radii, or raw hex, rgb or oklch values in components.
- **Don't** use text glyphs (×, ⋯, ✓, ▸) as icons, or emoji.
- **Don't** add uppercase eyebrows or kickers above titles; the sidebar's PROJECTS group label is the one uppercase label.
- **Don't** cover, restyle or replace the Claude Code terminal; the app frames it.
- **Don't** take focus from the terminal except in a dialog or ⌘K.
