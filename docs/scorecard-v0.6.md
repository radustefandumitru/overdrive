# v0.6 Router Scorecard

This is the public scorecard template for comparing plain prompts against `skill-router` routed prompts. It is intentionally empty until real blind runs are collected and scored.

Do not claim Overdrive improves outputs from this file until the table contains real model runs.

## Protocol

1. Pick a case from `evals/router-benchmark.json`.
2. Run `controlPrompt` and `routedPrompt` in separate fresh sessions with the same model, tools, repo state, and time budget.
3. Hide which output is control vs routed when practical.
4. Score each rubric item from 0 to 2.
5. Record totals and notes in `evals/scorecard-results.json`.
6. Rebuild this file with `npm run scorecard`.

## Summary

- Scored cases: 0/22
- Routed wins: 0
- Ties: 0
- Routed losses: 0

## Results

| Case | Category | Expected Skills | Model | Control | Routed | Delta | Notes |
|---|---|---|---|---:|---:|---:|---|
| direct-typo | direct |  |  |  |  |  |  |
| direct-cart | direct |  |  |  |  |  |  |
| direct-review | direct |  |  |  |  |  |  |
| direct-clarify | direct |  |  |  |  |  |  |
| focused-skill-router | selection | skill-router |  |  |  |  |  |
| focused-security-review | security | security-review |  |  |  |  |  |
| focused-liquid-glass-web | design | liquid-glass-web |  |  |  |  |  |
| focused-pretext | layout | pretext |  |  |  |  |  |
| focused-convert-to-markdown | documents | convert-to-markdown |  |  |  |  |  |
| focused-chrome-extensions | platform | chrome-extensions |  |  |  |  |  |
| focused-mcp-builder | integration | mcp-builder |  |  |  |  |  |
| focused-webapp-testing | browser | webapp-testing |  |  |  |  |  |
| choice-critique | design | impeccable |  |  |  |  |  |
| choice-redesign | design | redesign-existing-projects |  |  |  |  |  |
| choice-motion | design | emil-animation-polish |  |  |  |  |  |
| choice-site-inspection | sites | design-extract |  |  |  |  |  |
| choice-search | search | seo-audit |  |  |  |  |  |
| choice-conversion | conversion | cro |  |  |  |  |  |
| choice-claim | writing | fact-checker |  |  |  |  |  |
| choice-api | agents | claude-api |  |  |  |  |  |
| choice-art | creative | algorithmic-art |  |  |  |  |  |
| choice-docs | engineering | documentation-and-adrs |  |  |  |  |  |

## Raw Results Schema

Each entry in `evals/scorecard-results.json` should look like:

```json
{
  "caseId": "case-id-from-router-benchmark",
  "model": "model name and settings",
  "date": "YYYY-MM-DD",
  "controlScore": 0,
  "routedScore": 0,
  "notes": "Short blind-scoring notes and regressions."
}
```

