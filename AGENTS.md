# AI Usage Control agent guide

AI Usage Control is a TypeScript and Electron desktop tray app. Use the [contribution guide](CONTRIBUTING.md) for the code map and platform checks, the [README](README.md) for setup, and the [XERJ guide](docs/xerj.md) for retrieval and citations.

## Language and task tracking

- Use English in all project files, including documentation, code comments, interface text, diagnostics, and test fixtures.
- Track project work in [GitHub Issues](https://github.com/MarcosRochaGPM/ai-usage-control/issues) and link changes to the relevant issue when one exists.

## Before changing behavior

- Follow the main-process entry point in `src/main.ts` through the relevant provider, the normalized usage model in `src/usage.ts`, and the tray display. Hover, click, and the tray menu share the same summary.
- Treat a missing or expired window as unavailable. Keep a reported `0%` distinct from missing data, and keep the two provider windows independent.
- Keep Claude's rate-limit snapshot limited to the normalized percentages and reset times. Use the Codex App Server for Codex and the documented Claude Code status-line payload for the shared Claude windows. Read the optional plan and Fable details from Claude Code's own commands and keep those details in memory.
- Keep Windows startup opt-in through Settings. When changing startup or the tray lifecycle, check that closing Settings leaves the tray active and that an ordinary launch opens only the tray.

## Verify changes

Install the locked dependencies with `npm ci` on Node.js 24 or later. Run `npm test` to compile the application and check the provider formats with synthetic data. For a tray or startup change, also run the relevant desktop checks in the contribution guide and record the platforms tested.

For questions about a published revision, identify the commit and cite the implementation as `file:line`. Use only tracked source, documentation, and synthetic fixtures for a reference corpus. Keep account data, provider credentials, real usage snapshots, and local session logs out of commits and indexes.
