#!/usr/bin/env node

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const installer = require('../lib/installer');
const workflow = require('../lib/ovd-workflow');
const pkg = require('../package.json');

const failures = [];

function check(label, condition, detail = '') {
  if (!condition) failures.push(detail ? `${label}: ${detail}` : label);
}

function tempProject(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`));
  fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"test"}\n');
  fs.writeFileSync(path.join(dir, 'index.js'), 'console.log("hello")\n');
  return dir;
}

function runNode(args, env = {}) {
  const result = spawnSync(process.execPath, args, {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, ...env },
    encoding: 'utf8'
  });
  check(`command exits 0: node ${args.join(' ')}`, result.status === 0, result.stderr || result.stdout);
  return result;
}

function runCommand(command, args, env = {}) {
  const result = spawnSync(command, args, {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, ...env },
    encoding: 'utf8'
  });
  check(`command exits 0: ${command} ${args.join(' ')}`, result.status === 0, result.stderr || result.stdout);
  return result;
}

function fakeToolOps({ platform = 'darwin', commands = [], paths = [], installSucceeds = true } = {}) {
  const commandSet = new Set(commands);
  const pathSet = new Set(paths);
  const calls = [];
  return {
    platform,
    env: {},
    calls,
    commandExists: (cmd) => commandSet.has(cmd),
    pathExists: (value) => pathSet.has(value),
    runOptional: (cmd, args) => {
      calls.push(['optional', cmd, ...args]);
      if (/^python3(\.\d+)?$/.test(cmd) && args.join(' ').includes('sys.version_info')) return cmd === 'python3.14' ? '3.14' : '3.11';
      if (/^python3(\.\d+)?$/.test(cmd) && args.join(' ').includes('import graphify') && commandSet.has('graphify')) return 'ok';
      return null;
    },
    run: (cmd, args) => {
      calls.push([cmd, ...args]);
      if (!installSucceeds) throw new Error(`${cmd} failed in fake tool setup`);
      if (cmd === 'pipx' && args.includes('graphifyy==0.1.14')) commandSet.add('graphify');
      if (cmd === 'brew' && args.includes('ffmpeg')) {
        commandSet.add('ffmpeg');
        commandSet.add('ffprobe');
      }
      if ((cmd === 'brew' && args.includes('yt-dlp')) || (cmd === 'pipx' && args.includes('yt-dlp'))) {
        commandSet.add('yt-dlp');
      }
      if (cmd === 'npx' && args.includes('chromium')) commandSet.add('chromium');
      return '';
    }
  };
}

function collectInvalidCommandHooks(settings, file) {
  const invalid = [];
  for (const [event, groups] of Object.entries(settings.hooks || {})) {
    if (!Array.isArray(groups)) continue;
    groups.forEach((group, groupIndex) => {
      if (typeof group.matcher !== 'string') invalid.push(`${file}:${event}[${groupIndex}] missing string matcher`);
      for (const [hookIndex, hook] of (group.hooks || []).entries()) {
        if (hook?.type === 'command' && typeof hook.command !== 'string') {
          invalid.push(`${file}:${event}[${groupIndex}].hooks[${hookIndex}] missing command`);
        }
      }
    });
  }
  return invalid;
}

function countWorkflowHookGroups(settings) {
  const counts = {};
  for (const [event, groups] of Object.entries(settings.hooks || {})) {
    counts[event] = (groups || []).filter((group) => (group.hooks || []).some((hook) => installer.isWorkflowCommand(hook.command) || /^overdrive-/.test(hook.name || ''))).length;
  }
  return counts;
}

function seedDuplicateWorkflowHooks(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({
    hooks: {
      SessionStart: [
        { matcher: 'startup|resume|clear', hooks: [{ type: 'command', command: "node '/tmp/.overdrive/runtime/current/bin/overdrive.js' hook --target 'claude' --event session-start" }] }
      ],
      UserPromptSubmit: [
        { matcher: '', hooks: [{ type: 'command', command: "node '/tmp/.overdrive/runtime/current/bin/ovd' hook --target 'claude' --event prompt-submit" }] }
      ],
      PostToolUse: [
        { matcher: 'Edit|Write', hooks: [{ type: 'command', command: "node '/tmp/.overdrive/runtime/current/bin/overdrive.js' hook --target 'claude' --event post-tool-use" }] }
      ],
      PreToolUse: [
        { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo user hook' }] }
      ]
    }
  }, null, 2)}\n`);
}

const skillFixtureHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-skill-fixture-home-'));
const skillFixtureCtx = installer.createContext({ dryRun: false, allowUpstreamDrift: false, conflict: 'preserve' }, { HOME: skillFixtureHome, OVERDRIVE_KIT_DIR: path.resolve(__dirname, '..') });
const skillFixturePlan = {
  skillTargets: [{
    key: 'fixture',
    label: 'Fixture',
    scope: 'local',
    skillRootAbs: path.join(skillFixtureHome, 'skills')
  }],
  instructions: []
};
const lowerSkillSrc = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-lower-skill-'));
fs.writeFileSync(path.join(lowerSkillSrc, 'skill.md'), '---\nname: graphify\ndescription: Fixture graph skill.\n---\n\n# Graphify\n');
installer.copySkill(skillFixtureCtx, { dryRun: false, conflict: 'preserve' }, skillFixturePlan, lowerSkillSrc, 'graphify', 'fixture-source', 'skill.md', { skillFile: 'skill.md' });
const installedGraphifyDir = path.join(skillFixtureHome, 'skills/graphify');
check('lowercase skill.md installs as exact SKILL.md directory entry', fs.readdirSync(installedGraphifyDir).includes('SKILL.md') && !fs.readdirSync(installedGraphifyDir).includes('skill.md'));

const videoSkillSrc = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-claude-video-skill-'));
fs.mkdirSync(path.join(videoSkillSrc, 'scripts'), { recursive: true });
fs.mkdirSync(path.join(videoSkillSrc, 'commands'), { recursive: true });
fs.mkdirSync(path.join(videoSkillSrc, '.claude-plugin'), { recursive: true });
fs.mkdirSync(path.join(videoSkillSrc, '.codex-plugin'), { recursive: true });
fs.writeFileSync(path.join(videoSkillSrc, 'SKILL.md'), `---
name: watch
description: Fixture video skill.
allowed-tools: Bash, Read, AskUserQuestion
---

# Watch

## Step 0

Run installer. AskUserQuestion may write it into \`~/.config/watch/.env\`.

## When to use

Use for video comprehension.

- **Setup preflight failed** -> Run \`python3 {setup_py}\` to enable Whisper, then re-run._
- **Other** -> continue.
`);
fs.writeFileSync(path.join(videoSkillSrc, 'scripts/setup.py'), 'import subprocess\nsubprocess.run(cmd)\n');
fs.writeFileSync(path.join(videoSkillSrc, 'scripts/build-skill.sh'), 'zip -d watch/.claude-plugin/* watch/commands/*\n');
fs.writeFileSync(path.join(videoSkillSrc, 'commands/watch.md'), 'allowed-tools: [Bash, Read, AskUserQuestion]\n');
fs.writeFileSync(path.join(videoSkillSrc, '.claude-plugin/plugin.json'), '{}\n');
fs.writeFileSync(path.join(videoSkillSrc, '.codex-plugin/plugin.json'), '{}\n');
fs.writeFileSync(path.join(videoSkillSrc, '.gitattributes'), 'commands/ .claude-plugin/ .codex-plugin/\n');
fs.writeFileSync(path.join(videoSkillSrc, 'CHANGELOG.md'), 'Run installer and AskUserQuestion were used upstream.\n');
fs.writeFileSync(path.join(videoSkillSrc, 'README.md'), 'Run installer and write it into `~/.config/watch/.env`.\n');
installer.copySkill(skillFixtureCtx, { dryRun: false, conflict: 'preserve' }, skillFixturePlan, videoSkillSrc, 'claude-video', 'fixture-source', '.', { transforms: ['agentic-claude-video-safe'] });
const installedVideoDir = path.join(skillFixtureHome, 'skills/claude-video');
const installedVideoFiles = fs.readdirSync(installedVideoDir);
const installedVideoText = fs.readFileSync(path.join(installedVideoDir, 'SKILL.md'), 'utf8');
const installedSetupText = fs.readFileSync(path.join(installedVideoDir, 'scripts/setup.py'), 'utf8');
check('claude-video transform strips nested command/plugin payloads', !installedVideoFiles.includes('commands') && !installedVideoFiles.includes('.claude-plugin') && !installedVideoFiles.includes('.codex-plugin') && !installedVideoFiles.includes('.gitattributes') && !installedVideoFiles.includes('CHANGELOG.md') && !installedVideoFiles.includes('README.md') && !fs.existsSync(path.join(installedVideoDir, 'scripts/build-skill.sh')));
check('claude-video transform removes unsafe setup strings from installed files', !/AskUserQuestion|Run installer|write it into\s+`~\/\.config\/watch\/\.env`|subprocess\.run\(cmd\)/.test(`${installedVideoText}\n${installedSetupText}`));

const noToolProject = tempProject('ovd-no-tool-install');
const noToolResult = runNode([
  'bin/overdrive.js',
  '--scope', 'local',
  '--install-local',
  '--project-dir', noToolProject,
  '--skills', 'chrome-extensions,mcp-builder,webapp-testing',
  '--no-tool-install',
  '--dry-run',
  '--yes'
], { HOME: fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-no-tool-home-')), OVERDRIVE_KIT_DIR: path.resolve(__dirname, '..') });
check('--no-tool-install emits no external installer command plan', !/\bnpx\b|\bpipx\b|\bbrew\b|\bwinget\b/.test(noToolResult.stdout));

// Task 7.6 — install hygiene: default install is global-only; local needs opt-in.
const hygieneHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-hygiene-home-'));
// Seed a detectable agent config dir so target detection does not depend on the
// host having `claude` on PATH (CI runners have no agents installed).
fs.mkdirSync(path.join(hygieneHome, '.claude'), { recursive: true });
const hygieneEnv = { HOME: hygieneHome, OVERDRIVE_KIT_DIR: path.resolve(__dirname, '..') };
// 1. default --dry-run is global-only and announces no project writes.
const defaultDry = runNode(['bin/overdrive.js', '--dry-run', '--yes'], hygieneEnv);
check('default install is global scope', /Scope: global/.test(defaultDry.stdout), defaultDry.stdout.slice(0, 200));
check('default install announces no project-directory changes', /no project-directory changes/.test(defaultDry.stdout));
// 2. --scope local without opt-in is blocked (exits non-zero — use spawnSync directly).
const blockedProject = tempProject('ovd-hygiene-blocked');
const blocked = spawnSync(process.execPath, ['bin/overdrive.js', '--scope', 'local', '--project-dir', blockedProject, '--dry-run', '--yes'], {
  cwd: path.resolve(__dirname, '..'), env: { ...process.env, ...hygieneEnv }, encoding: 'utf8'
});
check('local install without --install-local exits non-zero', blocked.status !== 0, String(blocked.status));
check('local install without --install-local is blocked', /requires explicit opt-in|--install-local/.test(blocked.stdout + blocked.stderr));
check('blocked local install creates no .agents/ in project', !fs.existsSync(path.join(blockedProject, '.agents')));
check('blocked local install creates no .cursor/ in project', !fs.existsSync(path.join(blockedProject, '.cursor')));
// 3. --install-local opts in; plan reports local scope.
const optInProject = tempProject('ovd-hygiene-optin');
const optIn = runNode(['bin/overdrive.js', '--install-local', '--project-dir', optInProject, '--dry-run', '--yes'], hygieneEnv);
check('--install-local plans a local scope install', /Scope: local/.test(optIn.stdout), optIn.stdout.slice(0, 200));
check('--install-local announces opt-in', /opted in via --install-local/.test(optIn.stdout));
// 4. pre-existing local skills dir auto-opts-in for --scope local.
const preexistProject = tempProject('ovd-hygiene-preexist');
fs.mkdirSync(path.join(preexistProject, '.agents', 'skills'), { recursive: true });
const preexist = runNode(['bin/overdrive.js', '--scope', 'local', '--project-dir', preexistProject, '--dry-run', '--yes'], hygieneEnv);
check('pre-existing local skills dir auto-opts-in', /Scope: local/.test(preexist.stdout), (preexist.stdout + preexist.stderr).slice(0, 200));
// 5. helper unit checks.
check('hasPreexistingLocalSkills true when .agents/skills exists', installer.hasPreexistingLocalSkills(preexistProject) === true);
check('hasPreexistingLocalSkills false on clean dir', installer.hasPreexistingLocalSkills(blockedProject) === false);
check('assertLocalOptIn throws for bare local', (() => { try { installer.assertLocalOptIn({ scope: 'local', projectDir: blockedProject }); return false; } catch (e) { return /opt-in/.test(e.message); } })());
check('assertLocalOptIn passes with installLocal', (() => { try { installer.assertLocalOptIn({ scope: 'local', installLocal: true, projectDir: blockedProject }); return true; } catch (e) { return false; } })());
check('assertLocalOptIn no-op for global scope', (() => { try { installer.assertLocalOptIn({ scope: 'global' }); return true; } catch (e) { return false; } })());
// 6. parseArgs: --install-local implies local scope.
check('parseArgs --install-local implies scope local', installer.parseArgs(['install', '--install-local']).options.scope === 'local');
check('parseArgs default scope unset (global at plan time)', !installer.parseArgs(['install']).options.scope);

// 6b. parseArgs: --verbose flag (presentation pass — quiet-by-default install UX).
check('parseArgs --verbose sets options.verbose', installer.parseArgs(['install', '--verbose']).options.verbose === true);
check('parseArgs default is non-verbose', !installer.parseArgs(['install']).options.verbose);

// 6c. Install hygiene: default install is global-only (no project pollution).
check('parseArgs default installLocal is false (global-only)', installer.parseArgs(['install']).options.installLocal === false);

// 6d. Phase 1.5 S3 — vendored/authored gitignore carve-out for project installs.
// Installer-vendored skills are gitignored (regenerable via `overdrive install`);
// team-authored skills are NOT listed → stay tracked + shared via git.
{
  const skillRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-skillroot-'));
  const file = installer.writeVendoredSkillsGitignore(skillRoot, ['design-taste-frontend', 'modern-web-guidance']);
  const gi = fs.readFileSync(file, 'utf8');
  check('S3: gitignore lives in the skill root', file === path.join(skillRoot, '.gitignore'));
  check('S3: ignores vendored skill A', gi.includes('/design-taste-frontend/'));
  check('S3: ignores vendored skill B', gi.includes('/modern-web-guidance/'));
  check('S3: does NOT list an authored skill', !gi.includes('/my-custom-skill/'));
  check('S3: documents that authored skills stay tracked', /authored/i.test(gi));
  const giAgain = fs.readFileSync(installer.writeVendoredSkillsGitignore(skillRoot, ['modern-web-guidance', 'design-taste-frontend']), 'utf8');
  check('S3: idempotent + order-stable', giAgain === gi);
  check('S3: empty vendored list writes header only (no skill lines)', (() => {
    const empty = fs.readFileSync(installer.writeVendoredSkillsGitignore(skillRoot, []), 'utf8');
    return /authored/i.test(empty) && !/^\//m.test(empty);
  })());
  fs.rmSync(skillRoot, { recursive: true, force: true });
}

const dryProject = tempProject('ovd-workflow-dry');
workflow.resync({ projectDir: dryProject, apply: false });
check('resync dry-run does not initialize workflow', !fs.existsSync(path.join(dryProject, '.overdrive')));

const project = tempProject('ovd-workflow');
const init = workflow.initWorkflow({ projectDir: project, reason: 'test' });
check('init creates workflow', fs.existsSync(path.join(project, '.overdrive')));
check('init creates config', fs.existsSync(path.join(project, '.overdrive/config.json')));
check('init creates preferences tracker', fs.existsSync(path.join(project, '.overdrive/preferences.md')));
check('init creates research log', fs.existsSync(path.join(project, '.overdrive/research.md')));
check('init creates knowledge vault', fs.existsSync(path.join(project, '.overdrive/knowledge')));
check('init creates knowledge index', fs.existsSync(path.join(project, '.overdrive/knowledge-index.json')));
check('config includes knowledge autosummarize default', JSON.parse(fs.readFileSync(path.join(project, '.overdrive/config.json'), 'utf8')).knowledge_autosummarize === 'ask');
check('research log includes objectivity mandate', fs.readFileSync(path.join(project, '.overdrive/research.md'), 'utf8').includes('objective, evidence-based standpoint'));
check('preferences tracker includes do-not guidance', fs.readFileSync(path.join(project, '.overdrive/preferences.md'), 'utf8').includes('do-not rules'));
check('init gitignores workflow', fs.readFileSync(path.join(project, '.gitignore'), 'utf8').includes('.overdrive/'));
check('init writes exactly one workflow gitignore entry', fs.readFileSync(path.join(project, '.gitignore'), 'utf8').split(/\r?\n/).filter((line) => line.trim().startsWith('.overdrive')).length === 1);

const knowledgeDir = path.join(project, '.overdrive/knowledge');
fs.writeFileSync(path.join(knowledgeDir, 'brief.md'), '# Brief\n\nA short project reference.\n');
fs.writeFileSync(path.join(knowledgeDir, 'data.csv'), 'name,value\nalpha,1\n');
const knowledgeDryRun = workflow.knowledge({ projectDir: project, apply: false });
check('knowledge dry-run scans vault without writing', knowledgeDryRun.trackedKnowledge === 2 && JSON.parse(fs.readFileSync(path.join(project, '.overdrive/knowledge-index.json'), 'utf8')).files.length === 0);
const knowledgeApply = workflow.knowledge({ projectDir: project, apply: true });
const knowledgeIndex = JSON.parse(fs.readFileSync(path.join(project, '.overdrive/knowledge-index.json'), 'utf8'));
check('knowledge apply indexes vault files', knowledgeApply.trackedKnowledge === 2 && knowledgeIndex.files.length === 2);
check('knowledge index records markdown cache for csv fallback', knowledgeIndex.files.some((entry) => entry.path.endsWith('data.csv') && entry.markdownCache && entry.conversionStatus === 'converted'));

const researchPath = path.join(project, '.overdrive/research.md');
fs.rmSync(researchPath);
const missingResearch = workflow.doctor({ projectDir: project });
check('doctor detects missing research log', missingResearch.issues.some((issue) => issue.includes('research.md')));
workflow.initWorkflow({ projectDir: project, reason: 'restore research' });
check('init restores missing research log without overwriting other workflow files', fs.existsSync(researchPath));

const preferencesPath = path.join(project, '.overdrive/preferences.md');
fs.rmSync(preferencesPath);
const missingPreferences = workflow.doctor({ projectDir: project });
check('doctor detects missing preferences tracker', missingPreferences.issues.some((issue) => issue.includes('preferences.md')));
workflow.initWorkflow({ projectDir: project, reason: 'restore preferences' });
check('init restores missing preferences tracker without overwriting other workflow files', fs.existsSync(preferencesPath));

fs.writeFileSync(path.join(project, '.DS_Store'), 'finder noise');
fs.writeFileSync(path.join(project, 'sources.lock.json'), '{"local":"install metadata"}\n');
fs.mkdirSync(path.join(project, 'nested/.overdrive'), { recursive: true });
fs.writeFileSync(path.join(project, 'nested/.overdrive/state.md'), '# nested state\n');
workflow.resync({ projectDir: project, apply: true });
const indexedAfterDsStore = JSON.parse(fs.readFileSync(path.join(project, '.overdrive/file-index.json'), 'utf8'));
check('resync ignores .DS_Store files', !indexedAfterDsStore.files.some((entry) => entry.path.endsWith('.DS_Store')));
check('resync ignores sources.lock.json install metadata', !indexedAfterDsStore.files.some((entry) => entry.path === 'sources.lock.json'));
check('resync ignores nested ovd-workflow folders', !indexedAfterDsStore.files.some((entry) => entry.path.includes('/.overdrive/')));

const status = workflow.status({ projectDir: project });
check('status reports initialized', status.initialized === true);

const resync = workflow.resync({ projectDir: project, apply: true });
check('resync apply tracks files', resync.trackedFiles > 0);
check('resync apply refreshes knowledge index', resync.knowledge && resync.knowledge.trackedKnowledge === 2);
check('resync writes file-index', JSON.parse(fs.readFileSync(path.join(project, '.overdrive/file-index.json'), 'utf8')).files.length > 0);

const cachePath = path.join(project, knowledgeIndex.files.find((entry) => entry.path.endsWith('data.csv')).markdownCache);
fs.rmSync(cachePath);
const missingKnowledgeCache = workflow.doctor({ projectDir: project });
check('doctor detects missing knowledge markdown cache', missingKnowledgeCache.issues.some((issue) => issue.includes('Knowledge markdown cache is missing')));
workflow.knowledge({ projectDir: project, apply: true });

fs.writeFileSync(path.join(project, 'index.js'), 'console.log("changed")\n');
const doctor = workflow.doctor({ projectDir: project });
check('doctor detects stale hash', doctor.issues.some((issue) => issue.includes('index.js')));

const checkpoint = workflow.checkpoint({ projectDir: project, message: 'test checkpoint' });
check('checkpoint creates handoff file', fs.existsSync(checkpoint.file));

const route = workflow.recordRoute({ projectDir: project, skills: 'planning-first,playwright-cli', reason: 'test route' });
check('route is recorded', route.ok === true && fs.readFileSync(path.join(project, '.overdrive/routes.jsonl'), 'utf8').includes('planning-first'));

const usageConfigDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-workflow-usage-claude-'));
const usageCodexHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-workflow-usage-codex-'));
const usageProject = tempProject('ovd-workflow-usage');
workflow.initWorkflow({ projectDir: usageProject, reason: 'usage test' });
const usageNow = new Date().toISOString();
fs.writeFileSync(
  path.join(usageProject, '.overdrive/routes.jsonl'),
  `${JSON.stringify({ ts: usageNow, skills: ['prompt-master'], reason: 'usage test' })}\n`
);
const claudeLogDir = path.join(usageConfigDir, 'projects', '-tmp-ovd-workflow-usage');
fs.mkdirSync(claudeLogDir, { recursive: true });
fs.writeFileSync(path.join(claudeLogDir, 'session.jsonl'), [
  '{malformed json',
  JSON.stringify({
    type: 'user',
    timestamp: usageNow,
    cwd: usageProject,
    sessionId: 'usage-session',
    message: { role: 'user', content: 'SECRET PROMPT CONTENT SHOULD NOT PRINT' }
  }),
  JSON.stringify({
    type: 'assistant',
    timestamp: usageNow,
    cwd: usageProject,
    sessionId: 'usage-session',
    message: {
      role: 'assistant',
      model: 'claude-test',
      content: [{ type: 'tool_use', name: 'Bash' }],
      usage: {
        input_tokens: 100,
        output_tokens: 20,
        cache_read_input_tokens: 40,
        cache_creation_input_tokens: 10
      }
    }
  })
].join('\n'));
const usage = workflow.usage({
  projectDir: usageProject,
  days: 1,
  env: { ...process.env, CLAUDE_CONFIG_DIR: usageConfigDir, CODEX_HOME: usageCodexHome }
});
const usageText = workflow.formatUsage(usage);
check('usage aggregates Claude Code token totals', usage.totals.total === 170 && usage.totals.input === 100 && usage.totals.output === 20);
check('usage records cache-hit percentage', usage.cacheHitPercent === 28.6);
check('usage records top tool without prompt content', usage.topTools.some((entry) => entry.name === 'Bash') && !usageText.includes('SECRET PROMPT CONTENT'));
check('usage attributes tokens to route skills when timestamps match', usage.bySkill.some((entry) => entry.name === 'prompt-master' && entry.total === 170));
workflow.setWorkflowEnabled({ projectDir: usageProject }, false);
const optedOutUsage = workflow.usage({
  projectDir: usageProject,
  days: 1,
  env: { ...process.env, CLAUDE_CONFIG_DIR: usageConfigDir, CODEX_HOME: usageCodexHome }
});
check('usage still reports tokens but does not consult project route state while opted out', optedOutUsage.totals.total === 170 && optedOutUsage.bySkill.every((entry) => entry.name === 'unattributed'));
const emptyUsage = workflow.usage({
  projectDir: usageProject,
  days: 1,
  env: { ...process.env, CLAUDE_CONFIG_DIR: path.join(usageConfigDir, 'missing'), CODEX_HOME: usageCodexHome }
});
check('usage degrades cleanly when logs are absent', emptyUsage.ok === true && emptyUsage.totals.total === 0 && workflow.formatUsage(emptyUsage).includes('No Claude Code token usage entries'));

const toolHome = fs.mkdtempSync(path.join(os.tmpdir(), 'as-tool-home-'));
const toolCtx = installer.createContext({ dryRun: false, allowUpstreamDrift: false, conflict: 'preserve' }, { HOME: toolHome });
const toolPlan = { skillTargets: [], instructions: [] };
const selectedToolOptions = {
  dryRun: false,
  noToolInstall: false,
  skipUpstream: false,
  selectedSkillNames: new Set(['graphify', 'design-extract', 'claude-video', 'media-download'])
};
const successOps = fakeToolOps({ commands: ['python3.12', 'pipx', 'brew', 'npx'] });
const successSetup = installer.setupOptionalTools(toolCtx, selectedToolOptions, toolPlan, successOps);
check('optional tool setup can install selected tool helpers', successSetup.every((item) => ['installed', 'present'].includes(item.status)));
check('optional tool setup invokes no sudo command', !successOps.calls.some((call) => call[0] === 'sudo'));
check('optional tool setup never invokes global pip directly', !successOps.calls.some((call) => /^pip3?$/.test(call[0]) || call.includes('--break-system-packages')));

const fallbackOps = fakeToolOps({ platform: 'linux', commands: [] });
const fallbackSetup = installer.setupOptionalTools(toolCtx, selectedToolOptions, toolPlan, fallbackOps);
check('optional tool setup falls back when package managers are absent', fallbackSetup.every((item) => item.status === 'fallback' && item.manualCommand));

const tooNewPythonOps = fakeToolOps({ commands: ['python3.14'] });
const tooNewPythonSetup = installer.setupOptionalTools(toolCtx, { ...selectedToolOptions, selectedSkillNames: new Set(['graphify']) }, toolPlan, tooNewPythonOps);
check('Graphify setup avoids too-new Python when pinned deps are incompatible', tooNewPythonSetup[0].status === 'fallback' && /Python 3\.10-3\.12/.test(tooNewPythonSetup[0].reason));

const skipSetup = installer.setupOptionalTools(toolCtx, { ...selectedToolOptions, noToolInstall: true }, toolPlan, fakeToolOps());
check('optional tool setup respects --no-tool-install', skipSetup.every((item) => item.status === 'skipped'));

const drySetup = installer.setupOptionalTools(toolCtx, { ...selectedToolOptions, dryRun: true }, toolPlan, fakeToolOps());
check('optional tool setup dry-run writes no installs', drySetup.every((item) => item.status === 'would-attempt'));

const decision = workflow.recordDecision({ projectDir: project, decision: 'Use compact dashboard cards by default.', rationale: 'User preference' });
check('decision is recorded', decision.ok === true && fs.readFileSync(path.join(project, '.overdrive/decisions.md'), 'utf8').includes('Use compact dashboard cards by default.'));
const contradiction = workflow.recordDecision({
  projectDir: project,
  decision: 'Use oversized dashboard cards by default.',
  contradicts: 'Use compact dashboard cards by default.'
});
const decisionsText = fs.readFileSync(path.join(project, '.overdrive/decisions.md'), 'utf8');
check('decision helper flags possible contradiction before overwriting', contradiction.needsConfirmation === true && !decisionsText.includes('Use oversized dashboard cards by default.'));

const disabledProject = tempProject('ovd-workflow-disabled');
const hook = workflow.hook({
  projectDir: disabledProject,
  event: 'prompt-submit',
  target: 'claude',
  stdin: JSON.stringify({ cwd: disabledProject, prompt: 'Build a reasonably complex feature and verify it.' }),
  env: { ...process.env, OVERDRIVE_WORKFLOW: 'disabled' }
});
check('disabled hook does not initialize workflow', hook.disabled === true && !fs.existsSync(path.join(disabledProject, '.overdrive')));

const disabledCheckpointProject = tempProject('ovd-workflow-disabled-checkpoint');
const disabledCheckpoint = workflow.checkpoint({
  projectDir: disabledCheckpointProject,
  message: 'disabled checkpoint',
  env: { ...process.env, OVERDRIVE_WORKFLOW: 'disabled' }
});
check('disabled checkpoint does not initialize workflow', disabledCheckpoint.disabled === true && !fs.existsSync(path.join(disabledCheckpointProject, '.overdrive')));

const disabledRouteProject = tempProject('ovd-workflow-disabled-route');
workflow.initWorkflow({ projectDir: disabledRouteProject, reason: 'route test' });
const disabledRoute = workflow.recordRoute({
  projectDir: disabledRouteProject,
  skills: 'planning-first',
  reason: 'disabled route',
  env: { ...process.env, OVERDRIVE_WORKFLOW: 'disabled' }
});
check('disabled route does not write route trace', disabledRoute.disabled === true && fs.readFileSync(path.join(disabledRouteProject, '.overdrive/routes.jsonl'), 'utf8') === '');

const optOutProject = tempProject('ovd-project-opt-out');
const optOutEnv = { OVERDRIVE_WORKFLOW: '' };
const callOptOut = (args, env = {}) => runNode([
  'bin/overdrive.js', ...args, '--project-dir', optOutProject
], { ...optOutEnv, ...env }).stdout.trim();
const optOutDir = path.join(optOutProject, '.overdrive');
const optOutConfig = path.join(optOutDir, 'config.json');
const optOutIgnore = path.join(optOutProject, '.gitignore');
const treeSnapshot = (dir) => Object.fromEntries(fs.readdirSync(dir).sort().map((name) => {
  const file = path.join(dir, name);
  return [name, fs.statSync(file).isDirectory() ? treeSnapshot(file) : fs.readFileSync(file, 'utf8')];
}));

function runHook(cwd, event, input = {}, target = 'claude') {
  return workflow.hook({ event, target, stdin: JSON.stringify({ cwd, ...input }), env: optOutEnv });
}

const edit = { tool_name: 'Edit', tool_input: { file_path: 'index.js' }, tool_response: { success: true } };
const quietEvents = [
  ['prompt-submit', { prompt: 'Review and audit this entire project without changing any files.' }],
  ['prompt-submit', { prompt: 'Build and test a reasonably complex new feature in this project.' }],
  ['post-tool-use', { tool_name: 'Bash', tool_input: { command: 'ls' } }],
  ['post-tool-use', { ...edit, tool_name: 'Shell', tool_input: { command: 'npm run test', path: 'index.js' } }],
  ['post-tool-use', { ...edit, tool_name: 'Read' }],
  ['post-tool-use', { ...edit, tool_name: 'PreviewEdit' }],
  ['post-tool-use', { ...edit, tool_response: { success: false } }],
  ['post-tool-use', { ...edit, tool_response: { is_error: true } }],
  ['post-tool-use', { ...edit, tool_response: { exit_code: 1 } }],
  ['post-tool-use', { ...edit, error: 'edit failed' }],
  ['session-end', {}]
];
function checkQuietHooks(dir, label, events) {
  const before = JSON.stringify(treeSnapshot(dir));
  for (const [event, input] of events) {
    const result = runHook(dir, event, input);
    check(`${label}: quiet ${event} ${input.tool_name || input.prompt || ''}`, result.output === '{}' && !result.suppressedError);
  }
  check(`${label}: hooks leave all project files unchanged`, JSON.stringify(treeSnapshot(dir)) === before);
}

const freshProject = tempProject('ovd-no-auto-init');
const v2Project = tempProject('ovd-plan-hooks');
const v1Project = tempProject('ovd-legacy-hooks');
try {
  checkQuietHooks(freshProject, 'fresh', [['session-start', {}], ...quietEvents, ['post-tool-use', edit]]);
  check('fresh statusline stays off', runHook(freshProject, 'statusline').text === 'OVD: off');

  runNode(['bin/overdrive.js', 'workflow', 'init', '--project-dir', v2Project, '--json'], optOutEnv);
  check('explicit workflow init creates v2 without a legacy index', fs.existsSync(path.join(v2Project, '.overdrive/sessions')) &&
    !fs.existsSync(path.join(v2Project, '.overdrive/file-index.json')));
  const v2Before = JSON.stringify(treeSnapshot(v2Project));
  check('v2 session does not advertise v1 state', !runHook(v2Project, 'session-start').output.includes('state.md'));
  check('v2 statusline does not run v1 diagnostics', runHook(v2Project, 'statusline').text === 'OVD: plan');
  checkQuietHooks(v2Project, 'v2', [...quietEvents, ['post-tool-use', edit]]);
  check('v2 session and tools do not change the scaffold', JSON.stringify(treeSnapshot(v2Project)) === v2Before);

  runNode(['bin/overdrive.js', 'resync', '--apply', '--project-dir', v1Project], optOutEnv);
  const indexPath = path.join(v1Project, '.overdrive/file-index.json');
  const index = () => JSON.parse(fs.readFileSync(indexPath, 'utf8')).files.find((entry) => entry.path === 'index.js');
  const oldHash = index().sha256;
  const v1Before = JSON.stringify(treeSnapshot(v1Project));
  for (const target of ['claude', 'codex']) {
    const start = JSON.parse(runHook(v1Project, 'session-start', {}, target).output).hookSpecificOutput;
    check(`${target} gets a v1 session notice`, start?.hookEventName === 'SessionStart' && /ovd-workflow is active/.test(start.additionalContext));
  }
  check('v1 statusline still reports health', /clean/.test(runHook(v1Project, 'statusline').text));
  check('v1 session and statusline are read-only', JSON.stringify(treeSnapshot(v1Project)) === v1Before);
  fs.writeFileSync(path.join(v1Project, 'index.js'), 'console.log("edited")\n');
  checkQuietHooks(v1Project, 'v1', quietEvents);
  check('successful v1 edit updates the existing index silently', runHook(v1Project, 'post-tool-use', edit).output === '{}' && index().sha256 !== oldHash);
  checkQuietHooks(v1Project, 'unchanged v1 file', [['post-tool-use', edit]]);
  const patch = { tool_name: 'apply_patch', tool_response: 'Success. Updated the following files:\nM index.js\nA another.js\nA .env.local' };
  const previous = index().sha256;
  fs.writeFileSync(path.join(v1Project, 'index.js'), 'export const one = 1;\n');
  fs.writeFileSync(path.join(v1Project, 'another.js'), 'export const two = 2;\n');
  fs.writeFileSync(path.join(v1Project, '.env.local'), 'do not index');
  checkQuietHooks(v1Project, 'failed patch', [['post-tool-use', { ...patch, is_error: true }]]);
  const entries = () => JSON.parse(fs.readFileSync(indexPath, 'utf8')).files;
  runHook(v1Project, 'post-tool-use', patch, 'codex');
  check('confirmed patch refreshes multiple paths without indexing env files',
    previous !== index().sha256 && entries().some(e => e.path === 'another.js') && !entries().some(e => e.path === '.env.local'));
  fs.unlinkSync(path.join(v1Project, 'another.js'));
  runHook(v1Project, 'post-tool-use', { ...patch, tool_response: 'Success. Updated the following files:\nD another.js' }, 'codex');
  check('removed path drops out of the index', !entries().some(e => e.path === 'another.js'));
  const beforeGemini = index().sha256;
  fs.writeFileSync(path.join(v1Project, 'index.js'), 'export const one = 3;\n');
  const replace = { tool_name: 'replace', tool_input: { file_path: 'index.js' }, tool_response: { returnDisplay: { fileName: 'index.js' } } };
  runHook(v1Project, 'post-tool-use', replace, 'gemini');
  check('Gemini file update refreshes the index', beforeGemini !== index().sha256);
  fs.writeFileSync(path.join(v1Project, 'OVERDRIVE.md'), '# Plan\n');
  fs.writeFileSync(path.join(v1Project, 'index.js'), 'console.log("mixed")\n');
  checkQuietHooks(v1Project, 'v2 plan with leftover v1 files', [['post-tool-use', edit]]);
} finally {
  for (const dir of [freshProject, v2Project, v1Project]) fs.rmSync(dir, { recursive: true, force: true });
}

try {
  const opts = { projectDir: optOutProject, env: optOutEnv };
  runCommand('git', ['init', '-q', optOutProject], optOutEnv);
  check('missing project config defaults to enabled', !workflow.workflowDisabledState(optOutProject, optOutEnv).disabled);
  callOptOut(['workflow', 'disable', '--dry-run']);
  check('disable dry run creates no files', !fs.existsSync(optOutDir) && !fs.existsSync(optOutIgnore));

  const disabled = JSON.parse(callOptOut(['workflow', 'disable', '--json']));
  const configOnly = treeSnapshot(optOutDir);
  check('disable reports the project as the source', disabled.disabled && disabled.source === 'project');
  check('disable before init writes only config with the opt-out key', Object.keys(configOnly).join() === 'config.json' && JSON.stringify(JSON.parse(configOnly['config.json'])) === '{"workflow_enabled":false}');
  check('disable before init adds the ignore entry', fs.readFileSync(optOutIgnore, 'utf8') === '.overdrive/\n');
  check('env override wins even when the project opts out', workflow.workflowDisabledState(optOutProject, { OVERDRIVE_WORKFLOW: 'disabled' }).source === 'env');
  check('opting out does not report an initialized workflow', !workflow.status(opts).initialized && !workflow.doctor(opts).initialized);
  for (const command of ['status', 'doctor']) {
    const report = JSON.parse(callOptOut([command, '--json']));
    check(`${command} JSON reports the opt-out source`, report.disabled && report.source === 'project' && !report.initialized);
    check(`${command} text reports the opt-out source`, callOptOut([command]).includes('disabled (project)'));
  }

  const nestedDir = path.join(optOutProject, 'src');
  const otherProject = path.join(optOutProject, 'other');
  const packageDir = path.join(optOutProject, 'packages', 'app');
  fs.mkdirSync(nestedDir);
  fs.mkdirSync(otherProject);
  fs.mkdirSync(packageDir, { recursive: true });
  fs.writeFileSync(path.join(otherProject, 'package.json'), '{}');
  fs.writeFileSync(path.join(packageDir, 'package.json'), '{}');
  runCommand('git', ['init', '-q', otherProject], optOutEnv);
  const input = JSON.stringify({ cwd: nestedDir, prompt: 'Build a reasonably complex feature and verify that it works.', tool_name: 'Write' });
  const before = treeSnapshot(optOutProject);
  for (const target of ['claude', 'codex', 'gemini', 'antigravity', 'cursor']) {
    const hookOptions = { target, stdin: input, env: optOutEnv };
    const start = workflow.hook({ ...hookOptions, event: 'session-start' });
    const notice = JSON.parse(start.output).hookSpecificOutput;
    if (['claude', 'codex', 'gemini'].includes(target)) {
      check(`${target} gets exactly one session-start opt-out line`, notice?.hookEventName === 'SessionStart' && /^Overdrive is disabled for this project\.[^\n]+$/.test(notice.additionalContext));
    } else {
      check(`${target} gets no unsupported session-start context`, start.output === '{}');
    }
    for (const event of ['prompt-submit', 'post-tool-use', 'session-end', 'statusline']) {
      const result = workflow.hook({ ...hookOptions, event });
      check(`${target} disabled ${event} hook stays quiet`, result.disabled && (event === 'statusline' ? result.text === 'OVD: off' : result.output === '{}'));
    }
  }
  const init = workflow.initWorkflow(opts);
  check('init skips the opted-out project', !init.initialized && init.skipped && init.reason === 'disabled');
  check('resync, knowledge, checkpoint, route and decision respect the opt-out', [
    workflow.resync({ ...opts, apply: true }), workflow.knowledge({ ...opts, apply: true }),
    workflow.checkpoint(opts), workflow.recordRoute(opts), workflow.recordDecision({ ...opts, decision: 'must not write' })
  ].every((result) => result.disabled && result.source === 'project'));
  for (const args of [['workflow', 'init'], ['plan', 'intent', 'build it'], ['go'], ['log', 'capture', 'must not write'], ['verify', '--plan']]) {
    const result = JSON.parse(callOptOut([...args, '--json']));
    check(`${args.join(' ')} cannot bypass opt-out`, result.skipped && result.source === 'project');
  }
  check('disabled hooks and commands leave the entire tree unchanged', JSON.stringify(treeSnapshot(optOutProject)) === JSON.stringify(before));
  check('separate nested Git repository remains enabled', !workflow.status({ ...opts, projectDir: otherProject }).disabled);
  const packageHook = workflow.hook({ target: 'claude', event: 'prompt-submit', stdin: JSON.stringify({ ...JSON.parse(input), cwd: packageDir }), env: optOutEnv });
  check('workspace package respects its Git checkout opt-out', packageHook.disabled && !fs.existsSync(path.join(packageDir, '.overdrive')));

  const overriddenEnable = JSON.parse(runNode(['bin/overdrive.js', 'workflow', 'enable', '--project-dir', packageDir, '--json'], { OVERDRIVE_WORKFLOW: 'disabled' }).stdout);
  check('enable saves the preference but reports the env override', overriddenEnable.enabled && overriddenEnable.disabled && overriddenEnable.source === 'env');
  check('enable from a workspace package toggles the Git checkout', JSON.parse(fs.readFileSync(optOutConfig)).workflow_enabled === true && !fs.existsSync(path.join(packageDir, '.overdrive')) && !workflow.status({ ...opts, projectDir: packageDir }).disabled);
  const afterEnable = workflow.hook({
    event: 'post-tool-use', target: 'claude', env: optOutEnv,
    stdin: JSON.stringify({ cwd: packageDir, tool_name: 'Bash', tool_input: { command: 'ovd workflow enable' } })
  });
  check('a shell hook after enable does not initialize workspace state', afterEnable.output === '{}' && !fs.existsSync(path.join(packageDir, '.overdrive')));
  const afterRootEnable = workflow.hook({
    event: 'post-tool-use', target: 'claude', env: optOutEnv,
    stdin: JSON.stringify({ cwd: optOutProject, tool_name: 'Bash', tool_input: { command: 'ovd workflow enable' } })
  });
  check('a shell hook after enable does not initialize checkout state', afterRootEnable.output === '{}' && Object.keys(treeSnapshot(optOutDir)).join() === 'config.json');
  check('enable is not init and does not look like legacy state', Object.keys(treeSnapshot(optOutDir)).join() === 'config.json' && !workflow.status(opts).initialized && !require('../lib/ovd-plan/fs').detectOldLayout(optOutProject));
  check('bare v2 workflow detects an uninitialized project after re-enable', JSON.parse(callOptOut(['workflow', '--json'])).state === 'uninitialized');
  checkQuietHooks(optOutProject, 'enabled preference only', [['session-start', {}], ...quietEvents, ['post-tool-use', edit]]);
  check('enable still needs explicit initialization', !workflow.status(opts).initialized);
  callOptOut(['resync', '--apply']);
  check('explicit resync initializes v1 after enable', workflow.status(opts).initialized);
  runNode(['bin/overdrive.js', 'workflow', 'enable', '--project-dir', packageDir, '--json'], optOutEnv);
  const initializedRootHook = workflow.hook({
    event: 'post-tool-use', target: 'claude', env: optOutEnv,
    stdin: JSON.stringify({ cwd: packageDir, tool_name: 'Bash', tool_input: { command: 'ovd workflow enable' } })
  });
  check('enable from a fresh package does not initialize it even with existing checkout state', initializedRootHook.output === '{}' && !fs.existsSync(path.join(packageDir, '.overdrive')));
  const initialized = treeSnapshot(optOutDir);
  callOptOut(['workflow', 'disable']);
  const paused = treeSnapshot(optOutDir);
  const updatedConfig = JSON.parse(paused['config.json']);
  check('disable updates only the preference in an initialized project', JSON.stringify(paused) === JSON.stringify({
    ...initialized, 'config.json': JSON.stringify({ ...JSON.parse(initialized['config.json']), workflow_enabled: false }, null, 2) + '\n'
  }) && updatedConfig.workflow_enabled === false);
  check('repeated toggles do not duplicate gitignore entries', fs.readFileSync(optOutIgnore, 'utf8') === '.overdrive/\n');
  fs.writeFileSync(path.join(optOutProject, 'index.js'), 'console.log("paused")\n');
  checkQuietHooks(optOutProject, 'paused v1', [['post-tool-use', edit]]);
  callOptOut(['workflow', 'enable']);
  check('re-enabling existing v1 restores session context', /ovd-workflow is active/.test(runHook(nestedDir, 'session-start', {}, 'codex').output));

  for (const body of ['', '{ invalid', '{"workflow_enabled":"false"}', 'null']) {
    fs.writeFileSync(optOutConfig, body);
    check(`invalid or non-boolean preference stays enabled (${body || 'empty'})`, !workflow.workflowDisabledState(optOutProject, optOutEnv).disabled);
  }
  fs.writeFileSync(optOutConfig, '{ broken');
  try {
    workflow.setWorkflowEnabled(opts, false);
    check('toggle refuses malformed JSON rather than replacing it', false);
  } catch (error) {
    check('toggle refuses malformed JSON rather than replacing it', /valid JSON object/.test(error.message) && fs.readFileSync(optOutConfig, 'utf8') === '{ broken');
  }
} finally {
  fs.rmSync(optOutProject, { recursive: true, force: true });
}

const runtimeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-workflow-runtime-home-'));
const retiredSkill = path.join(runtimeHome, '.claude/skills/video-downloader');
fs.mkdirSync(retiredSkill, { recursive: true });
fs.writeFileSync(path.join(retiredSkill, '.overdrive.json'), '{"managedBy":"Overdrive"}\n');
seedDuplicateWorkflowHooks(path.join(runtimeHome, '.claude/settings.json'));
seedDuplicateWorkflowHooks(path.join(runtimeHome, '.codex/hooks.json'));
runNode([
  'bin/overdrive.js',
  '--scope', 'global',
  '--tools', 'claude,codex,gemini,antigravity,cursor,agents',
  '--force-targets',
  '--skip-upstream',
  '--skip-official-installers',
  '--hooks', '--skills', 'skill-router,liquid-glass-web',
  '--yes'
], { HOME: runtimeHome, OVERDRIVE_KIT_DIR: path.resolve(__dirname, '..') });
runNode([
  'bin/overdrive.js',
  '--scope', 'global',
  '--tools', 'claude,codex,gemini,antigravity,cursor,agents',
  '--force-targets',
  '--skip-upstream',
  '--skip-official-installers',
  '--hooks', '--skills', 'skill-router,liquid-glass-web',
  '--yes'
], { HOME: runtimeHome, OVERDRIVE_KIT_DIR: path.resolve(__dirname, '..') });
check('retired managed skills are preserved', fs.existsSync(retiredSkill));

const hookSettings = [
  '.claude/settings.json',
  '.codex/hooks.json',
  '.gemini/settings.json',
  '.gemini/config/settings.json'
];
for (const rel of hookSettings) {
  const file = path.join(runtimeHome, rel);
  check(`${rel} exists after runtime install`, fs.existsSync(file));
  if (!fs.existsSync(file)) continue;
  const invalid = collectInvalidCommandHooks(JSON.parse(fs.readFileSync(file, 'utf8')), rel);
  check(`${rel} has valid command hook schema`, invalid.length === 0, invalid.join(', '));
  const settings = JSON.parse(fs.readFileSync(file, 'utf8'));
  const counts = countWorkflowHookGroups(settings);
  check(rel + ' has no managed per-prompt hook', !counts.BeforeAgent && !counts.UserPromptSubmit);
  for (const event of rel.includes('.gemini') ? ['SessionStart', 'AfterTool'] : ['SessionStart', 'PostToolUse']) {
    check(`${rel} has exactly one managed workflow hook group for ${event}`, counts[event] === 1, JSON.stringify(counts));
  }
  check(`${rel} has only canonical Overdrive hook commands`, !JSON.stringify(settings).includes('agentic'));
}
// Malformed user settings must abort the install untouched — never be replaced
// with a fresh hooks-only file (silent settings loss). Regression for the
// readUserSettingsFile guard in installWorkflowHookSettings/uninstall.
const malformedHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-malformed-settings-home-'));
const malformedSettingsPath = path.join(malformedHome, '.claude/settings.json');
fs.mkdirSync(path.dirname(malformedSettingsPath), { recursive: true });
const malformedBody = '{\n  "model": "opus",\n  "hooks": {},\n}\n';
fs.writeFileSync(malformedSettingsPath, malformedBody);
const malformedInstall = spawnSync(process.execPath, [
  'bin/overdrive.js',
  '--scope', 'global',
  '--tools', 'claude',
  '--force-targets',
  '--skip-upstream',
  '--skip-official-installers',
  '--hooks', '--skills', 'skill-router',
  '--yes'
], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, HOME: malformedHome, OVERDRIVE_KIT_DIR: path.resolve(__dirname, '..') }, encoding: 'utf8' });
check('install with malformed settings.json exits non-zero', malformedInstall.status !== 0, String(malformedInstall.status));
check('install with malformed settings.json names the file and refuses', /not valid JSON/.test(malformedInstall.stdout + malformedInstall.stderr));
check('malformed settings.json is left byte-identical', fs.readFileSync(malformedSettingsPath, 'utf8') === malformedBody);
const malformedUninstall = spawnSync(process.execPath, [
  'bin/overdrive.js', 'uninstall', '--scope', 'global', '--tools', 'claude', '--force-targets', '--yes'
], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, HOME: malformedHome, OVERDRIVE_KIT_DIR: path.resolve(__dirname, '..') }, encoding: 'utf8' });
check('uninstall with malformed settings.json exits non-zero', malformedUninstall.status !== 0, String(malformedUninstall.status));
check('uninstall leaves malformed settings.json byte-identical', fs.readFileSync(malformedSettingsPath, 'utf8') === malformedBody);

check('Cursor receives rule fallback only', fs.existsSync(path.join(runtimeHome, '.cursor/rules/overdrive-workflow.mdc')) && !fs.existsSync(path.join(runtimeHome, '.cursor/settings.json')));
for (const name of ['ovd-status', 'ovd-resync', 'ovd-knowledge', 'ovd-doctor', 'ovd-checkpoint', 'ovd-usage']) {
  check(`Claude command ${name} exists`, fs.existsSync(path.join(runtimeHome, `.claude/commands/${name}.md`)));
}

// Task 2.9 — legacy slash commands delegate to the v2 surface with a deprecation
// note (installer-managed canonical bodies). ovd-usage is independent → unchanged.
const legacyDelegation = {
  'ovd-status': { target: 'plan', via: '/ovd-plan' },
  'ovd-resync': { target: 'workflow map', via: '/ovd-workflow map' },
  'ovd-knowledge': { target: 'workflow knowledge', via: '/ovd-workflow knowledge' },
  'ovd-doctor': { target: 'verify --plan', via: 'overdrive verify --plan' },
  'ovd-checkpoint': { target: 'log handoff', via: '/ovd-log handoff' }
};
for (const [name, { target, via }] of Object.entries(legacyDelegation)) {
  const body = fs.readFileSync(path.join(runtimeHome, `.claude/commands/${name}.md`), 'utf8');
  check(`${name} managed body has deprecation note`, /Deprecated:/.test(body));
  check(`${name} managed body points users to ${via}`, body.includes(via));
  check(`${name} managed body runs v2 target "${target}"`, body.includes(target));
  check(`${name} managed body no longer runs legacy subcommand`, !new RegExp(`overdrive ${name.replace('ovd-', '')} `).test(body.replace(via, '')));
}
const usageBody = fs.readFileSync(path.join(runtimeHome, '.claude/commands/ovd-usage.md'), 'utf8');
check('ovd-usage managed body unchanged (no deprecation)', !/Deprecated:/.test(usageBody));

const pluginDir = path.resolve(__dirname, '..', 'plugins/overdrive');
const pluginManifest = JSON.parse(fs.readFileSync(path.join(pluginDir, '.claude-plugin/plugin.json'), 'utf8'));
const pluginCommandsDir = path.join(pluginDir, 'commands');
const pluginCommands = fs.existsSync(pluginCommandsDir) ? fs.readdirSync(pluginCommandsDir, { recursive: true }) : [];
check('plugin does not register duplicate commands', !pluginCommands.some(file => /\.md$/i.test(file)) && !pluginManifest.commands);
check('plugin helper is not listed as a slash command', /^user-invocable: false$/m.test(fs.readFileSync(path.join(pluginDir, 'skills/overdrive/SKILL.md'), 'utf8')));

const installedClaudeMd = path.join(runtimeHome, '.claude/CLAUDE.md');
check('installed CLAUDE.md resumes OVERDRIVE.md without mandatory routing',
  fs.existsSync(installedClaudeMd)
  && /resuming planned work.*OVERDRIVE\.md/.test(fs.readFileSync(installedClaudeMd, 'utf8'))
  && fs.readFileSync(installedClaudeMd, 'utf8').includes('No skill is required'));
check('Claude receives the plan command separately', fs.existsSync(path.join(runtimeHome, '.claude/commands/ovd-plan.md')));
check('new overdrive shim exists', fs.existsSync(path.join(runtimeHome, '.overdrive/bin/overdrive')));
check('ovd shim exists', fs.existsSync(path.join(runtimeHome, '.overdrive/bin/ovd')));
const runtimeVersionDir = path.join(runtimeHome, `.overdrive/runtime/${pkg.version}`);
check('runtime payload includes manifest', fs.existsSync(path.join(runtimeVersionDir, 'manifest.json')));
check('runtime payload includes local skills', fs.existsSync(path.join(runtimeVersionDir, 'skills/skill-router/SKILL.md')));
check('runtime payload includes global instructions', fs.existsSync(path.join(runtimeVersionDir, 'global-instructions/AGENTS.md')));
check('runtime payload excludes workflow state', !fs.existsSync(path.join(runtimeVersionDir, '.overdrive')));
check('runtime payload vendors js-yaml runtime dep', fs.existsSync(path.join(runtimeVersionDir, 'node_modules/js-yaml/package.json')) && fs.existsSync(path.join(runtimeVersionDir, 'node_modules/js-yaml/lib')));
const runtimeHelp = runCommand(path.join(runtimeHome, '.overdrive/bin/overdrive'), ['--help']);
check('runtime overdrive shim prints help', runtimeHelp.stdout.includes('Overdrive') && runtimeHelp.stdout.includes('Usage:'));
const runtimeAliasHelp = runCommand(path.join(runtimeHome, '.overdrive/bin/ovd'), ['--help']);
check('runtime ovd shim prints help', runtimeAliasHelp.stdout.includes('Overdrive') && runtimeAliasHelp.stdout.includes('Usage:'));

const uninstallHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-uninstall-home-'));
const shortDir = path.join(runtimeHome, '.claude/commands');
const removeDir = path.join(uninstallHome, '.claude/commands');
fs.mkdirSync(removeDir, { recursive: true });
for (const name of ['ovd-go', 'ovd-add', 'ovd-plan', 'ovd-workflow', 'ovd-log']) {
  const body = fs.readFileSync(path.join(shortDir, name + '.md'), 'utf8');
  check(name + ' has standalone Claude instructions', body.startsWith('---') && body.includes('$HOME/.overdrive/bin/overdrive') && body.includes('$ARGUMENTS'));
}
fs.copyFileSync(path.join(shortDir, 'ovd-add.md'), path.join(removeDir, 'ovd-add.md'));
fs.writeFileSync(path.join(removeDir, 'ovd-go.md'), 'personal');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ovd-short-'));
const planFile = path.join(scratch, 'OVERDRIVE.md');
fs.writeFileSync(planFile, '# Project\n\n## I. Build [done]\n\n### I.1. Build UI [done]\n');
const cli = (...args) => runCommand(path.join(runtimeHome, '.overdrive/bin/ovd'), [...args, '--project-dir', scratch]).stdout;
check('installed preview', cli('plan', 'add', 'phase', 'Launch').includes('Preview: phase II'));
check('installed phase', cli('plan', 'add', 'phase', 'Launch', '--apply').includes('Added phase II'));
check('installed step', cli('plan', 'add', 'step', 'II', 'Check links', '--apply').includes('Added step II.1'));
check('go resolves new step', cli('go', 'II.1').includes('Check links'));
check('previous work stays done', fs.readFileSync(planFile, 'utf8').includes('Build UI [done]'));
fs.rmSync(scratch, { recursive: true, force: true });
fs.mkdirSync(path.join(uninstallHome, '.overdrive/tools/graphify-venv'), { recursive: true });
fs.mkdirSync(path.join(uninstallHome, '.overdrive/bin'), { recursive: true });
fs.writeFileSync(path.join(uninstallHome, '.overdrive/bin/graphify'), '#!/usr/bin/env bash\nexec /tmp/.overdrive/tools/graphify-venv/bin/graphify "$@"\n');
fs.writeFileSync(path.join(uninstallHome, '.overdrive/bin/yt-dlp'), '#!/usr/bin/env bash\nexec /tmp/.overdrive/tools/yt-dlp-venv/bin/yt-dlp "$@"\n');
runNode([
  'bin/overdrive.js',
  'uninstall',
  '--scope', 'global',
  '--tools', 'claude',
  '--force-targets',
  '--yes'
], { HOME: uninstallHome, OVERDRIVE_KIT_DIR: path.resolve(__dirname, '..') });
check('uninstall preserves unmarked helper tools', fs.existsSync(path.join(uninstallHome, '.overdrive/tools')));
check('uninstall removes managed shortcut only', !fs.existsSync(path.join(removeDir, 'ovd-add.md')) && fs.readFileSync(path.join(removeDir, 'ovd-go.md'), 'utf8') === 'personal');
check('uninstall preserves unmarked helper shims', fs.existsSync(path.join(uninstallHome, '.overdrive/bin/graphify')) && fs.existsSync(path.join(uninstallHome, '.overdrive/bin/yt-dlp')));

if (failures.length) {
  console.error(`ovd-workflow tests failed (${failures.length})`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('ovd-workflow tests passed');
