---
description: ovd-go — orient on the active step and continue execution
argument-hint: "[step ID or title]"
---

Run the following, replacing `[arguments]` with the supplied arguments ($ARGUMENTS) or omitting it when empty. Pass values as safely quoted arguments, never as shell code:

```bash
overdrive go [arguments] --project-dir "$PWD"
```

Then act on the output. Bare `/ovd-go` orients on the active step and presents action paths (continue, switch, review, replan); `/ovd-go --small "..."` performs surgical changes without skill load; `/ovd-go II.1` opens a specific step. See r3 §6 for full semantics.

Steps never auto-mark `done` — explicit user approval (`approved`, `ship`, `done`, `next`) closes a step. Iteration is the default.

Run only the requested command. Do not classify future messages, load a skill or log a correction automatically. For review, pass the actual user reply. Never infer approval from a request to continue.

If the command is unavailable, explain that the full Overdrive CLI needs to be installed first.
