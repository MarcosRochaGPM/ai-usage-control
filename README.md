# AI Usage Control

AI Usage Control is an Electron tray app for Windows, macOS, and Linux. Hover over the tray icon to see your Claude and Codex five-hour and weekly limits, with local reset dates and times when available. The Claude summary also includes the subscription plan, the weekly Fable limit, and the age of the latest reading when available.

**Version 0.3.0** gives Codex separate limit rows and adds dividers below the title and between providers. [Changelog](CHANGELOG.md#030)

```text
Usage limits
————————————————————————
Claude · Max plan
5-hour limit: 24% (resets Jun 8, 11:50 AM)
Weekly · all models: 41% (resets Jun 11, 5:00 AM)
Weekly · Fable: 8% (resets Jun 11, 5:00 AM)
Updated 7m ago
————————————————————————
Codex
5-hour limit: 12% (resets Jun 8, 2:10 PM)
Weekly limit: 36% (resets Jun 12, 7:00 AM)
```

## Run the app

With Node.js 24 or later, install the dependencies and start the app from the project directory.

```sh
npm ci
npm start
```

The app runs in the tray. Click the icon to show the same summary for a few seconds. On Linux, tray activation depends on the desktop environment. The tray menu also shows the summary.

## Windows startup

Open **Settings…** in the tray menu and turn on **Start with Windows**. The app opens in the tray when you sign in to Windows. Use the same switch to turn this off.

## Codex

Make sure `codex` is on your `PATH` and sign in to your ChatGPT account with `codex login`. The app checks your limits at startup and every minute using the [Codex App Server](https://developers.openai.com/codex/app-server/). To use a different CLI executable, set `AI_USAGE_BAR_CODEX` to its path before starting the app.

The tray shows the percentage used in each available Codex window and its local reset date and time when reported. An expired limit shows **awaiting update** until the next reading.

## Claude

Install [Claude Code](https://code.claude.com/docs/en/setup) and sign in with an eligible Claude subscription. For a source checkout, complete Claude Code's initial setup and workspace trust prompt from the project directory once. The app looks for `claude` (`claude.exe` on Windows) on `PATH` and in `~/.local/bin`. It also checks for the Claude Code executable bundled with Claude Desktop on Windows. Set `AI_USAGE_BAR_CLAUDE` to an executable path to override discovery.

The app runs Claude Code's `/usage` command in the background at startup, every two minutes, and at the current session's reset time when Claude provides one. If a query is already running at the reset time, the app queries again as soon as it finishes. The app uses the signed-in CLI session and sends no model prompts. It reads the five-hour and all-models weekly limits from the [Claude Code status line](https://code.claude.com/docs/en/statusline#rate-limit-usage). The plan is available when `claude auth status` reports a recognized subscription. The Fable row appears when the `/usage` panel reports a Fable percentage and a readable local reset time. **Refresh now** also requests a new reading from both providers.

A dash indicates an unavailable reading. When a previously reported Claude limit expires, the tray shows **awaiting update** until it receives a new reading. Reset dates and times use your computer's time zone.

Optionally, select **Copy Claude Code configuration** and add the copied `statusLine` property to `~/.claude/settings.json` (on Windows, `%USERPROFILE%\.claude\settings.json`) to also receive readings from your interactive Claude Code sessions. Preserve existing settings. If you use a custom status line, run the copied command from your existing script and pass the same JSON through stdin.

## Development

Run `npm test` to compile the app and check the data formats using synthetic fixtures. The [contribution guide](CONTRIBUTING.md) describes the architecture and desktop checks. The [agent instructions](AGENTS.md) and [XERJ reference guide](docs/xerj.md) cover how to navigate and cite the code.

## License

AI Usage Control is distributed under the [MIT License](LICENSE), with credit to Marcos Rocha.
