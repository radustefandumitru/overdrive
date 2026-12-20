## Shorter commands and easier plan edits

Update the global Overdrive install for Claude Code and restart Claude to use `/ovd-go` directly. The plugin alone still exposes `/overdrive:ovd-go`.

- `/ovd-add phase "Launch"` appends a new phase.
- `/ovd-add step II "Check links"` appends a step to Phase II.
- `/ovd-go II.1` opens a specific step by ID.

In a terminal, use `ovd plan add phase "Launch"` or `ovd plan add step II "Check links"`. These commands preview by default; repeat with `--apply` to save.

The workflow now calls milestones **phases** and leaves **steps**. Existing plans need no migration. Adding work keeps existing IDs, progress, and the active selection. The skill catalog is unchanged.
