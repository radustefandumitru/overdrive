#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const root = path.resolve(__dirname, '..');
const failures = [];
const verbose = process.argv.includes('--verbose');
let passed = 0;

function abs(relPath) {
  return path.join(root, relPath);
}

function read(relPath) {
  return fs.readFileSync(abs(relPath), 'utf8');
}

function readJson(relPath) {
  return JSON.parse(read(relPath));
}

function exists(relPath) {
  return fs.existsSync(abs(relPath));
}

function pass(label) {
  passed += 1;
  if (verbose) console.log(`PASS ${label}`);
}

function fail(label, detail) {
  const message = detail ? `${label}: ${detail}` : label;
  failures.push(message);
  console.log(`FAIL ${message}`);
}

function check(label, condition, detail) {
  if (condition) pass(label);
  else fail(label, detail);
}

function normalizeUrl(value) {
  return String(value || '')
    .trim()
    .replace(/\.git$/i, '')
    .toLowerCase();
}

function parseMetadata(file, text) {
  try {
    const parsed = yaml.load(text, { filename: file });
    check(`${file} contains a YAML mapping`, !!parsed && typeof parsed === 'object' && !Array.isArray(parsed));
    return parsed || {};
  } catch (error) {
    check(`${file} contains valid YAML`, false, error.message);
    return {};
  }
}

function collectManifestSkills(manifest) {
  const local = (manifest.localSkills || []).map((skill) => skill.to);
  const source = (manifest.sources || []).flatMap((sourceEntry) =>
    (sourceEntry.includes || []).map((include) => include.to)
  );
  const official = (manifest.officialInstallers || []).flatMap((installer) => installer.skills || []);
  return { local, source, official, all: [...local, ...source, ...official] };
}


function parseBenchmark() {
  const benchmarkPath = 'evals/router-benchmark.json';
  if (!exists(benchmarkPath)) return null;
  return readJson(benchmarkPath);
}

function isAtLeastVersion(version, minimum) {
  const parts = String(version).split('.').map((part) => Number(part));
  const minParts = String(minimum).split('.').map((part) => Number(part));
  for (let index = 0; index < Math.max(parts.length, minParts.length); index += 1) {
    const part = Number.isFinite(parts[index]) ? parts[index] : 0;
    const minPart = Number.isFinite(minParts[index]) ? minParts[index] : 0;
    if (part > minPart) return true;
    if (part < minPart) return false;
  }
  return true;
}

const manifest = readJson('manifest.json');
const pkg = readJson('package.json');
const skills = collectManifestSkills(manifest);
const uniqueSkills = new Set(skills.all);
const allowedExpectedTerms = new Set(['approval', 'security-guidance']);
const retiredDraftFile = ['SOCIAL', 'POSTS.md'].join('_');
const retiredHyphenBrand = ['agentic', 'supercharge'].join('-');
const retiredSolidBrand = ['agentic', 'supercharge'].join('');
const retiredInstructionBlock = ['ai', 'skill', 'setup:global-guidelines'].join('-');
const retiredSlashStatus = ['as', 'status'].join('-');

console.log('Overdrive consistency check');

check('package is overdrive-cli', pkg.name === 'overdrive-cli', `found ${pkg.name}`);
check('package has matching release notes and history', exists(`docs/release-notes-v${pkg.version}.md`) && read('CHANGELOG.md').includes(`## v${pkg.version} - `), pkg.version);
check('package license is Apache-2.0', pkg.license === 'Apache-2.0', `found ${pkg.license}`);
check('package exposes overdrive bin', pkg.bin?.overdrive === 'bin/overdrive.js');
check('package exposes ovd bin alias', pkg.bin?.ovd === 'bin/overdrive.js');
check('package exposes overdrive-cli bin alias', pkg.bin?.['overdrive-cli'] === 'bin/overdrive.js');
check('package exposes only canonical Overdrive bins', Object.keys(pkg.bin || {}).sort().join(',') === 'ovd,overdrive,overdrive-cli');
check('manifest schema version is 6', manifest.version === 6, `found ${manifest.version}`);
check('manifest schema description mentions version 6', /version 6/i.test(manifest.schemaDescription || ''));
check('manifest includes ovd-workflow metadata', manifest.ovdWorkflow?.projectStateDir === '.overdrive' && /OVERDRIVE_WORKFLOW/.test(manifest.ovdWorkflow?.disableEnv || ''));
check('manifest no longer uses asWorkflow key', !Object.prototype.hasOwnProperty.call(manifest, 'asWorkflow'));
const essentials = ['skill-router', 'liquid-glass-web', 'security-review', 'pretext', 'convert-to-markdown'];
const sameSet = (actual, expected) => actual.length === expected.length && expected.every(id => actual.includes(id));
check('fresh install stays small', sameSet(manifest.defaultSkills, essentials));
check('catalog includes 23 local, 135 Git and one official skill', skills.local.length === 23 && skills.source.length === 135 && skills.official.length === 1);
check('only the official Playwright CLI installer is enabled', manifest.officialInstallers.length === 1 && manifest.officialInstallers[0].package === '@playwright/cli@0.1.13' && skills.official[0] === 'playwright-cli');
check('manifest skill names are unique', uniqueSkills.size === 159 && !uniqueSkills.has('brand-guidelines'));
check('smoke prompts cover essentials', essentials.every(id => manifest.smokeChecks.some(test => test.expected.includes(id))));
check('bundled skill directories match the catalog', sameSet(fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name), skills.local));

// Review URLs, commits, included paths and transforms before updating this snapshot.
const reviewedSources = require('node:crypto').createHash('sha256').update(JSON.stringify(manifest.sources)).digest('hex');
check('only reviewed source definitions', reviewedSources === '1bdc7883863458b27e761a29a3f65fcba944ee7d436d832fd8e737b991480b20');
for (const sourceEntry of manifest.sources || []) {
  check(`source ${sourceEntry.id} has pinned 40-char ref`, /^[a-f0-9]{40}$/i.test(sourceEntry.ref || ''), sourceEntry.ref);
  check(`source ${sourceEntry.id} has trackingRef`, Boolean(sourceEntry.trackingRef));
  check(`source ${sourceEntry.id} includes at least one skill`, (sourceEntry.includes || []).length > 0);
}

for (const installer of manifest.officialInstallers || []) {
  check(`official installer ${installer.id} pins an exact package version`, /^@?[^@\s]+\/?[^@\s]*@\d+\.\d+\.\d+/.test(installer.package || ''), installer.package);
  check(`official installer ${installer.id} has trackingPackage`, /@latest$/.test(installer.trackingPackage || ''), installer.trackingPackage);
  check(`official installer ${installer.id} lists skills`, (installer.skills || []).length > 0);
}

for (const skill of manifest.localSkills || []) {
  const skillFile = path.join(skill.from, 'SKILL.md');
  const metadataFile = path.join(skill.from, 'agents/openai.yaml');
  check(`local skill ${skill.to} has SKILL.md`, exists(skillFile), skillFile);
  check(`local skill ${skill.to} has agents/openai.yaml`, exists(metadataFile), metadataFile);
  if (exists(metadataFile)) parseMetadata(metadataFile, read(metadataFile));
  if (exists(skillFile)) {
    const header = read(skillFile).match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    const frontmatter = parseMetadata(skillFile, header?.[1] || '');
    check(`local skill ${skill.to} frontmatter name matches manifest`, frontmatter.name === skill.to, `found ${frontmatter.name || '(missing)'}`);
    const description = frontmatter.description;
    check(`local skill ${skill.to} has a 1-1024 character description`, typeof description === 'string' && description.trim().length > 0 && [...description].length <= 1024);
  }
}

for (const smoke of manifest.smokeChecks || []) {
  check(`smoke check has prompt: ${smoke.prompt || '(missing)'}`, Boolean(smoke.prompt));
  check(`smoke check has expected skills: ${smoke.prompt || '(missing)'}`, Array.isArray(smoke.expected) && smoke.expected.length > 0);
  for (const expected of smoke.expected || []) {
    check(
      `smoke check expected term is known: ${expected}`,
      uniqueSkills.has(expected) || allowedExpectedTerms.has(expected),
      smoke.prompt
    );
  }
}

const benchmark = parseBenchmark();
check('router benchmark file exists', Boolean(benchmark));
if (benchmark) {
  check('router benchmark schema version is 1', benchmark.version === 1, `found ${benchmark.version}`);
  check('router benchmark has at least 12 cases', Array.isArray(benchmark.cases) && benchmark.cases.length >= 12, `found ${benchmark.cases ? benchmark.cases.length : 0}`);
  const ids = new Set();
  for (const testCase of benchmark.cases || []) {
    check(`benchmark case ${testCase.id || '(missing)'} has unique id`, Boolean(testCase.id) && !ids.has(testCase.id));
    if (testCase.id) ids.add(testCase.id);
    check(`benchmark case ${testCase.id || '(missing)'} has prompt`, Boolean(testCase.prompt));
    check(`benchmark case ${testCase.id || '(missing)'} has controlPrompt`, Boolean(testCase.controlPrompt));
    check(`benchmark case ${testCase.id || '(missing)'} has routedPrompt`, Boolean(testCase.routedPrompt));
    check(`benchmark case ${testCase.id || '(missing)'} has rubric`, Array.isArray(testCase.rubric) && testCase.rubric.length >= 3);
    for (const expected of testCase.expectedSkills || []) {
      check(
        `benchmark expected skill is known: ${expected}`,
        uniqueSkills.has(expected) || allowedExpectedTerms.has(expected),
        testCase.id
      );
    }
  }
}

const packageFiles = new Set(pkg.files || []);
check('package files include scripts/', packageFiles.has('scripts/'));
check('package files include evals/', packageFiles.has('evals/'));
check('package files include docs/', packageFiles.has('docs/'));
check('package files include assets/', packageFiles.has('assets/'));
check('package files include plugin wrapper', packageFiles.has('plugins/') && packageFiles.has('.claude-plugin/'));
check('package files include NOTICE', packageFiles.has('NOTICE'));
check('package files exclude removed social draft', !packageFiles.has(retiredDraftFile));
check('package check script includes build-scorecard syntax check', /build-scorecard\.js/.test(pkg.scripts?.check || ''));
check('package check script includes analyze-routes syntax check', /analyze-routes\.js/.test(pkg.scripts?.check || ''));
check('package exposes scorecard script', /build-scorecard\.js/.test(pkg.scripts?.scorecard || ''));
check('package exposes analyze routes script', /analyze-routes\.js/.test(pkg.scripts?.['analyze:routes'] || ''));
check('analyze-routes script exists', exists('scripts/analyze-routes.js'));
check('no obsolete CLI wrapper exists', !exists(`bin/${retiredHyphenBrand}.js`));
check('no obsolete workflow wrapper exists', !exists(`lib/${['as', 'workflow.js'].join('-')}`));
const readmeAssets = [
  'assets/overdrive logo.png',
  'assets/overdrive-flow-diagram@2x.png',
  'assets/overdrive-system-diagram@2x.png',
  'assets/overdrive-architecture-diagram@2x.png'
];
check('Claude marketplace file exists', exists('.claude-plugin/marketplace.json'));
check('Claude plugin manifest exists', exists('plugins/overdrive/.claude-plugin/plugin.json'));
if (exists('.claude-plugin/marketplace.json')) {
  const marketplace = readJson('.claude-plugin/marketplace.json');
  check('Claude marketplace is named overdrive-marketplace', marketplace.name === 'overdrive-marketplace');
  check('Claude marketplace references thin Overdrive plugin', Array.isArray(marketplace.plugins) && marketplace.plugins.some((plugin) => plugin.name === 'overdrive' && plugin.source === './plugins/overdrive'));
  check('Claude marketplace and plugin entry versions match package', marketplace.version === pkg.version && marketplace.plugins?.find((plugin) => plugin.name === 'overdrive')?.version === pkg.version);
}
if (exists('plugins/overdrive/.claude-plugin/plugin.json')) {
  const plugin = readJson('plugins/overdrive/.claude-plugin/plugin.json');
  check('Claude plugin wrapper version matches package', plugin.name === 'overdrive' && plugin.version === pkg.version);
  check('Claude plugin wrapper uses Apache license', plugin.license === 'Apache-2.0');
}
check('Claude plugin helper skill exists', exists('plugins/overdrive/skills/overdrive/SKILL.md'));
check('Claude plugin wrapper stays thin', !exists('plugins/overdrive/skills/skill-router') && !exists('plugins/overdrive/skills/playwright-cli'));

const readme = read('README.md');
const visibleReadme = readme.replace(/<details\b[^>]*>[\s\S]*?<\/details>/gi, '');
const intro = visibleReadme.split(/^## /m, 1)[0];
const embeddedImages = new Set(Array.from(visibleReadme.matchAll(/!\[[^\]]*\]\((assets\/[^)]+)\)/g), m => m[1]));
for (const asset of readmeAssets) {
  check(`README visibly embeds ${asset}`, exists(asset) && embeddedImages.has(encodeURI(asset)));
}
check('README states the manifest skill count', readme.includes(`${uniqueSkills.size} skills`));
check('README links to router evaluation docs', /docs\/evaluation\.md/.test(readme));
check('README links to v0.6 scorecard docs', /docs\/scorecard-v0\.6\.md/.test(readme));
check('README explains ovd-workflow', /ovd-workflow/i.test(readme) && /\.overdrive/.test(readme));
check('README offers a preview before installing', readme.indexOf('npx -y overdrive-cli@latest --dry-run') >= 0 && readme.indexOf('npx -y overdrive-cli@latest --dry-run') < readme.indexOf('npx -y overdrive-cli@latest\n'));
check('README includes the repository link for agent-assisted install', readme.includes('https://github.com/radustefandumitru/overdrive\n'));
check('README opens with Stefan’s public note and coffee link', /own daily AI coding-agent setup/i.test(intro) && intro.includes('@StefanDumitruX') && intro.includes('](https://buymeacoffee.com/stefandumitru)'));
check('README clarifies managed vs native/plugin layers', /managed skills/i.test(readme) && /native skills, third-party plugin skills, or MCP servers/i.test(readme));
check('README documents Cursor reserved folder boundary', /~\/\.cursor\/skills-cursor/.test(readme) && /does not touch Cursor's reserved/i.test(readme));
check('README states no telemetry', /no telemetry/i.test(readme));
check('README distinguishes catalog checks from live routing quality', /benchmark.*routing quality/i.test(readme));
check('README documents skill subset install flags', /--skills/.test(readme) && /--skip-skills/.test(readme));
check('README states direct work is normal', readme.includes('zero required per prompt'));
check('README mentions Liquid Glass Web', /liquid-glass-web/i.test(readme) || /Liquid Glass/i.test(readme));
check('README explains knowledge vault', /knowledge vault/i.test(readme) && /knowledge-index\.json/.test(readme));
check('README documents canonical ovd aliases only', /ovd --help/.test(readme) && !readme.includes(`${retiredHyphenBrand} --help`));
check('README exposes global guide and router in collapsible sections', /<summary>Installed global operating guide<\/summary>/.test(readme) && /<summary>Installed skill-router<\/summary>/.test(readme));
check('README documents Claude plugin wrapper', /Claude Plugin Wrapper/.test(readme) && /\.claude-plugin\/marketplace\.json/.test(readme) && /does not bundle the catalog/.test(readme));
check('README mentions MarkItDown token pipeline', /MarkItDown/i.test(readme) && /convert-to-markdown/.test(readme));
check('README mentions route analysis', /analyze:routes/.test(readme) && /catalog-health/.test(readme));
check('README links prompt caching doc', /docs\/prompt-caching\.md/.test(readme));
check('README links context runtime matrix doc', /docs\/context-runtime-matrix\.md/.test(readme));
check('README mentions pretext skill', /pretext/i.test(readme) && /@chenglou\/pretext/.test(readme));
check('README separates optional plugin from install', readme.includes('samyin999/busy-clawd') && readme.includes('separate third-party plugin'));
check('README documents usage command privacy', /overdrive usage/.test(readme) && /prints no prompt or message content/i.test(readme));
check('README links the complete directory and explains selection', readme.includes('skills/skill-router/references/catalog.md') && readme.includes('--collections') && essentials.every(name => readme.includes('`' + name + '`')));
check('README credits Layers source links', readme.includes('https://github.com/jamiemill/layers-skills') && readme.includes('https://layers.jamiemill.com'));
check('README credits Liquid Glass provenance links', readme.includes('https://github.com/AndrewPrifer/liquid-dom') && readme.includes('https://kube.io/blog/liquid-glass-css-svg/') && readme.includes('https://github.com/naughtyduk/liquidGL'));
check('README credits v0.6 motion provenance links', readme.includes('https://x.com/gabriell_lab/status/2060336070059864461') && readme.includes('https://x.com/baptistebriel/status/2060351541345681851') && readme.includes('https://x.com/mannupaaji/status/2060025609867387239'));
check('README credits v0.7 sources', readme.includes('https://github.com/microsoft/markitdown') && readme.includes('https://github.com/browserbase/skills'));
check('README credits prompt-caching sources', readme.includes('https://kreidemann.com/blog/prompt-caching') && readme.includes('https://sankalp.bearblog.dev/how-prompt-caching-works/') && readme.includes('https://ngrok.com/blog/prompt-caching'));
check('README credits Graphify source links', readme.includes('https://github.com/safishamsi/graphify') && readme.includes('https://graphify.net'));
check('README credits v0.10 source links', readme.includes('https://github.com/nidhinjs/prompt-master') && readme.includes('https://github.com/blader/humanizer') && readme.includes('https://designlang.manavaryasingh.com') && readme.includes('https://github.com/bradautomates/claude-video'));
check('README credits usage inspiration links', readme.includes('https://github.com/getagentseal/codeburn') && readme.includes('https://github.com/ryoppippi/ccusage'));
check('README credits v2.0.2 source links', readme.includes('https://github.com/addyosmani/agent-skills') && readme.includes('https://github.com/mattpocock/skills') && readme.includes('https://github.com/karpathy/autoresearch') && readme.includes('https://github.com/latent-spaces/brag') && readme.includes('https://github.com/JCodesMore/ai-website-cloner-template'));
const thirdPartyNoticesEarly = read('THIRD_PARTY_NOTICES.md');
check('THIRD_PARTY_NOTICES credits v2.0.2 source links', thirdPartyNoticesEarly.includes('https://github.com/addyosmani/agent-skills') && thirdPartyNoticesEarly.includes('https://github.com/mattpocock/skills') && thirdPartyNoticesEarly.includes('https://github.com/karpathy/autoresearch') && thirdPartyNoticesEarly.includes('https://github.com/latent-spaces/brag') && thirdPartyNoticesEarly.includes('https://github.com/JCodesMore/ai-website-cloner-template'));
check('prompt caching doc exists', exists('docs/prompt-caching.md'));
check('context runtime matrix doc exists', exists('docs/context-runtime-matrix.md'));
if (exists('docs/context-runtime-matrix.md')) {
  const contextMatrix = read('docs/context-runtime-matrix.md');
  check('context matrix covers supported runtimes', /Claude Code/.test(contextMatrix) && /Codex/.test(contextMatrix) && /Gemini CLI/.test(contextMatrix) && /Antigravity/.test(contextMatrix) && /Cursor/.test(contextMatrix));
  check('context matrix distinguishes Claude-only levers', /Claude-only/.test(contextMatrix) && /ENABLE_TOOL_SEARCH=false/.test(contextMatrix) && /disable-model-invocation/.test(contextMatrix));
  check('context matrix defers to native compaction', /\/compact/.test(contextMatrix) && /\/compress/.test(contextMatrix) && /Do not silently compress/.test(contextMatrix));
}

const skillReadiness = read('docs/skill-readiness.md');
check('readiness doc counts current manifest', skillReadiness.includes('Unique skills in the current manifest: ' + uniqueSkills.size + '.'));
check('readiness covers all active skills', skills.all.every(name => skillReadiness.includes('`' + name + '`')));
check('scorecard doc exists', exists('docs/scorecard-v0.6.md'));
check('scorecard results file exists', exists('evals/scorecard-results.json'));
if (exists('evals/scorecard-results.json')) {
  const scorecardResults = readJson('evals/scorecard-results.json');
  check('scorecard results schema version is 1', scorecardResults.version === 1, `found ${scorecardResults.version}`);
  check('scorecard results starts without invented scores', Array.isArray(scorecardResults.results) && scorecardResults.results.length === 0, `found ${scorecardResults.results ? scorecardResults.results.length : 0}`);
}

const skillSummary = read('docs/SKILLS_SUMMARY.md');
for (const skillName of skills.local) {
  check(`SKILLS_SUMMARY includes local skill ${skillName}`, skillSummary.includes(`\`${skillName}\``));
}

const globalInstructionFiles = ['global-instructions/CLAUDE.md', 'global-instructions/AGENTS.md', 'global-instructions/GEMINI.md'];
const globalGuide = read('global-instructions/AGENTS.md');
check('installed global guides match across agents', globalInstructionFiles.every((file) => read(file) === globalGuide));
check('README reproduces the current guide', readme.includes(globalGuide.trim()));
for (const file of globalInstructionFiles) {
  const text = read(file);
  check(file + ' fits within 2 KiB', Buffer.byteLength(text) <= 2048);
  check(file + ' permits direct work', text.includes('No skill is required') && !/default lightweight preflight|on every prompt/i.test(text));
  check(file + ' respects both opt outs', text.includes('OVERDRIVE_WORKFLOW=disabled') && text.includes('"workflow_enabled": false'));
  check(file + ' protects project context', text.includes('OVERDRIVE.md') && text.includes('secrets') && text.includes('read-only'));
  check(file + ' has managed delimiters', text.startsWith('<!-- overdrive:global-guidelines:start -->') && text.trimEnd().endsWith('<!-- overdrive:global-guidelines:end -->'));
}

const verifiedSources = read('docs/VERIFIED_SOURCES.md').replace(/\.git\b/gi, '').toLowerCase();
for (const sourceEntry of manifest.sources || []) {
  check(
    `VERIFIED_SOURCES lists repo for ${sourceEntry.id}`,
    verifiedSources.includes(normalizeUrl(sourceEntry.repo)),
    sourceEntry.repo
  );
  check(`VERIFIED_SOURCES lists pinned ref for ${sourceEntry.id}`, verifiedSources.includes(String(sourceEntry.ref).toLowerCase()));
}
for (const installer of manifest.officialInstallers || []) {
  check(`VERIFIED_SOURCES lists package for ${installer.id}`, verifiedSources.includes(String(installer.package).toLowerCase()));
}
const verifiedRaw = read('docs/VERIFIED_SOURCES.md');
for (const link of [
  'https://react.doctor',
  'https://impeccable.style',
  'https://layers.jamiemill.com',
  'https://github.com/AndrewPrifer/liquid-dom',
  'https://kube.io/blog/liquid-glass-css-svg/',
  'https://github.com/naughtyduk/liquidGL',
  'https://x.com/gabriell_lab/status/2060336070059864461',
  'https://x.com/baptistebriel/status/2060351541345681851',
  'https://x.com/mannupaaji/status/2060025609867387239',
  'https://github.com/microsoft/markitdown',
  'https://github.com/browserbase/skills',
  'https://kreidemann.com/blog/prompt-caching',
  'https://sankalp.bearblog.dev/how-prompt-caching-works/',
  'https://ngrok.com/blog/prompt-caching',
  'https://github.com/safishamsi/graphify',
  'https://graphify.net',
  'https://github.com/nidhinjs/prompt-master',
  'https://github.com/blader/humanizer',
  'https://designlang.manavaryasingh.com',
	  'https://github.com/bradautomates/claude-video',
	  'https://github.com/chenglou/pretext',
	  'https://github.com/getagentseal/codeburn',
  'https://github.com/ryoppippi/ccusage',
  'https://github.com/addyosmani/agent-skills',
  'https://github.com/mattpocock/skills',
  'https://github.com/karpathy/autoresearch',
  'https://github.com/latent-spaces/brag',
  'https://github.com/JCodesMore/ai-website-cloner-template',
  'https://github.com/hesreallyhim/awesome-claude-code',
  'https://github.com/Shubhamsaboo/awesome-llm-apps',
  'https://github.com/pypa/pipx',
  'https://github.com/Homebrew/brew',
  'https://github.com/microsoft/winget-cli',
  'https://ffmpeg.org/',
]) {
  check(`VERIFIED_SOURCES includes attribution link ${link}`, verifiedRaw.includes(link));
}

const thirdParty = read('THIRD_PARTY_NOTICES.md').replace(/\.git\b/gi, '').toLowerCase();
for (const sourceEntry of manifest.sources || []) {
  check(
    `THIRD_PARTY_NOTICES mentions repo for ${sourceEntry.id}`,
    thirdParty.includes(normalizeUrl(sourceEntry.repo)),
    sourceEntry.repo
  );
}
const thirdPartyRaw = read('THIRD_PARTY_NOTICES.md');
for (const link of [
  'https://react.doctor',
  'https://impeccable.style',
  'https://layers.jamiemill.com',
  'https://github.com/AndrewPrifer/liquid-dom',
  'https://kube.io/blog/liquid-glass-css-svg/',
  'https://github.com/nikdelvin/liquid-glass',
  'https://github.com/rizroze/liquid-glass',
  'https://github.com/Z1Code/glass-refraction',
  'https://github.com/dashersw/liquid-glass-js',
  'https://github.com/naughtyduk/liquidGL',
  'https://x.com/gabriell_lab/status/2060336070059864461',
  'https://x.com/baptistebriel/status/2060351541345681851',
  'https://x.com/mannupaaji/status/2060025609867387239',
  'https://github.com/microsoft/markitdown',
  'https://github.com/browserbase/skills',
  'https://kreidemann.com/blog/prompt-caching',
  'https://sankalp.bearblog.dev/how-prompt-caching-works/',
  'https://ngrok.com/blog/prompt-caching',
  'https://github.com/safishamsi/graphify',
  'https://graphify.net',
  'https://github.com/nidhinjs/prompt-master',
  'https://github.com/blader/humanizer',
  'https://designlang.manavaryasingh.com',
	  'https://github.com/bradautomates/claude-video',
	  'https://github.com/chenglou/pretext',
	  'https://github.com/getagentseal/codeburn',
  'https://github.com/ryoppippi/ccusage',
  'https://github.com/addyosmani/agent-skills',
  'https://github.com/mattpocock/skills',
  'https://github.com/karpathy/autoresearch',
  'https://github.com/latent-spaces/brag',
  'https://github.com/JCodesMore/ai-website-cloner-template',
  'https://github.com/hesreallyhim/awesome-claude-code',
  'https://github.com/Shubhamsaboo/awesome-llm-apps',
  'https://github.com/pypa/pipx',
  'https://github.com/Homebrew/brew',
  'https://github.com/microsoft/winget-cli',
  'https://ffmpeg.org/',
]) {
  check(`THIRD_PARTY_NOTICES includes attribution link ${link}`, thirdPartyRaw.includes(link));
}

const liquidGlass = read('skills/liquid-glass-web/SKILL.md');
const glassDocs = 'https://liquidglass.onemorethink.dev/docs';
check('glass skill and README link the preferred component docs', liquidGlass.includes(glassDocs) && readme.includes(glassDocs));
check('glass skill links the component license', liquidGlass.includes('https://github.com/bilalgursen/liquid-glass/blob/main/LICENSE'));
check('glass skill retains a standalone CSS fallback', liquidGlass.includes('references/css-fallback.md') && exists('skills/liquid-glass-web/references/css-fallback.md'));

const routerSkill = read('skills/skill-router/SKILL.md');
const routerCatalog = read('skills/skill-router/references/catalog.md');
check('skill-router links routing trace examples', /routing-trace-examples\.md/.test(routerSkill));
check('router is optional and compact', Buffer.byteLength(routerSkill) <= 4096 && routerSkill.includes('Zero skills is normal') && routerSkill.includes('continue directly') && !routerSkill.includes('default lightweight preflight'));
const entries = require('../lib/ovd-plan/skill-router').loadCatalogEntries(root);
const groups = [...new Set(entries.map(row => row.group))];
check('one directory entry per manifest skill', sameSet(entries.map(row => row.name), skills.all));
check('every skill has a short job description', entries.every(row => row.description.length > 0 && row.description.length <= 130));
check('router links every collection', groups.length === 17 && groups.every(group => group && routerSkill.includes('references/catalog.md#' + group + ')')));
check('essentials is exactly the fresh install selection', sameSet(entries.filter(row => row.group === 'essentials').map(row => row.name), manifest.defaultSkills));
check('catalog does not reinstate mandatory routing', !/default lightweight preflight/i.test(routerCatalog));
check('official capability guide included', exists('docs/official-capabilities.md') && readme.includes('docs/official-capabilities.md'));
check('all catalog IDs documented on demand', [...uniqueSkills].every(id => routerCatalog.includes('`' + id + '`')));
check('skill-router documents Liquid Glass UI and CSS fallback', /liquid-glass-web.*Liquid Glass UI.*CSS/.test(routerSkill));
check('README reproduces the current router', readme.includes(routerSkill.trim()));
for (const skillName of skills.local) {
  check(`router catalog lists local skill ${skillName}`, routerCatalog.includes(`\`${skillName}\``));
}
for (const skillName of skills.source) {
  check(`router catalog lists routed skill ${skillName}`, routerCatalog.includes(`\`${skillName}\``));
}

const installer = read('lib/installer.js');
check('installer writes and reads only Overdrive markers', /\.overdrive\.json/.test(installer) && !installer.includes(retiredHyphenBrand) && /function readMarker/.test(installer));
check('installer uses only Overdrive managed instruction blocks', /managedBlockStart/.test(installer) && !installer.includes(retiredInstructionBlock));
check('installer installs canonical ovd slash commands only', /ovd-status/.test(installer) && !installer.includes(retiredSlashStatus));
check('installer installs persistent overdrive and ovd shims', /writeWorkflowShim\(shim/.test(installer) && /writeWorkflowShim\(ovdShim/.test(installer));
check('installer does not install obsolete CLI shims', !/managed legacy CLI shim/.test(installer));
check('installer safety-transforms web-artifacts-builder global installs', /applyWebArtifactsSafeTransform/.test(installer) && /hasUnsafeWebArtifactsInstallInstruction/.test(installer));
check('installer safety-transforms defuddle global install guidance', /applyDefuddleSafeTransform/.test(installer));
check('installer copies package payload into persistent runtime', /function copyRuntimePayload/.test(installer) && /pkg\.files/.test(installer) && /manifest\.json/.test(installer));
check('installer supports exact Graphify lowercase skill.md normalization', /function normalizeSkillFileCase/.test(installer) && /hasExactDirEntry/.test(installer) && /agentic-graphify-safe/.test(installer));
check('installer supports v0.11 no-tool-install flag for helper and official installers', /--no-tool-install/.test(installer) && /options\.noToolInstall/.test(installer) && /Skipping official installer-backed sources because --no-tool-install/.test(installer));
check('installer supports optional tool setup engine', /function setupOptionalTools/.test(installer) && /function graphifyToolSetup/.test(installer) && /function ffmpegToolSetup/.test(installer) && /function ytDlpToolSetup/.test(installer) && /function browserToolSetup/.test(installer));
check('installer pins Graphify package setup', /graphifyy==0\.1\.14/.test(installer));
check('installer Graphify setup avoids global pip and break-system-packages', /managed venv/.test(installer) && /pipx install/.test(installer) && /never uses global pip/.test(installer) && /hasUnsafeGraphifyInstallInstruction/.test(installer));
check('installer Graphify setup prefers Python 3.10-3.12', /function selectGraphifyPython/.test(installer) && /Python 3\.10-3\.12/.test(installer) && /--python/.test(installer));
check('installer supports v0.10 safety transforms', /agentic-design-extract-safe/.test(installer) && /agentic-claude-video-safe/.test(installer) && /agentic-humanizer-ethics/.test(installer));
check('installer strips nested claude-video plugin payloads', /function stripClaudeVideoNestedPayload/.test(installer) && /\.claude-plugin/.test(installer) && /\.codex-plugin/.test(installer));
check('installer uses tokenized workflow hook command matching', /function shellWords/.test(installer) && /isWorkflowCommand/.test(installer) && !/overdrive\|/.test(installer));
check('workflow migration command is absent', !/overdrive migrate/.test(installer) && !/migrateCurrentProjectWorkflow/.test(installer));
check('installer Design Extract transform prefers system Chrome and public URLs', /--system-chrome/.test(installer) && /Only extract public pages/.test(installer));
check('installer Design Extract browser setup does not install MCP or browser state', /never installs extensions, MCP servers, cookies, authenticated sessions, or global CLIs/.test(installer));
check('installer Claude Video transform preserves preflight and key safety', /Helper setup requires --install-tools/.test(installer) && /do not ask the user to paste a key into chat/.test(installer));
check('installer optional setup is fail-open', /status: 'fallback'/.test(installer) && /never hard-fails the main install/.test(installer) && /Optional tool setup fallbacks/.test(installer));
check('installer optional setup avoids sudo execution', !/ops\.run\([^)]*sudo/.test(installer) && !/runCommand\([^)]*sudo/.test(installer));
const workflowTests = read('scripts/test-ovd-workflow.js');
check('installer tests cover optional setup', /fakeToolOps/.test(workflowTests) && /--no-tool-install/.test(workflowTests) && /sudo/.test(workflowTests));
check('behavioral tests cover exact SKILL.md casing', /exact SKILL\.md directory entry/.test(workflowTests) && /readdirSync/.test(workflowTests));
check('behavioral tests cover hook idempotency and canonical commands', /seedDuplicateWorkflowHooks/.test(workflowTests) && /exactly one managed workflow hook group/.test(workflowTests) && /canonical Overdrive hook commands/.test(workflowTests));
check('behavioral tests cover claude-video nested payload stripping', /claude-video transform strips nested command\/plugin payloads/.test(workflowTests));
check('behavioral tests cover uninstall helper cleanup', /uninstall preserves unmarked helper tools/.test(workflowTests));
check('installer safety tests included', exists('scripts/test-installer-safety.js') && pkg.scripts.test.includes('test:installer'));
check('source fidelity report generator exists', exists('scripts/source-fidelity-report.js') && /source:fidelity/.test(read('package.json')));

const ovdWorkflow = read('lib/ovd-workflow.js');
check('ovd-workflow required files include research.md', /requiredFiles[\s\S]*research\.md/.test(ovdWorkflow));
check('ovd-workflow required files include preferences.md', /requiredFiles[\s\S]*preferences\.md/.test(ovdWorkflow));
check('ovd-workflow required files include knowledge-index.json', /requiredFiles[\s\S]*knowledge-index\.json/.test(ovdWorkflow));
check('ovd-workflow required dirs include knowledge', /requiredDirs[\s\S]*knowledge/.test(ovdWorkflow));
check('ovd-workflow config includes knowledge_autosummarize', /knowledge_autosummarize/.test(ovdWorkflow));
check('ovd-workflow exports knowledge helper', /function knowledge/.test(ovdWorkflow) && /module\.exports[\s\S]*knowledge/.test(ovdWorkflow));
check('ovd-workflow seeds research objectivity mandate', /objective, evidence-based standpoint/.test(ovdWorkflow));
check('ovd-workflow seeds preferences do-not guidance', /do-not rules/.test(ovdWorkflow));
check('ovd-workflow hook context avoids volatile issue counts', !/Workflow doctor currently reports/.test(ovdWorkflow));
check('ovd-workflow exports recordDecision helper', /recordDecision/.test(ovdWorkflow) && /module\.exports[\s\S]*recordDecision/.test(ovdWorkflow));
check('ovd-workflow exports usage helper', /function usage/.test(ovdWorkflow) && /formatUsage/.test(ovdWorkflow) && /module\.exports[\s\S]*usage/.test(ovdWorkflow));
check('ovd-workflow usage avoids content printing in tests', /SECRET PROMPT CONTENT SHOULD NOT PRINT/.test(read('scripts/test-ovd-workflow.js')));
check('ovd-workflow has no obsolete project-state migration', !ovdWorkflow.includes(retiredSolidBrand) && !/migrateLegacyWorkflow/.test(ovdWorkflow));
check('ovd-workflow uses only OVERDRIVE_WORKFLOW disable env', /OVERDRIVE_WORKFLOW/.test(ovdWorkflow) && !/AGENTIC_SUPERCHARGE_WORKFLOW/.test(ovdWorkflow));
check('ovd-workflow statusline uses OVD label', /OVD: off/.test(ovdWorkflow) && /OVD:\$\{active\}/.test(ovdWorkflow));

const mcpDocs = read('docs/MCP_AND_CONNECTORS.md');
check('MCP docs mention optional MarkItDown MCP', /markitdown/i.test(mcpDocs) && /optional/i.test(mcpDocs));
check('MCP docs mention Browserbase as optional', /Browserbase/i.test(mcpDocs) && /not installed/i.test(mcpDocs));
check('catalog health doc exists', exists('docs/catalog-health.md'));
check('LICENSE is Apache-2.0 text', /Apache License[\s\S]*Version 2\.0/.test(read('LICENSE')) && read('LICENSE').includes('Radu Stefan Dumitru'));
check('NOTICE exists and points to third-party notices', exists('NOTICE') && /Overdrive/.test(read('NOTICE')) && /THIRD_PARTY_NOTICES\.md/.test(read('NOTICE')));

const changelog = read('CHANGELOG.md');
check(`CHANGELOG has v${pkg.version} entry`, changelog.includes(`## v${pkg.version}`));

if (failures.length > 0) {
  console.error(`\nConsistency check failed with ${failures.length} issue${failures.length === 1 ? '' : 's'} after ${passed} passing check${passed === 1 ? '' : 's'}:`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Consistency check passed (${passed} checks).`);
