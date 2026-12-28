<div align="center">

![Overdrive logo](assets/overdrive%20logo.png)

**Supercharge your coding agents with a Karpathy-inspired guide, 159 skills to choose from, and a project plan you can pick up in a fresh session.**

[![npm](https://img.shields.io/npm/v/overdrive-cli?color=2b3a44&label=npm)](https://www.npmjs.com/package/overdrive-cli)
[![license](https://img.shields.io/badge/license-Apache--2.0-2b3a44)](LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D18-2b3a44)](package.json)
[![CI](https://github.com/radustefandumitru/overdrive/actions/workflows/ci.yml/badge.svg)](https://github.com/radustefandumitru/overdrive/actions/workflows/ci.yml)

[![X](https://img.shields.io/badge/X-Stefan-2b3a44?logo=x&logoColor=white)](https://x.com/StefanDumitruX)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Stefan-2b3a44?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/radustefandumitru/)
[![GitHub](https://img.shields.io/badge/GitHub-Stefan-2b3a44?logo=github&logoColor=white)](https://github.com/radustefandumitru)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Eugen-2b3a44?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/eugenbulboaca/)
[![GitHub](https://img.shields.io/badge/GitHub-Eugen-2b3a44?logo=github&logoColor=white)](https://github.com/BulboacaEugen)

[Install](#install) · [How it works](#how-it-works) · [Try it](#try-it) · [Project workflow](#project-workflow) · [Skills](#skills) · [Safety and updates](#safety-and-updates) · [Docs](#documentation) · [Credits](#credits)

</div>

> I built Overdrive over the years as my own daily AI coding-agent setup and I'm releasing it completely for free for the community to use. I've built many different websites, web-apps and mobile apps with it across Claude Code, Codex and Antigravity, including Overdrive itself: the system plans, builds, and audits its own upgrades, and it has evolved that way from the start. If you build something with it, tag me on X [@StefanDumitruX](https://x.com/StefanDumitruX), connect on [LinkedIn](https://www.linkedin.com/in/radustefandumitru/), find me on [GitHub](https://github.com/radustefandumitru), send feedback on Reddit at [u/StefanDumitru](https://www.reddit.com/user/StefanDumitru/) or open an issue/PR.
>
> Special thanks to my friend and business partner [Eugen Bulboaca](https://www.linkedin.com/in/eugenbulboaca/) ([GitHub](https://github.com/BulboacaEugen)), who has massively helped shape Overdrive, including designing `ovd-workflow`, the project state management system.
>
> I'm just a recent uni grad that likes coding in his spare time. If you want to buy me a coffee, you can do so [here](https://buymeacoffee.com/stefandumitru) :) - Anything is much appreciated!
>
> \- Stef

**Overdrive** lets you start a feature in Claude Code, save what you decided and tested, then ask Codex to continue from the next unfinished step. Your plan lives in `OVERDRIVE.md`. Private notes stay in `.overdrive/` on your machine.

Choose the specialist skills you want. Your agent can work directly or use the [skill router](skills/skill-router/references/catalog.md) to choose between similar tools.

**macOS** · Claude Code, Codex, Cursor, Gemini CLI and Antigravity. Commands and hooks vary by agent.

![Overdrive flow: prompt your agent, choose skills if needed, save the plan, review the work and resume later](assets/overdrive-flow-diagram@2x.png)

## Install

You'll need **Node.js 18+**, **Git** and a supported coding agent.

**New in [v3.0](docs/release-notes-v3.0.0.md):** a fresh install starts with the guide, router and up to four specialists. No new hooks or Git skill downloads by default. Upgrading keeps the existing selection for each agent.

Preview the changes from the [v3.0.0 GitHub release](https://github.com/radustefandumitru/overdrive/releases/tag/v3.0.0):

```bash
npx -y github:radustefandumitru/overdrive#v3.0.0 -- --dry-run
```

If the proposed changes look right, open the installer:

```bash
npx -y github:radustefandumitru/overdrive#v3.0.0
```

Choose a project or a machine and review which agents will change. **Preserve** skips skills you installed yourself. Restart your agent after installing. [Check what changes](#safety-and-updates).

<details>
<summary>Install from npm, use a local clone, or choose individual skills</summary>

**Prefer npm?** Check `npm view overdrive-cli version` first. If it still shows 2.x, use the GitHub commands above. The v2 installer has different defaults. Once npm shows 3.x, preview the changes, then install:

```bash
npx -y overdrive-cli@latest --dry-run
npx -y overdrive-cli@latest
```

Or inspect the source first:

```bash
git clone https://github.com/radustefandumitru/overdrive.git
cd overdrive
./install.sh --dry-run
./install.sh
```

From this checkout, preview a collection or an exact list for one agent:

```bash
./install.sh --scope global --tools codex --collections design,sites --dry-run
./install.sh --scope global --tools codex --skills skill-router,webapp-testing --no-tool-install --dry-run
```

Prefer native skill discovery with just a plan reminder? On a **fresh** machine, preview all specialists except the router:

```bash
./install.sh --scope global --tools auto --guide workflow --skip-skills skill-router --dry-run
```

This requests the rest of the library, including Git downloads and an npm installer. It won't remove an existing router. On upgrades use the [scoped uninstall](#safety-and-updates) to remove that skill. The guide setting survives refreshes; `--guide full` restores it.

To preview a project install, specify the **target** project:

```bash
./install.sh --install-local --project-dir /path/to/project --dry-run
```

Remove `--dry-run` only after reviewing the targets. On a fresh install:

- `--skills NAME,NAME` selects just those skills. `--collections design,sites` selects essentials plus those groups. Combine them to add individual extras.
- `--all-skills` requests the full catalog. `--skip-skills LIST` excludes names from a selection; **by itself it selects everything else**. Neither is required for project planning.
- `--hooks` registers global workflow hooks on supported agents. Skipping the flag does not remove existing registrations.
- The default set needs no skill downloads. `--no-tool-install` skips helper setup, not downloads for selected Git skills.

A project install writes project instructions and any selected skills, not a machine-wide CLI. Use the CLI from your checkout (`node /path/to/overdrive/bin/overdrive.js`) or a global install.

The package exposes `overdrive-cli`, `overdrive` and `ovd`. Run `ovd --help` if it's on your PATH. The global shortcut also lives at `~/.overdrive/bin/ovd`.

</details>

**Or give your agent the GitHub link and tell it:**

> Install this: https://github.com/radustefandumitru/overdrive
>
> Show me the dry run first. Ask which agents I use. Start with essentials only, no extra hooks or tools, preserve my setup and wait for my approval before making changes.

## Try it

Imagine you're adding password resets to an existing app. Give your agent a goal and a way to check it:

> Use Overdrive to plan password resets. Reuse our login screen components. A reset link should expire after 15 minutes and only work once. Show me how you'll test both cases before building.

Save the plan and progress before switching sessions. In a fresh chat, try:

> Read OVERDRIVE.md and the latest handoff. Which reset-link checks passed, what's still unverified, and what should we work on next?

In the **same checkout**, a different agent can read the saved files without seeing your previous chat. In a **fresh clone**, it sees only what you committed. Put the decisions and checks a teammate needs in the shared plan, not just in a private handoff.

## Project workflow

A **phase** groups related work, like authentication. A **step** is one outcome you can check, like rejecting a reused reset link.

| In Claude Code | In a terminal | What it does |
|---|---|---|
| `/ovd-workflow` | `ovd workflow` | Inspect the current project. Use `ovd workflow init` to start setup. |
| `/ovd-plan` | `ovd plan deliberate` | Work out scope, phases, steps and acceptance criteria. |
| `/ovd-add` | `ovd plan add step II "Test expired links"` | Preview an extra step without renumbering the plan. |
| `/ovd-go` | `ovd go` | Find the current step and pick up work. |
| `/ovd-log` | `ovd log handoff` | Record progress for the next session. |

Use the phase ID from your own plan. Add `--apply` to the terminal add command to save it. The CLI guides your agent; it doesn't run a coding model by itself.

- **`OVERDRIVE.md`** is the shared plan. Review it before committing it.
- **`.overdrive/`** holds local working files, including decisions, preferences and handoffs. Check your Git ignore rules before sharing a project.
- **Optional knowledge vault:** `knowledge-index.json` points to local reference documents. Use it to find the relevant file rather than loading every document into a chat. [Local memory commands](docs/ovd-workflow.md).
- **`ovd workflow disable`** pauses automatic Overdrive behavior in the current project without uninstalling skills. Run `ovd workflow enable` to resume. [How opt-out works](docs/ovd-workflow.md#disable-it)

Progress depends on the agent saving it. An edit doesn't prove a step is complete, and a logged status isn't proof that tests passed. Ask for the checks and their results before approving work.

<details>
<summary>Extend a plan, switch agents or troubleshoot setup</summary>

### Extend an existing plan

```text
/ovd-add phase "Launch"
/ovd-add step II "Check links"
/ovd-go II.1
```

Use the phase ID shown in your plan and the step ID returned after you confirm. Adding work appends it without renumbering existing steps or switching your focus. In a terminal, preview with `ovd plan add step II "Check links"`, then repeat with `--apply` to save.

The global Claude Code installer provides these short commands. Restart Claude Code after updating. If you still see duplicates from an older Overdrive plugin, uninstall it with `claude plugin uninstall overdrive@overdrive-marketplace --keep-data` and restart. The short commands are installed separately and stay available.

If you have a v1 `.overdrive/` layout, `/ovd-workflow` detects it and offers a one-time, opt-in migration that archives your originals first. The v2 design is documented in [docs/ovd-plan-v2.md](docs/ovd-plan-v2.md). `ovd-workflow`, the project state management system that anchors it, was designed by [Eugen Bulboaca](https://www.linkedin.com/in/eugenbulboaca/) ([GitHub](https://github.com/BulboacaEugen)).

Use `ovd go` to inspect the plan, `ovd verify --plan` to check its structure and `ovd log capture "Keep billing out of scope"` to save a note. The older `ovd status` and `ovd doctor` checks may disagree with a newly scaffolded plan. Inspect the files and back up your state before accepting a migration.

</details>

## How it works

Your agent can answer a simple question directly. For a longer project, the plan tracks **what to do next**, the skills explain **how to do it**, and the handoff records **where you stopped**.

![Overdrive system: optional skill selection, phases and steps, review, commands and private project notes](assets/overdrive-system-diagram@2x.png)

## Skills

**159 skills in the catalog, zero required per prompt.** Agents can discover installed skills themselves. Overdrive adds a [directory of 159 short descriptions](skills/skill-router/references/catalog.md) grouped by job. When two skills sound similar, the router explains which to pick. It doesn't read all 159 instructions or require a skill for ordinary work.

| Included on a fresh install | When it earns a place |
| --- | --- |
| `skill-router` | The choice between installed tools is unclear. |
| `convert-to-markdown` | Read a difficult local document with MarkItDown. |
| `pretext` | Measure text before browser layout with `@chenglou/pretext`. |
| `liquid-glass-web` | Build a requested [Liquid Glass](https://liquidglass.onemorethink.dev/docs) effect with a CSS fallback. |
| `security-review` | Review sensitive changes when native review is missing. Claude Code keeps its own. |

[Browse the 17 collections](docs/SKILLS_SUMMARY.md) or pick individuals. The catalog includes 23 local skills, 135 from pinned Git sources and Microsoft's installer-backed `playwright-cli`. The last one can execute npm code: use `--skip-official-installers` to skip it. Check [native alternatives](docs/official-capabilities.md), [requirements](docs/skill-readiness.md) and [pinned sources](docs/VERIFIED_SOURCES.md).

For example, “improve my homepage” could mean a visual critique (`impeccable`), search visibility (`seo-audit`) or signups (`cro`). The router separates those jobs. It checks what's installed before recommending a specialist. For a typo, just fix the typo.

## Safety and updates

**Check the targets in the preview.** Global installs can add a guide, commands or rules for the selected agents and a shared runtime under `~/.overdrive/`. Local installs target one project. The guide and commands do not require installing the catalog.

- **Existing work:** Updates refresh managed selections per agent. They don't slim down an existing install. Changed or unverifiable managed skills are backed up under `~/.overdrive/backups/` before normal replacement or removal. Keep your own backups of settings; avoid `force`.
- **Project files:** Start a plan explicitly. Hooks don't start one for you. Initialization adds `.overdrive/` to Git's ignore rules. Check `git ls-files -- .overdrive` on older projects: ignore rules don't remove already tracked files. An enabled hook can update an existing local file index after edits. Pause automatic workflow behavior with `ovd workflow disable`.
- **Third-party code:** Default sources use [reviewed pins](docs/VERIFIED_SOURCES.md). Inspect scripts before running them. A pinned guide can still suggest downloading a newer tool. Avoid `--allow-upstream-drift` unless you intend to follow upstream changes.
- **Privacy:** Overdrive collects no telemetry. `overdrive usage --days 30` reads local agent logs, including across projects, and prints no prompt or message content. Your agent, external tools and services have their own data policies.

Preview an update or uninstall from a clone:

```bash
./update.sh --dry-run
./uninstall.sh --dry-run
```

**Already installed the full catalog?** Use the scripts in this checkout, not an older installed CLI. Preview either option, then repeat the one you chose without `--dry-run`:

```bash
# Back up all Overdrive skills for Claude, leaving its guide, hooks and commands
./uninstall.sh --scope global --tools claude --all-skills --dry-run

# Or remove only the named skill
./uninstall.sh --scope global --tools claude --skills skill-router --dry-run
```

Other agents and shared roots are separate targets. The backup message lists the original path and recovery location. To undo, first check the original path is empty, then move that skill folder back. To review only entries retired from the catalog, use `node bin/overdrive.js prune --scope global`; add `--apply` to move those entries into backups.

For full removal from detected agents, review `./uninstall.sh --scope global --tools auto --dry-run`, then repeat without `--dry-run`. Project and single-agent removals leave the shared runtime alone. Older releases may remove it even on a scoped uninstall; use the matching checkout for these instructions.

<details>
<summary>Optional tools and agent-specific details</summary>

**Desktop extra:** [Busy Clawd](https://github.com/samyin999/busy-clawd) adds an animated companion in Claude Desktop's Code tab for local sessions. It's a separate third-party plugin with hooks, not part of the skill catalog. Review its permissions first. To install for your own account:

```bash
claude plugin install busy-clawd --marketplace samyin999/busy-clawd --scope user
```

Restart Claude Desktop. To turn it off, run `claude plugin disable busy-clawd@busy-clawd`.

Overdrive's managed skills are separate from native skills, third-party plugin skills, or MCP servers. The installer does not touch Cursor's reserved `~/.cursor/skills-cursor` folder. See [prompt caching](docs/prompt-caching.md) and [runtime differences](docs/context-runtime-matrix.md).

### Claude Plugin Wrapper

The optional Claude Code plugin (`.claude-plugin/marketplace.json` and `plugins/overdrive/`) helps Claude discover the installer. It does not register slash commands; the CLI installer provides the short `/ovd-*` commands.

It does not bundle the catalog.

</details>

## What we've tested

The [source report](docs/source-fidelity-report.md) compares files against 24 pinned repositories. The installer tests run in disposable homes and projects. They check that previews leave files alone, personal instructions survive, updates respect each agent's choices and scoped uninstall keeps unrelated files. Continuity tests resume a plan in the same checkout and in a fresh clone.

In a [56-call pilot](docs/evaluation.md#pre-release-pilot) of an earlier prototype, each model gained one specialist checklist point out of 48. We found **no clear advantage on restarts**. The pilot supplied chosen references directly; it didn't test automatic discovery or the final v3 build.

The [router benchmark](docs/evaluation.md) validates 22 fixtures, not live routing quality. The [scorecard](docs/scorecard-v0.6.md) is a template for future blind comparisons.

## Architecture

![Overdrive architecture: specialist skills, skill router, project plan, local project context and operating guide](assets/overdrive-architecture-diagram@2x.png)

<details>
<summary>Repository layout</summary>

```
overdrive/
├── README.md · CHANGELOG.md · SECURITY.md      start here
├── LICENSE · NOTICE · THIRD_PARTY_NOTICES.md   licensing and attribution
├── install.sh · update.sh · uninstall.sh
├── verify.sh · check-updates.sh                thin wrappers around bin/overdrive.js
├── manifest.json                               the skill catalog: sources, pins, policies
├── bin/ · lib/                                 the CLI and installer/runtime code
│   └── lib/ovd-plan/                           the v2 planning engine
├── skills/                                     locally authored skills (incl. skill-router)
├── global-instructions/                        the operating guide that gets installed
├── plugins/ · .claude-plugin/                  thin Claude Code plugin wrapper
├── scripts/                                    tests, consistency checks, benchmarks
├── evals/                                      router benchmark data
├── docs/                                       everything else: v2 design, sources,
│                                               skills summary, publishing, MCP guidance
└── assets/                                     logo and diagrams
```

</details>

### Advanced: Default Installed Instructions

Read the [Karpathy-inspired guide](global-instructions/AGENTS.md) and [router](skills/skill-router/SKILL.md) before installing. These are the repository templates, not any user's personal settings.

<details>
<summary>Installed global operating guide</summary>

````markdown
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
````

</details>

<details>
<summary>Installed skill-router</summary>

````markdown
---
name: skill-router
description: Find an installed specialist by task or choose between overlapping skills.
---

If the project or native tools already cover the task, continue directly. Zero skills is normal. Honor explicit requests. Otherwise use the [directory](references/catalog.md) to look up the job, not just a keyword. Search one section before opening any specialist.

| Need | Directory section |
| --- | --- |
| Built-in alternatives, documents, security, text layout, glass | [essentials](references/catalog.md#essentials) |
| Visual critique, redesign, motion | [design](references/catalog.md#design) |
| Reference sites, brand research, scroll sequences | [sites](references/catalog.md#sites) |
| Browsers, extensions, React | [web](references/catalog.md#web) |
| APIs, architecture, testing, debugging | [engineering](references/catalog.md#engineering) |
| Interviews, pressure-testing, prompts | [planning](references/catalog.md#planning) |
| Product decisions, Layers, onboarding | [product](references/catalog.md#product) |
| Art, images, artifacts, video | [creative](references/catalog.md#creative) |
| Prose, editing, claim checks, docs | [writing](references/catalog.md#writing) |
| SEO, structured data, app listings | [search](references/catalog.md#search) |
| Experiments, conversion, analytics, pricing | [conversion](references/catalog.md#conversion) |
| Release gates, positioning, market research | [launch](references/catalog.md#launch) |
| Ads, email, social, sales | [campaigns](references/catalog.md#campaigns) |
| Model APIs, MCP, evaluations, skill creation | [agents](references/catalog.md#agents) |
| Agent memory and context engineering | [context](references/catalog.md#context) |
| Recent sources, Reddit, Obsidian | [research](references/catalog.md#research) |
| Connections, files, productivity | [utilities](references/catalog.md#utilities) |

Check availability against this session, including native and plugin equivalents. The directory lists options, not installations. Read only the chosen SKILL.md. If missing, offer a fallback; never auto-install. Tool setup, private data access and external actions require separate permission.

Choose by deliverable. Use one lead for overlapping roles. Add another only for a separate need, when that phase arrives. No quotas, routine announcements or automatic logging.

- Design: [compare visual and motion roles](references/frontend-design-routing.md). Use `liquid-glass-web` for requested Liquid Glass UI or its CSS fallback.
- Review: prefer Claude's native `/security-review` and available `security-guidance`; otherwise use the portable review when installed.
- Product: start a Layers session with `layers-intro`, then consult only the relevant lens.
- Browser: use existing project tests or a connected browser before choosing one Playwright workflow.
- [Examples and other common overlaps](references/routing-trace-examples.md)
````

</details>

## Documentation

The [docs/](docs/) folder holds the full documentation, indexed in [docs/README.md](docs/README.md). Good starting points:

- [docs/SKILLS_SUMMARY.md](docs/SKILLS_SUMMARY.md): every skill, where it comes from, and who made it.
- [docs/VERIFIED_SOURCES.md](docs/VERIFIED_SOURCES.md): the pinned sources for selected downloads.
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md): licenses and attribution for imported work.
- [docs/ovd-plan-v2.md](docs/ovd-plan-v2.md): the v2 design, from the five commands to closure semantics.
- [docs/ovd-workflow.md](docs/ovd-workflow.md): the project state management system on disk.
- [docs/evaluation.md](docs/evaluation.md): what the router benchmark measures, and what it does not. `npm run analyze:routes` reports recorded use, not quality ([catalog-health](docs/catalog-health.md)).
- [docs/PUBLISHING.md](docs/PUBLISHING.md): how releases are verified and published.

## Credits

Stef built Overdrive as his daily coding setup. [Eugen Bulboaca](https://github.com/BulboacaEugen) designed the project state management system. The operating guide adapts [Karpathy-inspired coding guidelines](https://github.com/multica-ai/andrej-karpathy-skills). See [third-party notices](THIRD_PARTY_NOTICES.md) for attribution and licenses.

<details>
<summary>Original creators and technical references</summary>

These credits include earlier releases and research. The active sources are listed in [verified sources](docs/VERIFIED_SOURCES.md).

Key credits include:

- `ovd-workflow` project state management system design: [Eugen Bulboaca](https://www.linkedin.com/in/eugenbulboaca/) ([GitHub](https://github.com/BulboacaEugen)).
- Global operating guide: based on Andrej Karpathy's Claude system prompt, via the Karpathy-inspired coding-agent guidance in [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills), adapted to fit Overdrive.
- Prompt-line principles: Boris Cherny / Anthropic, shared by [@AnatoliKopadze](https://x.com/AnatoliKopadze/status/2054568935274549597) and [this follow-up](https://x.com/AnatoliKopadze/status/2056362875195686927).
- Product-design reasoning: [Jamie Mill's Layers skills](https://github.com/jamiemill/layers-skills) and [layers.jamiemill.com](https://layers.jamiemill.com).
- Graphify code intelligence: [Safi Shamsi / Graphify](https://github.com/safishamsi/graphify) and [graphify.net](https://graphify.net).
- Prompt/content additions: [Nidhin J S / prompt-master](https://github.com/nidhinjs/prompt-master), [Siqi Chen / humanizer](https://github.com/blader/humanizer), [Brad Bonanno / claude-video](https://github.com/bradautomates/claude-video), and [designlang](https://designlang.manavaryasingh.com).
- Usage command inspiration: [codeburn](https://github.com/getagentseal/codeburn) and [ccusage](https://github.com/ryoppippi/ccusage). No code is reused.
- Advanced text layout: [Cheng Lou / @chenglou/pretext](https://github.com/chenglou/pretext) and npm `@chenglou/pretext`.
- MarkItDown and local document conversion: [Microsoft MarkItDown](https://github.com/microsoft/markitdown).
- Optional Browserbase ecosystem references: [browserbase/skills](https://github.com/browserbase/skills).
- Prompt caching references: [Andre Kreidemann](https://kreidemann.com/blog/prompt-caching), [Sankalp Shubham](https://sankalp.bearblog.dev/how-prompt-caching-works/), and [ngrok](https://ngrok.com/blog/prompt-caching).
- Liquid Glass UI: [Bilal Abdullah Gürşen](https://github.com/bilalgursen/liquid-glass) ([documentation](https://liquidglass.onemorethink.dev/docs)).
- Earlier Liquid Glass references: [Andrew Prifer / liquid-dom](https://github.com/AndrewPrifer/liquid-dom), [kube.io CSS/SVG technique](https://kube.io/blog/liquid-glass-css-svg/), [naughtyduk/liquidGL](https://github.com/naughtyduk/liquidGL), plus related implementation references [nikdelvin](https://github.com/nikdelvin/liquid-glass), [rizroze](https://github.com/rizroze/liquid-glass), [Z1Code](https://github.com/Z1Code/glass-refraction), and [dashersw](https://github.com/dashersw/liquid-glass-js).
- Motion patterns: [@gabriell_lab](https://x.com/gabriell_lab/status/2060336070059864461), [@baptistebriel](https://x.com/baptistebriel/status/2060351541345681851), [@mannupaaji](https://x.com/mannupaaji/status/2060025609867387239), and Chrome's [CSS scroll-state queries](https://developer.chrome.com/blog/css-scroll-state-queries).
- Engineering-method skills: [Addy Osmani's agent-skills](https://github.com/addyosmani/agent-skills).
- Idea interrogation: [Matt Pocock's grill-me and grilling skills](https://github.com/mattpocock/skills).
- Context-engineering additions: `harness-engineering` and `self-improvement-loops` via [muratcankoylan/Agent-Skills-for-Context-Engineering](https://github.com/muratcankoylan/Agent-Skills-for-Context-Engineering).
- Wrapper skill inspiration: [latent-spaces/brag](https://github.com/latent-spaces/brag), [karpathy/autoresearch](https://github.com/karpathy/autoresearch), [JCodesMore/ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template), and the Reddit-linked [awesome-llm-apps](https://github.com/Shubhamsaboo/awesome-llm-apps) fact-checker idea. No code is reused.

</details>

## Contributing

Issues and PRs are welcome. Keep contributions aligned with the project constraints:

- Public-safe by default.
- No secrets, auth state, browser profiles, or private course/community material.
- Pinned sources and clear attribution.
- Small, testable changes.
- No benchmark or output-quality claims without evidence.

## License

Overdrive is released under the [Apache-2.0 License](LICENSE). Third-party skills and references keep their own licenses and notices.
