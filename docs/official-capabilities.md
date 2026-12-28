# Choose the capability, not the publisher

Start with what the project and host already provide. If the tests cover the change, run them. If a browser is connected, check the page there. Use an extra skill only when you can identify what it contributes. A first-party source is a useful tie-breaker, not evidence that another instruction improves the result.

| Need | Check first | Overdrive option, if missing |
|---|---|---|
| Skill authoring or API integration | Host tools and SDK documentation. | Use `claude-api` for Anthropic integration, `skill-creator` for authoring or `mcp-builder` for a new server. Skip duplicates of native tools. |
| Local browser QA | Existing tests, connected browser or native browser integration. | Select `webapp-testing` if Playwright guidance is needed. |
| Browser extension | Project docs, permissions and extension manifest. | Select `chrome-extensions` for platform-specific questions. |
| Review | Prefer native review when available. | Use `security-review` without a native equivalent. |

[Claude Code skills](https://code.claude.com/docs/en/skills) and [Codex skills](https://developers.openai.com/codex/skills/) are managed independently of this catalog. Check the source and permissions of every extra plugin.
