# Windows installer evolution plan

Updated December 7, 2026. The [E0 baseline](windows-installer-baseline.md) records the original source-run tests. The [MSIX build guide](windows-msix-build.md) records the development package evidence. Delivery is tracked in [GitHub issue #1](https://github.com/MarcosRochaGPM/ai-usage-control/issues/1).

## Objective

A standard user on Windows 11 x64 can install AI Usage Control through the Microsoft Store and start it from the Start menu. Installation on a clean Windows 11 x64 machine with default security settings must complete without **Windows protected your PC** or a **Run anyway** step.

## Current state

| Area | Verified | Remaining |
| --- | --- | --- |
| E1 package build | A clean archive of the packaging commit built a development-identity x64 MSIX through the Store build path. MakeAppx validated the package and reported its SHA-256. The follow-up x64-only payload passed inspection and its native pseudoterminal smoke test. | Build from a clean, pinned commit with the exact Store identity. |
| E2 installed behavior | Windows Sandbox verified installation, one tray instance from Start, and uninstall. An upgrade preserved both startup choices and an external Node.js process used the same Claude relay command across versions. | Verify sign-in, remaining tray controls, and live checks for both providers on a persistent test installation. |
| E3 Store submission | The x64 development preflight has no failed required tests in the Windows App Certification Kit. The report has a DPI warning and an optional S mode process-launch finding. The [Store submission draft](windows-store-submission.md) includes the listing draft, privacy policy draft, and review notes. | Reserve the app name, confirm the listing and public links, rerun the preflight against the Store candidate, and obtain Store certification. |
| E4 release gate | The development tests used a disposable guest with a development certificate. | Confirm access to a clean Windows 11 x64 VM with Microsoft Store access. Collect installation evidence through the Store. |

## Distribution decision

Use Microsoft Store MSIX distribution. Microsoft signs Store-distributed MSIX packages after certification. A future direct download would need its own publisher signing and SmartScreen acceptance test. Windows can show a warning for a new download even when the file has a valid signature. [Store distribution](https://learn.microsoft.com/en-us/windows/apps/distribute-through-store/how-to-distribute-your-win32-app-through-microsoft-store) · [SmartScreen reputation](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation)

## Inputs and ownership

| Needed | Owner and timing |
| --- | --- |
| Verified Microsoft Store developer account and reserved **AI Usage Control** product name | The publisher confirms the account and reserves the name while E2 is in progress. Microsoft offers free registration for new individual developers through its current signup flow. [Account setup](https://learn.microsoft.com/en-us/windows/apps/publish/partner-center/open-a-developer-account?tabs=individual) · [Name reservation](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/reserve-your-apps-name) |
| Package name, publisher identity, and publisher display name | The publisher supplies the values from **Product management → Product identity**. The maintainer verifies the generated manifest before producing the Store candidate. [Product identity fields](https://learn.microsoft.com/en-us/windows/apps/publish/view-app-identity-details) |
| Persistent Windows 11 x64 test VM with Store access, a standard Windows user, and a tester Microsoft account | The tester confirms access before the first Store submission. Keep a clean snapshot for E4 and a separate development state for sideload and upgrade testing. |
| Public privacy policy URL, English listing, support contact, screenshots, age-rating questionnaire, and reviewer instructions | The maintainer drafts and verifies the material during E2. The publisher reviews it and completes the Partner Center submission. [Store readiness checklist](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist) |

## E1 — Build a Windows x64 package

1. Review the local packaging and startup changes and commit the tested implementation so the build can be pinned to an exact revision. Build with the locked Electron runtime and Windows SDK using the [MSIX build guide](windows-msix-build.md).
2. Generate the Store candidate with `npm run package:windows -- --store-identity path/to/store-identity.json`. Match the three assigned identity values and the reserved title. Set the four-part package version using the Store rules. The build takes the Store package version separately from the npm version. [Package requirements](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/app-package-requirements)
3. Record the source SHA, toolchain versions, manifest identity and version, build log, and SHA-256 of the upload artifact. Preserve the package family and increment the package version for the upgrade build.

E1 is complete when a clean checkout of the pinned source and the documented build inputs produce the expected x64 package identity, version, and runtime payload.

## E2 — Preserve tray behavior and opt-in startup

Run `npm test` before the installed checks. Use a persistent VM to test both sign-in and updates within the same package family.

| Scenario | Expected result |
| --- | --- |
| Fresh install and Start menu launch | The tray starts with no Settings window. Repeated launch leaves one instance. Hover, click, menu, and Settings work. Closing Settings leaves the tray active. A new user can find and follow the documented provider setup when limits are unavailable at first run. |
| Configured providers | The packaged app finds the documented Codex CLI, refreshes Claude in the background, reads an external Claude status-line snapshot, and shows both providers' limits. Check the exact first-run working directory and Node.js requirement for Claude. Use synthetic data for repeatable tray checks and dedicated accounts for live provider checks. |
| Opt-in and opt-out | Startup is off on first install. Enabling it opens one instance in the tray at the next sign-in. Disabling it prevents that launch. Settings reflects changes made through Windows. |
| Upgrade and uninstall | Install a higher version of the same package family. Opted-in and opted-out users retain their choice. Check that the package has one startup entry, document the transition from the source version, and verify removal of the package's startup entry on uninstall. |
| Claude callback across upgrade | A command copied from the installed app continues to work after an MSIX update. Check that an external Node.js process can use the same command before and after the update. |

E2 is complete when the scenario log identifies the installed package versions, Windows build, launch method, and outcome for each row. Include keyboard and screen-reader checks for the tray and Settings. [Store readiness checklist](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist)

## E3 — Establish publisher trust

1. Run the [Windows App Certification Kit](https://learn.microsoft.com/en-us/windows/uwp/debug-test-perf/windows-app-certification-kit) on the candidate in an active Windows test session with the required permissions. Save the report and address failures before submission.
2. Disclose the external CLI and account requirements at the beginning of the Store description. Include Node.js while the Claude relay requires it. The privacy policy should explain the normalized local usage snapshot and the network requests handled by the provider CLIs. In the review notes, explain the need for `runFullTrust` for desktop and local CLI integration, describe the tray workflow, and provide working demo access in the certification field where a login is required for testing. [Store policies §§10.2.4, 10.3.1 and 10.5](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies)
3. Have the publisher review the listing and submit to a **private audience** in Partner Center. Add the tester Microsoft account to the selected group. Use a package flight for a later update in that audience if needed. [Private audience and later flights](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/visibility-options#private-audience)

E3 is complete when the exact upload is certified and the tester can access the Store listing. Record the Store product ID, certification result, upload hash, and version.

## E4 — Verify the release on a clean Windows machine

1. Restore a clean Windows 11 x64 VM snapshot with a standard Windows user, network access, and default Defender, SmartScreen, and Smart App Control settings for that build. Use the tester's Microsoft account for the Store. Keep development certificates and previous installs out of this snapshot.
2. Install the certified build from the Microsoft Store listing. Capture the installation and first tray launch. A **Windows protected your PC** prompt or **Run anyway** step fails the check. Record separate UAC or Store prompts with their source.
3. Record the Windows build, Store product ID and channel, publisher, installed package full name and version, source SHA, upload hash, and outcome. Run the E2 scenarios on the Store-delivered build and keep account data and real provider totals out of published evidence.
4. After the private audience test passes, have the publisher approve the release audience. For a public release, repeat the clean installation from the public listing. Link the evidence in issue #1 before closing it.

E4 is complete when the intended Store release passes the clean-machine installation and installed tray lifecycle checks. The development-signed sideload is evidence for E2.

## References for people and agents

The [Delphi Breakout evolution plan](https://github.com/marcosrocha85/delphi-breakout/blob/7831aac4ac4536775a9a907b18e0abe304da8ea8/docs/plano-evolucao.md) and its [E0 report](https://github.com/marcosrocha85/delphi-breakout/blob/7831aac4ac4536775a9a907b18e0abe304da8ea8/docs/e0-referencia.md) are the precedent for separating observed evidence, staged work, and acceptance checks. The [XERJ guide](xerj.md) explains how to pin a revision and cite the source. Index the current plan alongside the observed findings in the baseline and build guide.
