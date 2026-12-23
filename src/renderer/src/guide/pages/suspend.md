# Suspending idle sessions

Every agent session holds memory: the agent itself, its MCP servers and the shells of its tools. With many workspaces open, most of them just wait. {{app}} can stop the agent in a workspace you haven't looked at for a while and start it again, with the same conversation, as soon as you open it.

## The setting

It's on for every profile: the agent is suspended after **10 minutes**. In [Edit profile](edit-profile) › General, **Suspend idle sessions** changes that to **5** or **30 minutes**, or turns it **Off**. It applies to the profile's workspaces and to the agent started with [Start Claude here](start-claude-here).

Before version 0.4.2 it was off unless you turned it on. Profiles that never changed the setting get 10 minutes after the update, and {{app}} says so once, in a bar at the top of the window: **Settings** opens Edit profile for the profile you're looking at, **OK** closes the bar. A profile where you chose a time, or Off, keeps it.

## When the agent is suspended

The agent is suspended once all of this has held for the whole time you chose. If one of them stops holding, the time starts again.

- **You aren't looking at it:** no window shows the workspace, in any of its tabs. A minimized or hidden window doesn't count.
- **The agent is waiting:** Done, Waiting for input, Awaiting approval, interrupted with <kbd>Esc</kbd>, or resumed and waiting at its prompt. Never while it's Working, asks for permission or has asked a question.
- **Nothing runs in the background:** no background command or agent of the agent's (the sidebar's **1 running** or **2 in background**). A dev server the agent started keeps the workspace running.
- **You haven't started typing:** text typed into the agent's prompt and not yet sent keeps it running until you send it with <kbd>↵</kbd>, a prompt or a command such as `/model`. Text you delete again (<kbd>⌫</kbd>, <kbd>Ctrl+U</kbd>, <kbd>Ctrl+C</kbd>, <kbd>Esc</kbd> <kbd>Esc</kbd> and the like) no longer counts, nor does moving the mouse over the terminal. {{app}} looks at the agent's prompt on the screen, so text that <kbd>↑</kbd> brings back from the history counts, and a prompt you emptied doesn't, however you emptied it.
- **There is a conversation to resume:** the agent saves its conversation when you send the first prompt. An agent you haven't sent anything yet keeps running, as there would be nothing to resume.
- **It isn't kept running:** see below.

Suspending stops the agent and everything it started, as quitting does. The workspace keeps its state, so a Done workspace is still Done.

## Opening it again

Opening a suspended workspace, from the sidebar, Home or a notification, resumes the agent at once, with its conversation. The terminal shows **Resuming…** until the agent is ready, which takes a second or two.

Keys you type while it resumes aren't sent: the terminal says **Keys you type now aren't sent**. Type again once the agent is ready. Holding them back would be riskier: a starting agent can ask its own questions, where a held <kbd>↵</kbd> would answer without you seeing them.

Buttons that type into the agent, such as **Continue**, a gate's answer or a [quick reply](home#quick-reply) on Home's Board, resume it first and type once it's ready.

## What a resume keeps and what it doesn't

| | After a resume |
| --- | --- |
| The conversation | Kept, printed again in the terminal |
| Permission mode you switched with <kbd>{{mac}}⇧⇥{{/mac}}{{other}}Shift+Tab{{/other}}</kbd> | Given back. A switch made since the agent's last action isn't known yet and is lost |
| Model you switched with `/model` | Given back |
| MCP servers | Started again. Anything a server held only in memory, such as a browser it was driving, is gone |
| Background commands and agents | Never affected: the agent isn't suspended while any runs |
| The agent's own shell | Starts in the workspace folder again; a `cd` or exported variables from earlier are gone |
| Approvals you gave "for this session" | Asked for again |
| A prompt you were typing | Never lost: the agent isn't suspended while you have unsent text |

With Antigravity, only the conversation comes back: choose its mode and model again.

The permission mode and model are given back only to a suspended session. After quitting {{app}}, the agent starts as described in [Quitting and resuming](resume).

## Keeping a workspace running

Right-click a workspace in the sidebar and choose **Keep Claude Running**. Its agent is then never suspended, whatever the setting says. Choose it again to remove the checkmark. For a workspace whose MCP servers hold something you don't want to lose, this is the way.

For the agent started with **Start Claude here**, right-click its tab in the project view. That choice is remembered for the project.

## Where it shows

- **Sidebar:** the workspace keeps its status glyph and shows **Suspended**. Hover it: "Suspended to save memory; resumes when you open it".
- **Board:** **Suspended** on the workspace's card, on Home and in the project view.
- **Start Claude here** tabs: **Suspended** after the name.
- **Memory:** a suspended session uses none and isn't counted. The panel that opens from the status bar's **Memory** lists the suspended sessions by name, in every profile (with the profile's name when it isn't the one shown), and the project view says how many. See [Memory](memory).

![The card of ABC-133 on api-service's Board: Done (unread), then Suspended.](images/suspended-workspace.webp)

## Why one isn't suspended

Point at the **ⓘ** on a workspace's card on the Board, on Home or in the project view, or click it. While its agent runs, its details say why it isn't suspended, for example "Not suspended: a draft in the prompt", or when it will be: "Suspended in 3 min if it stays idle". The reasons are the conditions above: shown in a window, the agent isn't idle, background work running, a draft in the prompt, no conversation yet, Keep Running is on.

{{app}}'s log, `app.log` in its settings folder, has a line each time a session's clock starts, starts again (with the reason), and when it is suspended or resumed.

## When {{app}} starts

With the setting on, {{app}} doesn't start the agent in every workspace where it was running. It starts only the workspace you're looking at and those whose interrupted work it [continues](resume#continuing-it); the others start suspended and resume when you open them. With the setting Off, every one starts.
