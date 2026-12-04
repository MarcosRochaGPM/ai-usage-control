# Contributing to AI Usage Control

Use Node.js 24 or later and run `npm ci` from a clean checkout. Run `npm test` for the baseline and `npm start` to check the desktop app.

## Project conventions

Write all project files in English. Use [GitHub Issues](https://github.com/MarcosRochaGPM/ai-usage-control/issues) to track bugs, features, and follow-up work. Link a pull request to its issue when applicable.

## Code map

| Area | Start here | Behavior |
| --- | --- | --- |
| Tray lifecycle | [src/main.ts](src/main.ts) | Starts one instance, polls each provider independently, and supplies the same summary to hover, click, and the tray menu. |
| Click hint | [src/tray-hint.ts](src/tray-hint.ts) | Shows a temporary unfocused window beside the icon and clamps it to the display work area. |
| Codex | [src/codex.ts](src/codex.ts) | Starts the local App Server over stdio, initializes JSON-RPC, and reads the Codex bucket. The parser matches window durations across primary and secondary limits. |
| Claude | [src/claude-statusline.ts](src/claude-statusline.ts), [src/claude.ts](src/claude.ts) | Accepts the documented status-line JSON on stdin and atomically replaces a local snapshot with the normalized limits. The tray polls the snapshot. |
| Usage model | [src/usage.ts](src/usage.ts) | Formats used percentages and hides unavailable or expired windows. Claude's short window is displayed as `Current session`. |
| Windows settings | [src/settings.ts](src/settings.ts), [src/settings-preload.ts](src/settings-preload.ts), [settings/](settings/) | Validates requests from the settings window and reads or changes the Windows login item through Electron. |

## Reproduce the baseline

```sh
npm ci
npm test
```

`npm test` compiles the main process and runs [the usage tests](test/usage.test.cjs) with Node's built-in test runner. The fixtures exercise the Codex bucket selection, weekly-only plans, a valid zero, an expired window, and the Claude status-line relay in a temporary home directory. The checks use local modules and synthetic data.

## Verify desktop behavior

1. Start the app and look for the tray icon. On Windows, check the notification area's overflow section if the icon is hidden.
2. Compare the summary on hover and on click. The click hint should appear close to the icon without taking focus, then dismiss itself after a few seconds.
3. Open the tray menu and select **Settings…** on Windows. Close the window and verify the tray stays active.
4. For a startup change, try both positions of **Start with Windows** in a test account. Reopen Settings after each change to verify the saved value. A launch at sign-in should go straight to the tray.
5. On macOS and Linux, report the desktop environment and tray behavior you actually tested. Linux tray activation and placement can depend on the environment.

For a provider check, compare readings from the same account near the same time. The Codex App Server can return only one window. Claude Desktop and the tray can temporarily differ because the tray receives the last snapshot written by Claude Code. Generated files in `dist/` are built from `src/`.
