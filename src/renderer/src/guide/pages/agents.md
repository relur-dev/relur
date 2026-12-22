# Agents

A profile always has Claude Code. It can have Antigravity CLI (`agy`) too. Each workspace has one agent at a time, and you can switch it.

## Adding Antigravity

Install `agy` and sign in once by running it in a terminal. Then open **Edit profile** and turn on **Use Antigravity CLI in this profile too**. The line below says whether it is installed and which account it uses. **New workspaces start with** sets the default; New workspace has an **Agent** field to choose another.

Antigravity keeps one login per computer, not one per profile. Every profile that uses it shares that account.

## Switching

Open the workspace menu (**⋯** in its header) and choose **Switch to Antigravity…** or **Switch to Claude…**. The current agent stops and the other starts in the same worktree, on the same branch. An agent in the middle of a turn has to finish or be interrupted first.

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
- **Start Claude here**, the task lookup and **Set up from my skills** always use Claude Code.
