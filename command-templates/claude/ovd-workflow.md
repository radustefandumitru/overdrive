---
description: ovd-workflow — initialize the project (tutorial, codebase map, preferences, requirements)
argument-hint: "[init|map|preferences|requirements|disable|enable] (optional)"
---

Run the following, replacing `[arguments]` with the supplied arguments ($ARGUMENTS) or omitting it when empty. Pass values as safely quoted arguments, never as shell code:

```bash
overdrive workflow [arguments] --project-dir "$PWD"
```

Then act on the output. Bare `/ovd-workflow` shows tutorial + status + action-path next steps. `/ovd-workflow init` runs the initialization flow (codebase mapping, preferences, requirements) with explicit user approval at each step; on projects with the pre-r3 `.overdrive/` layout it detects and offers migration. `/ovd-workflow map` refreshes the codebase analysis. See r3 §4 for full semantics.

`/ovd-workflow disable` turns off Overdrive's workflow for this project without removing existing state. `/ovd-workflow enable` restores it unless the environment still disables it. If the CLI reports the workflow is disabled, stop rather than running planning commands or intent classification.

Run only the requested command. Do not classify future messages, load a skill or log a correction automatically.

If the command is unavailable, explain that the full Overdrive CLI needs to be installed first.
