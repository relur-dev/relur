# Product

<!-- impeccable:product-schema 1 -->

The product's name comes from `src/shared/brand.ts` only (`npm run check:name` fails on it anywhere else outside `docs/`), so this file calls it "the app".

## Platform

web

(An Electron desktop app for macOS 13+ and Linux; the interface is a React + Tailwind renderer, so design work treats it as web. Native affordances that matter: the macOS menu bar and Dock badge, system notifications, native folder pickers, Linux desktop entry.)

## Users

Two primary audiences, weighted equally:

- **Individual developers** who already use Claude Code and run several tasks at once, often keeping a personal and a work Claude account apart.
- **Developers in a team** who bring shared skills and workflows, start tasks from ticket ids (`ABC-142`), approve at workflow gates, and open pull requests across several repositories.

Both are in the same situation: three or more Claude Code sessions in flight, attention switching between them, and the recurring question "which one is waiting for me?"

## Product Purpose

Run many Claude Code sessions side by side, each in its own git worktree, branch and session, and know exactly when one needs you. Then review the diff and ship it (commit, push, pull request, or merge into the local main) without leaving the app.

Success: the user starts the next task while the last one works, never loses track of a waiting session, and never has two sessions step on each other's files.

## Positioning

It *is* the official, unmodified `claude` in a real terminal; the app only adds what's around it: a worktree per task, a live status for every session, separate accounts per profile, and a panel to review and ship. Local-only, with no telemetry, accounts or stored credentials. An independent open-source project (MIT), not affiliated with Anthropic.

## Operating Context

- Lives next to the user's editor (VS Code, Cursor, JetBrains, Zed or their own), git host (GitHub, GitLab, Bitbucket) and terminal; a `add` command line tool adds projects from any terminal.
- Long-running: sessions work for minutes, so the user is often elsewhere and comes back on a notification or Dock badge.
- Uses the user's existing Claude Code config folder per profile (login, settings, skills, plugins, MCP servers, connectors); writes nothing into it or into repositories.

## Capabilities and Constraints

**Terminology** (use these words): profile, project, workspace (one task = one worktree + branch + Claude session), Home, Board, the five columns Working, Idle, Needs you, Ready to ship, Merged; Quick reply, Notes, Changes panel, Responses panel, Guide, gate, flag.

**Capabilities:** Board of all workspaces with cards that move by themselves (never dragged between columns; only Drop to delete); answering Claude from a card; Notes queued for when Claude finishes; dropping files into the prompt; diff review with commit, push, create PR and merge into main; workspaces from existing branches or PR URLs; tasks across several repositories; per-profile/project skills and workflow steppers with approval gates; ticket title lookup; Markdown responses with copy; in-app Guide; update check (opt-in).

**Non-negotiable for design work (confirmed):**
- **Status at a glance.** Which session needs you must read instantly, on the Board, in the sidebar, the Dock badge and notifications.
- **The real terminal stays visible.** The unmodified Claude Code TUI remains visible and central; the app frames it, never replaces or hides it.

**Current rules from the spec** (`docs/SPEC.md` is the source of truth for behaviour; `docs/components.md` for component details): the terminal owns focus by default and only dialogs and ⌘K take it; light and dark themes via View → Appearance; fonts are bundled and nothing loads from the network. These were not marked as fixed for a redesign; changing any of them means updating the spec and Guide.

## Brand Commitments

- **Visual register (chosen 2026-12-18 for the redesign):** the category standard on purpose, executed without quirks: a modern developer tool at the craft level of Linear, Raycast and Zed. Light and dark both.
- **Voice:** keep it as it is: plain, short, precise and literal ("Needs you", "Ready to ship", "Drop to delete"). A calm tool; no jokes, no hype.
- Name, slug and related identifiers live only in `src/shared/brand.ts`.
- App icon at `build/icon.png`.
- Must say it's independent and not affiliated with Anthropic wherever that's relevant; Claude and Claude Code are Anthropic's trademarks.

## Evidence on Hand

- `README.md`: positioning, feature list, FAQ.
- `docs/images/`: README screenshots in light and dark, and `demo.gif`.
- In-app Guide pages: `src/renderer/src/guide/pages/`.
- No testimonials, user counts, benchmarks or press: don't invent any.

## Product Principles

1. **Attention is the scarce resource.** Every surface answers "what needs me, and what can wait" before anything else.
2. **Frame, don't replace.** Claude Code is shown as it is; the app's value is the structure around it.
3. **Nothing by accident.** Destructive or outgoing actions (delete, send, push, merge) always pass through an explicit confirmation or Enter.
4. **Local and honest.** No telemetry, no hidden network traffic, no credentials stored; say plainly what the app does.
5. **Keep work apart.** Tasks, branches and accounts never bleed into each other.

## Accessibility & Inclusion

The spec currently requires every text, status, diff and profile color to read at 4.5:1 on all six surfaces in both themes (focus ring and terminal cursor 3:1), checked by `src/renderer/src/styles/theme.test.ts`; keyboard focus shown with `:focus-visible`; reduced motion respected (no card tilt, no animated unfold). Every status has a glyph and a label as well as a color (§10.2), and profile colors are kept apart from the status colors.
