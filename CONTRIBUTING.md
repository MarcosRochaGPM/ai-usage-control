# Contributing to AI Usage Control

Use Node.js 24 or later and run `npm ci` from a clean checkout. Run `npm test` for the baseline and `npm start` to check the desktop app.

## Project conventions

Write all project files in English. Use [GitHub Issues](https://github.com/MarcosRochaGPM/ai-usage-control/issues) to track bugs, features, and follow-up work. Link a pull request to its issue when applicable.

## Code map

| Area | Start here | Behavior |
| --- | --- | --- |
| Tray lifecycle | [src/main.ts](src/main.ts) | Starts one instance, polls each provider independently, and supplies the same summary to hover, click, and the tray menu. |
| Tray hint | [src/tray-hint.ts](src/tray-hint.ts) | Shows an unfocused window beside the icon on click and on hover where supported. Clamps it to the display work area. |
| Codex | [src/codex.ts](src/codex.ts) | Starts the local App Server over stdio, initializes JSON-RPC, and reads the Codex bucket. The parser matches window durations across primary and secondary limits. |
| Claude | [src/claude-refresh.ts](src/claude-refresh.ts), [src/claude-sync.ts](src/claude-sync.ts), [src/claude-statusline.ts](src/claude-statusline.ts) | Schedules a query at the current session's reset and runs `/usage` in a background Claude Code session. The status line saves normalized limits from the documented JSON. The tray also reads the Fable limit from `/usage` and the plan label from `auth status`. |
| Usage model | [src/usage.ts](src/usage.ts) | Formats used percentages and local reset dates and times for both providers. Handles unavailable or expired windows. Claude also includes the age of the latest reading. |
| Windows settings | [src/settings.ts](src/settings.ts), [src/settings-preload.ts](src/settings-preload.ts), [settings/](settings/) | Validates requests from the settings window and reads or changes the Windows login item through Electron. |

## Reproduce the baseline

```sh
npm ci
npm test
```

`npm test` compiles the main process and checks the usage formats, the Claude status-line relay, and the Claude reset timer with Node's built-in test runner. The checks use local modules and synthetic data.

## Verify desktop behavior

1. Start the app and look for the tray icon. On Windows, check the notification area's overflow section if the icon is hidden.
2. Compare the summary on hover and on click. The click hint should appear close to the icon without taking focus, then dismiss itself after a few seconds.
3. Open the tray menu and select **Settings…** on Windows. Close the window and verify the tray stays active.
4. For a startup change, try both positions of **Start with Windows** in a test account. Reopen Settings after each change to verify the saved value. A launch at sign-in should go straight to the tray.
5. On macOS and Linux, report the desktop environment and tray behavior you actually tested. Linux tray activation and placement can depend on the environment.

For a provider check, compare readings from the same account near the same time. For Codex, check that each available window has the local reset date and time reported by the App Server on hover, on click, and in the tray menu. The App Server may return only one window or omit a reset timestamp. For Claude, start the tray with a signed-in and trusted Claude Code installation and observe a new snapshot at startup and after the two-minute interval without using **Refresh now**. Compare the plan, reset dates and times, percentages, and reading age on hover, on click, and in the tray menu. When `/usage` lists a Fable limit, check that it has its own percentage and reset time. Generated files in `dist/` are built from `src/`.
