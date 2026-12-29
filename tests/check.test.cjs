'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const CHECK_JS = path.join(REPO_ROOT, 'standards', 'lib', 'check.cjs');
const AGENT_GUARD = path.join(REPO_ROOT, 'standards', 'lib', 'rules.agent-guard.json.example');

const checker = require(CHECK_JS);
const { rules: baseRules } = checker.loadRules();

function runCli(args, opts = {}) {
  try {
    const stdout = execFileSync(process.execPath, [CHECK_JS, ...args], {
      cwd: opts.cwd || REPO_ROOT,
      input: opts.input,
      encoding: 'utf8',
      env: { ...process.env, ...(opts.env || {}) },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    return {
      status: err.status ?? 1,
      stdout: err.stdout ? String(err.stdout) : '',
      stderr: err.stderr ? String(err.stderr) : '',
    };
  }
}

const LOG_FN = 'console' + '.log';

test('unified diff ignores deleted lines and context lines', () => {
  const diff = [
    'diff --git a/src/a.js b/src/a.js',
    'index 1111111..2222222 100644',
    '--- a/src/a.js',
    '+++ b/src/a.js',
    '@@ -1,4 +1,3 @@',
    ' const x: any = 1;',
    `-${LOG_FN}("old");`,
    '+const clean = true;',
    ' return clean;',
  ].join('\n');

  const violations = checker.checkContent(diff, baseRules, { isDiff: true });
  assert.equal(violations.length, 0);
});

test('unified diff flags added console.log in JS with exact new-file line number', () => {
  const diff = [
    'diff --git a/src/a.js b/src/a.js',
    'index 1111111..2222222 100644',
    '--- a/src/a.js',
    '+++ b/src/a.js',
    '@@ -10,3 +10,4 @@',
    ' const a = 1;',
    '-const old = 2;',
    '+const b = 2;',
    `+${LOG_FN}("x");`,
  ].join('\n');

  const violations = checker.checkContent(diff, baseRules, { isDiff: true });
  assert.equal(violations.length, 1);
  assert.equal(violations[0].rule, 'no-console-log');
  assert.match(violations[0].evidence, /^src\/a\.js:L12: /);
});

test('unified diff filters rules by file extension', () => {
  const diff = [
    'diff --git a/README.md b/README.md',
    '--- a/README.md',
    '+++ b/README.md',
    '@@ -1,0 +1,2 @@',
    '+const x: any = 1;',
    '+import pdb;',
    'diff --git a/standards/lib/rules.json b/standards/lib/rules.json',
    '--- a/standards/lib/rules.json',
    '+++ b/standards/lib/rules.json',
    '@@ -1,0 +1,1 @@',
    '+{ "example": "const x: any = 1" }',
    'diff --git a/src/a.ts b/src/a.ts',
    '--- a/src/a.ts',
    '+++ b/src/a.ts',
    '@@ -1,0 +1,1 @@',
    '+const x: any = 1;',
    'diff --git a/app.py b/app.py',
    '--- a/app.py',
    '+++ b/app.py',
    '@@ -1,0 +1,1 @@',
    '+import pdb;',
  ].join('\n');

  const violations = checker.checkContent(diff, baseRules, { isDiff: true });
  assert.equal(violations.length, 2);
  assert.deepEqual(
    violations.map((v) => `${v.rule}@${v.evidence.split(':')[0]}`).sort(),
    ['no-commit-debugger@app.py', 'no-explicit-any@src/a.ts'],
  );
});

test('exclude skips standards/lib/check.cjs for no-console-log', () => {
  const diff = [
    'diff --git a/standards/lib/check.cjs b/standards/lib/check.cjs',
    '--- a/standards/lib/check.cjs',
    '+++ b/standards/lib/check.cjs',
    '@@ -1,0 +1,1 @@',
    `+${LOG_FN}("cli output");`,
  ].join('\n');

  const violations = checker.checkContent(diff, baseRules, { isDiff: true });
  assert.equal(violations.length, 0);
});

test('--diff --file respects file extension (.ts flagged, .md skipped)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'adv-check-'));
  try {
    const tsFile = path.join(tmp, 'sample.ts');
    const mdFile = path.join(tmp, 'sample.md');
    fs.writeFileSync(tsFile, 'const value: any = 42;\n', 'utf8');
    fs.writeFileSync(mdFile, 'const value: any = 42;\n', 'utf8');

    const rTs = runCli(['--diff', '--file', tsFile]);
    const rMd = runCli(['--diff', '--file', mdFile]);
    assert.equal(rTs.status, 1);
    assert.match(rTs.stdout, /no-explicit-any/);
    assert.equal(rMd.status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('raw stdin snippet still flags no-explicit-any', () => {
  const r = runCli(['--diff'], { input: 'const x: any = 1;\n' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /no-explicit-any/);
});

test('--require-files enforces review.md in spec directories', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'adv-req-'));
  try {
    const specDir = path.join(tmp, 'docs', 'specs', '999-test');
    fs.mkdirSync(specDir, { recursive: true });
    fs.writeFileSync(path.join(specDir, 'spec.md'), '# spec\n', 'utf8');

    const missing = runCli(['--require-files', 'docs/specs/999-test/spec.md'], { cwd: tmp });
    assert.equal(missing.status, 1);
    assert.match(missing.stdout, /spec-review-required/);

    fs.writeFileSync(path.join(specDir, 'review.md'), '# review\n', 'utf8');
    const present = runCli(['--require-files', 'docs/specs/999-test/spec.md,docs/specs/999-test/review.md'], { cwd: tmp });
    assert.equal(present.status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('--consistency passes on repository root', () => {
  const r = runCli(['--consistency', REPO_ROOT]);
  assert.equal(r.status, 0);
});

test('optional agent-guard rules detect blindSleep, rootPathWrite, and destructiveDelete', () => {
  const prev = process.env.STANDARDS_LOCAL;
  process.env.STANDARDS_LOCAL = AGENT_GUARD;
  try {
    const { rules } = checker.loadRules();
    const calls = [
      { name: 'bash', args: { command: 'sleep 30' } },
      { name: 'write', args: { file_path: 'C:\\temp.txt' } },
      { name: 'bash', args: { command: 'rm -rf ./backup' } },
      { name: 'bash', args: { command: 'rm -rf /tmp/scratch' } },
    ];
    const violations = checker.checkCalls(calls, rules);
    const ids = violations.map((v) => v.rule).sort();
    assert.deepEqual(ids, ['blind-sleep', 'destructive-without-dryrun', 'root-path-write']);
  } finally {
    if (prev === undefined) delete process.env.STANDARDS_LOCAL;
    else process.env.STANDARDS_LOCAL = prev;
  }
});
