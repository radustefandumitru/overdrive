const crypto = require('crypto');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const workflowDirName = '.overdrive';
const markerFile = '.overdrive.json';
const configFile = 'config.json';

const defaultConfig = {
  version: 1,
  workflow_enabled: true,
  workflow_visibility: 'visible',
  auto_update_architecture: 'ask',
  context_budget_threshold: 0.6,
  git_mode: 'none',
  active_work_resolution: 'heuristic-then-ask',
  auto_archive_closed_after_days: 30,
  model_profile: 'balanced',
  knowledge_autosummarize: 'ask'
};

const requiredFiles = [
  'project.md',
  'state.md',
  'architecture.md',
  'constraints.md',
  'decisions.md',
  'preferences.md',
  'research.md',
  'changelog.md',
  'config.json',
  'file-index.json',
  'knowledge-index.json',
  'routes.jsonl',
  'work/_active.json'
];

const requiredDirs = [
  'reports',
  'handoffs',
  'knowledge',
  'work'
];

function workflowPath(projectDir) {
  return path.join(projectDir, workflowDirName);
}

function ensureWorkflowGitignore(projectDir, options = {}) {
  const gitignore = path.join(projectDir, '.gitignore');
  const entries = [`${workflowDirName}/`];
  const created = [];
  if (options.dryRun) return ['.gitignore entries if missing'];

  const current = fs.existsSync(gitignore) ? fs.readFileSync(gitignore, 'utf8') : '';
  const lines = current.split(/\r?\n/).map((line) => line.trim());
  const missing = entries.filter((entry) => !lines.includes(entry) && !lines.includes(entry.replace(/\/$/, '')));
  if (!missing.length) return created;
  const newline = current.includes('\r\n') ? '\r\n' : '\n';
  const separator = current && !current.endsWith('\n') ? newline : '';
  fs.writeFileSync(gitignore, `${current}${separator}${missing.join(newline)}${newline}`);
  for (const entry of missing) created.push(`.gitignore entry ${entry}`);
  return created;
}

function isWorkflowDisabled(env = process.env) {
  return String(env.OVERDRIVE_WORKFLOW || '').toLowerCase() === 'disabled';
}

function workflowDisabledState(projectDir, env = process.env) {
  if (isWorkflowDisabled(env)) return { disabled: true, source: 'env' };
  const disabled = readWorkflowPreference(workflowPreferenceDir(projectDir))?.workflow_enabled === false;
  return { disabled, source: disabled ? 'project' : null };
}

function formatWorkflowMode({ disabled, source }) {
  return disabled ? `Workflow: disabled (${source})` : 'Workflow: enabled';
}

function statIfPresent(file) {
  return fs.lstatSync(file, { throwIfNoEntry: false });
}

function readWorkflowPreference(projectDir) {
  const file = path.join(workflowPath(projectDir), configFile);
  try {
    if (!statIfPresent(file)?.isFile()) return null;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (_error) {
    return null;
  }
}

function setWorkflowEnabled(options, enabled) {
  const env = options.env || process.env;
  const projectDir = workflowPreferenceDir(resolveProjectDir(options.projectDir, env));
  if (!isSafeProjectDir(projectDir)) throw new Error(`No project found at ${projectDir}. Use --project-dir to select a project.`);

  const root = workflowPath(projectDir);
  const configPath = path.join(root, configFile);
  const rootStat = statIfPresent(root);
  if (rootStat && !rootStat.isDirectory()) throw new Error(`Cannot use ${root}: expected a real directory.`);
  const configStat = statIfPresent(configPath);
  if (configStat && !configStat.isFile()) throw new Error(`Cannot edit ${configPath}: expected a regular file.`);
  const config = configStat ? readJson(configPath, null) : {};
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error(`Cannot edit ${configPath}: expected a valid JSON object. Repair it and retry.`);
  }
  const ignoreStat = statIfPresent(path.join(projectDir, '.gitignore'));
  if (ignoreStat && !ignoreStat.isFile()) throw new Error('Cannot update .gitignore: expected a regular file.');

  if (!options.dryRun) {
    ensureWorkflowGitignore(projectDir);
    if (config.workflow_enabled !== enabled) {
      fs.mkdirSync(root, { recursive: true });
      const temporary = path.join(root, `.config-${crypto.randomUUID()}.tmp`);
      try {
        fs.writeFileSync(temporary, `${JSON.stringify({ ...config, workflow_enabled: enabled }, null, 2)}\n`, {
          flag: 'wx', mode: configStat ? configStat.mode & 0o777 : 0o600
        });
        fs.renameSync(temporary, configPath);
      } finally {
        fs.rmSync(temporary, { force: true });
      }
    }
  }
  const source = isWorkflowDisabled(env) ? 'env' : enabled ? null : 'project';
  const state = { disabled: source !== null, source };
  const action = options.dryRun ? 'Would set' : 'Set';
  return {
    ok: true, projectDir, enabled, dryRun: Boolean(options.dryRun), ...state,
    text: `${action} workflow_enabled to ${enabled} in ${configPath}.\n${formatWorkflowMode(state)}`
  };
}

function isWorkflowPreferenceConfig(projectDir) {
  const config = readWorkflowPreference(projectDir);
  return typeof config?.workflow_enabled === 'boolean' && Object.keys(config).length === 1;
}

function resolveProjectDir(value, env = process.env) {
  const raw = value || env.OVERDRIVE_PROJECT_DIR || env.CLAUDE_PROJECT_DIR || env.GEMINI_PROJECT_DIR || env.GEMINI_CWD || env.PWD || process.cwd();
  return findProjectRoot(path.resolve(raw));
}

function workflowPreferenceDir(projectDir) {
  const home = os.homedir();
  let current = projectDir;
  while (current !== path.dirname(current) && current !== home) {
    // A worktree or submodule has a .git file rather than a directory.
    if (fs.existsSync(path.join(current, '.git'))) return current;
    current = path.dirname(current);
  }
  return projectDir;
}

function findProjectRoot(start) {
  let current = fs.existsSync(start) && fs.statSync(start).isFile() ? path.dirname(start) : start;
  const home = os.homedir();
  while (current && current !== path.dirname(current)) {
    if (hasProjectSignal(current)) return current;
    if (current === home) break;
    current = path.dirname(current);
  }
  return start;
}

function hasProjectSignal(dir) {
  const signals = [
    '.overdrive',
    '.git',
    'package.json',
    'pnpm-lock.yaml',
    'yarn.lock',
    'bun.lockb',
    'pyproject.toml',
    'Cargo.toml',
    'go.mod',
    'composer.json',
    'Gemfile',
    'AGENTS.md',
    'CLAUDE.md',
    'GEMINI.md'
  ];
  return signals.some((signal) => fs.existsSync(path.join(dir, signal)));
}

function isSafeProjectDir(projectDir) {
  const resolved = path.resolve(projectDir);
  const home = path.resolve(os.homedir());
  if (resolved === '/' || resolved === home || resolved === path.dirname(home)) return false;
  return hasProjectSignal(resolved);
}

function initWorkflow(options = {}) {
  const env = options.env || process.env;
  const projectDir = resolveProjectDir(options.projectDir, env);
  if (workflowDisabledState(projectDir, env).disabled) {
    return { initialized: false, skipped: true, reason: 'disabled' };
  }
  if (!isSafeProjectDir(projectDir) && !options.force) {
    return { initialized: false, skipped: true, reason: 'no project signal', projectDir };
  }
  const root = workflowPath(projectDir);
  const dryRun = Boolean(options.dryRun);
  const now = new Date().toISOString();
  const created = [];

  const ensureDir = (rel) => {
    const full = path.join(root, rel);
    if (fs.existsSync(full)) return;
    created.push(path.join(workflowDirName, rel));
    if (!dryRun) fs.mkdirSync(full, { recursive: true });
  };
  const writeIfMissing = (rel, body) => {
    const full = path.join(root, rel);
    if (fs.existsSync(full)) return;
    created.push(path.join(workflowDirName, rel));
    if (!dryRun) {
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, body);
    }
  };

  ensureDir('.');
  for (const dir of requiredDirs) ensureDir(dir);
  writeIfMissing('project.md', `# Project\n\nInitialized by Overdrive on ${now}.\n\nKeep this file short: purpose, product, users, and local project facts only.\n`);
  writeIfMissing('state.md', `# State\n\n- Initialized: ${now}\n- Last reason: ${options.reason || 'manual'}\n- Current focus: Not set yet.\n`);
  writeIfMissing('architecture.md', '# Architecture\n\nNo architecture summary has been written yet. Run `overdrive resync --apply` after the agent has inspected the codebase.\n');
  writeIfMissing('constraints.md', '# Constraints\n\nRecord hard constraints, user preferences, platform limits, and project-specific rules here.\n');
  writeIfMissing('decisions.md', '# Decisions\n\nRecord durable decisions here with dates and short rationale.\n');
  writeIfMissing('preferences.md', '# Preferences\n\nDurable user preferences and do-not rules. The agent appends here when the user expresses a dislike, says "never do X", repeats a correction, or shows clear frustration, and reads it at the start of meaningful work to avoid repeating mistakes.\n\nKeep this lightweight and never store secrets, credentials, private tokens, or sensitive personal data.\n\n| Date | Preference / Do-not Rule | Reason / Signal |\n|---|---|---|\n');
  writeIfMissing('research.md', '# Research\n\nRecord research here. Take the most objective, evidence-based standpoint; note where the user\'s assumptions were challenged.\n\n| Date | Question | Sources | Finding |\n|---|---|---|---|\n');
  writeIfMissing('changelog.md', '# ovd-workflow Changelog\n\n');
  writeIfMissing('config.json', `${JSON.stringify(defaultConfig, null, 2)}\n`);
  if (!dryRun) ensureConfigDefaults(path.join(root, 'config.json'));
  writeIfMissing('file-index.json', `${JSON.stringify({ version: 1, generatedAt: now, files: [] }, null, 2)}\n`);
  writeIfMissing('knowledge-index.json', `${JSON.stringify({ version: 1, generatedAt: now, files: [] }, null, 2)}\n`);
  writeIfMissing('routes.jsonl', '');
  writeIfMissing('work/_active.json', `${JSON.stringify({ version: 1, active: null, updatedAt: now }, null, 2)}\n`);
  writeIfMissing(markerFile, `${JSON.stringify({ managedBy: 'Overdrive', markerVersion: 1, createdAt: now }, null, 2)}\n`);

  const gitignoreAdded = ensureWorkflowGitignore(projectDir, { dryRun });
  created.push(...gitignoreAdded);

  return { initialized: true, projectDir, workflowDir: root, created };
}

function workflowExists(projectDir) {
  const root = workflowPath(projectDir);
  if (!fs.existsSync(root)) return false;
  if (fs.existsSync(path.join(root, 'state.md'))) return true;
  const entries = fs.readdirSync(root);
  return !(entries.length === 1 && entries[0] === configFile && isWorkflowPreferenceConfig(projectDir));
}

function readWorkflow(projectDir) {
  const root = workflowPath(projectDir);
  const config = readJson(path.join(root, 'config.json'), null);
  const active = readJson(path.join(root, 'work/_active.json'), null);
  const fileIndex = readJson(path.join(root, 'file-index.json'), null);
  const knowledgeIndex = readJson(path.join(root, 'knowledge-index.json'), null);
  return { root, config, active, fileIndex, knowledgeIndex };
}

function status(options = {}) {
  const env = options.env || process.env;
  const projectDir = resolveProjectDir(options.projectDir, env);
  const root = workflowPath(projectDir);
  const mode = workflowDisabledState(projectDir, env);
  const initialized = workflowExists(projectDir);
  if (mode.disabled || !initialized) {
    return {
      ok: true,
      initialized,
      projectDir,
      ...mode,
      message: mode.disabled ? formatWorkflowMode(mode) : 'ovd-workflow is not initialized in this project.'
    };
  }
  const data = readWorkflow(projectDir);
  const active = data.active?.active || null;
  const fileCount = Array.isArray(data.fileIndex?.files) ? data.fileIndex.files.length : 0;
  const knowledgeCount = Array.isArray(data.knowledgeIndex?.files) ? data.knowledgeIndex.files.length : 0;
  const issues = doctor({ projectDir, env }).issues;
  return {
    ok: issues.length === 0,
    initialized: true,
    projectDir,
    ...mode,
    workflowDir: root,
    activeWork: active,
    trackedFiles: fileCount,
    knowledgeDocs: knowledgeCount,
    issues
  };
}

function formatStatus(result) {
  if (result.disabled || !result.initialized) {
    return `${result.message}\nProject: ${result.projectDir}${result.disabled ? '' : `\n${formatWorkflowMode(result)}`}`;
  }
  const lines = [
    'ovd-workflow status',
    `Project: ${result.projectDir}`,
    formatWorkflowMode(result),
    `State folder: ${result.workflowDir}`,
    `Active work: ${result.activeWork || 'none'}`,
    `Tracked files: ${result.trackedFiles}`,
    `Knowledge docs: ${result.knowledgeDocs || 0}`,
    `Doctor: ${result.issues.length ? `${result.issues.length} issue(s)` : 'clean'}`
  ];
  if (result.issues.length) {
    for (const issue of result.issues.slice(0, 5)) lines.push(`- ${issue}`);
  }
  return lines.join('\n');
}

function usage(options = {}) {
  const env = options.env || process.env;
  const projectDir = resolveProjectDir(options.projectDir, env);
  const all = Boolean(options.all);
  const days = all ? null : parsePositiveInt(options.days, 30);
  const cutoff = days ? Date.now() - days * 24 * 60 * 60 * 1000 : 0;
  const routeEvents = workflowDisabledState(projectDir, env).disabled ? [] : readRouteEvents(projectDir);
  const entries = [
    ...readClaudeUsageEntries({ env, cutoff, routeEvents, projectDir }),
    ...readCodexUsageEntries({ env, cutoff, routeEvents, projectDir })
  ];
  const summary = summarizeUsage(entries);
  return {
    ok: true,
    projectDir,
    window: all ? 'all readable logs' : `last ${days} day(s)`,
    totals: summary.totals,
    cacheHitPercent: summary.cacheHitPercent,
    topProjects: summary.topProjects,
    topModels: summary.topModels,
    topTools: summary.topTools,
    topSessions: summary.topSessions,
    bySkill: summary.bySkill,
    sources: summary.sources,
    notes: summary.notes
  };
}

function formatUsage(result) {
  const lines = [
    'Overdrive usage',
    `Window: ${result.window}`,
    `Total tokens: ${formatNumber(result.totals.total)}`,
    `Input: ${formatNumber(result.totals.input)} | Output: ${formatNumber(result.totals.output)} | Cache read: ${formatNumber(result.totals.cacheRead)} | Cache write: ${formatNumber(result.totals.cacheWrite)}`,
    `Cache hit: ${result.cacheHitPercent === null ? 'n/a' : `${result.cacheHitPercent}%`}`,
    '',
    'Top projects:',
    ...formatRows(result.topProjects, 'project'),
    '',
    'Top models:',
    ...formatRows(result.topModels, 'model'),
    '',
    'Top tools:',
    ...formatRows(result.topTools, 'tool', 'uses'),
    '',
    'Tokens by routed OVD skill:',
    ...formatRows(result.bySkill, 'skill'),
    '',
    'Biggest sessions:',
    ...formatRows(result.topSessions, 'session')
  ];
  if (result.notes.length) {
    lines.push('', 'Notes:', ...result.notes.map((note) => `- ${note}`));
  }
  return lines.join('\n');
}

function resync(options = {}) {
  const env = options.env || process.env;
  const projectDir = resolveProjectDir(options.projectDir, env);
  const mode = workflowDisabledState(projectDir, env);
  if (mode.disabled) return { ok: true, ...mode, changed: [], removed: [] };
  if (!options.apply && !workflowExists(projectDir)) {
    return { ok: true, initialized: false, projectDir, apply: false, changed: [], removed: [], trackedFiles: 0 };
  }
  const init = options.apply ? initWorkflow({ projectDir, reason: 'resync', env, dryRun: false }) : { projectDir };
  const root = workflowPath(projectDir);
  const current = readJson(path.join(root, 'file-index.json'), { files: [] });
  const previous = new Map((current.files || []).map((file) => [file.path, file.sha256]));
  const files = scanProjectFiles(projectDir);
  const changed = files.filter((file) => previous.get(file.path) !== file.sha256).map((file) => file.path);
  const removed = [...previous.keys()].filter((file) => !files.some((entry) => entry.path === file));
  const generatedAt = new Date().toISOString();
  const next = { version: 1, generatedAt, files };
  const knowledgeResult = knowledge({ projectDir, apply: Boolean(options.apply), env });
  if (options.apply) {
    fs.writeFileSync(path.join(root, 'file-index.json'), `${JSON.stringify(next, null, 2)}\n`);
    appendFile(path.join(root, 'changelog.md'), `- ${generatedAt}: Resynced file index (${changed.length} changed, ${removed.length} removed) and knowledge index (${knowledgeResult.changed.length} changed, ${knowledgeResult.removed.length} removed).\n`);
    const report = path.join(root, 'reports', `${safeStamp(generatedAt)}-resync.md`);
    fs.writeFileSync(report, `# Resync Report\n\nGenerated: ${generatedAt}\n\nChanged files: ${changed.length}\nRemoved files: ${removed.length}\nTracked files: ${files.length}\nKnowledge docs: ${knowledgeResult.files.length}\n`);
  }
  return { ok: true, projectDir, apply: Boolean(options.apply), changed, removed, trackedFiles: files.length, knowledge: knowledgeResult };
}

function knowledge(options = {}) {
  const env = options.env || process.env;
  const projectDir = resolveProjectDir(options.projectDir, env);
  const mode = workflowDisabledState(projectDir, env);
  if (mode.disabled) return { ok: true, ...mode, changed: [], removed: [], files: [] };
  if (!options.apply && !workflowExists(projectDir)) {
    return { ok: true, initialized: false, projectDir, apply: false, changed: [], removed: [], files: [] };
  }
  const init = options.apply ? initWorkflow({ projectDir, reason: 'knowledge', env, dryRun: false }) : { projectDir };
  const root = workflowPath(projectDir);
  const indexPath = path.join(root, 'knowledge-index.json');
  const current = readJson(indexPath, { version: 1, generatedAt: null, files: [] });
  const previous = new Map((current.files || []).map((file) => [file.path, file]));
  const files = scanKnowledgeFiles(projectDir, { apply: Boolean(options.apply), previous });
  const changed = files.filter((file) => previous.get(file.path)?.sha256 !== file.sha256).map((file) => file.path);
  const removed = [...previous.keys()].filter((file) => !files.some((entry) => entry.path === file));
  const generatedAt = new Date().toISOString();
  const next = { version: 1, generatedAt, files };
  if (options.apply) {
    fs.writeFileSync(indexPath, `${JSON.stringify(next, null, 2)}\n`);
    appendFile(path.join(root, 'changelog.md'), `- ${generatedAt}: Reindexed knowledge vault (${changed.length} changed, ${removed.length} removed, ${files.length} tracked).\n`);
  }
  return {
    ok: true,
    projectDir: init.projectDir || projectDir,
    apply: Boolean(options.apply),
    changed,
    removed,
    files,
    trackedKnowledge: files.length
  };
}

function doctor(options = {}) {
  const env = options.env || process.env;
  const projectDir = resolveProjectDir(options.projectDir, env);
  const root = workflowPath(projectDir);
  const mode = workflowDisabledState(projectDir, env);
  const initialized = workflowExists(projectDir);
  const issues = [];
  if (mode.disabled || !initialized) {
    return { ok: true, initialized, projectDir, ...mode, issues: mode.disabled ? [] : ['ovd-workflow is not initialized.'] };
  }
  for (const rel of requiredFiles) {
    if (!fs.existsSync(path.join(root, rel))) issues.push(`Missing ${workflowDirName}/${rel}`);
  }
  for (const rel of requiredDirs) {
    if (!fs.existsSync(path.join(root, rel))) issues.push(`Missing ${workflowDirName}/${rel}/`);
  }
  for (const rel of ['config.json', 'file-index.json', 'knowledge-index.json', 'work/_active.json']) {
    const parsed = readJson(path.join(root, rel), undefined);
    if (parsed === undefined) issues.push(`Invalid JSON in ${workflowDirName}/${rel}`);
  }
  const gitignore = path.join(projectDir, '.gitignore');
  if (!fs.existsSync(gitignore)) {
    issues.push(`${workflowDirName}/ is not listed in .gitignore`);
  } else {
    const lines = fs.readFileSync(gitignore, 'utf8').split(/\r?\n/).map((line) => line.trim());
    for (const entry of [`${workflowDirName}/`]) {
      if (!lines.includes(entry) && !lines.includes(entry.replace(/\/$/, ''))) issues.push(`${entry} is not listed in .gitignore`);
    }
  }
  const active = readJson(path.join(root, 'work/_active.json'), null);
  if (active?.active && !fs.existsSync(path.join(root, 'work', active.active))) {
    issues.push(`Active work folder is missing: ${active.active}`);
  }
  const index = readJson(path.join(root, 'file-index.json'), null);
  if (index?.files) {
    for (const file of index.files.slice(0, 500)) {
      const full = path.join(projectDir, file.path);
      if (!fs.existsSync(full)) {
        issues.push(`Tracked file no longer exists: ${file.path}`);
      } else if (hashFile(full) !== file.sha256) {
        issues.push(`Tracked file changed since last resync: ${file.path}`);
      }
      if (issues.length > 25) break;
    }
  }
  checkKnowledgeIndex(projectDir, issues);
  return { ok: issues.length === 0, initialized: true, projectDir, workflowDir: root, ...mode, issues };
}

function checkpoint(options = {}) {
  const env = options.env || process.env;
  const projectDir = resolveProjectDir(options.projectDir, env);
  const mode = workflowDisabledState(projectDir, env);
  if (mode.disabled) return { ok: true, ...mode, file: null };
  initWorkflow({ projectDir, reason: 'checkpoint', env, dryRun: false, force: true });
  const root = workflowPath(projectDir);
  const now = new Date().toISOString();
  const file = path.join(root, 'handoffs', `${safeStamp(now)}-checkpoint.md`);
  const state = readText(path.join(root, 'state.md')).trim();
  const active = readJson(path.join(root, 'work/_active.json'), { active: null });
  const issues = doctor({ projectDir, env }).issues;
  const body = [
    '# ovd-workflow Checkpoint',
    '',
    `Created: ${now}`,
    `Project: ${projectDir}`,
    `Message: ${options.message || 'Manual checkpoint'}`,
    `Active work: ${active.active || 'none'}`,
    '',
    '## State',
    '',
    state || 'No state recorded.',
    '',
    '## Doctor',
    '',
    issues.length ? issues.map((issue) => `- ${issue}`).join('\n') : 'No workflow issues detected.',
    ''
  ].join('\n');
  fs.writeFileSync(file, body);
  appendFile(path.join(root, 'changelog.md'), `- ${now}: Created checkpoint ${path.basename(file)}.\n`);
  return { ok: true, projectDir, file };
}

function recordRoute(options = {}) {
  const env = options.env || process.env;
  const projectDir = resolveProjectDir(options.projectDir, env);
  const mode = workflowDisabledState(projectDir, env);
  if (mode.disabled) return { ok: true, ...mode, skipped: true, reason: 'disabled' };
  if (!workflowExists(projectDir)) return { ok: true, skipped: true, reason: 'workflow not initialized', projectDir };
  const root = workflowPath(projectDir);
  const entry = {
    ts: new Date().toISOString(),
    prompt: options.prompt || null,
    skills: splitCsv(options.skills),
    reason: options.reason || null,
    target: options.target || null
  };
  appendFile(path.join(root, 'routes.jsonl'), `${JSON.stringify(entry)}\n`);
  return { ok: true, projectDir, entry };
}

function recordDecision(options = {}) {
  const env = options.env || process.env;
  const projectDir = resolveProjectDir(options.projectDir, env);
  const mode = workflowDisabledState(projectDir, env);
  if (mode.disabled) return { ok: true, ...mode, skipped: true, reason: 'disabled' };
  if (!options.decision) return { ok: false, skipped: true, reason: 'missing decision' };

  const init = initWorkflow({ projectDir, reason: 'decision', env, dryRun: false });
  if (!init.initialized && !workflowExists(projectDir)) {
    return { ok: true, skipped: true, reason: init.reason || 'workflow not initialized', projectDir };
  }
  const root = workflowPath(projectDir);
  const decisionsPath = path.join(root, 'decisions.md');
  const existing = readText(decisionsPath);
  const contradiction = String(options.contradicts || '').trim();

  if (contradiction && !options.force && existing.toLowerCase().includes(contradiction.toLowerCase())) {
    return {
      ok: true,
      projectDir,
      needsConfirmation: true,
      skipped: true,
      reason: 'possible contradiction',
      contradicts: contradiction
    };
  }

  const now = new Date().toISOString();
  const rationale = options.rationale ? ` Rationale: ${options.rationale}` : '';
  appendFile(decisionsPath, `- ${now}: ${options.decision}${rationale}\n`);
  appendFile(path.join(root, 'changelog.md'), `- ${now}: Recorded decision.\n`);
  return { ok: true, projectDir, needsConfirmation: false, decision: options.decision };
}

function hook(options = {}) {
  try {
    return hookUnsafe(options);
  } catch (_error) {
    return { ok: true, suppressedError: true, output: '{}' };
  }
}

function hookUnsafe(options = {}) {
  const env = options.env || process.env;
  const input = parseJson(options.stdin || '{}') || {};
  const projectDir = resolveProjectDir(options.projectDir || hookCwd(input), env);
  const event = options.event;
  const target = options.target || 'unknown';
  const mode = workflowDisabledState(projectDir, env);
  if (mode.disabled) {
    if (event === 'statusline') return { ok: true, ...mode, text: 'OVD: off' };
    const context = event === 'session-start'
      ? 'Overdrive is disabled for this project. Skip automatic skill routing, Overdrive context-budget reminders and project-state commands or logging; follow the project instructions. Explicitly requested skills still work.'
      : null;
    return { ok: true, ...mode, output: hookJson(target, context, event) };
  }

  // Never initialize on a prompt or shell call. v2 is owned by ovd-plan;
  // even a mixed checkout must not grow a second (v1) tracking system.
  const root = workflowPath(projectDir);
  const plan = fs.existsSync(path.join(projectDir, 'OVERDRIVE.md')) || fs.existsSync(path.join(root, 'sessions'));
  const indexed = !plan && fs.lstatSync(root, { throwIfNoEntry: false })?.isDirectory()
    && fs.lstatSync(path.join(root, 'state.md'), { throwIfNoEntry: false })?.isFile()
    && fs.lstatSync(path.join(root, 'file-index.json'), { throwIfNoEntry: false })?.isFile();
  if (event === 'statusline') {
    return { ok: true, text: plan ? 'OVD: plan' : indexed ? statuslineText(projectDir, env) : 'OVD: off' };
  }
  if (event === 'post-tool-use' && indexed) resyncTouchedFiles(projectDir, input);
  const context = event === 'session-start' && indexed
    ? 'Overdrive ovd-workflow is active. Consult .overdrive/state.md only for relevant project context.'
    : null;
  return { ok: true, output: hookJson(target, context, event) };
}

function hookJson(target, context, event) {
  if (!context) return '{}';
  if (target === 'claude' || target === 'codex' || (target === 'gemini' && event === 'session-start')) {
    return JSON.stringify({
      hookSpecificOutput: {
        hookEventName: hookEventName(event),
        additionalContext: context
      }
    });
  }
  return '{}';
}

function hookEventName(event) {
  const names = {
    'session-start': 'SessionStart',
    'prompt-submit': 'UserPromptSubmit',
    'post-tool-use': 'PostToolUse'
  };
  return names[event] || event || 'SessionStart';
}

function statuslineText(projectDir, env) {
  const result = status({ projectDir, env });
  if (result.disabled || !result.initialized) return 'OVD: off';
  const active = result.activeWork ? ` ${result.activeWork}` : ' idle';
  const health = result.issues.length ? ` ${result.issues.length} issue(s)` : ' clean';
  return `OVD:${active} |${health}`;
}

function hookCwd(input) {
  return input.cwd || input.project_dir || input.workspace?.current_dir || input.workspace?.project_dir || null;
}

function confirmedEditPaths(input) {
  const tool = String(input.tool_name || input.toolName || input.name || '').toLowerCase();
  const result = input.tool_response ?? input.toolResponse;
  const failed = value => value?.error || value?.is_error || value?.isError ||
    value?.success === false || (value?.exit_code ?? value?.exitCode ?? 0) !== 0;
  if (failed(input) || failed(result)) return [];

  // Use the result's file list, never the prompt, patch body or shell text.
  if (tool === 'apply_patch' && typeof result === 'string') {
    const [header, ...rows] = result.trim().split(/\r?\n/);
    if (header !== 'Success. Updated the following files:' || !rows.every(row => /^[AMD] .+/.test(row))) return [];
    return rows.map(row => row.slice(2));
  }
  if (!/^(edit|write|replace|patch|multiedit|notebookedit|write_file|apply_patch)$/.test(tool)) return [];
  if (!result || typeof result !== 'object') return [];
  const geminiEdit = ['replace', 'write_file'].includes(tool) && result.returnDisplay?.fileName;
  if (!(result.success === true || result.filePath || result.file_path || result.structuredPatch || geminiEdit)) return [];
  const args = input.tool_input || input.toolInput || {};
  return [args.file_path || args.path || args.notebook_path || result.filePath || result.file_path];
}

function resyncTouchedFiles(projectDir, input) {
  const paths = confirmedEditPaths(input);
  if (!paths.length) return;
  const indexPath = path.join(workflowPath(projectDir), 'file-index.json');
  const index = readJson(indexPath, null);
  if (index?.version !== 1 || !Array.isArray(index.files) || !index.files.every(entry => typeof entry?.path === 'string')) return;
  const byPath = new Map(index.files.map(entry => [entry.path, entry]));
  let changed = false;
  for (const candidate of paths) {
    if (typeof candidate !== 'string' || !candidate) continue;
    const full = path.resolve(hookCwd(input) || projectDir, candidate);
    const rel = path.relative(projectDir, full).split(path.sep).join('/');
    if (path.isAbsolute(rel) || shouldSkipRel(rel)) continue;
    const stat = fs.lstatSync(full, { throwIfNoEntry: false });
    if (!stat) {
      if (byPath.delete(rel)) changed = true;
      continue;
    }
    if (!stat.isFile() || !fs.realpathSync(full).startsWith(fs.realpathSync(projectDir) + path.sep)) continue;
    if (!byPath.has(rel) && byPath.size >= 800) continue;
    const next = fileEntry(projectDir, full);
    if (byPath.get(rel)?.sha256 === next.sha256) continue;
    byPath.set(rel, next);
    changed = true;
  }
  if (!changed) return;
  const files = [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
  const tmp = indexPath + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ ...index, generatedAt: new Date().toISOString(), files }, null, 2) + '\n', { flag: 'wx' });
  fs.renameSync(tmp, indexPath);
}

function checkKnowledgeIndex(projectDir, issues) {
  const root = workflowPath(projectDir);
  const knowledgeRoot = path.join(root, 'knowledge');
  const index = readJson(path.join(root, 'knowledge-index.json'), null);
  if (!index || !Array.isArray(index.files)) return;
  const seen = new Set();
  for (const entry of index.files.slice(0, 500)) {
    if (!entry.path) {
      issues.push(`Knowledge entry is missing path`);
      continue;
    }
    seen.add(entry.path);
    const full = path.join(projectDir, entry.path);
    if (!full.startsWith(`${knowledgeRoot}${path.sep}`) && full !== knowledgeRoot) {
      issues.push(`Knowledge entry points outside vault: ${entry.path}`);
      continue;
    }
    if (!fs.existsSync(full)) {
      issues.push(`Knowledge file no longer exists: ${entry.path}`);
      continue;
    }
    if (entry.sha256 && hashFile(full) !== entry.sha256) {
      issues.push(`Knowledge file changed since last reindex: ${entry.path}`);
    }
    if (entry.markdownCache) {
      const cacheFull = path.join(projectDir, entry.markdownCache);
      if (!cacheFull.startsWith(`${knowledgeRoot}${path.sep}`) || !fs.existsSync(cacheFull)) {
        issues.push(`Knowledge markdown cache is missing: ${entry.markdownCache}`);
      }
    }
    if (entry.sourceType !== 'markdown' && entry.conversionStatus === 'converted' && !entry.markdownCache) {
      issues.push(`Knowledge converted file is missing markdown cache: ${entry.path}`);
    }
    if (issues.length > 25) break;
  }
  for (const entry of scanKnowledgeFiles(projectDir, { apply: false })) {
    if (!seen.has(entry.path)) {
      issues.push(`Knowledge file is not indexed: ${entry.path}`);
      if (issues.length > 25) break;
    }
  }
}

function scanProjectFiles(projectDir) {
  const files = [];
  walk(projectDir, projectDir, files);
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

function scanKnowledgeFiles(projectDir, options = {}) {
  const root = workflowPath(projectDir);
  const knowledgeRoot = path.join(root, 'knowledge');
  if (!fs.existsSync(knowledgeRoot)) return [];
  const files = [];
  walkKnowledge(projectDir, knowledgeRoot, files, options);
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

function walkKnowledge(projectDir, dir, files, options) {
  if (files.length >= 500) return;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (_error) {
    return;
  }
  for (const entry of entries) {
    if (entry.name === '.DS_Store' || entry.name === '.cache') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkKnowledge(projectDir, full, files, options);
    } else if (entry.isFile()) {
      files.push(knowledgeEntry(projectDir, full, options));
    }
    if (files.length >= 500) break;
  }
}

function knowledgeEntry(projectDir, fullPath, options = {}) {
  const stat = fs.statSync(fullPath);
  const rel = path.relative(projectDir, fullPath).split(path.sep).join('/');
  const sha256 = hashFile(fullPath);
  const previous = options.previous?.get(rel);
  const sourceType = sourceTypeFor(fullPath);
  const entry = {
    path: rel,
    title: titleForKnowledgeFile(fullPath, sourceType),
    summary: previous?.sha256 === sha256 ? previous.summary || '' : '',
    topics: previous?.sha256 === sha256 && Array.isArray(previous.topics) ? previous.topics : [],
    sha256,
    bytes: stat.size,
    updatedAt: stat.mtime.toISOString(),
    sourceType
  };
  if (sourceType !== 'markdown') {
    const cache = markdownCacheFor(projectDir, fullPath, sha256, { apply: Boolean(options.apply) });
    if (cache.markdownCache) entry.markdownCache = cache.markdownCache;
    entry.conversionStatus = cache.status;
    if (cache.error) entry.conversionError = cache.error;
  }
  return entry;
}

function sourceTypeFor(fullPath) {
  const ext = path.extname(fullPath).toLowerCase();
  if (['.md', '.markdown', '.mdown'].includes(ext)) return 'markdown';
  if (['.txt', '.text', '.log'].includes(ext)) return 'text';
  if (['.csv', '.tsv', '.json', '.jsonl', '.yaml', '.yml', '.xml', '.html', '.htm'].includes(ext)) return 'data';
  if (['.pdf'].includes(ext)) return 'pdf';
  if (['.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx'].includes(ext)) return 'office';
  return ext ? ext.slice(1) : 'unknown';
}

function titleForKnowledgeFile(fullPath, sourceType) {
  if (sourceType === 'markdown' || sourceType === 'text') {
    const text = readText(fullPath).split(/\r?\n/);
    const heading = text.find((line) => /^#\s+/.test(line));
    if (heading) return heading.replace(/^#\s+/, '').trim();
    const firstLine = text.find((line) => line.trim().length > 0);
    if (firstLine) return firstLine.trim().slice(0, 120);
  }
  return path.basename(fullPath).replace(/\.[^.]+$/, '');
}

function markdownCacheFor(projectDir, fullPath, sha256, options = {}) {
  const root = workflowPath(projectDir);
  const cacheDir = path.join(root, 'knowledge', '.cache');
  const safeBase = path.basename(fullPath).replace(/[^A-Za-z0-9._-]+/g, '-');
  const cacheFull = path.join(cacheDir, `${safeBase}-${sha256.slice(0, 12)}.md`);
  const cacheRel = path.relative(projectDir, cacheFull).split(path.sep).join('/');
  if (fs.existsSync(cacheFull)) return { status: 'converted', markdownCache: cacheRel };
  if (!options.apply) return { status: 'pending' };

  fs.mkdirSync(cacheDir, { recursive: true });
  if (canFallbackTextConvert(fullPath)) {
    const body = readText(fullPath);
    fs.writeFileSync(cacheFull, `# ${path.basename(fullPath)}\n\nConverted by Overdrive fallback text cache.\n\n\`\`\`\n${body}\n\`\`\`\n`);
    return { status: 'converted', markdownCache: cacheRel };
  }

  const markitdown = spawnSync('markitdown', [fullPath, '-o', cacheFull], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  if (markitdown.status === 0 && fs.existsSync(cacheFull)) {
    return { status: 'converted', markdownCache: cacheRel };
  }
  fs.rmSync(cacheFull, { force: true });
  const error = markitdown.error?.message || markitdown.stderr?.trim() || 'MarkItDown unavailable or unsupported for this file';
  return { status: 'unavailable', error: error.slice(0, 240) };
}

function canFallbackTextConvert(fullPath) {
  return ['.txt', '.text', '.log', '.csv', '.tsv', '.json', '.jsonl', '.yaml', '.yml', '.xml', '.html', '.htm'].includes(path.extname(fullPath).toLowerCase());
}

function walk(root, dir, files) {
  if (files.length >= 800) return;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (_error) {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full).split(path.sep).join('/');
    if (shouldSkipRel(rel)) continue;
    if (entry.isDirectory()) walk(root, full, files);
    else if (entry.isFile()) files.push(fileEntry(root, full));
    if (files.length >= 800) break;
  }
}

function fileEntry(projectDir, fullPath) {
  const stat = fs.statSync(fullPath);
  return {
    path: path.relative(projectDir, fullPath).split(path.sep).join('/'),
    sha256: hashFile(fullPath),
    bytes: stat.size,
    updatedAt: stat.mtime.toISOString()
  };
}

function shouldSkipRel(rel) {
  const first = rel.split('/')[0];
  if (!rel || rel.startsWith('..')) return true;
  if (path.basename(rel) === '.DS_Store') return true;
  if (rel.split('/').some(part => /^(?:\.env(?:\..*)?|\.aws|\.ssh|\.netrc|\.npmrc|\.pypirc|\.git-credentials)$/i.test(part))) return true;
  if (/\.(pem|key|p12|pfx)$/i.test(rel)) return true;
  if (rel.split('/').includes(workflowDirName)) return true;
  if (path.basename(rel) === 'sources.lock.json') return true;
  if (['.git', workflowDirName, 'node_modules', '.next', 'dist', 'build', 'coverage', '.turbo', '.cache', '.venv', 'vendor'].includes(first)) return true;
  if (rel.includes('/node_modules/') || rel.includes('/.git/')) return true;
  if (/(\.png|\.jpg|\.jpeg|\.gif|\.webp|\.mp4|\.mov|\.zip|\.tgz|\.pdf|\.lock)$/i.test(rel) && rel !== 'package-lock.json') return true;
  return false;
}

function hashFile(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (_error) {
    return fallback;
  }
}

function ensureConfigDefaults(file) {
  const current = readJson(file, null);
  if (!current || typeof current !== 'object' || Array.isArray(current)) return;
  const next = { ...defaultConfig, ...current };
  if (JSON.stringify(next) !== JSON.stringify(current)) {
    fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`);
  }
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch (_error) {
    return null;
  }
}

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (_error) {
    return '';
  }
}

function appendFile(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, text);
}

function splitCsv(value) {
  if (Array.isArray(value)) return value;
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
}

function safeStamp(value) {
  return value.replace(/[:.]/g, '-');
}

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readClaudeUsageEntries({ env, cutoff, routeEvents, projectDir }) {
  const claudeRoot = env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  const projectsRoot = path.join(claudeRoot, 'projects');
  const files = collectJsonlFiles(projectsRoot, 5000);
  const entries = [];
  for (const file of files) {
    for (const item of readJsonl(file)) {
      if (item.type !== 'assistant') continue;
      const usageData = item.message?.usage;
      if (!usageData) continue;
      const ts = timestampMs(item.timestamp);
      if (cutoff && ts && ts < cutoff) continue;
      const tokens = tokensFromUsage(usageData);
      if (!tokens.total) continue;
      const cwd = item.cwd || projectFromClaudeFile(file, projectsRoot);
      entries.push({
        source: 'claude',
        ts,
        project: cwd || '(unknown project)',
        model: item.message?.model || '(unknown model)',
        session: item.sessionId || path.basename(file, '.jsonl'),
        tools: toolsFromClaudeMessage(item.message),
        skills: routeSkillsForEntry(routeEvents, ts, cwd, projectDir),
        tokens
      });
    }
  }
  return entries;
}

function readCodexUsageEntries({ env, cutoff, routeEvents, projectDir }) {
  const sessionsRoot = path.join(env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions');
  const files = collectJsonlFiles(sessionsRoot, 5000);
  const entries = [];
  for (const file of files) {
    for (const item of readJsonl(file)) {
      const usageData = item.usage || item.payload?.usage || item.payload?.message?.usage;
      if (!usageData) continue;
      const ts = timestampMs(item.timestamp || item.payload?.timestamp);
      if (cutoff && ts && ts < cutoff) continue;
      const tokens = tokensFromUsage(usageData);
      if (!tokens.total) continue;
      const cwd = item.cwd || item.payload?.cwd || item.payload?.context?.cwd || '(unknown project)';
      entries.push({
        source: 'codex',
        ts,
        project: cwd,
        model: item.model || item.payload?.model || item.payload?.message?.model || '(unknown model)',
        session: item.sessionId || item.payload?.sessionId || path.basename(file, '.jsonl'),
        tools: toolsFromGenericPayload(item.payload || item),
        skills: routeSkillsForEntry(routeEvents, ts, cwd, projectDir),
        tokens
      });
    }
  }
  return entries;
}

function collectJsonlFiles(root, limit, files = []) {
  if (!root || files.length >= limit || !fs.existsSync(root)) return files;
  let entries;
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch (_error) {
    return files;
  }
  for (const entry of entries) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) collectJsonlFiles(full, limit, files);
    else if (entry.isFile() && entry.name.endsWith('.jsonl')) files.push(full);
    if (files.length >= limit) break;
  }
  return files;
}

function readJsonl(file) {
  try {
    return fs.readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => parseJson(line))
      .filter(Boolean);
  } catch (_error) {
    return [];
  }
}

function tokensFromUsage(usageData) {
  const input = numeric(usageData.input_tokens || usageData.inputTokens || usageData.prompt_tokens || usageData.promptTokens);
  const output = numeric(usageData.output_tokens || usageData.outputTokens || usageData.completion_tokens || usageData.completionTokens);
  const cacheRead = numeric(usageData.cache_read_input_tokens || usageData.cacheReadInputTokens || usageData.cached_tokens || usageData.cachedTokens);
  const cacheWrite = numeric(usageData.cache_creation_input_tokens || usageData.cacheCreationInputTokens || usageData.cache_creation?.ephemeral_5m_input_tokens || usageData.cache_creation?.ephemeral_1h_input_tokens);
  return {
    input,
    output,
    cacheRead,
    cacheWrite,
    total: input + output + cacheRead + cacheWrite
  };
}

function numeric(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function timestampMs(value) {
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : null;
}

function toolsFromClaudeMessage(message) {
  const tools = [];
  for (const block of message?.content || []) {
    if (block?.type === 'tool_use' && block.name) tools.push(block.name);
  }
  const serverToolUse = message?.usage?.server_tool_use;
  if (serverToolUse && typeof serverToolUse === 'object') {
    for (const [name, count] of Object.entries(serverToolUse)) {
      for (let index = 0; index < numeric(count); index += 1) tools.push(name);
    }
  }
  return tools;
}

function toolsFromGenericPayload(payload) {
  const tools = [];
  const text = JSON.stringify(payload || {});
  for (const match of text.matchAll(/"tool(?:Name|_name|name)"\s*:\s*"([^"]+)"/g)) {
    tools.push(match[1]);
  }
  return tools.slice(0, 25);
}

function projectFromClaudeFile(file, projectsRoot) {
  const rel = path.relative(projectsRoot, path.dirname(file)).split(path.sep)[0] || '';
  if (!rel) return null;
  return rel.replace(/^-/, '/').replace(/-/g, '/');
}

function readRouteEvents(projectDir) {
  const file = path.join(workflowPath(projectDir), 'routes.jsonl');
  return readJsonl(file)
    .map((entry) => ({ ...entry, tsMs: timestampMs(entry.ts) }))
    .filter((entry) => entry.tsMs && Array.isArray(entry.skills))
    .sort((a, b) => a.tsMs - b.tsMs);
}

function routeSkillsForEntry(routeEvents, ts, cwd, projectDir) {
  if (!routeEvents.length || !ts) return ['unattributed'];
  const normalizedCwd = cwd ? path.resolve(String(cwd)) : null;
  const normalizedProject = path.resolve(projectDir);
  if (normalizedCwd && normalizedCwd !== normalizedProject && !normalizedCwd.startsWith(`${normalizedProject}${path.sep}`)) {
    return ['unattributed'];
  }
  let candidate = null;
  for (const route of routeEvents) {
    if (route.tsMs > ts) break;
    if (ts - route.tsMs <= 2 * 60 * 60 * 1000) candidate = route;
  }
  return candidate?.skills?.length ? candidate.skills : ['unattributed'];
}

function summarizeUsage(entries) {
  const totals = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 };
  const projects = new Map();
  const models = new Map();
  const tools = new Map();
  const sessions = new Map();
  const skills = new Map();
  const sources = new Map();
  for (const entry of entries) {
    addTokens(totals, entry.tokens);
    addBucket(projects, entry.project, entry.tokens);
    addBucket(models, entry.model, entry.tokens);
    addBucket(sessions, `${entry.source}:${entry.session}`, entry.tokens);
    addSource(sources, entry.source);
    for (const tool of entry.tools.length ? entry.tools : ['(no tools)']) addCountBucket(tools, tool, entry.tokens);
    for (const skill of entry.skills.length ? entry.skills : ['unattributed']) addBucket(skills, skill, entry.tokens);
  }
  const cacheDenominator = totals.input + totals.cacheRead;
  const notes = [];
  if (!entries.some((entry) => entry.source === 'claude')) notes.push('No Claude Code token usage entries found in local logs for this window.');
  if (!entries.some((entry) => entry.source === 'codex')) notes.push('Codex usage parsing is opportunistic; no cheap token fields were found in local Codex logs for this window.');
  if (skills.has('unattributed')) notes.push('Skill attribution is best-effort. Existing route traces do not include session ids, so unmatched tokens are grouped as unattributed.');
  return {
    totals,
    cacheHitPercent: cacheDenominator ? Math.round(totals.cacheRead / cacheDenominator * 1000) / 10 : null,
    topProjects: topTokenBuckets(projects),
    topModels: topTokenBuckets(models),
    topTools: topCountBuckets(tools),
    topSessions: topTokenBuckets(sessions),
    bySkill: topTokenBuckets(skills),
    sources: Object.fromEntries([...sources.entries()].sort()),
    notes
  };
}

function addTokens(target, tokens) {
  target.input += tokens.input;
  target.output += tokens.output;
  target.cacheRead += tokens.cacheRead;
  target.cacheWrite += tokens.cacheWrite;
  target.total += tokens.total;
}

function addBucket(map, key, tokens) {
  const id = key || '(unknown)';
  const bucket = map.get(id) || { name: id, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 };
  addTokens(bucket, tokens);
  map.set(id, bucket);
}

function addCountBucket(map, key, tokens) {
  const id = key || '(unknown)';
  const bucket = map.get(id) || { name: id, count: 0, total: 0 };
  bucket.count += 1;
  bucket.total += tokens.total;
  map.set(id, bucket);
}

function addSource(map, source) {
  map.set(source, (map.get(source) || 0) + 1);
}

function topTokenBuckets(map, limit = 8) {
  return [...map.values()].sort((a, b) => b.total - a.total).slice(0, limit);
}

function topCountBuckets(map, limit = 8) {
  return [...map.values()].sort((a, b) => b.count - a.count || b.total - a.total).slice(0, limit);
}

function formatRows(rows, label, countLabel = 'tokens') {
  if (!rows.length) return ['- none'];
  return rows.map((row) => {
    const value = countLabel === 'uses' ? `${formatNumber(row.count)} use(s), ${formatNumber(row.total)} tokens` : `${formatNumber(row.total)} tokens`;
    return `- ${row.name || row[label] || '(unknown)'}: ${value}`;
  });
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-US');
}

module.exports = {
  workflowDirName,
  defaultConfig,
  isWorkflowDisabled,
  workflowDisabledState,
  formatWorkflowMode,
  setWorkflowEnabled,
  isWorkflowPreferenceConfig,
  initWorkflow,
  status,
  formatStatus,
  resync,
  knowledge,
  doctor,
  checkpoint,
  usage,
  formatUsage,
  recordRoute,
  recordDecision,
  hook,
  resolveProjectDir,
  workflowPath,
  workflowExists
};
