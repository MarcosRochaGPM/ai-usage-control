# Windows installer baseline (E0)

Recorded on December 3, 2026. This is the source-run baseline for the [Windows installer plan](windows-installer-plan.md).

## Environment and result

| Item | Observed value |
| --- | --- |
| Source revision | [`74b385f2aa620595f60b4d16f97efaa1867b5bf4`](https://github.com/MarcosRochaGPM/ai-usage-control/commit/74b385f2aa620595f60b4d16f97efaa1867b5bf4) |
| Environment | Windows developer workstation, x64, OS build `10.0.26300` |
| Tools | Node.js `24.14.1`, Electron `45.6.1` |
| Command executed | `npm test` |
| Result | TypeScript compilation succeeded and all four synthetic tests passed. |

To reproduce the checks from the pinned revision, install the locked dependencies with `npm ci` and run `npm test`. The tests cover Codex bucket selection, a weekly-only plan, expired usage windows, and the Claude status-line relay. Run `npm start` to exercise the source app and follow the [desktop checks](../CONTRIBUTING.md#verify-desktop-behavior).

## Source facts that affect packaging

| Observed at the pinned revision | Check for the installed app |
| --- | --- |
| [`package.json:7`](https://github.com/MarcosRochaGPM/ai-usage-control/blob/74b385f2aa620595f60b4d16f97efaa1867b5bf4/package.json#L7) points Electron at `dist/main.js`. The source launch builds TypeScript and runs Electron. | Include the compiled files, runtime dependencies, settings page, and tray assets in the package. |
| [`src/main.ts:121`](https://github.com/MarcosRochaGPM/ai-usage-control/blob/74b385f2aa620595f60b4d16f97efaa1867b5bf4/src/main.ts#L121) starts a single instance and creates the tray. | Verify a Start menu launch and a sign-in launch both start in the tray. |
| [`src/settings.ts:11`](https://github.com/MarcosRochaGPM/ai-usage-control/blob/74b385f2aa620595f60b4d16f97efaa1867b5bf4/src/settings.ts#L11) handles the source launch arguments. [The startup handler](https://github.com/MarcosRochaGPM/ai-usage-control/blob/74b385f2aa620595f60b4d16f97efaa1867b5bf4/src/settings.ts#L32) uses Electron's login-item API. | Test startup opt-in, opt-out, and relaunch with the package identity and installed paths. |
| [`src/main.ts:20`](https://github.com/MarcosRochaGPM/ai-usage-control/blob/74b385f2aa620595f60b4d16f97efaa1867b5bf4/src/main.ts#L20) builds a command for external Node.js to run the Claude status-line script, and [`src/claude.ts:6`](https://github.com/MarcosRochaGPM/ai-usage-control/blob/74b385f2aa620595f60b4d16f97efaa1867b5bf4/src/claude.ts#L6) defines the shared snapshot location. | Verify the copied command points to a script accessible to external Node.js and that the installed tray reads the resulting snapshot. |
| [`src/codex.ts:46`](https://github.com/MarcosRochaGPM/ai-usage-control/blob/74b385f2aa620595f60b4d16f97efaa1867b5bf4/src/codex.ts#L46) launches the Codex CLI by name or by an explicit executable path. | Verify CLI discovery from a Start menu launch and at sign-in. |
| [`src/settings.ts:74`](https://github.com/MarcosRochaGPM/ai-usage-control/blob/74b385f2aa620595f60b4d16f97efaa1867b5bf4/src/settings.ts#L74) gives Windows an icon path for relaunch metadata. | Verify Windows can read the icon from the installed package resources. |

The source tests establish behavior for the data adapters and formatter. The packaging, publisher verification, and clean-machine SmartScreen checks are release evidence to collect during the implementation stages.
