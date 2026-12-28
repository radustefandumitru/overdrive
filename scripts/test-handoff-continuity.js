// Run the actual CLI in separate processes; exercise Git's ignore rules rather
// than just checking for specific strings in the generated .gitignore.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-continuity-'));
const cli = path.resolve(__dirname, '../bin/overdrive.js');
const app = path.join(tmp, 'app');
const clone = path.join(tmp, 'clone');
function run(cwd, bin, args) {
  return execFileSync(bin, args, {
    cwd, encoding: 'utf8',
    env: { HOME: tmp, PATH: process.env.PATH, PWD: cwd, CI: '1', GIT_CONFIG_NOSYSTEM: '1',
      OVERDRIVE_NO_UPDATE_CHECK: '1', NO_COLOR: '1' }
  });
}
const git = (cwd, ...args) => run(cwd, 'git', ['-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', ...args]);
const ovd = (cwd, ...args) => run(cwd, process.execPath, [cli, ...args]);
try {
  fs.mkdirSync(app);
  git(app, 'init', '-q');
  fs.writeFileSync(path.join(app, '.gitignore'), 'dist/\n');
  ovd(app, 'workflow', 'init');
  const ignore = fs.readFileSync(path.join(app, '.gitignore'), 'utf8');
  assert(ignore.startsWith('dist/\n'));
  assert.equal(git(app, 'check-ignore', '.overdrive/sessions/check.md').trim(), '.overdrive/sessions/check.md');
  ovd(app, 'workflow', 'init');
  assert.equal(fs.readFileSync(path.join(app, '.gitignore'), 'utf8'), ignore);
  const fixture = fs.readFileSync(path.join(__dirname, 'fixtures/ovd-plan/smoke/OVERDRIVE.md'), 'utf8');
  const plan = fixture.replace(/^skills: .+$/gm, 'skills: []')
    .replace('  - App boots','  - App boots\n  - No network on startup\n  - Use existing configuration only');
  fs.writeFileSync(path.join(app, 'OVERDRIVE.md'), plan);
  fs.mkdirSync(path.join(app, 'src'));
  fs.writeFileSync(path.join(app, 'src/index.ts'), 'export const boot = () => true;\n');
  const privateNote = 'PRIVATE-FIXTURE-only-the-first-checkout';
  const stale = path.join(app, '.overdrive/sessions/old.md');
  fs.writeFileSync(stale, 'Stale session note');
  fs.utimesSync(stale, 1, 1);
  ovd(app, 'log', 'handoff', '--entries-json', JSON.stringify({
    summary: { highlights: [privateNote], decisions: ['Do not fetch remote configuration'] }
  }));
  const localNotes = path.join(app, '.overdrive/handoffs');
  assert(fs.readdirSync(localNotes).some(f => fs.readFileSync(path.join(localNotes, f), 'utf8').includes(privateNote)));
  const same = ovd(path.join(app, 'src'), 'go');
  assert(same.includes(privateNote));
  assert(!same.includes('Stale session note'));
  assert.match(same, /I\.1/);
  assert.match(same, /Project scaffolding/);
  git(app, 'add', '.');
  assert.deepEqual(git(app, 'ls-files').trim().split('\n'), ['.gitignore', 'OVERDRIVE.md', 'src/index.ts']);
  git(app, 'commit', '-qm', 'Interrupt step I.1');
  git(tmp, 'clone', '-q', '--no-local', app, clone);
  assert(!fs.existsSync(path.join(clone, '.overdrive')));
  const fresh = ovd(path.join(clone, 'src'), 'go');
  assert.match(fresh, /I\.1/);
  assert.match(fresh, /Project scaffolding/);
  assert(!fresh.includes(privateNote));
  const shared = fs.readFileSync(path.join(clone, 'OVERDRIVE.md'), 'utf8');
  assert(shared.includes('No network on startup') && shared.includes('Use existing configuration only'));
  assert(!shared.includes(privateNote));
  assert.equal(git(clone, 'status', '--porcelain'), '');
  ovd(clone, 'log', 'handoff', '--entries-json', JSON.stringify({ state: { active_node: 'I.2' } }));
  assert.match(ovd(clone, 'go'), /Active step: I\.2 Database schema/);
  assert.match(fs.readFileSync(path.join(clone, 'OVERDRIVE.md'), 'utf8'), /active_node: ["']?I\.2/);
  console.log('Same checkout and fresh clone resume I.1; only committed constraints cross the boundary.');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
