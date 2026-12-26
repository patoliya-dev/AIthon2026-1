// Shared helpers for the build-ticket guard rails. Node built-ins only.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const KEY_RE = /^[A-Z][A-Z0-9_]+-\d+$/;

/** Repo root: CLAUDE_PROJECT_DIR when set, otherwise walk up to the folder holding openspec/. */
export function repoRoot(start = process.env.CLAUDE_PROJECT_DIR || process.cwd()) {
  let dir = start;
  while (true) {
    if (existsSync(join(dir, 'openspec', 'config.yaml'))) return dir;
    const parent = join(dir, '..');
    if (parent === dir) return start;
    dir = parent;
  }
}

function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

/**
 * Hash of the parts of a change an engineer approves: proposal, design and specs.
 * tasks.md is left out because its checkboxes change while the work is built.
 */
export function specHash(changeDir) {
  const files = ['proposal.md', 'design.md']
    .map((f) => join(changeDir, f))
    .filter((f) => existsSync(f))
    .concat(listFiles(join(changeDir, 'specs')).filter((f) => f.endsWith('.md')))
    .sort();
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(relative(changeDir, file).split(sep).join('/'));
    hash.update('\0');
    hash.update(readFileSync(file));
    hash.update('\0');
  }
  return hash.digest('hex');
}

/** Reads "Spec hash: <hex>" from approval.md, or null. */
export function approvedHash(changeDir) {
  const file = join(changeDir, 'approval.md');
  if (!existsSync(file)) return null;
  const match = readFileSync(file, 'utf8').match(/^Spec hash:\s*([0-9a-f]{64})\s*$/m);
  return match ? match[1] : null;
}

/** approved | stale | unapproved */
export function approvalState(changeDir) {
  const recorded = approvedHash(changeDir);
  if (!recorded) return 'unapproved';
  return recorded === specHash(changeDir) ? 'approved' : 'stale';
}

/** Active (not archived) change folders. */
export function activeChanges(root) {
  const dir = join(root, 'openspec', 'changes');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name !== 'archive' && statSync(join(dir, name)).isDirectory())
    .map((name) => ({ name, dir: join(dir, name) }));
}
