# Finishing work

{{app}} helps you commit, push and open a pull request, then shows when it's merged. If you merge locally instead, **Merge into main** fast-forwards your local base branch to the workspace's branch, after bringing your local main up to date with the remote's, and with the agent rebasing it first when main has moved on. It never pushes.

## The Changes panel

**Changes** at the right of the tab bar, or <kbd>{{key:changes}}</kbd>, shows what the workspace changed against its base branch, in two groups:

- **Committed**: commits since the branch left the base.
- **Uncommitted**: staged, unstaged and new files.

Pick a file to see its diff, read-only. **Unified** and **Side by side** above the diff choose how it's shown; the choice stays for every workspace, also after a restart. Side by side needs room: in a narrow panel the diff stays unified and says so, until you widen the panel or use Full view. <kbd>↑</kbd> <kbd>↓</kbd> move between files; <kbd>Esc</kbd> goes back to the terminal.

![The Changes panel beside the agent's terminal: three uncommitted files, the diff of src/routes/login.ts with its added and removed lines, and the commit message with Commit 3 files below.](images/changes-panel.webp)

Drag the panel's left edge to make it wider or narrower; double-click the edge for the default width. The width stays after a restart. **Full view** in the panel's header, or <kbd>{{key:changesFullView}}</kbd>, gives it the whole workspace area, with the terminal hidden for the moment; **Side panel**, <kbd>{{key:changesFullView}}</kbd> or <kbd>Esc</kbd> puts it back.

### More room for the diff

The file list is as tall as its files, up to about five rows, and scrolls beyond that, so the diff gets the rest of the panel. Drag the line between the list and the diff to make the list taller or shorter; double-click it to go back to the default. Click the list's header, such as **Uncommitted · 3**, to collapse the list to one line: it then shows the file you're looking at, with **‹** and **›** for the previous and next file. Click the line to bring the list back. With the focus in the diff, <kbd>{{keys:changesFileStep}}</kbd> go to the previous and next file, collapsed or not.

In Full view the list is a column on the left and the diff fills the right; drag the line between them to change the column's width. The list's height, the column's width and whether the list is collapsed all stay after a restart.

To change a file, open it in your editor: **Open**, on a file's row when you hover or focus it, opens it at its first change; **Open in editor** above the diff opens it at the line you clicked in the diff, or at the first change. It uses the editor of the file's project. See [Open in editor](open-in-editor).

## Behind and conflicts

When the base branch has commits your branch doesn't, the panel says so above Commit: **↓12 behind origin/main**. If merging them would conflict, it adds **conflicts in 3 files** in amber (hover it for the files), and the workspace's header shows **Conflicts with main** until it's resolved; click it to open the Changes panel. This is common for a branch that has been open a while, such as a colleague's pull request.

**Ask Claude to merge main** asks the agent in the agent's tab to fetch the base, merge it into the branch, resolve the conflicts so both sides' changes keep working, run the project's checks and commit the merge. The agent is told not to rebase or force-push: others may have the branch, and its pull request would lose its history. {{app}} fetches the base by itself about once a minute while you look at the panel. Seeing the conflicts needs git 2.38 or newer; with an older git, only how far behind the branch is shows.

## Commit, Push, Create PR

The panel's bottom shows one step at a time:

1. **Commit**, while there are uncommitted files: the message starts as `ID: title` (the title alone without an id). **Commit n files** commits everything. **Ask Claude to write it** asks the agent in the agent's tab to write the message and commit.
2. **Push**, while there are unpushed commits: **Push n commits to <remote>** sends the branch to the remote; a branch that tracks one on the remote, like one from [an existing branch](new-workspace#from-an-existing-branch), goes to that one. If the remote's branch has commits yours doesn't (someone else pushed), the push is refused and the panel offers **Ask Claude to merge origin/<branch>**: the agent merges them in and pushes. If git has no credentials for the remote, you get an explanation instead of a password prompt: set up a credential helper, an SSH key or a CLI login like `gh auth login`, and push once from a Shell tab. A push that gets no answer gives up after 2 minutes.
3. **Create PR**, once the branch is pushed and no pull request is known: **Create PR** runs your [PR create command](#pr-commands); without one, **Create PR with Claude** asks the agent in the agent's tab to open the pull request. For a branch that was there before the workspace, the agent is told it may have a pull request already, and to tell you its URL rather than open another.

Then the panel shows the PR badge. Projects without a remote show only Commit, with a note on adding one: `git remote add origin <url>` in a Shell tab, which {{app}} picks up by itself. See [A new repository](add-project#a-new-repository).

A workspace across several repositories has a section per repository, each with its own commit message, **Ask Claude to write it** (for that repository only), **Commit → Push → Create PR** row and PR badge, and **Create n PRs** at the top opens them in every repository with commits at once; see [Tasks across repositories](tasks-across-repositories#finishing).

## Merge into your local base

If you merge locally rather than through a pull request, **Merge into main** does it for you. It's in the workspace header, after the branch, in the Changes panel under the Commit, Push and Create PR step once everything is committed, and on the workspace's card on the [Board](home) under Ready to ship. All of them start the same merge. In the header it stays visible and says why it can't merge yet when you point at it; in a workspace across repositories its **▾** menu says why under the item, naming the repository, such as "Commit first: 1 uncommitted file in api". It does what `git merge --ff-only <branch>` in your main checkout does: your local main moves forward to the workspace's branch. It never pushes; push main yourself when you're ready.

- **Your local main is brought up to date first**, so the result can be pushed. When main tracks a branch on the remote (as it does in a clone, `origin/main`), {{app}} fetches it first, giving up after 30 seconds. If your local main is behind it, main is fast-forwarded to `origin/main` before the merge, under the same rules as the merge itself; the panel says so beforehand, "main is 3 behind origin/main; it's updated first", and afterwards under the outcome. If your main and `origin/main` have both moved on, {{app}} stops and changes nothing: "main and origin/main have both moved on: update main first" (pull in your main checkout, then merge again). If the fetch fails, say you're offline, the merge goes ahead with your local main as it is and says so. When main tracks nothing, or the project has no remote, nothing is fetched.

- **Your main checkout** is only fast-forwarded, and only while main is checked out there with no changed files. New files that git doesn't track yet don't count, but git won't overwrite one, and then you see git's message. {{app}} never switches the branch there. If your main checkout is on another branch, main is moved without touching any files. If main is checked out in some other worktree, {{app}} leaves it alone and tells you where.
- **When main has moved on**, a fast-forward isn't possible. {{app}} then asks the agent in the agent's tab to rebase the branch onto your local main (already up to date with the remote's), resolve any conflicts, run the project's checks as its `CLAUDE.md` says, and commit. The agent ends with **Ready to merge.** or **Not ready to merge:** and the reason. The workspace shows **Rebasing for merge…**. When the agent's turn ends, {{app}} tries once more. If it works, the workspace moves to Merged; if not, the panel says why (conflicts left, the checks failed, main moved again) and stops. It doesn't ask the agent again. **Cancel** stops waiting; the agent finishes its turn anyway, and nothing is merged.
- **A branch you've already pushed**, or one with a pull request, would need a force-push after a rebase, which {{app}} never does. So it asks first. **Merge main into the branch** (the default) has the agent merge main in instead, which keeps the branch's history and its pull request as they are. **Rebase anyway** leaves the branch on the remote behind; force-push it yourself, or delete it.

Merge doesn't start while the agent is working, or while it waits for you to answer a permission request or a question. If you quit {{app}} while the agent rebases, the wait is forgotten: press Merge again. Across several repositories, each one merges into its own base; see [Tasks across repositories](tasks-across-repositories#finishing).

## The PR badge

{{app}} checks the pull request after a push, every five minutes, when you come back to the app, and when you click **Check again**. Without a PR status command it uses git alone:

| Badge | Meaning |
| --- | --- |
| PR open, PR draft, PR closed | From the PR status command |
| Merged | From the PR status command, or: the branch's own commits are in the base branch (see [Merged branches](delete-workspace#merged-branches)) |
| Likely merged | The pushed branch was deleted on the remote, which most hosts do after a merge |

When it's merged, the workspace offers **Delete…**, in a bar you can dismiss with **×** if you want to keep working there. Across several repositories, that's once every repository with commits is merged.

## PR commands

By default {{app}} needs no setup for pull requests: the agent opens them, and git tells when they're merged. To use your own commands instead, set them in [Edit profile](edit-profile) › General under **Pull request commands**. A project's own commands go in {{app}}'s `config.json` (in `{{configDir}}`), in the same shape:

```json
"pr": {
  "createCommand": "gh pr create --fill --base \"${{env:BASE_BRANCH}}\"",
  "statusCommand": "gh pr view \"${{env:BRANCH}}\" --json state,isDraft,url | jq '{state: (if .isDraft then \"draft\" else (.state | ascii_downcase) end), url}'"
}
```

- `createCommand` runs in the worktree with the workspace's environment, and the panel shows its output. In a workspace across several repositories, each repository's command gets that repository's own base branch and worktree in `${{env:BASE_BRANCH}}` and `${{env:WORKTREE_PATH}}`.
- `statusCommand` prints one JSON object, `{ "state": "open", "url": "…" }`, with `open`, `draft`, `merged` or `closed`, or nothing when the branch has no pull request. It may add `"title"`: New workspace then names the task after the pull request when you pick an [existing branch](new-workspace#from-an-existing-branch). With `gh`, add `title` to `--json` and to the `jq` object.

- `mergeCommand` merges the pull request on its host, for [Merge all PRs](tasks-across-repositories#merging-every-pull-request). It gets the method in `${{env:MERGE_METHOD}}` (`squash`, `merge` or `rebase`) and the pushed commit it was checked at in `${{env:PR_HEAD}}`; exit 0 means merged. Its last line may be `{ "commit": "…", "commitUrl": "…" }`. For Merge all PRs, `statusCommand` also prints `base` and `mergeable` (`true`, `false`, or `null` while the host is still working it out), and may print `head`, `conflicts`, `checks` (`passed`, `pending`, `failed`), `reviews` (`approved`, `required`, `changes-requested`), `methods` and `blockedReason`. `mergeMethod` picks the method it starts with.

**Use GitHub CLI** in the project view writes a `statusCommand` and a `mergeCommand` for that project that do all of this with `gh` and `jq`. They're plain commands in `config.json`: change them as you like.

A project's `pr` fields override the profile's. With either command set, [Home](home) also lists a pushed workspace without a pull request under Ready to ship, with **Create PR**; without them it doesn't, since you may merge locally instead. Either way, a branch you can still merge stays under Ready to ship, with **Merge into main**.

## Commit identity

The commit name and email in [Edit profile](edit-profile) are used for commits in that profile's terminals and the agent, and for the commits {{app}} makes. Leave them empty to use your git config.
