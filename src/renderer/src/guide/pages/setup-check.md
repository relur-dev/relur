# The setup check

Each profile has a setup check with a block for each of its [agents](agents). Claude Code has three rows: **Claude Code installed**, **Signed in** and **Ready**; Antigravity has the first two. A row waits until the one above it passes. **The profile is ready once one agent is**; the others can wait. The check runs when the app starts, when you create the profile, after an install or sign-in finishes, and again when an agent can't start. To run it yourself, right-click the profile tab and choose **Check setup**, or click **Check setup** in [Edit profile](edit-profile).

## When a row needs action

| Row | What it means | What to do |
| --- | --- | --- |
| Claude Code installed | `claude` isn't on your login shell's PATH | Pick one of the official install commands, click **Install**, then **Check again**. If `claude` still isn't found afterwards, the check shows the `export PATH=…` line to add to your shell's startup file |
| Signed in | This profile's folder has no login | Click **Sign in**, finish in the browser, then **Check again** |
| Antigravity installed | `agy` isn't on your login shell's PATH | Click **Install**, which runs Google's install command, then **Check again** |
| Signed in, for Antigravity | This computer has no Antigravity login | Click **Sign in** and follow the terminal: it opens the browser, and may ask you to paste a code back |
| Ready | Claude Code would use a different folder than the profile's | Remove `CLAUDE_CONFIG_DIR` from your shell's startup file, then **Check again** |

Install and sign-in run in a visible terminal in the check, so you see exactly what runs.

## While no agent is ready

Opening a project or workspace of that profile, **New workspace** or **Start Claude here** shows the setup check instead, titled **Finish setting up <profile> to open <workspace or project>** (or **to open New workspace**, **to start Claude**). When an agent is ready, what you asked for opens: the project or workspace, the New workspace dialog, or the agent in the view you asked from. A warning with **Set up** sits in the status bar; clicking it opens the check.

When one agent is ready and another isn't, everything opens. New workspace offers the ready one, with **Set up** next to what the other is missing. The sidebar and the Home terminal still work. When you come back to the app, a check that hasn't passed runs again.

:::tip
<kbd>{{key:checkAgain}}</kbd> runs the check again.
:::
