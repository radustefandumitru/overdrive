// Black-box checks: even the kit lock and runtime are confined to a disposable tree.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');

const repo = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-install-test-'));
const home = path.join(temp, 'home');
const project = path.join(temp, 'project');
const kit = path.join(temp, 'kit');
const file = (...parts) => path.join(home, ...parts);
function put(p, body) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, body);
}
function snapshot(p) {
  if (!fs.existsSync(p)) return null;
  const stat = fs.lstatSync(p);
  if (stat.isSymbolicLink()) return fs.readlinkSync(p);
  if (!stat.isDirectory()) return createHash('sha256').update(fs.readFileSync(p)).digest('hex');
  return Object.fromEntries(fs.readdirSync(p).map(name => [name, snapshot(path.join(p, name))]));
}
function run(...args) {
  const reject = args[0] === 'reject';
  if (reject) args.shift();
  const result = spawnSync(process.execPath, [path.join(repo, 'bin/overdrive.js'), ...args], {
    cwd: project,
    env: { ...process.env, HOME: home, PATH: path.join(home, 'bin') + path.delimiter + process.env.PATH,
      OVERDRIVE_KIT_DIR: kit, CI: '1', OVERDRIVE_NO_UPDATE_CHECK: '1' },
    encoding: 'utf8'
  });
  if (reject) {
    assert.notEqual(result.status, 0, 'Expected rejection: ' + args.join(' '));
    return result.stdout + result.stderr;
  }
  assert.equal(result.status, 0, args.join(' ') + '\n' + result.stdout + result.stderr);
  return result.stdout;
}

try {
  fs.mkdirSync(project);
  fs.mkdirSync(home);
  fs.mkdirSync(kit);
  for (const rel of ['package.json', 'bin', 'lib', 'command-templates', 'global-instructions', 'skills', 'manifest.json', 'node_modules',
    'docs', 'SECURITY.md', 'CHANGELOG.md', 'LICENSE', 'README.md']) {
    fs.cpSync(path.join(repo, rel), path.join(kit, rel), { recursive: true });
  }
  const globalArgs = ['--scope', 'global', '--force-targets', '--yes'];
  const claude = [...globalArgs, '--tools', 'claude'];
  const codex = [...globalArgs, '--tools', 'codex'];
  const local = ['--install-local', '--project-dir', project, '--yes'];
  const glass = 'liquid-glass-web';
  const runtime = file('.overdrive/runtime/current');
  const settings = file('.claude/settings.json');
  const personal = { hooks: { PreToolUse: [{ hooks: [{ name: 'overdrive-personal', type: 'command', command: 'echo custom' }] }] }, statusLine: { command: 'my-own-status' } };
  put(settings, JSON.stringify(personal));
  put(file('.codex/.tmp/plugins/other'), 'unrelated');
  put(file('.claude/CLAUDE.md'), 'private preferences\n');
  put(file('.overdrive/tools/unrelated'), 'keep');
  const apiFixture = path.join(temp, 'claude-api');
  const apiMeta = require('../manifest.json').sources.find(s => s.id === 'anthropic-example-skills').includes.find(i => i.to === 'claude-api');
  const apiBody = '\n# Reference\nPreserve this body.\n';
  put(path.join(apiFixture, 'SKILL.md'), '---\nname: claude-api\ndescription: ' + 'x'.repeat(1068) + '\n---' + apiBody);
  const { prepareSkillSource } = require('../lib/installer');
  prepareSkillSource(apiFixture, 'claude-api', 'anthropic-example-skills', apiMeta);
  const apiText = fs.readFileSync(path.join(apiFixture, 'SKILL.md'), 'utf8');
  assert(apiText.endsWith(apiBody));
  const apiHeader = require('js-yaml').load(apiText.split('---')[1]);
  assert.equal(apiHeader.name, 'claude-api');
  assert.match(apiHeader.description, /Claude API/);
  assert(apiHeader.description.length <= 1024);
  // Simulate a project on another volume, including a failed copy and failed replacement.
  {
    const installer = require('../lib/installer');
    const root = path.join(temp, 'external');
    const dest = path.join(root, 'pretext');
    const ctx = installer.createContext({}, { HOME: path.join(temp, 'backups-only'), OVERDRIVE_KIT_DIR: kit });
    const plan = { skillTargets: [{ skillRootAbs: root, key: 'agents', scope: 'local' }] };
    const replace = () => installer.copySkill(ctx, { conflict: 'backup-and-replace' }, plan, path.join(kit, 'skills/pretext'), 'pretext', 'local-kit', 'skills/pretext');
    put(path.join(dest, 'my-work'), 'original');
    put(path.join(dest, '.overdrive.json'), 'original-marker');
    fs.symlinkSync('my-work', path.join(dest, 'link'));
    const original = snapshot(dest);
    const rename = fs.renameSync;
    const copy = fs.cpSync;
    let failSwap = true;
    try {
      fs.renameSync = (a, b) => {
        if (a === dest || (b === dest && a.startsWith(ctx.home))) throw Object.assign(new Error('different volume'), { code: 'EXDEV' });
        if (b === dest && path.basename(a) === 'new' && failSwap) throw new Error('swap failed');
        return rename(a,b);
      };
      fs.cpSync = (a,b,opts) => {
        copy(a,b,opts);
        if (a === dest) put(path.join(b, '.overdrive.json'), 'corrupted');
      };
      assert.throws(replace, /verification failed/);
      assert.deepEqual(snapshot(dest), original);
      fs.cpSync = copy;
      assert.throws(replace, /swap failed/);
      assert.deepEqual(snapshot(dest), original);
      failSwap = false;
      replace();
      assert.deepEqual(snapshot(ctx.lock.backups.at(-1).to), original);
      assert(fs.existsSync(path.join(dest, 'SKILL.md')));
    } finally {
      fs.renameSync = rename;
      fs.cpSync = copy;
    }
  }
  const initial = snapshot(home);
  const preview = run('install', ...claude, '--dry-run');
  assert.match(preview, /Skills: 4\/159/);
  assert.doesNotMatch(preview, /Cloning |would run official|would upsert ovd-workflow hooks/);
  const full = run('install', ...codex, '--all', '--dry-run');
  assert.match(full, /Skills: 159\/159/);
  assert.match(full, /would run official Playwright CLI skill installer/);
  assert.doesNotMatch(full, /brand-guidelines/);
  const picked = run('install', ...codex, '--collections', 'sites,sites', '--skills', 'mcp-builder', '--skip-skills', 'jack-premium-site-system', '--dry-run');
  assert.match(picked, /Skills: 12\/159/);
  const selection = picked.split('\n').find(line => line.startsWith('Selected skills:'));
  for (const id of ['skill-router', 'mcp-builder', 'design-extract']) assert(selection.includes(id));
  assert(!selection.includes('jack-premium-site-system'));
  assert.doesNotMatch(picked, /would run official/);
  assert.doesNotMatch(run('install', ...codex, '--collections', 'web', '--no-tool-install', '--dry-run'), /would run official/);
  assert.match(run('reject', 'install', ...codex, '--collections', 'does-not-exist'), /Unknown collection/);
  assert.match(run('reject', 'uninstall', ...codex, '--collections', 'web'), /only for install or verify/);
  assert.deepEqual(snapshot(home), initial);
  run('install', ...claude);
  run('verify', ...claude);
  assert.deepEqual(JSON.parse(fs.readFileSync(settings)), personal);
  assert(fs.existsSync(file('.claude/skills/skill-router/SKILL.md')));
  assert(!fs.existsSync(file('.claude/skills/security-review')));
  assert(!fs.existsSync(file('.claude/skills/mcp-builder')));
  const cursor = [...globalArgs, '--tools', 'cursor'];
  const rule = file('.cursor/rules/overdrive-workflow.mdc');
  const guide = file('.claude/CLAUDE.md');
  const slim = ['--guide', 'workflow', '--skills', 'pretext'];
  assert.match(run('reject', 'install', ...claude, '--guide', 'typo'), /--guide full/);
  run('install', ...claude, ...slim);
  run('install', ...cursor, ...slim);
  run('install', ...claude);
  run('install', ...cursor);
  run('verify', ...claude);
  run('reject', 'verify', ...claude, '--guide', 'full');
  for (const f of [guide, rule]) {
    const text = fs.readFileSync(f, 'utf8');
    assert.match(text, /OVERDRIVE\.md/);
    assert.doesNotMatch(text, /skill-router|Think before coding/);
  }
  assert.match(fs.readFileSync(guide, 'utf8'), /private preferences/);
  assert.match(fs.readFileSync(rule, 'utf8'), /^---\n/);
  run('install', ...claude, '--guide', 'full');
  run('install', ...cursor, '--guide', 'full');
  assert.match(fs.readFileSync(rule, 'utf8'), /skill-router/);
  run('verify', ...claude, '--guide', 'full');
  run('uninstall', ...cursor);
  run('uninstall', ...claude, '--skills', 'pretext');
  run('install', ...claude);
  assert(!fs.existsSync(file('.claude/skills/pretext')));
  assert(fs.existsSync(path.join(runtime, 'bin/overdrive.js')));
  // Local builds keep the base package version in their marker. Only the link may change.
  const originalRuntime = fs.readlinkSync(runtime);
  const localBuild = originalRuntime + '-local-steps';
  fs.renameSync(originalRuntime, localBuild);
  fs.unlinkSync(runtime);
  fs.symlinkSync(localBuild, runtime);
  const localSnapshot = snapshot(localBuild);
  run('install', ...claude);
  assert.equal(fs.readlinkSync(runtime), originalRuntime);
  assert.deepEqual(snapshot(localBuild), localSnapshot);
  const foreignRuntime = originalRuntime + '-local-foreign';
  put(path.join(foreignRuntime, '.overdrive.json'), '{}');
  fs.unlinkSync(runtime);
  fs.symlinkSync(foreignRuntime, runtime);
  const beforeFailure = snapshot(home);
  for (const flags of [['--dry-run'], []]) {
    assert.match(run('reject', 'install', ...claude, ...flags), /unrecognized runtime link/);
    assert.deepEqual(snapshot(home), beforeFailure);
  }
  fs.unlinkSync(runtime);
  fs.symlinkSync(originalRuntime, runtime);
  const goodRuntime = snapshot(file('.overdrive/runtime'));
  const cli = path.join(kit, 'bin/overdrive.js');
  fs.renameSync(cli, cli + '.missing');
  assert.match(run('reject', 'install', ...claude), /Staged runtime failed/);
  assert.deepEqual(snapshot(file('.overdrive/runtime')), goodRuntime);
  fs.renameSync(cli + '.missing', cli);
  run('install', ...claude, '--skills', glass + ',skill-router', '--hooks');
  run('verify', ...claude);
  const withHooks = snapshot(settings);
  assert.notEqual(withHooks, initial['.claude']['settings.json']);
  run('install', ...codex, '--skills', 'pretext', '--hooks');
  assert(fs.existsSync(file('.codex/.tmp/plugins/other')));
  const old = file('.claude/skills/retired');
  put(path.join(old, '.overdrive.json'), JSON.stringify({ managedBy: 'Overdrive', skill: 'retired' }));
  put(path.join(old, 'my-notes'), 'preserve');
  const edited = file('.claude/skills', glass, 'SKILL.md');
  fs.appendFileSync(edited, '\ncustom change\n');
  const originalEdit = snapshot(edited);
  const beforeUpdate = snapshot(old);
  run('update-skills', ...globalArgs, '--tools', 'claude,codex', '--skip-upstream', '--no-tool-install');
  assert.deepEqual(snapshot(old), beforeUpdate);
  assert(!fs.existsSync(file('.claude/skills/pretext')));
  assert(!fs.existsSync(file('.codex/skills', glass)));
  const backups = file('.overdrive/backups');
  const backupText = JSON.stringify(snapshot(backups));
  assert(backupText.includes(originalEdit), 'edited version recoverable after update');
  const secondOld = file('.claude/skills/another-retired');
  put(path.join(secondOld, '.overdrive.json'), JSON.stringify({ managedBy: 'Overdrive', skill: 'another-retired' }));
  const beforePrune = snapshot(home);
  const backupRuns = fs.readdirSync(backups).length;
  assert.match(run('prune', ...claude), /retired/);
  assert.deepEqual(snapshot(home), beforePrune);
  run('prune', ...claude, '--apply');
  assert(!fs.existsSync(old) && !fs.existsSync(secondOld));
  assert.equal(fs.readdirSync(backups).length, backupRuns + 1, 'one recovery folder per prune');
  assert(JSON.stringify(snapshot(backups)).includes(beforeUpdate['my-notes']));

  const root = path.join(project, '.agents/skills');
  fs.symlinkSync(file('.claude'), path.dirname(root));
  const beforeLinked = snapshot(home);
  for (const cmd of ['install', 'uninstall', 'prune']) {
    assert.match(run('reject', cmd, ...local, ...(cmd === 'prune' ? ['--apply'] : [])), /linked/i);
    assert.deepEqual(snapshot(home), beforeLinked);
  }
  fs.unlinkSync(path.dirname(root));
  put(path.join(root, '.gitignore'), '/personal/\n');
  put(path.join(root, 'pretext/SKILL.md'), 'mine');
  const globalBefore = snapshot(home);
  run('install', ...local, '--skills', 'pretext,' + glass);
  const ignores = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
  assert(ignores.includes('/personal/') && ignores.includes('/' + glass + '/') && !ignores.includes('/pretext/'));
  run('uninstall', ...local);
  assert.deepEqual(snapshot(home), globalBefore);
  assert.equal(fs.readFileSync(path.join(root, 'pretext/SKILL.md'), 'utf8'), 'mine');
  assert.equal(fs.readFileSync(path.join(root, '.gitignore'), 'utf8'), '/personal/\n');


  const beforeRemoval = snapshot(guide);
  const shared = snapshot(file('.overdrive/runtime'));
  const commands = snapshot(file('.claude/commands'));
  const otherHost = snapshot(file('.codex'));
  const subset = ['uninstall', ...claude, '--skills', glass];
  assert.doesNotMatch(run(...subset, '--dry-run'), /remove managed .*runtime|remove ovd-workflow hooks/);
  run(...subset);
  assert(!fs.existsSync(edited));
  assert(fs.existsSync(file('.claude/skills/skill-router/SKILL.md')));
  assert.deepEqual(snapshot(guide), beforeRemoval);
  assert.deepEqual(snapshot(settings), withHooks);
  assert.deepEqual(snapshot(file('.claude/commands')), commands);
  assert.deepEqual(snapshot(file('.overdrive/runtime')), shared);
  const foreign = file('.claude/skills/foreign');
  put(path.join(foreign, '.overdrive.json'), '{}');
  const linked = file('.claude/skills/linked');
  fs.symlinkSync(file('.codex/skills/pretext'), linked);
  const beforeAll = snapshot(home);
  const router = file('.claude/skills/skill-router/SKILL.md');
  const originalRouter = snapshot(router);
  assert.match(run('reject', 'uninstall', '--project-dir', project, '--yes'), /--install-local/);
  assert.match(run('uninstall', ...claude, '--all-skills', '--dry-run'), /would back up marked skill folder/);
  assert.deepEqual(snapshot(home), beforeAll);
  run('uninstall', ...claude, '--all-skills');
  assert(!fs.existsSync(router));
  assert(JSON.stringify(snapshot(backups)).includes(originalRouter));
  assert.deepEqual(snapshot(guide), beforeRemoval);
  assert.deepEqual(snapshot(settings), withHooks);
  assert.deepEqual(snapshot(file('.claude/commands')), commands);
  assert.deepEqual(snapshot(file('.overdrive/runtime')), shared);
  assert.deepEqual(snapshot(file('.codex')), otherHost);
  run('uninstall', ...claude);
  assert(fs.existsSync(foreign) && fs.lstatSync(linked).isSymbolicLink());
  assert.deepEqual(JSON.parse(fs.readFileSync(settings)), personal);
  assert.deepEqual(snapshot(file('.codex')), otherHost);
  assert.deepEqual(snapshot(file('.overdrive/runtime')), shared);
  assert.equal(fs.readFileSync(guide, 'utf8').trim(), 'private preferences');
  run('uninstall', ...codex);
  assert(fs.existsSync(runtime));
  put(file('bin/claude'), '#!/bin/sh\nexit 0\n');
  fs.chmodSync(file('bin/claude'), 0o755);
  run('uninstall', ...globalArgs, '--tools', 'auto');
  assert(!fs.existsSync(runtime));
  assert.deepEqual(snapshot(localBuild), localSnapshot);
  assert(fs.existsSync(file('.overdrive/tools/unrelated')));
  console.log('Installer safety: preview, minimal setup, selective update, backup, pruning and scope checks passed.');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
