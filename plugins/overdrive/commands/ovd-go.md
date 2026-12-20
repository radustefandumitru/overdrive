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

**Intent routing (r3 §3.4):** This is an explicit `/ovd-...` command — run it as typed; do **not** re-classify. When the user sends a *free-form* message instead (no leading `/ovd-`), classify it first with `overdrive plan intent "<message>" --project-dir "$PWD"`, then follow the routing decision (announce + execute, a numbered options prompt, or a clarifying question). Explicit commands always bypass classification. If the user corrects a route you announced ("that's not what I meant"), log it: `overdrive plan intent --entries-json '{"action":"correction","original_message":"...","classified_as":"...","corrected_to":"..."}'` (r3 §3.5).

If the command is unavailable, explain that the full Overdrive CLI needs to be installed first.
