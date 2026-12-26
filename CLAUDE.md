# CLAUDE.md - shared rules for this repo

This repo is an AI development workspace. One command, `/build-ticket <JIRA-KEY>`, turns a Jira ticket into a spec, tested code and a commit. Start Claude Code from this folder, the repo root, so it finds the shared agents, skills and specs.

## Repo map

| Path | What it is |
|---|---|
| `CLAUDE.md` | These rules |
| `.mcp.json` | Jira connection (MCP server `jira`). Credentials come from env vars, never from files in git. |
| `.claude/agents/` | `analyst`, `developer`, `tester`, `reviewer` |
| `.claude/skills/build-ticket/` | The full ticket-to-commit flow (orchestrator) |
| `.claude/skills/close-ticket/` | Moves a ticket to Done after its PR is merged |
| `.claude/skills/coding-standards/` | Stack, layout, conventions and test commands for apps |
| `.claude/skills/openspec-*` | Spec workflow, added by OpenSpec (links into `.agents/skills/`) |
| `.claude/hooks/guard.mjs` | Blocks code before spec approval, and commits before checks pass |
| `.claude/scripts/approve-spec.mjs` | Run by the engineer, never by Claude, to approve a spec |
| `openspec/specs/` | Current behaviour of the system |
| `openspec/changes/` | One folder per ticket in flight. `archive/` holds finished tickets. |
| `projects/<app-name>/` | Application code. The todo app is `projects/todo-api/`. |

## Rules

1. **Spec first.** Every code change comes from an OpenSpec change tied to a Jira ticket. No code under `projects/` until an engineer has approved the spec with `approve-spec`.
2. **Ask, don't guess.** If a ticket or spec is unclear in a way that changes behaviour, ask: in the Jira ticket during `/build-ticket`, or the engineer directly otherwise. Record minor assumptions in the proposal.
3. **The ticket is the contract.** Copy status codes, error messages, field names and formats exactly. Keep acceptance-criterion ids (AC1…) in specs, tests and reports.
4. **Follow `coding-standards`** for every file under `projects/`.
5. **Tests stay green.** Every acceptance criterion has a test. Never delete or weaken an existing test to make a change pass. Change one only when a MODIFIED requirement says the behaviour changed.
6. **Commits:** made only by `/build-ticket` after tests and review pass. The subject starts with the ticket key (`PROJ-123: ...`). No `--no-verify`, `--amend` or force-push.
7. **No secrets in git.** Jira credentials live in environment variables (`.env` is git-ignored). Never print or commit tokens.
8. **Nothing hard-coded about Jira:** no site, project key or user in code, skills or agents. The ticket key is the only input.

## Common commands

```bash
/build-ticket PROJ-123                                  # in Claude Code: run the whole flow
/close-ticket PROJ-123                                  # after the PR is merged: move the ticket to Done
! node .claude/scripts/approve-spec.mjs <change-name>   # engineer approves a spec
openspec list                                           # changes in flight
openspec validate --all --strict                        # check all specs and changes
cd projects/todo-api && npm install && npm start        # run the app on :8080
cd projects/todo-api && npm test                        # run the tests
```
