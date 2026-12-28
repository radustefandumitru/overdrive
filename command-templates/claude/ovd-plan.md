---
description: ovd-plan — deliberate, edit, or surface a new idea against the project plan
argument-hint: "[deliberate|research|create|edit|idea \"text\"] (optional)"
---

Run the following, replacing `[arguments]` with the supplied arguments ($ARGUMENTS) or omitting it when empty. Pass values as safely quoted arguments, never as shell code:

```bash
overdrive plan [arguments] --project-dir "$PWD"
```

Then act on the output. Bare `/ovd-plan` displays the tree + state and proposes next steps; `/ovd-plan idea "text"` analyzes impact of a new direction; `/ovd-plan deliberate` enters Socratic planning; `/ovd-plan edit` modifies the tree structurally. Use `/ovd-add` to append a phase or step. Full semantics: `docs/ovd-plan-v2.md` in the Overdrive repo.

Run only the requested command. Do not classify future messages, load a skill or log a correction automatically. Plan directly to verification unless a separate skill-selection pass is requested.

If the command is unavailable, explain that the full Overdrive CLI needs to be installed first.
