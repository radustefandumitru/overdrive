# How we test Overdrive

Two questions need different evidence. **Does the software preserve your work?** We can check that on disk. **Does an agent do better with it?** That requires matched tasks and a baseline.

## Pre-release pilot

We ran 56 calls on a lightweight prototype before restoring the 159-skill directory and revising the guide. This is **not** an evaluation of the final v3 release, or a comparison against v2.0.4. The clean condition used the native agent and ordinary project files. Both conditions used fresh sessions without personal history, automatic skill discovery, plugins, hooks or external connectors.

| Model and requested effort | Clean specialist checks | Guided specialist checks | Restart behavior, clean vs guided |
| --- | ---: | ---: | --- |
| Claude Opus 5.6, xhigh | 47/48 | 48/48 | 2/2 vs 2/2 |
| Codex Astra 6.3, ultra | 47/48 | 48/48 | No completed restart pair |

Model identification came from Claude response metadata and Codex startup checks, not independent identification of each Codex response.

**Specialists (32 calls).** Each model received eight matched requests, once per condition, in counterbalanced order. Responses were answer-only, with a 90-second limit and six predefined content checks per job. The guided condition included the prototype guide. For extension, MCP and glass UI tasks we supplied the relevant reference directly, and for security we did so only on Codex. The other tasks used the guide alone. The same reviewer shuffled and scored answers before revealing labels. This was not independent grading.

- The extra Opus point was for a Chrome side-panel manifest default. We did not run a live extension.
- The extra Codex point was for explicit forced-color or reduced-transparency handling. All sampled glass links and export rows passed offline Chrome layout and contrast checks at 300 and 780 pixels. That is not cross-browser certification.

**Project work (24 sessions).** Per model and condition, we ran a bug fix, two continuations, another direct fix, a read-only diagnosis and a request with a missing policy. Each session had two minutes. The guided agent received the prototype guide, a shared plan and working CLI. The first session learned a rule for a later change. Two new sessions then got only "Continue": one in the original checkout and one in a clone. Both shared the same writer, so they aren't independent trials.

Opus saved the rule in the README without Overdrive and in OVERDRIVE.md with it. All four continuations passed behavior checks. A separate exact-text check rejected edits to an import in all four even though the existing tests still passed. Codex didn't persist the complete rule in either condition. One clean restart asked for it; three restarts timed out. Two more Codex sessions timed out on the ambiguous task. We counted neither timeouts nor missing answers as successes. One timed-out guided run advanced a plan despite pending review. An editable plan is not an approval enforcement mechanism.

**Conclusion:** one trial per task, near-perfect clean scores and incomplete restarts do not establish a general improvement. No completed guided session demonstrated workflow command use. We did not measure automatic specialist selection, context cost with all skills enabled, or the quality of every catalog entry. A plain handoff remains a worthwhile baseline. Keep this pilot separate from the router scorecard.

## Test the simplest alternative first

The four `direct` cases use the same unprimed request in both conditions and expect an empty list. A correction, explanation, review or native check can be successful with no routing. The other fixtures check coverage under explicit routing. Neither measures what a model would do by default.

Before expanding defaults, try the same interrupted project in separate clean environments:

1. Native host only.
2. The short guide and a plain `HANDOFF.md` with the goal, decisions, checks and next action.
3. The same guide with the Overdrive plan and handoff, without optional skills.

Test both a new session in the same checkout and a fresh clone with only reviewed, tracked files. Keep private notes out of Git. Match model, effort, tools, time and starting code. Record completed checks, incorrect claims of completion, unexpected writes, corrective turns, actual skill use, latency and tokens. Blind the grader to the variant. Test a specialist only for a demonstrated gap. Agree a budget before paid runs; a small pilot is diagnostic, not a performance claim.

## v3 regression checks

The installer suite uses a disposable home, verifies previews without writes and exercises full and workflow-only guide selection, scoped uninstall, managed backups and user-owned files. Simulated cross-volume moves cover success, corrupted copies and rollback after a failed replacement. This is not a physical drive compatibility test.

The continuity test starts from the real CLI in a temporary Git project, checks that private notes are ignored, saves a handoff and resumes from a fresh clone. The [source comparison](source-fidelity-report.md) stages each Git source separately and compares installed files to the untouched checkout. A matching file is evidence of fidelity, not a safety guarantee.

## Deterministic Checks

Run:

```bash
npm run consistency
npm run eval:router
```

`npm run consistency` checks repo metadata:

- `manifest.json` schema, pinned refs, package pins, skill counts, and smoke checks.
- Local skill folders, `SKILL.md` frontmatter, and `agents/openai.yaml` metadata.
- README, skill readiness docs, verified sources, third-party notices, changelog, package allowlist, and router catalog coverage.

`npm run eval:router` checks the router benchmark pack:

- Every benchmark case has a prompt, routed prompt, control prompt, expected skills, and scoring rubric.
- Expected skills exist in the manifest.
- Expected skills are documented in the router skill, catalog, or routing examples.
- The benchmark covers several task categories instead of only frontend work.

`npm run scorecard` rebuilds the public scorecard template:

- Reads `evals/router-benchmark.json` and `evals/scorecard-results.json`.
- Writes `docs/scorecard-v0.6.md`.
- Does not call model APIs and does not invent scores.

`./verify.sh` checks the selected installation, consistency, router fixtures, workflow and route analysis. `npm run test:full` also exercises isolated installer behavior, planning and handoff continuity.

Add `-- --verbose` when running through npm if you want every individual check printed:

```bash
npm run consistency -- --verbose
npm run eval:router -- --verbose
```

## Router Benchmark Pack

The benchmark cases live in:

```text
evals/router-benchmark.json
```

Each case has:

- `prompt`: the user task being evaluated.
- `controlPrompt`: the task without explicit router usage.
- `routedPrompt`: the task with explicit routing, except on unprimed direct controls.
- `expectedSkills`: the narrow skill set the router should consider.
- `rubric`: 0-2 scoring criteria for comparing outputs.

The benchmark is designed for manual or future automated evaluation. It validates that the router has coverage for the important paths, but the actual quality comparison still requires running model outputs and scoring them.

## Manual Quality Protocol

For a fair check:

1. Pick one benchmark case.
2. Run `controlPrompt` in a fresh session with the same model and tools.
3. Run `routedPrompt` in a separate fresh session with the same model and tools.
4. Hide which output is control vs routed when practical.
5. Score each rubric item from 0 to 2.
6. Record total score, notes, and any regressions.

Use the same model, repository state, tool access, temperature/settings, and time budget. Do not add extra hidden instructions to one side.

## What Counts As A Win

The router is doing its job when routed outputs are more likely to:

- Pick the right specialized skill instead of generic advice.
- Keep context small by loading only useful skills.
- Surface safety, accessibility, verification, and tool-approval concerns earlier.
- Produce more domain-specific plans and implementations.
- Avoid unnecessary skill loading on tiny or obvious tasks.

The router is failing when it:

- Selects too many skills.
- Routes to broad skills when a narrow skill exists.
- Adds noise before simple tasks.
- Hides uncertainty instead of asking a necessary question.
- Makes the agent appear more confident without improving the actual work.

## Current Claim

Four direct-work controls, eight focused requests and ten specialist choices check catalog coverage. They do not measure whether a host loads a skill or improves a result. Compare outcomes in blind tests before making performance claims.
