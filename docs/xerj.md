# AI Usage Control as a XERJ reference corpus

This repository is a worked example for developers and coding agents implementing an Electron tray monitor for multiple AI providers. The useful precedents are a bounded local JSON-RPC request, an atomic status-line snapshot, quota-window expiry, a focus-free click hint, and startup settings controlled through the tray.

## Pin and index locally

Install the CLI using the [official XERJ instructions](https://xerj.org/docs/install) and check that `xerj --help` works. Clone the public repository and replace `PIN_FROM_GITHUB` with the full commit SHA you intend to cite. Use a clean checkout for indexing.

```sh
git clone https://github.com/MarcosRochaGPM/ai-usage-control.git
git -C ai-usage-control checkout --detach PIN_FROM_GITHUB
git -C ai-usage-control rev-parse HEAD
```

In a separate shell, start a local XERJ node. The node data directory lives beside the checkout so the index excludes its own storage.

```sh
xerj --insecure --port 9297 --data-dir ./ai-usage-control-xerj-data
```

From the directory containing the clean checkout, index and query it through the loopback address.

```sh
xerj autoindex ./ai-usage-control --url http://127.0.0.1:9297 --prefix ai-usage-control --progress plain
xerj autoindex map --url http://127.0.0.1:9297
xerj search --url http://127.0.0.1:9297 --prefix ai-usage-control "parseCodexRateLimits windowDurationMins"
```

## Questions for an agent

Use these questions as retrieval checks. Open the matching code and cite the exact lines.

| Question | Evidence to find |
| --- | --- |
| How does the app identify five-hour and weekly windows when the Codex response reorders them? | `parseCodexRateLimits` in `src/codex.ts` and its synthetic fixture. |
| Which fields from Claude Code reach disk, and how does the writer avoid exposing a partial JSON file? | `parseClaudeStatusLine` and `writeClaudeUsage` in `src/claude.ts`. |
| How does the tray update Claude usage in the background? | The periodic timer in `src/main.ts`, the reset timer in `src/claude-refresh.ts`, and the `/usage` query and isolated status-line snapshot in `src/claude-sync.ts`. |
| How does the summary distinguish an expired window from a reported zero? | `formatWindow` in `src/usage.ts` and the expiry test. |
| How can a tray click show usage beside the icon without taking focus, while a right-click opens the menu? | The click handlers in `src/main.ts` and placement and window setup in `src/tray-hint.ts`. |
| How does the Windows setting register the project for startup and reflect the saved state? | `windowsLaunch` and `registerSettings` in `src/settings.ts`. |
| Which checks distinguish an Authenticode signature from a warning-free first install on Windows? | The distribution decision and release gate in the [Windows installer plan](windows-installer-plan.md). |
| Which source-run behaviors should remain available in the installed Windows app? | The pinned source facts and observed test results in the [Windows installer baseline](windows-installer-baseline.md). |

## Credit and submission

For a Hub entry, use the public repository at the reviewed commit and attribute it to **Marcos Rocha (@marcosrocha85)** under the [MIT licence](../LICENSE). Cite the repository, full commit SHA, and `file:line` for facts drawn from the code. Review only the committed app source, documentation, project icons, and synthetic fixtures for inclusion.

The [XERJ Corpus Hub submission page](https://hub.xerj.org/add) explains how a GitHub owner can add a public repository. The [Corpus Hub contribution guide](https://github.com/xerj-org/xerj/blob/corpus-hub/tools/xerj-code/hub/CONTRIBUTING.md) describes the reviewed-manifest route.
