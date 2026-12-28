---
description: ovd-log — lightweight save (default) or full handoff at session end
argument-hint: "[handoff|capture \"text\"|concerns] (optional)"
---

Run the following, replacing `[arguments]` with the supplied arguments ($ARGUMENTS) or omitting it when empty. Pass values as safely quoted arguments, never as shell code:

```bash
overdrive log [arguments] --project-dir "$PWD"
```

Then act on the output. Bare `/ovd-log` is the lightweight save (captures conversation, updates state and docs, walks the closure tree) — invoke before clearing context. `/ovd-log handoff` runs the full end-of-session pipeline including milestone-close detection. `/ovd-log capture "text"` appends a timestamped activity entry. `/ovd-log concerns` runs a structured review on the active item. See r3 §7 for full semantics.

Run only the requested command. Do not classify future messages, load a skill or log a correction automatically.

If the command is unavailable, explain that the full Overdrive CLI needs to be installed first.
