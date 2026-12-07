# Build the Windows x64 MSIX

This build supports [GitHub issue #1](https://github.com/MarcosRochaGPM/ai-usage-control/issues/1). Use Windows 11, x64 Node.js 24 or later, Visual Studio 2022 Build Tools with the C++ desktop workload, and Windows SDK `10.0.26100.0`. Open an **x64 Native Tools Command Prompt for VS 2022** with that SDK selected and run these commands from the source checkout.

```sh
git rev-parse HEAD
git status --porcelain
npm ci
npm test
npm run package:windows
```

For release evidence, start from a clean checkout and record the source SHA, Windows build, Node.js version, and MSVC version. The build compiles TypeScript, stages the locked Electron runtime and production dependencies, and runs Microsoft MakeAppx with package validation enabled. It writes the versioned unsigned package under `out/` and prints its SHA-256.

The payload uses an unpacked `resources/app` directory so Windows can read the tray icon. The packaged app installs the Claude status-line launcher under `%USERPROFILE%\.ai-usage-bar\status-line`, where an external Node.js process can use it across package upgrades. Configure the provider CLIs for the Windows account separately as described in the [README](../README.md).

## Microsoft Store identity

Reserve the app in Partner Center and use the values on its **Product identity** page. Save the identity in a local JSON file with these fields. Replace the sample values with the assigned identity and the intended four-part package version.

```json
{
  "name": "Publisher.AIUsageControl",
  "publisher": "CN=PublisherIdentity",
  "publisherDisplayName": "Publisher display name",
  "version": "1.0.0.0"
}
```

```sh
npm run package:windows -- --store-identity path/to/store-identity.json
```

The `-store.msix` output is the unsigned submission artifact. Use the Store listing for the final validation after Microsoft's certification and signing. Record the listing and test results in the [installer plan](windows-installer-plan.md).

## Startup on Windows

The MSIX declares an opt-in Windows startup task. Change its state through **Settings…** in the tray menu. If the startup setting is managed through a Windows policy or was disabled by the user in Windows Settings, use Windows Settings to review that state. During a move from a source checkout to the packaged app, turn off **Start with Windows** in the source app before opting in to startup in the packaged app.

When moving from a source checkout to the MSIX, copy the Claude Code configuration again to use the packaged relay. To stop sharing status-line readings after uninstall, remove the AI Usage Control command from Claude Code settings and delete the app's local `status-line` folder and `claude-usage.json` from `%USERPROFILE%\.ai-usage-bar`.

## Validate the artifact

Use an isolated development machine for a signed test build. Exercise Start menu launch, one tray instance, hover, click, Settings, and the opt-in toggle. Check sign-in, upgrade, and uninstall on the same package family before release. Record the production install and SmartScreen result separately using the actual Store listing and a clean standard-user Windows 11 VM.

## Development evidence

On December 7, 2026, the local changes on top of `4afc866` built successfully with Node.js `24.14.1`, Electron `45.6.1`, MSVC `14.44.35207`, and Windows SDK `10.0.26100.0`. All seven source tests passed. The unsigned x64 package `AIUsageControl.Development` version `0.1.0.0` had SHA-256 `280383d2286f10bad39113427c841cf9bd64952010ec9539f763885a04294153`.

| Scenario | Result |
| --- | --- |
| Package installation and removal | A development-signed copy installed and uninstalled in Windows Sandbox build `26100`. Its test certificate was trusted inside the disposable guest. |
| Tray launch | Two Start menu activations left one running instance with no visible app window. |
| Startup preference | An instrumented development package read the default as off, enabled and disabled the Windows startup task through Settings, and kept the tray running when Settings closed. |
| Upgrade and reinstall | Two instrumented versions of the same development package upgraded from `0.1.0.0` to `0.1.1.0` in Windows Sandbox build `26100`. The Windows startup setting persisted in both the enabled and disabled cases. A reinstall after removing the opted-in app started with the preference off. |
| External Claude status line across upgrade | An external Node.js process used the same copied command before and after the MSIX upgrade. It wrote two distinct synthetic readings, and the launcher selected the newer packaged relay revision after the update. |

Actual sign-in activation and live provider-account checks in the installed app are pending. The [Store submission draft](windows-store-submission.md) covers the next handoff. Store certification and the clean-machine SmartScreen check require the production identity and official distribution channel.

## Clean build preflight

On December 7, 2026, an archive of commit `2d00fcf06825934852ccde3c9d44cdd8080e16c8` passed `npm ci`, all seven source tests, and the Store build command below on Windows. The preflight used a development identity with package version `1.0.0.0`.

Create the `out` directory if needed and save this JSON as `out/preflight-identity.json`.

```json
{
  "name": "AIUsageControl.Development",
  "publisher": "CN=AI Usage Control Development",
  "publisherDisplayName": "AI Usage Control Development",
  "version": "1.0.0.0"
}
```

```sh
npm run package:windows -- --store-identity out/preflight-identity.json
```

MakeAppx accepted the x64 package. The unsigned artifact had SHA-256 `5dfc584b8e27b38da5370fb35bb870419394652a7a9104af92459de2050e9924`. The archive inspection verified the tray executable, Store logos, Settings page, Claude relay, x64 ConPTY module, and Windows startup helper. The manifest kept startup off by default. A development-signed copy installed in Windows Sandbox build `26100`.

The follow-up build removed Node.js pseudoterminal prebuilds for other platforms, ARM64 ConPTY support files, and Node-PTY development sources and symbols. The unsigned package had SHA-256 `eccd663492c634d7ff86d3ad6bc5f8db2af2c4fd27196c6fc6182c60b1456493`. Inspection of the extracted package found 16 x64 PE files. A smoke test loaded its native ConPTY module and ran a synthetic local command.

## Certification Kit preflight

The first full Windows App Certification Kit `10.0.26100.4188` run produced 16 passes, seven failures, and one warning in Windows Sandbox. The manifest and visual identity checks passed. Six metadata checks failed to initialize because the guest lacked the SDK platform metadata. After staging the matching SDK metadata, all six passed in a targeted rerun.

The optional **Blocked executables** test reported process-launch references in Electron, ConPTY, and bundled resources. Microsoft describes this as an informational Windows S mode check. The installed-provider workflows use local CLI subprocesses and require validation on the intended Windows configuration. The reviewer notes document this behavior. [Desktop Bridge test guidance](https://learn.microsoft.com/en-us/windows/uwp/debug-test-perf/windows-desktop-bridge-app-tests#42-blocked-executables)

The kit reported a DPI warning in the guest. The SDK manifest tool extracted the Electron executable's embedded `dpiAware` value of `true/pm`, and a separate runtime call to `GetProcessDpiAwareness` returned per-monitor DPI awareness for the installed tray process. Check the visible tray and Settings at different display scales on the persistent test VM.

The full rerun on the x64-only package returned **Warning** with 22 passes, one failure in the optional Windows S mode process-launch test, and one DPI warning. There were zero failed required tests. The signed development copy had SHA-256 `4db83f3bd3e6fb5c512213b15f9385f82f8a8d41ee6daaf18114a7665d0b07d6`. It installed, opened one tray instance, and uninstalled in the same guest. Repeat certification checks for the package with the assigned Partner Center identity.
