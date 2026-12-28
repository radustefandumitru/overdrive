# Pick a skill by task

[Browse all 159 descriptions](../skills/skill-router/references/catalog.md) or follow a section below. The directory describes the catalog; your agent's own skill list tells you what's available right now. Consult [the router](../skills/skill-router/SKILL.md) when several options fit.

| Collection | Count | Names for `--skills` |
| --- | ---: | --- |
| [essentials](../skills/skill-router/references/catalog.md#essentials) | 5 | `skill-router`, `convert-to-markdown`, `pretext`, `liquid-glass-web`, `security-review` |
| [design](../skills/skill-router/references/catalog.md#design) | 15 | `impeccable`, `design-taste-frontend`, `redesign-existing-projects`, `emil-design-eng`, `emil-animation-polish`, `fluid-animations`, `brandkit`, `high-end-visual-design`, `industrial-brutalist-ui`, `minimalist-ui`, `gpt-taste`, `stitch-design-taste`, `image-to-code`, `imagegen-frontend-web`, `imagegen-frontend-mobile` |
| [sites](../skills/skill-router/references/catalog.md#sites) | 7 | `design-extract`, `clone-website-guide`, `jack-website-intelligence`, `jack-premium-site-system`, `jack-scroll-asset-prompts`, `jack-scroll-3d-sites`, `jack-seo-launch-audit` |
| [web](../skills/skill-router/references/catalog.md#web) | 6 | `webapp-testing`, `playwright`, `playwright-cli`, `chrome-extensions`, `modern-web-guidance`, `react-doctor` |
| [engineering](../skills/skill-router/references/catalog.md#engineering) | 10 | `api-and-interface-design`, `code-simplification`, `debugging-and-error-recovery`, `documentation-and-adrs`, `doubt-driven-development`, `performance-optimization`, `source-driven-development`, `test-driven-development`, `graphify`, `full-output-enforcement` |
| [planning](../skills/skill-router/references/catalog.md#planning) | 7 | `clarify-and-plan`, `planning-first`, `grilling`, `grill-me`, `interview-me`, `what-should-i-consider`, `prompt-master` |
| [product](../skills/skill-router/references/catalog.md#product) | 10 | `layers-intro`, `layers-orient`, `layers-conceptual-model`, `layers-domain`, `layers-interaction-flow`, `layers-observed-behaviour`, `layers-product-strategy`, `layers-surface`, `layers-user-needs`, `app-onboarding-questionnaire` |
| [creative](../skills/skill-router/references/catalog.md#creative) | 12 | `algorithmic-art`, `canvas-design`, `theme-factory`, `slack-gif-creator`, `web-artifacts-builder`, `artifacts-builder`, `banana`, `image-enhancer`, `brag-video`, `remotion-best-practices`, `claude-video`, `media-download` |
| [writing](../skills/skill-router/references/catalog.md#writing) | 10 | `doc-coauthoring`, `copywriting`, `copy-editing`, `humanizer`, `stop-slop`, `fact-checker`, `content-research-writer`, `internal-comms`, `changelog-generator`, `tailored-resume-generator` |
| [search](../skills/skill-router/references/catalog.md#search) | 6 | `seo-audit`, `schema`, `site-architecture`, `programmatic-seo`, `ai-seo`, `aso` |
| [conversion](../skills/skill-router/references/catalog.md#conversion) | 11 | `cro`, `analytics`, `ab-testing`, `signup`, `onboarding`, `paywalls`, `churn-prevention`, `pricing`, `popups`, `referrals`, `marketing-psychology` |
| [launch](../skills/skill-router/references/catalog.md#launch) | 11 | `pre-launch-checklist`, `launch`, `product-marketing`, `customer-research`, `competitor-profiling`, `competitors`, `content-strategy`, `marketing-ideas`, `free-tools`, `lead-magnets`, `domain-name-brainstormer` |
| [campaigns](../skills/skill-router/references/catalog.md#campaigns) | 15 | `ad-creative`, `ads`, `competitive-ads-extractor`, `co-marketing`, `cold-email`, `community-marketing`, `directory-submissions`, `emails`, `image`, `video`, `social`, `twitter-algorithm-optimizer`, `lead-research-assistant`, `revops`, `sales-enablement` |
| [agents](../skills/skill-router/references/catalog.md#agents) | 15 | `claude-api`, `mcp-builder`, `skill-creator`, `find-skills`, `tool-design`, `evaluation`, `advanced-evaluation`, `harness-engineering`, `autoresearch-harness`, `self-improvement-loops`, `multi-agent-patterns`, `hosted-agents`, `project-development`, `bdi-mental-states`, `langsmith-fetch` |
| [context](../skills/skill-router/references/catalog.md#context) | 7 | `context-fundamentals`, `context-compression`, `context-degradation`, `context-optimization`, `filesystem-context`, `latent-briefing`, `memory-systems` |
| [research](../skills/skill-router/references/catalog.md#research) | 4 | `last30days`, `reddit-research`, `defuddle`, `json-canvas` |
| [utilities](../skills/skill-router/references/catalog.md#utilities) | 8 | `connect`, `connect-apps`, `developer-growth-analysis`, `file-organizer`, `invoice-organizer`, `meeting-insights-analyzer`, `raffle-winner-picker`, `skill-share` |

## Choose what to install

- Fresh install: essentials. Claude Code uses its native review instead of a duplicate.
- `--collections design,sites`: essentials plus both groups. Add a one-off with `--skills` or exclude names with `--skip-skills`.
- `--skills mcp-builder,skill-router`: only those two. No implicit extras.
- `--all-skills`: request the full library. Selection is additive: it does not remove other installed skills. Preview first with `--dry-run`.

[Requirements](skill-readiness.md) | [Sources and pins](VERIFIED_SOURCES.md) | [Examples](../skills/skill-router/references/routing-trace-examples.md)
