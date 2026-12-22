# Tasks across repositories

Some tasks change more than one repository: an API and the app that calls it, a service and a shared library. A workspace can span several projects of the same profile. Each repository gets its own worktree, all on the same branch, and one agent works across all of them.

## Creating one

In [New workspace](new-workspace), tick the other projects under **Also in**. Each shows the base branch it starts from: its own project's base. The project you started from is the **primary**: the workspace lives under it, and the agent starts in its worktree.

- The branch name must be free in every repository, locally and on each remote. With **Existing branch**, a repository that has the branch checks it out, and one that doesn't gets it as a new branch from its own base; see [From an existing branch](new-workspace#from-an-existing-branch).
- Each worktree goes where its project's worktree setting says. See [Where worktrees go](worktrees).
- {{app}} remembers which projects you ticked, per project, and ticks them again next time ("Last used with …").

Only projects of the same profile can be linked, so one task never mixes accounts.

Only link repositories you trust. {{app}} marks every repository of a workspace as trusted before the agent starts or is given a new one, so the agent doesn't ask, and their `CLAUDE.md`, rules and skills load. New workspace and **Link another repository…** say so under the list.

## Setup in each repository

Every repository runs its own `.worktreeinclude` copy and its own setup, in its own worktree, each in a **Setup · <repo>** tab. They run at the same time, and the agent starts once all of them have passed.

If one fails, the workspace shows **Setup failed in <repo>**, opens that Setup tab, and marks the repository's chip with **✕**:

- **Retry** runs setup again only where it failed, then starts the agent.
- **Start Claude anyway** starts the agent with every repository.
- **Delete…** deletes the workspace.

The workspace has one block of ports, shared by all its repositories. Teardown runs in each repository, all at the same time, when the workspace is deleted.

## One agent for all of them

The agent starts in the primary's worktree and is given each other worktree as an additional folder (`--add-dir`), so it can read and edit all of them. Their `CLAUDE.md` files and `.claude/rules` load too, and so do their skills.

Every terminal of the workspace gets the workspace's variables, describing the primary, plus one more:

| Variable | Value |
| --- | --- |
| `{{env:WORKTREE_PATH}}` | The primary's worktree |
| `{{env:LINKED_WORKTREES}}` | The other worktrees, separated by `:` |

## The workspace view

The header shows the primary repository's chip in full: its name, **primary**, `branch ← base`, unpushed commits and a failed setup; hover it for its worktree path. The branch is shown only there, since every repository of the workspace is on it. Each linked repository follows on the same line as a chip with just its name, and a mark for anything that needs you: **✕** when its setup failed, **◌** while its setup runs, **PR** (coloured by its state) when it has a pull request. If they don't all fit, the rest go under **+n more**, which lists them.

![A workspace across three repositories: web-app's chip in full, marked primary, with its branch and base, then the linked api-service and shared-ui by name.](images/linked-workspace.webp)

- **Hover a linked chip**, or move to it with <kbd>Tab</kbd>, to see its branch and base branch (each repository has its own base, for example `master` in one and `dev` in another), its worktree folder, its setup and its pull request.
- **Click it**, or press <kbd>↵</kbd>, for its menu: **Open in editor** (that repository, in its project's editor), **New shell in <repo>**, **{{reveal}}**, **Show in Changes** (the Changes panel, at that repository's section) and **Unlink <repo>…**. The sidebar shows a **+n** after the workspace's title, and every linked project lists the workspace too, as a muted `↗` row that opens it, and counts it as `↗ n` on its row ([The sidebar](sidebar#the-counts-on-a-project)).

**Open in editor** in the tab bar opens the primary repository; the **▾** next to it has **Open all…**, which lists every repository with the editor it will use. Untick the ones you don't need. Repositories on VS Code (or Cursor) open together in one window; each repository on another editor gets its own, and more than three windows ask first. See [Open in editor](open-in-editor#open-all).

The **+** after the terminal tabs asks which repository the new shell is for; <kbd>{{key:newShell}}</kbd> opens one in the primary.

## Linking and unlinking

The workspace's **⋯** menu has:

- **Link another repository…**: pick one of the profile's other projects. {{app}} adds its worktree on the workspace's branch, copies its `.worktreeinclude` files and runs its setup. Then either **Link and restart Claude** (once its setup has passed, the agent restarts with every folder and the conversation continues), or **Link only** (the agent keeps running and works in the new folder too, without asking). Either way {{app}} lists the new worktree in `.claude/settings.local.json` of the primary's worktree, which a running agent picks up at once; that file is kept out of `git status` through the repository's `info/exclude`, never its `.gitignore`. Unlinking takes the worktree off that list again.
- **Unlink <repo>…**: deletes that repository's worktree, with the same checks as deleting a workspace, and closes its Setup and Shell tabs. A running agent restarts without it; the conversation continues. The primary can't be unlinked.

## When the agent links one itself

Mid-task, the agent may find that another repository needs a change too. With **Let the agent add others when needed**, ticked in [New workspace](new-workspace#also-in) (it is unless you untick it), the agent can link it itself. At start, the agent is told which other projects of the profile it could link, with their folders and base branches, and to run `{{cli}} link <name>` only when the task requires changes there, rather than create worktrees or edit their main checkouts. The workspace's own repository stays the agent's main one and its working folder. The result is the same as **Link another repository…**: the worktree on the workspace's branch, its `.worktreeinclude` files, the task file and its setup.

The repository shows up like any other linked one: a chip in the header, **+n** in the sidebar and on the Board, a section in the Changes panel and a card in Delete workspace. Its chip's tooltip says **Added by Claude**. If you're looking at the workspace, a line in its header says **Claude added <repo>** with its folder, until you close it with **×**; anywhere else, a notice at the top of the window says **Claude linked <repo> to <task>**. You can unlink it as any other.

To change your mind for one workspace, use **Let Claude Add Repositories** in its **⋯** menu; the agent follows it from its next start or `/clear`. With it off, the agent isn't told about the other projects, and if it runs `{{cli}} link` anyway, it's refused and told to ask you.

- The agent asks you first: **Do you want to proceed?** before it runs `{{cli}} link` (or calls the app's helper to link directly), in every permission mode, auto mode included. Choose **Yes** to link, **No** to keep the workspace as it is. To let the agent link without asking, turn off **Ask before an agent links a repository** in [Edit profile](edit-profile); it applies the next time the agent starts in a workspace.
- `{{cli}} link` answers once the repository's setup has finished, so the agent starts working there only when it's ready. If the setup fails, the repository stays linked, the agent is told the setup failed, its **Setup · <repo>** tab shows why, and the workspace offers **Retry** once you have fixed the cause.
- The agent keeps running and can edit the new worktree right away. If the agent asks before every edit, the first edit there asks once; choose **Yes, and always allow access to …** to allow the folder for the rest of the session. The next time the agent starts, the folder is added as for any linked repository.
- The agent can link only projects of this profile, nothing outside them. When you run `{{cli}} link` yourself, `<name>` can also be a path to a repository: if it isn't a project yet, it's added to this profile first. A repository of another profile is refused.
- You can run the same command in any of the workspace's terminals; `{{cli}} projects` lists the profile's projects and which are already in the workspace. Outside a workspace, `{{cli}} link` is refused.

## Finishing

The [Changes panel](finishing-work) has a section per repository, each with its own commit message (it starts as `ID: title`; edit it as you like), its own **Commit → Push → Create PR** and its own PR badge. **Ask Claude to write it** in a section asks the agent to write the message and commit in that repository only. When the agent opens a pull request, it's told about the other repositories and their PRs, so each PR mentions the others. A section whose branch has no commits of its own says **No commits of its own** instead of Create PR.

To open them all at once, use **Create n PRs** at the top of the panel. It opens a pull request in every repository with commits of its own and no pull request yet, and skips the others:

- Commit first: while one of them has uncommitted files, the button says where.
- It pushes the ones with unpushed commits first. If a push fails, it stops there and says which were pushed.
- Repositories with a [PR create command](finishing-work#pr-commands) run it, each in its own worktree, with its own base branch in `${{env:BASE_BRANCH}}`.
- The rest go to the agent in one message: each repository with its folder and base, and the pull requests that are already open. The agent opens them and links them to each other, so each pull request lists the others.

A line under the panel's header says what was pushed, each command's output, what the agent was asked and what was skipped. Each repository's PR then shows on its chip in the header (the primary's too), in its section of the panel with its own **View PR**, and on [Home](home), where **View PRs** lists them all.

To [merge locally](finishing-work#merge-into-your-local-base) instead, each repository merges into its own base. A section's **Merge into main** merges that repository only. **Merge n into their bases**, under the panel's header, merges all of them, and so do **Merge into bases** on Home and **▾ › Merge into bases (local)** next to **Merge all PRs** in the workspace header. Repositories that can be fast-forwarded are merged at once; the rest go to the agent in one message, naming each repository's folder. The strip under the header shows how far it got, such as **Rebasing for merge… · 1 of 2 merged**, and each section shows its own outcome. If one is refused (say, a main checkout with changes), nothing is merged anywhere. If the agent's rebase fails in one repository, the others stay merged, and pressing Merge again does only the rest.

The workspace counts as merged once every repository with commits is merged; then it offers to delete itself.

## Merging every pull request

When the pull requests have to land together, **Merge all PRs** in the workspace header merges each repository's pull request into its base on the host (GitHub, say), one after another. Nothing is merged on your machine. It needs a PR status command and a PR merge command: **Use GitHub CLI** in the project view sets both with `gh` (see [PR commands](finishing-work#pr-commands)).

The button is enabled once every repository has a pull request. It first checks every repository at once, and lists them in the order they'll merge: the primary first, then the others in the order they were linked. Move rows up or down to change it, for example infrastructure before the services that need it. Each row says what's in the way, in plain words:

- uncommitted files, commits not pushed, or commits on the remote branch you haven't pulled;
- a draft, a closed pull request, or one into another base branch;
- conflicts, checks still running or failed, a review missing.

Fix those and press **Re-check**; **Merge** stays disabled until every row passes. Checks still running count as not ready: there's no automatic merge when they pass, so check again later. Each row also has its merge method (squash, else a merge commit, else rebase, whichever the repository allows), and **Delete remote branch after merge** is ticked.

Merging goes in that order, checking each pull request once more just before. **The first failure stops it**: the rest are skipped, and the ones already merged stay merged. A merge on the host can't be undone from {{app}}, and the dialog says so before you confirm. The report shows what merged (with its commit), what failed and why, and what was skipped. Fix the cause and run it again: pull requests merged already are skipped. Once all are merged, the workspace shows Merged and the dialog offers **Delete workspace…** to clean up the worktrees; nothing is deleted on its own.

From a terminal of the workspace, or by the agent, `{{cli}} merge` asks for the same: it prints the checks, then asks {{app}} to merge. **Nothing merges until you press Merge in {{app}}**: the window comes to the front with the Merge all PRs dialog open, saying who asked ("Requested from the command line by the agent in …"), with the order and methods asked for, which you can still change. Merge, and the command line prints the report; Cancel, and it says "Not confirmed". After 10 minutes without an answer the request expires. `--yes` only skips the question in the terminal (the agent needs it), never the click in {{app}}. `--order infra,api` merges those first, `--method api=rebase` picks a method, `--keep-branch` keeps the remote branches. Claude Code also asks you before the agent runs it.

If a merge command fails after the host merged the pull request (a clean-up step of its own, say), {{app}} checks the pull request again: when it's merged, it counts as merged, with a warning under its row, and the rest go on.

## Deleting

[Deleting the workspace](delete-workspace) removes every worktree, with one card per repository and its own **Also delete the local branch**. [Removing a project](remove-project) that is linked into another project's workspace deletes only its worktree there; the workspace stays.
