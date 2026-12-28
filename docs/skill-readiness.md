# Skill readiness

Unique skills in the current manifest: 159. No helper or plugin is required to install essentials. The [directory](../skills/skill-router/references/catalog.md) lists what each skill does; the [pins](VERIFIED_SOURCES.md) identify its source.

| Skill | Requirements when used |
| --- | --- |
| `skill-router` | None. Consult only when selection is unclear. |
| `security-review` | Readable code or diff. Claude Code uses native review. |
| `liquid-glass-web` | CSS fallback works without a dependency. Review the component license before adding it. |
| `pretext` | A project that needs advanced text layout. Confirm approval before adding the library. |
| `convert-to-markdown` | Local MarkItDown for conversion, or use a native reader. Keep sensitive files local. |
| `chrome-extensions` | Git download. Use Chrome to verify extension behavior. |
| `mcp-builder` | Git download. Match the server SDK to the project; never put access keys in a prompt. |
| `webapp-testing` | Git download. Use a local test server and Playwright with an available browser. |

Inspect third-party scripts before running them. Verify installed tools first; ask before setup. `--no-tool-install` skips installer helper setup, not requested Git downloads. A skill is guidance, not a guarantee of availability or quality.

## Beyond essentials

Skills that rely on a provider, account, browser, editor, media tool or GPU need that capability separately. Verify availability, costs and permissions before use. In particular, `playwright-cli` can run an npm installer during setup; omit it with `--skip-official-installers`. Routes are advice, not authorization to install software or send data.

| Source | Skills |
| --- | --- |
| Included in this checkout | `skill-router`, `fluid-animations`, `emil-animation-polish`, `clarify-and-plan`, `planning-first`, `security-review`, `design-extract`, `pre-launch-checklist`, `jack-premium-site-system`, `jack-website-intelligence`, `jack-scroll-asset-prompts`, `jack-scroll-3d-sites`, `jack-seo-launch-audit`, `what-should-i-consider`, `media-download`, `liquid-glass-web`, `pretext`, `convert-to-markdown`, `reddit-research`, `brag-video`, `autoresearch-harness`, `clone-website-guide`, `fact-checker` |
| Git: taste-skill | `design-taste-frontend`, `gpt-taste`, `brandkit`, `image-to-code`, `imagegen-frontend-mobile`, `imagegen-frontend-web`, `redesign-existing-projects`, `stitch-design-taste`, `minimalist-ui`, `industrial-brutalist-ui`, `high-end-visual-design`, `full-output-enforcement` |
| Git: impeccable | `impeccable` |
| Git: react-doctor | `react-doctor` |
| Git: emil-skill | `emil-design-eng` |
| Git: modern-web-guidance | `modern-web-guidance`, `chrome-extensions` |
| Git: remotion-skills | `remotion-best-practices` |
| Git: context-engineering | `advanced-evaluation`, `bdi-mental-states`, `context-compression`, `context-degradation`, `context-fundamentals`, `context-optimization`, `evaluation`, `filesystem-context`, `hosted-agents`, `latent-briefing`, `memory-systems`, `multi-agent-patterns`, `project-development`, `tool-design`, `harness-engineering`, `self-improvement-loops` |
| Git: marketing-skills | `ab-testing`, `ad-creative`, `ads`, `ai-seo`, `analytics`, `aso`, `churn-prevention`, `co-marketing`, `cold-email`, `community-marketing`, `competitor-profiling`, `competitors`, `content-strategy`, `copy-editing`, `copywriting`, `cro`, `customer-research`, `directory-submissions`, `emails`, `free-tools`, `image`, `launch`, `lead-magnets`, `marketing-ideas`, `marketing-psychology`, `onboarding`, `paywalls`, `popups`, `pricing`, `product-marketing`, `programmatic-seo`, `referrals`, `revops`, `sales-enablement`, `schema`, `seo-audit`, `signup`, `site-architecture`, `social`, `video` |
| Git: stop-slop | `stop-slop` |
| Git: banana-claude | `banana` |
| Git: obsidian-skills | `json-canvas`, `defuddle` |
| Git: last30days-skill | `last30days` |
| Git: app-onboarding-questionnaire | `app-onboarding-questionnaire` |
| Git: layers-skills | `layers-intro`, `layers-orient`, `layers-observed-behaviour`, `layers-domain`, `layers-user-needs`, `layers-product-strategy`, `layers-conceptual-model`, `layers-interaction-flow`, `layers-surface` |
| Git: graphify | `graphify` |
| Git: claude-video | `claude-video` |
| Git: humanizer | `humanizer` |
| Git: prompt-master | `prompt-master` |
| Git: anthropic-example-skills | `doc-coauthoring`, `mcp-builder`, `slack-gif-creator`, `algorithmic-art`, `canvas-design`, `claude-api`, `skill-creator`, `web-artifacts-builder`, `webapp-testing`, `theme-factory` |
| Git: openai-skills-curated | `playwright` |
| Git: vercel-labs-skills | `find-skills` |
| Git: awesome-claude-skills-curated | `artifacts-builder`, `changelog-generator`, `competitive-ads-extractor`, `connect`, `connect-apps`, `content-research-writer`, `developer-growth-analysis`, `domain-name-brainstormer`, `file-organizer`, `image-enhancer`, `internal-comms`, `invoice-organizer`, `langsmith-fetch`, `lead-research-assistant`, `meeting-insights-analyzer`, `raffle-winner-picker`, `skill-share`, `tailored-resume-generator`, `twitter-algorithm-optimizer` |
| Git: addy-agent-skills | `interview-me`, `doubt-driven-development`, `source-driven-development`, `api-and-interface-design`, `code-simplification`, `documentation-and-adrs`, `performance-optimization`, `test-driven-development`, `debugging-and-error-recovery` |
| Git: mattpocock-skills | `grill-me`, `grilling` |
| Official npm installer | `playwright-cli` |
