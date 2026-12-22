# What {{app}} is

{{app}} runs several coding agents side by side: Claude Code and Antigravity CLI. Each task gets its own copy of the repository, a git worktree, on its own branch, so tasks never get in each other's way.

## How it works

- You add a git repository as a project, or have {{app}} create or clone one.
- For each task you create a workspace. {{app}} makes a worktree and a branch for it, prepares it, and starts the [agent](agents) you chose there.
- While it works, you start the next task, or answer the one that needs you. The sidebar and [Home](home) show which.

Every session is the agent's regular command (`claude` or `agy`), running in a terminal you can see. {{app}} adds nothing to the agent's own settings, and nothing to your repository that git tracks. It has no telemetry or accounts; see [Updates and privacy](updates).

## Accounts

Profiles keep accounts apart: a Work profile and a Personal profile each have their own agents and their own Claude login, and a repository belongs to one profile only. See [The three building blocks](building-blocks).

## Using this Guide

Buttons and messages name the workspace's agent. This Guide shows them with Claude, such as **Start Claude**; in a workspace with Antigravity the same button says **Start Antigravity**.

Open it from the **Guide** tab, the Help menu or <kbd>{{key:guide}}</kbd>, from anywhere. <kbd>{{key:guideSearch}}</kbd> searches every page; <kbd>Esc</kbd> clears the search, and a second <kbd>Esc</kbd> returns to the page. The **?** buttons next to settings open the page at the matching section, and **← Back** <kbd>{{key:guideBack}}</kbd> returns to where you were.
