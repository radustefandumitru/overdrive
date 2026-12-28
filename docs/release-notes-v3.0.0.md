# Overdrive v3.0.0

Keep a project plan across agents and choose how much guidance to install. A new installation starts with five essentials at most, not the whole catalog. Already using Overdrive? Updating preserves the skills you chose for each agent.

## What changed

- Browse 159 skills in 17 collections. Install a collection, individual skills or the whole library. The router compares overlapping tools only when needed. There is no quota.
- Use the shorter operating guide or choose `--guide workflow` for a single reminder about existing plans. This setting is separate from skill selection and survives normal refreshes.
- Resume the step named in a plan header, keep same-minute handoffs distinct and show the newest handoff. Negative or ambiguous replies aren't approval. Private notes stay local; only reviewed, committed context travels with a clone.
- Workflow initialization protects `.overdrive/` in Git. Handoff commits require confirmation and target only `OVERDRIVE.md`, leaving unrelated staged files alone. Check `git ls-files -- .overdrive` in existing repositories: an ignore rule does not untrack files already in Git.
- Preview scoped removal, back up modified managed skills, or use `uninstall --all-skills` to back up only the managed skills while keeping the integration.

## Upgrading from v2

Preview this exact release from GitHub. If `npm view overdrive-cli version` still reports 2.x, `@latest` on npm will not upgrade you to v3.

```bash
npx -y github:radustefandumitru/overdrive#v3.0.0 -- --scope global --tools auto --dry-run
```

Review the targets, then repeat without `--dry-run`. Restart your agents. Back up your projects and settings before upgrading. This does not require rebuilding existing plans.

- **Different defaults:** fresh installs don't download Git skills, install optional helpers or register new hooks by default. Use `--hooks` to register hooks. Existing hooks are left in place. The web collection and full library can invoke the pinned Playwright CLI installer; use `--no-tool-install` to skip it.
- **Claude commands:** the optional marketplace helper no longer registers duplicate namespaced commands. Use the CLI installer for the short `/ovd-*` commands. Refresh an old plugin separately if it still shows duplicates.
- **Retired skill:** Anthropic's `brand-guidelines` is no longer in the catalog. Existing copies are not silently removed. Preview `ovd prune --scope global` before choosing whether to apply it.

## What we tested

The release checks cover installation, selection, verification, cross-volume backup recovery, uninstall, project continuity and the 22 router fixtures. The [source report](https://github.com/radustefandumitru/overdrive/blob/v3.0.0/docs/source-fidelity-report.md) compares 135 Git skills with 24 pinned repositories. Fixtures check documentation, not live agent choices. A separate 56-call pilot of an earlier prototype found no clear advantage for resuming work. See the [method, results and limitations](https://github.com/radustefandumitru/overdrive/blob/v3.0.0/docs/evaluation.md) and the [skill directory](https://github.com/radustefandumitru/overdrive/blob/v3.0.0/skills/skill-router/references/catalog.md).
