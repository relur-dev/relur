# The status line

The status line is the line of information at the bottom of an agent's screen, below where you type. The agent draws it by running a command and showing what that command prints.

## Why {{app}} uses it

When an agent runs in a workspace, {{app}} sets its status line to its own small helper. The agent hands that helper your plan's usage, which {{app}} shows in [Plan usage](plan-usage); from Antigravity, {{app}} also learns there whether it's working or waits for you. Your agent's settings are not changed; this only applies to sessions {{app}} starts.

## Your own status line

- **Antigravity:** nothing to set. If you customized its status line, it still shows.
- **Claude Code:** most people never set it. Leave **Claude Code's status line command** in [Edit profile](edit-profile) › General empty, and the status line shows nothing extra. If you customized it (the `statusLine` setting in your Claude settings file), paste that command into the field. The helper then runs your command and shows its output, so your own status line still appears in {{app}}'s sessions.

:::note Why {{app}} doesn't read it for you
{{app}} never reads Claude Code's settings files, so it can't copy the command itself.
:::
