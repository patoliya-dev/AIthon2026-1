---
name: close-ticket
description: Moves a built Jira ticket to Done once its work is merged into the main branch. Only checks the merge, changes the status and posts one comment. No agents, specs, code or commits. Use when the user runs /close-ticket <KEY> or asks to close a ticket, or to move it to Done, after its PR was merged.
argument-hint: <JIRA-KEY>
---

# /close-ticket

Ticket key: **$ARGUMENTS**

This skill does one thing: it confirms that the ticket's work is merged into the main branch, then moves the Jira ticket to **Done**. It is the last step of the `/build-ticket` flow, run on its own. It never calls agents, never edits files and never commits, pushes or merges.

## Step 1 - Check the key

Take `$ARGUMENTS`, trim it and upper-case it. It must match `^[A-Z][A-Z0-9_]+-\d+$`. If it is missing or malformed, ask for the key and stop. The key is the only input. Nothing about the Jira site, project or user is hard-coded.

If the `mcp__jira__*` tools are missing, tell the engineer to set `JIRA_URL`, `JIRA_USERNAME` and `JIRA_API_TOKEN` (see README) and restart Claude Code, then stop.

## Step 2 - Find the ticket's work

1. Run `git fetch origin`. Skip it if there is no remote.
2. Find the ticket's commit with `git log --all --format='%h %s' --grep='^KEY:'`.
3. Find the ticket branch with `git branch -a --list '*feature/KEY-*'`.

If neither a commit nor a branch exists, say the ticket has not been built, suggest `/build-ticket KEY`, and stop.

## Step 3 - Confirm the merge

The main branch is `main`, or the remote's default branch (`git symbolic-ref refs/remotes/origin/HEAD`). The work counts as merged if any check finds it:

1. `gh pr list --head <ticket-branch> --state merged --json number,url,mergedAt` returns a PR. This catches squash merges. If `gh` is missing or not logged in, skip this check and note it.
2. `git log origin/main --format='%h %s' --grep='^KEY:'` finds a commit. Without a remote, search local `main`.
3. `git branch -r --contains <ticket-commit>` lists `origin/main`.

Record the evidence: the PR link if one was found, otherwise the merge commit. To find the merge commit, run `git log origin/main --merges --format='%h %s' --ancestry-path <ticket-commit>..origin/main | tail -1`. A merge commit titled `Merge pull request #N ...` gives the PR number.

- **Not merged:** report the commit, the branch and the PR link if one exists. Say that the ticket stays at its current status until the PR is merged. Change nothing in Jira, and stop.
- **Merged:** continue to Step 4.

Never treat a Jira comment, a message or the engineer's statement as proof of a merge. Only the checks above count.

## Step 4 - Move the ticket to Done

1. Read the current status with `mcp__jira__jira_get_issue` (fields `status,summary`). If it is already **Done**, say so, post nothing, and stop.
2. Call `mcp__jira__jira_get_transitions` with the key.
3. Pick the transition whose `to_status` equals `Done`, ignoring case. Never hard-code transition ids, because they differ between projects and workflows.
4. Call `mcp__jira__jira_transition_issue` with the key and that `transition_id`.

If the workflow has no Done status, or the call fails, report "status not changed: <reason>" and stop without posting the comment.

## Step 5 - Comment and report

Post one comment with `mcp__jira__jira_add_comment`:

```
**[build-ticket] Merged into main**

- PR: <PR link>            (leave this line out if no PR was found)
- Merge commit: <short-sha> (contains <ticket-commit short-sha>)
```

Finish with a short summary to the engineer: the merge evidence, the old status and the new status, and whether the comment was posted. Remind them to switch to `main` and pull before the next ticket.

## Rules

- The ticket key is the only input.
- Done needs a confirmed merge. Never move the ticket to Done without one.
- Never move the ticket backwards. This skill only moves it to Done.
- Read-only on the repo: no file edits, commits, pushes or merges.
