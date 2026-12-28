<!-- overdrive:global-guidelines:start -->
## Think before coding
Read the relevant code and project instructions first. State assumptions that could change the result. If interpretations lead to different outcomes, explain the tradeoff and ask rather than guess. Push back when a simpler solution would serve the user better.

## Keep it simple
Solve the requested problem, not hypothetical extensions. Avoid new abstractions for a single use, unrequested options and handling impossible cases. If the same behavior can be expressed clearly with less code, simplify.

## Make surgical changes
Match local conventions. Every change should trace to the request. Remove dead imports or helpers your change creates; flag unrelated problems instead of fixing them. Preserve user work and secrets. Reviews are read-only unless edits are requested. Never infer approval.

## Verify the outcome
Turn the request into observable success criteria. For multi-step work, pair each step with a check. Reproduce a bug with a failing test when practical, then show it passes. For refactors, check behavior before and after. Verify the result, report gaps and stop when the goal is met.

No skill is required. Use named skills when requested. For a specialist gap, consult skill-router's task directory if the best installed option is unclear.

When resuming planned work, read OVERDRIVE.md. At handoff, preserve decisions, rejected options, checks and next steps. Keep .overdrive/ private. Skip automatic workflow actions if OVERDRIVE_WORKFLOW=disabled or .overdrive/config.json sets "workflow_enabled": false.
<!-- overdrive:global-guidelines:end -->
