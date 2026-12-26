# NeuralNinjas - AI development workspace (AIthon 2026)

One command turns a Jira ticket into a reviewed spec, tested code and a commit:

```
/build-ticket PROJ-123
```

It reads the ticket, asks questions in Jira when the ticket is unclear, writes an OpenSpec change, **waits for an engineer to approve the spec**, builds on a ticket branch, tests and reviews until every check passes, archives the spec, commits (`PROJ-123: ...`), and comments the commit ID on the ticket. It works with any Jira project: the ticket key is the only input.

## The flow

```
Read Jira ticket ─▶ Ticket clear? ──no──▶ Ask in the ticket ──▶ (re-run after answers)
                         │yes
                         ▼
                   Write the spec ◀──changes needed──┐
                         ▼                           │
                   Spec approved? ───────────────────┘
                         │yes
                         ▼
                 Build on a branch ◀──fix failures──┐
                         ▼                          │
                  Test and review ──────────────────┘
                         │all pass
                         ▼
          Archive spec ─▶ Agent commits ─▶ Jira comment with commit ID
```

| Step | Who | How |
|---|---|---|
| Read ticket, find gaps, ask in Jira | `analyst` agent | Jira MCP `jira_get_issue` (all fields + comments), `jira_add_comment` |
| Write the spec | `analyst` agent | `/openspec-propose` → proposal, specs, design, tasks; `openspec validate --strict` |
| Approve | **engineer** | `! node .claude/scripts/approve-spec.mjs <change>` |
| Changes needed | `analyst` agent | `/openspec-update-change` with the engineer's feedback |
| Build on `feature/<KEY>-<slug>` | `developer` agent | `/openspec-apply-change`, following `coding-standards` |
| Test each criterion | `tester` agent | Tests named `ACn - ...`, full suite, live checks → `test-report.md` |
| Review | `reviewer` agent | Spec match, quality, security, test integrity → `review.md` |
| Fix failures | `developer` agent | Up to 3 rounds, then stop and ask the engineer |
| Close, commit, report | `build-ticket` skill | `/openspec-archive-change`, `git commit`, Jira comment with commit ID |
| Ticket status | `build-ticket` skill | **In Progress** when spec work starts → **In Review** after the commit → **Done** when `/close-ticket` (or a `/build-ticket` re-run) finds the PR merged |

### Guard rails (enforced in code, not just in prompts)

`.claude/hooks/guard.mjs` runs before every file edit and shell command Claude makes:

- **No code before approval.** Edits under `projects/` are blocked until an active change has an `approval.md` whose hash matches the current proposal, design and specs. Editing the spec after approval voids the approval.
- **Only an engineer approves.** Claude cannot write `approval.md` or run `approve-spec`. The engineer runs it, and it records their git name, a timestamp and the spec hash.
- **No commit until everything passes.** `git commit` is blocked unless all of these hold:
  - the subject starts with a ticket key
  - the commit includes that ticket's archived change
  - the archived change has a valid approval, `Result: PASS` in `test-report.md` and `Verdict: APPROVED` in `review.md`
  - every task is checked
  - the full test suite of every app passes right now

  `--no-verify`, `--amend`, `-a` and force-push are blocked.

## Setup (once per machine)

| Need | Check / install |
|---|---|
| Node.js 22.13+ | `node -v` |
| Git | Repo cloned with push access |
| Docker | Runs the Jira MCP server (`docker info`) |
| OpenSpec | `npm install -g @fission-ai/openspec@latest` |
| Claude Code | `claude --version` |

```bash
git clone <team-repo> && cd <team-repo>
cp .env.example .env            # fill in JIRA_URL, JIRA_USERNAME, JIRA_API_TOKEN (no quotes)
claude                          # start Claude Code from the repo root (or open the folder in VS Code)
```

Docker reads `.env` directly, so nothing needs to be exported. Variables exported in your shell override the file. On first start, check the Jira server with `/mcp`. It should list `jira` as connected. `.env` is git-ignored, and no Jira site, project or login is stored in the repo.

> No Docker? Replace the `jira` entry in `.mcp.json` with `"command": "uvx", "args": ["mcp-atlassian", "--env-file", ".env"]`. That needs [uv](https://docs.astral.sh/uv/).

## Running a ticket

```text
> /build-ticket PROJ-1
  ... the analyst reads the ticket; if it is unclear, questions are posted on PROJ-1 → answer there, re-run
  ... the spec is written: openspec/changes/proj-1-base-todo-api/
> ! node .claude/scripts/approve-spec.mjs proj-1-base-todo-api
> approved
  ... builds on feature/PROJ-1-base-todo-api, tests, reviews, fixes, archives, commits, comments on PROJ-1
```

Re-running `/build-ticket <KEY>` at any point continues from where the ticket stands. After the PR is merged, run `/close-ticket <KEY>`: it only confirms the merge (with `gh` or `git log origin/main`), moves the ticket to **Done** and posts a comment. Running `/build-ticket <KEY>` once more does the same. Statuses are matched by name in each project's workflow, never by a hard-coded id. If a project's workflow has no such status, that step is skipped.

### Practice tickets

Create both tickets in your Jira project, then run them in order:

1. **Ticket 1 - Create the base Todo API with categories and subtasks.** Creates `projects/todo-api/`.
2. **Ticket 2 - Add search, filters, sorting and pagination to the todo list.** Extends it: a MODIFIED requirement on the spec from ticket 1.

Ticket 2 depends on ticket 1. Merge ticket 1's branch into `main` first, or answer "build on top" when `/build-ticket` asks.

## The app

Stack (see [coding-standards](.claude/skills/coding-standards/SKILL.md)): Node.js 22, Express 5, built-in `node:sqlite` (one file, no server), Vitest + Supertest.

```bash
cd projects/todo-api && npm install && npm start   # install and start on http://localhost:8080
cd projects/todo-api && npm test                   # run all tests
```

The app folder does not exist until ticket 1 has run through `/build-ticket`.

## Workspace structure

```
.
├── CLAUDE.md                       # shared rules and repo map
├── .mcp.json                       # Jira connection (credentials from env)
├── .env.example                    # template for local Jira credentials
├── .claude/
│   ├── settings.json               # permissions + guard hook
│   ├── agents/                     # analyst, developer, tester, reviewer
│   ├── hooks/guard.mjs             # approval + commit gates
│   ├── scripts/                    # approve-spec.mjs, spec-lib.mjs
│   └── skills/
│       ├── build-ticket/SKILL.md
│       ├── close-ticket/SKILL.md
│       ├── coding-standards/SKILL.md
│       └── openspec-*/             # added by OpenSpec (links into .agents/skills/)
├── openspec/
│   ├── config.yaml                 # project rules for every artifact
│   ├── specs/                      # current behaviour
│   └── changes/                    # one folder per ticket (+ archive/)
└── projects/
    └── todo-api/                   # the app (created by ticket 1)
```

## Skills used

| Skill | Source | Purpose |
|---|---|---|
| `build-ticket` | Written by the team | Runs the full flow and calls the agents |
| `close-ticket` | Written by the team | Moves a merged ticket to Done, nothing else |
| `coding-standards` | Written by the team | Stack conventions, structure and test commands |
| `openspec-propose` | OpenSpec 2.4.2 (`openspec init --tools claude`) | Writes the change: proposal, specs, design, tasks |
| `openspec-apply-change` | OpenSpec 2.4.2 | Implements a change's tasks |
| `openspec-archive-change` | OpenSpec 2.4.2 | Closes a change and merges its specs |
| `openspec-update-change` | OpenSpec 2.4.2 | Revises a change after engineer feedback |
| `openspec` | OpenSpec 2.4.2 | General OpenSpec entry point |
| `openspec-explore` | OpenSpec 2.4.2 | Thinking partner for requirements (not used by the flow) |
| `openspec-sync-specs` | OpenSpec 2.4.2 | Syncs delta specs without archiving (not used by the flow) |

The OpenSpec skills were generated by `openspec init` and read before use. No other public skills are installed.

## Agents

| Agent | Responsibility | Can write |
|---|---|---|
| `analyst` | Reads the ticket, finds gaps, asks in Jira, drafts and revises the spec | `openspec/changes/` |
| `developer` | Implements the approved tasks, fixes failures | `projects/`, `tasks.md` |
| `tester` | Writes and runs tests per criterion, live checks, `test-report.md` | tests, `test-report.md` |
| `reviewer` | Checks quality, security and match with the spec, `review.md` | `review.md` only |

## Third-party components

- [OpenSpec](https://github.com/Fission-AI/OpenSpec) (`@fission-ai/openspec`), spec workflow
- [mcp-atlassian](https://github.com/sooperset/mcp-atlassian) (`ghcr.io/sooperset/mcp-atlassian`), Jira MCP server
