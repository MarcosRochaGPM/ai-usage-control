# AI Usage Control

AI Usage Control is an Electron tray app for Windows, macOS, and Linux. Hover over the tray icon to see the percentage used in Claude's current session, Codex's five-hour window, and each provider's weekly limit.

```text
Usage limits
Claude: Current session: 24% · weekly: 41%
Codex: 5 h: 12% · weekly: 36%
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

## Claude

Select **Copy Claude Code configuration** in the tray menu. Add the copied `statusLine` property to `~/.claude/settings.json` (on Windows, `%USERPROFILE%\.claude\settings.json`). Create the file if needed and preserve any existing settings. If you already use a custom status line, run the copied command from your existing script and pass the same JSON through stdin.

Open Claude Code in a terminal with `claude` and sign in if prompted. On eligible plans, the status line receives the usage percentages after the first response in that session. The tray reads the latest snapshot every five seconds. [Claude Code status line](https://code.claude.com/docs/en/statusline#rate-limit-usage)

A dash indicates an unavailable or expired reading. **Refresh now** queries Codex and rereads Claude's local snapshot. Usage from Claude Desktop appears in the tray once Claude Code writes a new snapshot.

## Development

Run `npm test` to compile the app and check the data formats using synthetic fixtures. The [contribution guide](CONTRIBUTING.md) describes the architecture and desktop checks. The [agent instructions](AGENTS.md) and [XERJ reference guide](docs/xerj.md) cover how to navigate and cite the code.

## License

AI Usage Control is distributed under the [MIT License](LICENSE), with credit to Marcos Rocha.
