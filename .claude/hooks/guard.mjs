#!/usr/bin/env node
// PreToolUse guard for /build-ticket. Exit 2 blocks the tool call and shows stderr to Claude.
//
//  1. No app code before approval: Edit/Write under projects/ needs an active
//     OpenSpec change whose approval.md hash matches its current spec.
//  2. Only an engineer approves: Claude may not write approval.md or run approve-spec.
//  3. Commit gate: `git commit` needs a ticket-key message, an archived change with
//     test-report "Result: PASS" and review "Verdict: APPROVED", and a green test suite.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { activeChanges, approvalState, repoRoot } from '../scripts/spec-lib.mjs';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const tool = input.tool_name || '';
const ti = input.tool_input || {};
const root = repoRoot(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());

const block = (msg) => {
  process.stderr.write(`[build-ticket guard] ${msg}\n`);
  process.exit(2);
};

const rel = (p) => relative(root, isAbsolute(p) ? p : resolve(input.cwd || root, p)).split(sep).join('/');

// ── File edits ──────────────────────────────────────────────────────────────
if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
  const target = rel(ti.file_path || ti.notebook_path || '');

  if (/(^|\/)approval\.md$/.test(target)) {
    block('approval.md is written only by the engineer with `node .claude/scripts/approve-spec.mjs <change>`. Ask the engineer to approve the spec.');
  }

  if (target.startsWith('projects/')) {
    const changes = activeChanges(root).map((c) => ({ ...c, state: approvalState(c.dir) }));
    if (!changes.some((c) => c.state === 'approved')) {
      const detail = changes.length
        ? changes.map((c) => `${c.name}: ${c.state}`).join(', ')
        : 'no active OpenSpec change';
      block(`No code is written until an engineer approves the spec (${detail}). ` +
        'A "stale" approval means the spec changed after it was approved. Stop and ask the engineer to review and run ' +
        '`node .claude/scripts/approve-spec.mjs <change>`.');
    }
  }
  process.exit(0);
}

if (tool !== 'Bash') process.exit(0);

const cmd = String(ti.command || '');

// ── Approval may not be forged ─────────────────────────────────────────────
const statusCheck = /^\s*node\s+\S*approve-spec\.mjs\s+--status\s+[\w.-]+\s*$/;
if (/approve-spec/.test(cmd) && !statusCheck.test(cmd)) {
  block('Only the engineer may approve a spec. Tell them to run `! node .claude/scripts/approve-spec.mjs <change>` themselves.');
}
if (/approval\.md/.test(cmd) && !/^\s*(cat|head|tail|ls|grep|test|\[)\b/.test(cmd)) {
  block('approval.md may be read but not created, moved or edited by Claude.');
}

// ── Dangerous git ───────────────────────────────────────────────────────────
if (/\bgit\s+push\b.*(\s--force\b|\s-f\b|\s--force-with-lease\b)/.test(cmd)) block('Force-push is not allowed.');
if (/\bgit\b.*\s--no-verify\b/.test(cmd)) block('--no-verify is not allowed.');

if (!/\bgit\s+commit\b/.test(cmd)) process.exit(0);

// ── Commit gate ─────────────────────────────────────────────────────────────
if (/\s--amend\b/.test(cmd)) block('Amending commits is not allowed. Make a new commit.');
if (/\s(-a|--all)\b/.test(cmd) || /\s-[a-zA-Z]*a[a-zA-Z]*m\b/.test(cmd)) {
  block('Stage files explicitly with `git add` in a separate command, then commit with `git commit -F <file>`.');
}

function commitMessage() {
  const file = cmd.match(/\s(?:-F|--file)[=\s]+("([^"]+)"|'([^']+)'|(\S+))/);
  if (file) {
    const p = file[2] || file[3] || file[4];
    const full = isAbsolute(p) ? p : resolve(input.cwd || root, p);
    return existsSync(full) ? readFileSync(full, 'utf8') : null;
  }
  const heredoc = cmd.match(/<<-?\s*['"]?(\w+)['"]?\s*\n([\s\S]*?)\n\s*\1/);
  if (heredoc) return heredoc[2];
  const m = cmd.match(/\s(?:-m|--message)[=\s]+("((?:[^"\\]|\\.)*)"|'([^']*)')/);
  return m ? (m[2] ?? m[3]) : null;
}

const message = commitMessage();
if (!message) block('Could not read the commit message. Write it to a file and use `git commit -F <file>`.');
const firstLine = message.split('\n').find((l) => l.trim()) || '';
const keyMatch = firstLine.match(/^([A-Z][A-Z0-9_]+-\d+)[:\s]/);
if (!keyMatch) block(`The commit message must start with the Jira ticket key, e.g. "PROJ-123: ...". Got: "${firstLine}"`);
const key = keyMatch[1];

const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' });
const staged = git('diff', '--cached', '--name-only').split('\n').filter(Boolean);
if (!staged.length) block('Nothing is staged. Run `git add` first, in a separate command.');

// The archived change for this ticket must be part of the commit.
const archiveRe = new RegExp(`^openspec/changes/archive/(\\d{4}-\\d{2}-\\d{2}-${key.toLowerCase()}-[^/]+)/`);
const archived = [...new Set(staged.map((f) => f.match(archiveRe)?.[1]).filter(Boolean))];
if (archived.length !== 1) {
  block(`The commit must include exactly one archived OpenSpec change for ${key} ` +
    `(openspec/changes/archive/<date>-${key.toLowerCase()}-*/). Found: ${archived.join(', ') || 'none'}. ` +
    'Archive the change and stage it before committing.');
}
const archDir = join(root, 'openspec', 'changes', 'archive', archived[0]);
const readArch = (f) => (existsSync(join(archDir, f)) ? readFileSync(join(archDir, f), 'utf8') : '');

if (approvalState(archDir) !== 'approved') block(`${archived[0]}: the spec has no valid engineer approval (missing or stale approval.md).`);
if (!/^Result:\s*PASS\s*$/m.test(readArch('test-report.md'))) block(`${archived[0]}/test-report.md does not say "Result: PASS".`);
if (!/^Verdict:\s*APPROVED\s*$/m.test(readArch('review.md'))) block(`${archived[0]}/review.md does not say "Verdict: APPROVED".`);
const unchecked = readArch('tasks.md').match(/^\s*- \[ \].*$/gm);
if (unchecked) block(`${archived[0]}/tasks.md still has open tasks:\n${unchecked.join('\n')}`);

// Every app's full test suite must pass right now.
const projectsDir = join(root, 'projects');
const apps = existsSync(projectsDir)
  ? readdirSync(projectsDir).filter((d) => {
      const pkg = join(projectsDir, d, 'package.json');
      return existsSync(pkg) && JSON.parse(readFileSync(pkg, 'utf8')).scripts?.test;
    })
  : [];
if (!apps.length) block('No app with an npm test script was found under projects/.');
for (const app of apps) {
  const run = spawnSync('npm', ['test', '--silent'], { cwd: join(projectsDir, app), encoding: 'utf8', env: { ...process.env, CI: '1' } });
  if (run.status !== 0) {
    const tail = `${run.stdout}\n${run.stderr}`.trim().split('\n').slice(-30).join('\n');
    block(`Tests failed in projects/${app}. No commit until every test passes.\n${tail}`);
  }
}

process.exit(0);
