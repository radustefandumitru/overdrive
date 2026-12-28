'use strict';

const fs = require('fs');
const path = require('path');

const SKILL_ROUTER_CATALOG_REL = path.join(
  'skills',
  'skill-router',
  'references',
  'catalog.md'
);

const CONFIDENCE_VALUES = new Set(['high', 'medium', 'low']);
const TABLE_SKILL_PATTERN = /^\|\s*`([a-z][a-z0-9-]*)`\s*\|\s*([^|]*)/;

function loadCatalogEntries(repoRoot) {
  const catalogPath = path.join(repoRoot, SKILL_ROUTER_CATALOG_REL);
  if (!fs.existsSync(catalogPath)) return [];
  const content = fs.readFileSync(catalogPath, 'utf8');
  const skills = [];
  let group = '';
  for (const line of content.split(/\r?\n/)) {
    const section = /^## ([a-z][a-z0-9-]*)$/.exec(line);
    if (section) group = section[1];
    const match = line.match(TABLE_SKILL_PATTERN);
    if (match) skills.push({ name: match[1], group, description: match[2].trim() });
  }
  return skills;
}

function loadCatalogSkills(repoRoot) {
  return [...new Set(loadCatalogEntries(repoRoot).map(row => row.name))].sort();
}

function formatList(arr) {
  if (!arr || arr.length === 0) return '(none)';
  return arr.join(', ');
}

function buildRoutingPrompt({
  leafDescription,
  leafScope,
  leafSuccessCriteria,
  codebaseContext,
  knownSkills,
  directory
}) {
  const scopeBlock =
    `Scope.in:        ${formatList(leafScope && leafScope.in)}\n` +
    `Scope.read_only: ${formatList(leafScope && leafScope.read_only)}\n` +
    `Scope.out:       ${formatList(leafScope && leafScope.out)}`;

  const successBlock =
    leafSuccessCriteria && leafSuccessCriteria.length
      ? leafSuccessCriteria.map((s) => `  - ${s}`).join('\n')
      : '  (not specified)';

  const skillsBlock = directory || knownSkills.map((s) => `  - ${s}`).join('\n');

  const sections = [
    '# ovd-plan: Resolve skills for one planned step',
    '',
    'You are routing a planned step to the smallest sufficient skill set.',
    'Use only skills actually available to this host. Catalog entries are candidates, not proof of installation.',
    'Return skills: [] when native capabilities suffice or nothing fits.',
    '',
    'Candidate skills (check availability; skip this lookup for direct work):',
    skillsBlock,
    '',
    'Step description:',
    leafDescription || '(empty)',
    '',
    scopeBlock,
    '',
    'Success criteria:',
    successBlock
  ];

  if (codebaseContext) {
    sections.push('', 'Relevant codebase context:', codebaseContext);
  }

  sections.push(
    '',
    'Confidence semantics:',
    '- high:   narrow scope + clear success criteria + well-understood domain',
    '- medium: moderate scope or one input is partial',
    '- low:    experimental, novel, or broad scope',
    '',
    'Reply with prose if useful, then end your response with a SINGLE JSON',
    'object on the LAST LINE (no fence, no trailing text after it):',
    '{"skills":["..."],"confidence":"high|medium|low","rationale":"...","considered":["..."]}'
  );

  return sections.join('\n');
}

function tryParseJsonObject(text) {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  try {
    return JSON.parse(trimmed);
  } catch (err) {
    return null;
  }
}

function parseRoutingResponse(rawText) {
  if (typeof rawText !== 'string') {
    throw new Error('Routing response must be a string');
  }
  const text = rawText.trim();
  if (!text) {
    throw new Error('Routing response is empty');
  }

  const fenceMatch = text.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  if (fenceMatch) {
    const inside = tryParseJsonObject(fenceMatch[1]);
    if (inside) return inside;
  }

  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const obj = tryParseJsonObject(lines[i]);
    if (obj) return obj;
  }

  throw new Error('Could not parse JSON object from routing response');
}

function validateRoutingResponse(response, knownSkills) {
  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    throw new Error('Routing response must be a JSON object');
  }
  if (!Array.isArray(response.skills)) {
    throw new Error('Routing response.skills must be an array');
  }
  if (!response.skills.every((s) => typeof s === 'string')) {
    throw new Error('Routing response.skills must contain only strings');
  }
  if (!CONFIDENCE_VALUES.has(response.confidence)) {
    throw new Error(
      `Routing response.confidence must be one of high/medium/low (got "${response.confidence}")`
    );
  }
  if (response.rationale !== undefined && typeof response.rationale !== 'string') {
    throw new Error('Routing response.rationale must be a string when present');
  }
  if (response.considered !== undefined && !Array.isArray(response.considered)) {
    throw new Error('Routing response.considered must be an array when present');
  }

  const known = new Set(knownSkills);
  const unknown = response.skills.filter((s) => !known.has(s));

  return {
    skills: response.skills,
    confidence: response.confidence,
    rationale: response.rationale || '',
    considered: response.considered || [],
    unknown_skills: unknown
  };
}

function resolvePriorSet(input, options = {}) {
  // Read the shipped directory, not similarly named files in the user project.
  const repoRoot = input.repoRoot || path.resolve(__dirname, '../..');
  const entries = loadCatalogEntries(repoRoot);
  const knownSkills = [...new Set(entries.map(row => row.name))].sort();

  if (knownSkills.length === 0) {
    return {
      ok: false,
      reason: 'catalog-empty',
      message: `Catalog not found or empty at ${SKILL_ROUTER_CATALOG_REL}`,
      skills: [],
      confidence: 'low',
      rationale: 'Catalog could not be loaded; falling back to no prior',
      considered: [],
      prompt: null
    };
  }

  // Keep large catalogs out of repeated step prompts. The host can read just
  // the relevant section, even if its own skill list only exposes names.
  const directory = entries.length > 20
    ? `Look up a section in ${path.join(repoRoot, SKILL_ROUTER_CATALOG_REL)} for IDs and one-line descriptions: ` +
      [...new Set(entries.map(row => row.group).filter(Boolean))].join(', ')
    : entries.map(({ name, description }) => '  - ' + name + (description ? ': ' + description : '')).join('\n');
  const prompt = buildRoutingPrompt({
    leafDescription: input.leafDescription,
    leafScope: input.leafScope,
    leafSuccessCriteria: input.leafSuccessCriteria,
    codebaseContext: input.codebaseContext,
    knownSkills,
    directory
  });

  if (options.hostAgentAnswer === undefined) {
    return {
      ok: false,
      reason: 'requires-host-agent',
      prompt,
      known_skills_count: knownSkills.length
    };
  }

  let parsed;
  try {
    parsed = parseRoutingResponse(options.hostAgentAnswer);
  } catch (err) {
    return {
      ok: false,
      reason: 'parse-failed',
      message: err.message,
      prompt
    };
  }

  let validated;
  try {
    validated = validateRoutingResponse(parsed, knownSkills);
  } catch (err) {
    return {
      ok: false,
      reason: 'validation-failed',
      message: err.message,
      prompt,
      raw: parsed
    };
  }

  return {
    ok: true,
    prompt,
    ...validated
  };
}

module.exports = {
  SKILL_ROUTER_CATALOG_REL,
  loadCatalogEntries,
  CONFIDENCE_VALUES,
  loadCatalogSkills,
  buildRoutingPrompt,
  parseRoutingResponse,
  validateRoutingResponse,
  resolvePriorSet
};
