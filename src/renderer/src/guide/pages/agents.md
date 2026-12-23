# Agents

{{app}} runs two agents: **Claude Code** (`claude`) and **Antigravity CLI** (`agy`). A profile uses one or both. Each workspace has one agent at a time, and you can switch it.

## Agents of a profile

You choose them when you [create a profile](create-profile), and change them any time in **Edit profile** › **Agents**. Each agent has a card with its account and whether it's installed and signed in:

- **Add** an agent the profile doesn't have. If it isn't installed or signed in yet, its setup opens right there.
- **Remove** one. That's refused while a workspace uses it, and for the last one.
- With two agents, choose which one new workspaces start with.

Claude Code can have an account per profile. Antigravity keeps one login per computer: every profile that uses it shares that account.

## In a new workspace

With both agents signed in, [New workspace](new-workspace) shows a button for each; click the one to use. With one there is nothing to choose. An agent that isn't ready isn't offered: the dialog says what's missing, with **Set up**.

## Switching

The button in the workspace's header, after the flag, names the agent at work, such as **Claude ⇄ Switch**. Click it to switch to the other one. The workspace menu **⋯** has **Switch to Antigravity…** or **Switch to Claude…** too. If that agent isn't signed in yet, both open its setup instead. The current agent stops and the other starts in the same worktree, on the same branch. An agent in the middle of a turn has to finish or be interrupted first.

The conversation itself doesn't move. Choose what the next agent gets:

- **Recent**: the latest three exchanges and the changed files. It can look up older ones.
- **Full history**: it is told to read the whole conversation, which costs more after a long one.
- **Summary**: the current agent writes a summary first. That is one more turn, and it may fail at a plan limit.
- **Nothing**: it starts fresh.

You can edit the first prompt before it is sent. {{app}} writes the handoff to `{{repoDir}}/` in the worktree, which git ignores.

Each agent keeps its own conversation. When you switch back, it goes on where it stopped and gets only what happened since.

## What works with Antigravity

- Status, notifications, sounds, resuming, suspending when idle, the Responses panel and plan usage work as with Claude.
- Your profile's skill sources load for the session. {{app}} gives Antigravity copies, so an edited skill shows after the agent restarts. The skill lists mark a skill that **uses Claude-only features**, such as subagents; it still loads, but may need changes.
- Antigravity reads `AGENTS.md`, not `CLAUDE.md`. To share rules, put them in `AGENTS.md` and write `@AGENTS.md` in `CLAUDE.md`.
- **Start Claude here** says **Start Antigravity here** when Antigravity is the profile's default.
- [Set up from my skills](workflows#set-up-from-my-skills) works with the profile's default agent. Antigravity gets the text of your skills and has no access to your files.
- A [task lookup](workflows#task-lookup) can ask either agent. Antigravity needs its own connector to your tracker: connectors you added in Claude don't reach it.
