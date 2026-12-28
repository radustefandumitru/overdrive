# ovd-workflow

ovd-workflow is Overdrive's project state management system, designed by [Eugen Bulboaca](https://github.com/BulboacaEugen).

Skills teach agents how to do specialist work. ovd-workflow helps them remember what is happening in the current project without loading a giant pile of context.

## What It Creates

Use `ovd workflow init` to start a v2 plan on request. Check `OVERDRIVE.md` and `ovd verify --plan` for that plan. The older, separate local memory layout below is used by commands such as `ovd resync --apply`. Do not initialize a second layout to fix a plan.

```text
.overdrive/
  project.md
  state.md
  architecture.md
  constraints.md
  decisions.md
  preferences.md
  research.md
  changelog.md
  config.json
  file-index.json
  knowledge-index.json
  routes.jsonl
  knowledge/
  reports/
  handoffs/
  work/
    _active.json
```

The folder is local runtime state. Explicit workflow initialization manages the ignore entry. Check `git status` before sharing.

## Commands

Use these from a project folder:

```bash
overdrive status
overdrive doctor
overdrive knowledge --dry-run
overdrive knowledge --apply
overdrive resync --dry-run
overdrive resync --apply
overdrive usage --days 30
overdrive usage --all --json
overdrive checkpoint --message "before refactor"
```

If `overdrive` is not on your `PATH`, installed hooks and slash commands use the persistent runtime shim at:

```text
~/.overdrive/bin/overdrive
```

`ovd` is installed as a short alias where Overdrive installs its runtime shim.

## How Agents Use It

- Global hook registration is opt-in (`--hooks`). Hooks do not create a project or inject a generic reminder on every prompt.
- Recognized edit results (including Codex patch file lists and Gemini file diffs) can refresh the existing v1 file index. Unrecognized events, shell commands and prompts do not refresh it. This is best effort, not a file watcher. A v2 plan still needs an explicit handoff for progress and decisions. An edit never proves approval.
- The status line, where supported, shows a compact ovd-workflow health hint.
- Route traces are optional. Request a trace to record a selection in `routes.jsonl`; working directly needs no entry.
- `usage` can read local Claude Code token logs on demand and join them to route traces when timestamps line up. It reports token counts, cache use, top projects/models/tools, and biggest sessions without printing prompts or message content.
- Save only confirmed, durable preferences to `preferences.md`. Do not log frustration or infer a standing rule from a correction.
- `research.md` is a short project research log for objective findings, sources, and challenged assumptions.
- `knowledge/` is a local reference-doc vault. Drop project/business docs there, run `overdrive knowledge --apply`, then agents inspect `knowledge-index.json` and load only relevant files or markdown caches.
- Durable product and architecture decisions belong in `decisions.md`; durable user preferences belong in `preferences.md`. If a new statement contradicts recorded state, the agent should surface the conflict before overwriting it.

Hooks are advisory. They must exit successfully, avoid secrets, and never block the agent.

## Slash Commands

Claude Code receives canonical `/ovd-*` commands where slash commands are installed:

- `/ovd-status`
- `/ovd-resync`
- `/ovd-knowledge`
- `/ovd-doctor`
- `/ovd-checkpoint`
- `/ovd-usage`

## Knowledge Vault

The knowledge vault is for reference documents the project may need over time: briefs, PDFs, spreadsheets, strategy notes, research exports, client docs, and similar material.

It is deliberately not a codebase indexer, vector database, daemon, or telemetry pipeline.

```text
.overdrive/
  knowledge/
    brief.md
    research.pdf
    pricing.csv
  knowledge-index.json
```

`overdrive knowledge --apply` scans the vault, hashes files, records structural metadata, and converts supported non-Markdown files into cached Markdown when MarkItDown or a safe text fallback is available. The CLI cannot generate AI summaries; agents can fill the `summary` and `topics` fields later when useful.

The intended use is cheap lookup first:

1. Read `knowledge-index.json`.
2. Pick the specific relevant file or `markdownCache`.
3. Load only that file.
4. Keep summaries short and current when they are genuinely useful.

## Preferences

`preferences.md` is the lightweight "please do not repeat this" file.

Use it when the user:

- says they dislike a behavior or output style,
- says "never do X",
- repeats the same correction,
- shows clear frustration about a pattern the agent can avoid.

Do not use it for secrets, credentials, private personal data, temporary mood, or project facts that belong in `state.md`, `constraints.md`, or `decisions.md`. If a preference contradicts an existing decision or constraint, ask before recording it.

## Disable It

From the project root:

```bash
ovd workflow disable
ovd status
ovd workflow enable
```

Use `--project-dir PATH` to manage another project. The switch saves `workflow_enabled` in the local, gitignored `.overdrive/config.json`. Inside Git, the setting applies to the nearest checkout, including its workspace packages but not separately nested repositories. A project without workflow state gets only that file and a Git ignore entry. Existing state is left intact, and enabling does not initialize it. This does not change teammates' settings or uninstall any skills.

For a temporary opt-out, set `OVERDRIVE_WORKFLOW=disabled` in the agent's environment. It overrides the project setting, even after running `ovd workflow enable`. Without that environment override, a missing or invalid setting leaves the workflow enabled. The toggle commands refuse to overwrite malformed config files. `ovd status` and `ovd doctor` report whether the opt-out comes from the project or environment, including in `--json` output.

While disabled, Overdrive's hooks skip syncing and normal workflow context. Claude Code, Codex, and [Gemini CLI](https://geminicli.com/docs/hooks/reference/#sessionstart) can signal the opt-out through their session-start hooks; Cursor and Antigravity rely on their managed guidance noticing the config. The managed guide skips automatic skill routing, Overdrive context-budget reminders, and project-state reads and writes. Explicitly requested skills still work. Restart or reload your agent after changing the setting so its session-start context reflects the change.

## What It Is Not

- Not a cloud service.
- Not a replacement for tests, reviews, or clear prompts.
- Not a full codebase indexer.
- Not a semantic search engine or embeddings database.
- Not committed to your repo by default.
- Not connected to removed third-party workflow runtimes or raw third-party runtime files.
