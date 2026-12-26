#!/usr/bin/env node
// Engineer-only: records approval of an OpenSpec change so /build-ticket may write code.
// Claude is blocked from running this (see .claude/hooks/guard.mjs and settings.json).
//
// Usage:  node .claude/scripts/approve-spec.mjs <change-name>
//         node .claude/scripts/approve-spec.mjs --status <change-name>
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { approvalState, repoRoot, specHash } from './spec-lib.mjs';

const args = process.argv.slice(2);
const statusOnly = args[0] === '--status';
const name = statusOnly ? args[1] : args[0];

if (!name) {
  console.error('Usage: node .claude/scripts/approve-spec.mjs [--status] <change-name>');
  process.exit(1);
}

const root = repoRoot();
const changeDir = join(root, 'openspec', 'changes', name);
if (!existsSync(changeDir)) {
  console.error(`No active change named "${name}" in openspec/changes/.`);
  process.exit(1);
}

if (statusOnly) {
  console.log(approvalState(changeDir));
  process.exit(0);
}

try {
  execFileSync('openspec', ['validate', name, '--strict'], { cwd: root, stdio: 'inherit' });
} catch {
  console.error('\nThe spec does not pass `openspec validate --strict`. Not approved.');
  process.exit(1);
}

const git = (...a) => {
  try { return execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim(); } catch { return ''; }
};
const approver = git('config', 'user.name') || process.env.USER || 'unknown';
const at = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const hash = specHash(changeDir);

writeFileSync(
  join(changeDir, 'approval.md'),
  `# Spec approval\n\nApproved by: ${approver}\nApproved at: ${at}\nSpec hash: ${hash}\n\n` +
    'The hash covers proposal.md, design.md and specs/. Any later edit to those files voids this approval.\n',
);
console.log(`Approved "${name}" as ${approver} at ${at}.`);
console.log('Return to Claude Code and say "approved" (or run /build-ticket <KEY> again).');
