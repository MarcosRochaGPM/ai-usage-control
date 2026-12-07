# Microsoft Store submission draft

This draft accompanies [GitHub issue #1](https://github.com/MarcosRochaGPM/ai-usage-control/issues/1). The publisher reviews the listing and confirms the public links, screenshots, product identity, and age-rating questionnaire in Partner Center. The [installer plan](windows-installer-plan.md) records the release gates.

## Listing

**Title** · AI Usage Control

**Description**

Usage readings require an installed and signed-in Codex CLI or Claude Code. Claude session limits require an eligible Claude plan and a local Node.js executable for the status-line relay. Each provider can be configured independently.

AI Usage Control shows the current-session and weekly usage limits reported by Claude and Codex in the Windows notification area. Hover or click the tray icon to view the summary. When Claude reports a session reset time, the app displays it in your local time zone. The tray menu lets you request a fresh reading, and the app can be set to start automatically when you sign in to Windows.

**Support** · [Installation and provider setup](../README.md) · [Issue tracker](https://github.com/MarcosRochaGPM/ai-usage-control/issues)

**Privacy** · Use the public URL of the reviewed [privacy policy draft](privacy-policy.md).

## Notes for certification

- The app is a tray utility. Launch **AI Usage Control** from Start. If the icon is in the overflow area, open the notification area overflow. Hover or click the icon to view usage. Right-click to open **Refresh now** or **Settings…**.
- A fresh installation defaults to **Start with Windows** off. Open Settings from the tray to check the optional startup preference. Closing Settings leaves the tray app active.
- The `runFullTrust` declaration supports the Electron desktop tray app, subprocesses for the local provider CLIs, and the Windows startup task. These features run under the Windows user's account.
- The local Desktop Bridge preflight reports process-launch references in Electron and the x64 ConPTY module. The app launches the installed provider CLIs, and Claude Code invokes the local Node.js status-line relay. Test these features on standard Windows 11 desktop with the documented prerequisites. Windows S mode compatibility still needs verification. [Desktop Bridge test guidance](https://learn.microsoft.com/en-us/windows/uwp/debug-test-perf/windows-desktop-bridge-app-tests#42-blocked-executables)
- For live usage, follow the provider setup in the public README. Supply dedicated demo access through the private certification field for the authenticated flows included in the review. Provider CLI and account setup instructions should let a reviewer reproduce the reading with the submitted package.

## Listing assets to capture from the candidate

- Tray summary with synthetic readings showing both providers and Claude's reset time.
- Settings window with the opt-in startup control.
- Store logo and square package assets from `packaging/windows/Assets`.

[Store readiness checklist](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist) · [Microsoft Store policies](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies)
